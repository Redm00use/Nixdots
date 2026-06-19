{
  pkgs,
  config,
  lib,
  ...
}:
let
  cfg = config.drivers.amdgpu;

  lactConfigYaml = pkgs.writeText "lact-config.yaml" ''
    version: 5
    daemon:
      log_level: info
      admin_groups: []
    apply_settings_timer: 5
    gpus:
      1002:67DF-1DA2:E366-0000:04:00.0:
        fan_control_enabled: true
        fan_control_settings:
          mode: curve
          static_speed: 0.5
          temperature_key: edge
          interval_ms: 500
          curve:
            30: 0.20
            50: 0.30
            60: 0.40
            70: 0.55
            80: 0.75
            90: 1.00
  '';
in
lib.mkIf cfg.enable {
  # PP_OVERDRIVE_MASK (0x4000) enables manual fan control via hwmon.
  # After reboot, LACT will apply the curve above automatically.
  boot.kernelParams = [ "amdgpu.ppfeaturemask=0xfffd7fff" ];

  environment.systemPackages = [ pkgs.lact ];

  environment.etc."lact/config.yaml" = {
    source = lactConfigYaml;
    mode = "0644";
  };

  systemd.services.lact = {
    description = "LACT — GPU fan curve daemon";
    after = [ "multi-user.target" ];
    wantedBy = [ "multi-user.target" ];
    serviceConfig = {
      Type = "simple";
      ExecStart = "${pkgs.lact}/bin/lact daemon";
      Restart = "always";
      RestartSec = 10;
      ProtectSystem = false;
      ReadWritePaths = "/sys/class/drm /sys/class/hwmon";
    };
  };
}
