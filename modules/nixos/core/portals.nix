{
  pkgs,
  ...
}:
{
  xdg.portal = {
    enable = true;
    xdgOpenUsePortal = true;

    extraPortals = with pkgs; [
      xdg-desktop-portal-gtk
      xdg-desktop-portal-gnome
      xdg-desktop-portal-wlr
    ];

    config = {
      common = {
        default = [ "gtk" ];
        "org.freedesktop.impl.portal.Secret" = [ "gnome-keyring" ];
      };

      niri = {
        default = [
          "wlr"
          "gnome"
          "gtk"
        ];
        "org.freedesktop.impl.portal.ScreenCast" = [ "wlr" ];
        "org.freedesktop.impl.portal.Screenshot" = [ "wlr" ];
      };
    };
  };

  # xdg-desktop-portal-wlr config for screen capture on niri
  environment.etc."xdg/xdg-desktop-portal-wlr/config".text = ''
    [screencast]
    output_name=
    chooser_type=simple
    chooser_cmd=
  '';

  security.rtkit.enable = true;
}
