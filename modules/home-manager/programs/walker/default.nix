let
  configDir = ../../../../config/walker;
in
{ lib, pkgs, ... }:
{
  home.packages = with pkgs; [
    walker
    elephant
  ];

  home.file.".config/walker/config.toml" = {
    source = configDir + "/config.toml";
    force = true;
  };

  home.file.".config/walker/themes/catppuccin-mocha-apple/style.css" = {
    source = configDir + "/themes/catppuccin-mocha-apple/style.css";
    force = true;
  };

  home.file.".config/walker/themes/catppuccin-mocha-apple/layout.xml" = {
    source = configDir + "/themes/catppuccin-mocha-apple/layout.xml";
    force = true;
  };

  home.file.".config/walker/themes/catppuccin-mocha-apple/item.xml" = {
    source = configDir + "/themes/catppuccin-mocha-apple/item.xml";
    force = true;
  };

  home.file.".config/walker/themes/catppuccin-mocha-apple/keybind.xml" = {
    source = configDir + "/themes/catppuccin-mocha-apple/keybind.xml";
    force = true;
  };

  home.file.".config/walker/themes/catppuccin-mocha-apple/preview.xml" = {
    source = configDir + "/themes/catppuccin-mocha-apple/preview.xml";
    force = true;
  };

  systemd.user.services.walker = {
    Unit = {
      Description = "Walker launcher service";
      PartOf = [ "graphical-session.target" ];
      After = [ "graphical-session.target" ];
    };

    Service = {
      ExecStart = "${lib.getExe pkgs.walker} --gapplication-service";
      Restart = "on-failure";
      RestartSec = 3;
    };

    Install = {
      WantedBy = [ "graphical-session.target" ];
    };
  };

  systemd.user.services.elephant = {
    Unit = {
      Description = "Elephant data provider service";
      PartOf = [ "graphical-session.target" ];
      After = [ "graphical-session.target" ];
      Before = [ "walker.service" ];
    };

    Service = {
      ExecStart = "${lib.getExe pkgs.elephant}";
      Restart = "on-failure";
      RestartSec = 3;
    };

    Install = {
      WantedBy = [ "graphical-session.target" ];
    };
  };
}
