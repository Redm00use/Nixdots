{
  inputs,
  config,
  pkgs,
  unstable,
  lib,
  role ? "desktop",
  ...
}:
let
  isDesktop = role == "desktop";
  patchesDir = ../../patches/noctalia;
  applicationsDir = ../../config/applications;
  papirusAppsDir = "${pkgs.papirus-icon-theme}/share/icons/Papirus/64x64/apps";
  rofiIcon = "${pkgs.rofi}/share/icons/hicolor/scalable/apps/rofi.svg";
  qimgvIcon = "${pkgs.qimgv}/share/icons/hicolor/128x128/apps/qimgv.png";
  yaziIcon = "${pkgs.yazi}/share/pixmaps/yazi.png";
  btopIcon = "${pkgs.btop}/share/icons/hicolor/scalable/apps/btop.svg";
  catppuccinUserstylesImportUrl = "https://github.com/catppuccin/userstyles/releases/download/all-userstyles-export/import.json";
  stylusManageUrl = "chrome-extension://clngdbkpkpeebahjckkjfobafhncgmne/manage.html";
  quickshellPackage = inputs.quickshell.packages.${pkgs.stdenv.hostPlatform.system}.default;
  patchedNoctaliaConfig = pkgs.runCommandLocal "noctalia-shell-config-no-bar-blur" { } ''
    cp -r ${inputs.noctalia} "$out"
    chmod -R u+w "$out"

    substituteInPlace "$out/Modules/Panels/Launcher/LauncherCore.qml" \
      --replace-fail 'color: entry.isSelected ? Color.mOnHover : Color.mOnSurfaceVariant' 'color: Color.mOnSurfaceVariant' \
      --replace-fail 'color: entry.isSelected ? Color.mOnHover : Color.mOnSurface' 'color: Color.mOnSurface' \
      --replace-fail 'color: gridEntryContainer.isSelected ? Color.mOnHover : Color.mOnSurface' 'color: Color.mOnSurface' \
      --replace-fail 'color: (entry.isSelected && !Settings.data.appLauncher.showIconBackground) ? Color.mOnHover : Color.mOnSurface' 'color: Color.mOnSurface' \
      --replace-fail 'color: (gridEntryContainer.isSelected && !Settings.data.appLauncher.showIconBackground) ? Color.mOnHover : Color.mOnSurface' 'color: Color.mOnSurface'

    cp ${patchesDir + "/LauncherCore.qml"} "$out/Modules/Panels/Launcher/LauncherCore.qml"

    cp ${patchesDir + "/AllBackgrounds.qml"} "$out/Modules/MainScreen/Backgrounds/AllBackgrounds.qml"
    cp ${patchesDir + "/MainScreen.qml"} "$out/Modules/MainScreen/MainScreen.qml"
    cp ${patchesDir + "/BarContentWindow.qml"} "$out/Modules/MainScreen/BarContentWindow.qml"
    cp ${patchesDir + "/Bar.qml"} "$out/Modules/Bar/Bar.qml"
    cp ${patchesDir + "/ThemeIcons.qml"} "$out/Commons/ThemeIcons.qml"

    substituteInPlace "$out/Services/Noctalia/PluginService.qml" \
      --replace-fail 'if (updateCount > 0) {' 'if (Settings.data.plugins.autoUpdate && updateCount > 0) {'

  '';
in
{
  imports = [
    ./programs
  ];

  home.activation.desktopEntryCleanup = lib.hm.dag.entryBefore [ "checkLinkTargets" ] ''
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/applications/Game Launcher.desktop"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/applications/World of Tanks Blitz.desktop"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/applications/PortProton.desktop"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/applications/chrome-blgdilankhbcpipclgpdndahbehalgkh-Default.desktop"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.var/app/ru.linux_gaming.PortProton/Game Launcher.desktop"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/icons/hicolor/32x32/apps/chrome-blgdilankhbcpipclgpdndahbehalgkh-Default.png"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/icons/hicolor/48x48/apps/chrome-blgdilankhbcpipclgpdndahbehalgkh-Default.png"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/icons/hicolor/128x128/apps/chrome-blgdilankhbcpipclgpdndahbehalgkh-Default.png"}
    rm -f ${lib.escapeShellArg "${config.home.homeDirectory}/.local/share/icons/hicolor/256x256/apps/chrome-blgdilankhbcpipclgpdndahbehalgkh-Default.png"}
  '';

  systemd.user.services.noctalia-shell = {
    Unit = {
      Description = "Noctalia shell (patched)";
      PartOf = [ "graphical-session.target" ];
      After = [ "graphical-session.target" ];
    };

    Service = {
      Type = "simple";
      ExecStart = "${config.home.profileDirectory}/bin/noctalia-shell-patched";
      Environment = [
        "XDG_DATA_DIRS=%h/.nix-profile/share:/etc/profiles/per-user/%u/share:/run/current-system/sw/share:/usr/local/share:/usr/share"
        "XDG_ICON_THEME=Papirus-Dark"
        "ICON_THEME=Papirus-Dark"
      ];
      Restart = "on-failure";
      RestartSec = 3;
      TimeoutStopSec = 10;
    };

    Install = {
      WantedBy = [ "graphical-session.target" ];
    };
  };

  home = {
    username = "kotlin";
    homeDirectory = lib.mkForce "/home/kotlin";
    stateVersion = "26.05";
    packages =
      with pkgs;
      [
        gnome.gvfs
        nautilus
        bc
        imagemagick
        imv
        qimgv
        usbutils
        usbredir
        gpu-screen-recorder
        vesktop
        (writeShellApplication {
          name = "xfreerdp3";
          runtimeInputs = [ pkgs.freerdp ];
          text = ''
            exec xfreerdp "$@"
          '';
        })
        (writeShellApplication {
          name = "noctalia-shell-patched";
          text = ''
            exec ${quickshellPackage}/bin/quickshell --path ${patchedNoctaliaConfig} "$@"
          '';
        })
        (writeShellApplication {
          name = "catppuccin-userstyles";
          text = ''
            exec google-chrome --new-window ${lib.escapeShellArg catppuccinUserstylesImportUrl} ${lib.escapeShellArg stylusManageUrl}
          '';
        })
        (writeShellApplication {
          name = "mic_toggle";
          text = ''
            STATE_FILE="/tmp/mic_muted_invisible"
            if [ -f "$STATE_FILE" ]; then
              wpctl set-volume @DEFAULT_AUDIO_SOURCE@ 0.55
              rm "$STATE_FILE"
            else
              wpctl set-volume @DEFAULT_AUDIO_SOURCE@ 0
              touch "$STATE_FILE"
            fi
          '';
        })
      ]
      ++ lib.optionals isDesktop [
        unstable.gowall
        system-config-printer
        pokemon-colorscripts
        android-tools
        obs-studio
        (writeShellApplication {
          name = "scrolllock_keyboard";
          runtimeInputs = [
            pkgs.brightnessctl
            pkgs.procps
          ];
          text = ''
            DEV="input*::scrolllock"
            STATE_FILE="/tmp/scrolllock_active"

            if [ -f "$STATE_FILE" ]; then
              rm "$STATE_FILE"
              pkill -f "scrolllock_daemon" || true
              brightnessctl --device="$DEV" set 0
              exit 0
            fi

            touch "$STATE_FILE"
            echo "none" | brightnessctl --device="$DEV" set 1

            (
              exec -a scrolllock_daemon sh -c '
                while [ -f /tmp/scrolllock_active ]; do
                  if [ "$(brightnessctl --device="input*::scrolllock" get)" -eq 0 ]; then
                    brightnessctl --device="input*::scrolllock" set 1
                  fi
                  sleep 0.2
                done
              '
            ) & disown
          '';
        })
      ];

    sessionVariables = {
      TERMINAL = "wezterm";
      EDITOR = "nvim";
      QT_QPA_PLATFORM = "wayland;xcb";
      NIXOS_OZONE_WL = "1";
      XKB_DEFAULT_OPTIONS = "led:scroll";
      XDG_ICON_THEME = "Papirus-Dark";
      ICON_THEME = "Papirus-Dark";
    };

    file.".face".source = ../../assets/profile.png;
    file.".var/app/com.wps.Office/data/Kingsoft/office6/skinsv2/default/histroy.ini" = {
      force = true;
      text = ''
        [skinPathPool]
        2018white=
        2018white_dark=

        [wpsoffice]
        history=2018white_dark
        lastSkin=2018white_dark
      '';
    };

    # Override system desktop file — remove DBusActivatable for walker compat
    file.".local/share/applications/org.gnome.Boxes.desktop" = {
      force = true;
      text = ''
        [Desktop Entry]
        Name=Boxes
        GenericName=Virtual machine viewer/manager
        Comment=View and use virtual machines
        Exec=gnome-boxes %U
        Icon=org.gnome.Boxes
        Terminal=false
        Type=Application
        StartupNotify=true
        Categories=GNOME;GTK;System;Development;Emulator;
        MimeType=application/x-cd-image;
      '';
    };
  };

  xdg = {
    desktopEntries = {
      blueman-adapters = {
        name = "Bluetooth Adapters";
        exec = "blueman-adapters";
        icon = "blueman-device";
        terminal = false;
        categories = [
          "Settings"
          "HardwareSettings"
        ];
      };

      blueman-manager = {
        name = "Bluetooth Manager";
        exec = "blueman-manager";
        icon = "blueman";
        terminal = false;
        categories = [
          "Settings"
          "HardwareSettings"
          "Network"
        ];
      };

      kvantummanager = {
        name = "Kvantum Manager";
        exec = "kvantummanager";
        icon = "kvantum";
        terminal = false;
        categories = [
          "Settings"
          "Qt"
        ];
      };

      "org.kde.ark" = {
        name = "Ark";
        exec = "ark %U";
        icon = "ark";
        terminal = false;
        categories = [
          "Qt"
          "KDE"
          "Utility"
          "Archiving"
        ];
      };

      "org.pulseaudio.pavucontrol" = {
        name = "Volume Control";
        exec = "pavucontrol";
        icon = "${papirusAppsDir}/pavucontrol.svg";
        terminal = false;
        categories = [
          "AudioVideo"
          "Mixer"
          "Settings"
        ];
      };

      qt5ct = {
        name = "Qt5 Settings";
        exec = "qt5ct";
        icon = "${papirusAppsDir}/qt5ct.svg";
        terminal = false;
        categories = [
          "Settings"
          "Qt"
        ];
      };

      qt6ct = {
        name = "Qt6 Settings";
        exec = "qt6ct";
        icon = "${papirusAppsDir}/qt6ct.svg";
        terminal = false;
        categories = [
          "Settings"
          "Qt"
        ];
      };

      system-config-printer = {
        name = "Print Settings";
        exec = "system-config-printer";
        icon = "${papirusAppsDir}/system-config-printer.svg";
        terminal = false;
        categories = [
          "Settings"
          "HardwareSettings"
          "Printing"
        ];
      };

      qimgv = {
        name = "qimgv";
        exec = "qimgv %f";
        icon = qimgvIcon;
        terminal = false;
        categories = [
          "Qt"
          "Graphics"
          "Viewer"
        ];
      };

      yazi = {
        name = "Yazi";
        exec = "yazi %u";
        icon = yaziIcon;
        terminal = true;
        categories = [
          "System"
          "FileTools"
          "FileManager"
        ];
      };

      btop = {
        name = "btop++";
        exec = "btop";
        icon = btopIcon;
        terminal = true;
        categories = [
          "System"
          "Monitor"
        ];
      };

      OpenTabletDriver = {
        name = "OpenTabletDriver";
        exec = "otd-gui";
        icon = "${papirusAppsDir}/input-tablet.svg";
        terminal = false;
        categories = [ "Utility" ];
      };

      world-of-tanks-blitz = {
        name = "World of Tanks Blitz";
        exec = "steam steam://rungameid/444200";
        icon = "/home/kotlin/.local/share/Steam/appcache/librarycache/444200/logo.png";
        terminal = false;
        categories = [ "Game" ];
      };

      game-launcher = {
        name = "Game Launcher";
        exec = "flatpak run ru.linux_gaming.PortProton";
        icon = "ru.linux_gaming.PortProton";
        terminal = false;
        categories = [ "Game" ];
      };

      rofi = {
        name = "Rofi";
        exec = "rofi -show drun";
        icon = rofiIcon;
        terminal = false;
        categories = [
          "System"
          "Utility"
        ];
      };

      rofi-theme-selector = {
        name = "Rofi Theme Selector";
        exec = "rofi-theme-selector";
        icon = rofiIcon;
        terminal = false;
        categories = [
          "Settings"
          "Utility"
        ];
      };

      rofi-launchpad = {
        name = "Launchpad";
        exec = "rofi -show drun -theme launchpad";
        icon = rofiIcon;
        terminal = false;
        categories = [
          "System"
          "Utility"
        ];
      };

      catppuccin-userstyles = {
        name = "Catppuccin Userstyles";
        exec = "catppuccin-userstyles";
        icon = "google-chrome";
        terminal = false;
        categories = [
          "Settings"
          "Utility"
        ];
      };
    };

    userDirs = {
      enable = true;
      createDirectories = true;
    };

    mimeApps = {
      enable = true;
      defaultApplications = {
        "inode/directory" = [ "org.gnome.Nautilus.desktop" ];
        "application/x-gnome-saved-search" = [ "org.gnome.Nautilus.desktop" ];
        "x-scheme-handler/file" = [ "org.gnome.Nautilus.desktop" ];
        "x-scheme-handler/http" = [ "google-chrome-canary.desktop" ];
        "x-scheme-handler/https" = [ "google-chrome-canary.desktop" ];
        "x-scheme-handler/about" = [ "google-chrome-canary.desktop" ];
        "x-scheme-handler/unknown" = [ "google-chrome-canary.desktop" ];
        "x-scheme-handler/discord" = [ "vesktop.desktop" ];
        "text/html" = [ "google-chrome-canary.desktop" ];
        "application/x-bittorrent" = [ "org.qbittorrent.qBittorrent.desktop" ];
        "application/x-ms-dos-executable" = [ "ru.linux_gaming.PortProton.desktop" ];
        "application/x-msi" = [ "ru.linux_gaming.PortProton.desktop" ];
      };
    };
  };

  nix.registry = {
    dev = {
      from = {
        id = "dev";
        type = "indirect";
      };
      to = {
        type = "path";
        path = "${config.home.homeDirectory}/nixdots";
      };
    };
  };
}
