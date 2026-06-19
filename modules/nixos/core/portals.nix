{
  pkgs,
  lib,
  ...
}:
let
  portal-wlr-config = pkgs.writeText "niri-portal-wlr-config" ''
    [screencast]
    output_name=
    chooser_type=simple
    chooser_cmd=${pkgs.slurp}/bin/slurp -f %o
  '';
in
{
  xdg.portal = {
    enable = true;
    xdgOpenUsePortal = true;

    extraPortals = with pkgs; [
      xdg-desktop-portal-gtk
      xdg-desktop-portal-wlr
    ];

    config = {
      common = {
        default = [ "gtk" ];
        "org.freedesktop.impl.portal.Secret" = [ "gnome-keyring" ];
      };

      niri = {
        default = lib.mkForce [
          "wlr"
          "gtk"
        ];
        "org.freedesktop.impl.portal.ScreenCast" = lib.mkForce [ "wlr" ];
        "org.freedesktop.impl.portal.Screenshot" = lib.mkForce [ "wlr" ];
      };
    };
  };

  # xdg-desktop-portal-wlr screencast config
  # Portal-wlr reads from XDG_CONFIG_HOME (SYSCONFDIR is in nix store, /etc not read).
  # Use ExecStartPre to copy config where portal-wlr actually looks.
  systemd.user.services.xdg-desktop-portal-wlr.serviceConfig = {
    Environment = [
      "PATH=${pkgs.niri}/bin:${pkgs.coreutils}/bin"
    ];
    ExecStartPre = [
      "+${pkgs.coreutils}/bin/mkdir -p %h/.config/xdg-desktop-portal-wlr"
      "+${pkgs.coreutils}/bin/rm -f %h/.config/xdg-desktop-portal-wlr/niri"
      "+${pkgs.coreutils}/bin/cp ${portal-wlr-config} %h/.config/xdg-desktop-portal-wlr/niri"
    ];
  };

  security.rtkit.enable = true;
}
