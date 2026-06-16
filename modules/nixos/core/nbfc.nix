{
  config,
  pkgs,
  unstable,
  lib,
  ...
}:
{
  options.hardware.nbfc.enable = lib.mkEnableOption "NoteBook FanControl";

  config = lib.mkIf config.hardware.nbfc.enable {
    environment.etc."nbfc/nbfc.json".text = ''
      {
        "SelectedConfigId": "HP EliteBook 8470p"
      }
    '';

    # Try ec_sys first (needs kernel module + write_support=1)
    boot.kernelModules = [ "ec_sys" ];
    boot.kernelParams = [ "ec_sys.write_support=1" ];

    systemd.services.nbfc-linux = {
      description = "NoteBook FanControl service";
      path = [
        unstable.nbfc-linux
        pkgs.kmod   # provides modprobe for ec_sys loading
        pkgs.coreutils
      ];
      serviceConfig = {
        Type = "simple";
        ExecStart = "${unstable.nbfc-linux}/bin/nbfc_service --config /etc/nbfc/nbfc.json";
        Restart = "on-failure";
        RestartSec = 5;
      };
      wantedBy = [ "multi-user.target" ];
    };
  };
}
