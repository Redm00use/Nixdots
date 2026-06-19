{
  lib,
  pkgs,
  config,
  ...
}:
with lib;
let
  cfg = config.drivers.amdgpu;
in
{
  imports = [ ./fan-control.nix ];

  options.drivers.amdgpu = {
    enable = mkEnableOption "Enable AMD Drivers";
  };

  config = mkIf cfg.enable {
    systemd.tmpfiles.rules = [ "L+    /opt/rocm/hip   -    -    -     -    ${pkgs.rocmPackages.clr}" ];

    # Electron/Chromium screen capture on Wayland expects the Mesa/VA-API
    # userspace stack to be exposed through /run/opengl-driver.
    hardware.graphics = {
      enable = true;
      enable32Bit = true;
      extraPackages = with pkgs; [
        mesa
        libglvnd
        vulkan-loader
        libva
        libvdpau-va-gl
      ];
    };

    environment.variables = {
      LIBVA_DRIVER_NAME = "radeonsi";
      VDPAU_DRIVER = "radeonsi";
      # Force Wayland Ozone for Electron/Chromium apps
      NIXOS_OZONE_WL = "1";
    };
  };
}
