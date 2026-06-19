{ pkgs, ... }:
{
  services.flatpak = {
    enable = true;
    packages = [
      {
        appId = "com.wps.Office";
        origin = "flathub";
      }
      {
        appId = "ru.linux_gaming.PortProton";
        origin = "flathub";
      }
    ];

    overrides."com.wps.Office" = {
      Environment = {
        LANG = "ru_RU.UTF-8";
        LANGUAGE = "ru_RU:ru";
        LC_ALL = "ru_RU.UTF-8";
        LC_MESSAGES = "ru_RU.UTF-8";
      };
    };
  };
}
