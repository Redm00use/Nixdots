{
  lib,
  stdenvNoCC,
  fetchFromGitHub,
  makeDesktopItem,
  copyDesktopItems,
  makeWrapper,
  buildFHSEnv,
  alsa-lib,
  atk,
  bash,
  cabextract,
  cairo,
  coreutils,
  curl,
  dbus,
  expat,
  file,
  findutils,
  fontconfig,
  freetype,
  gawk,
  gdk-pixbuf,
  glib,
  gnugrep,
  gnutar,
  gnused,
  gtk3,
  gzip,
  icoutils,
  jq,
  libGL,
  libglvnd,
  libice,
  libsm,
  libxcb,
  libxkbcommon,
  libx11,
  libxcomposite,
  libxcursor,
  libxdamage,
  libxext,
  libxfixes,
  libxi,
  libxinerama,
  libxrandr,
  libxrender,
  libxtst,
  lsof,
  mesa,
  pango,
  pciutils,
  procps,
  python3,
  systemd,
  xdg-utils,
  unzip,
  usbutils,
  util-linux,
  vulkan-tools,
  vulkan-loader,
  wayland,
  wget,
  which,
  xrandr,
  xz,
  yad,
  zenity,
  zlib,
  zstd,
}:

let
  version = "1.7.5";
  pname = "portproton";

  src = fetchFromGitHub {
    owner = "Castro-Fidel";
    repo = "PortProton_ALT";
    rev = "v${version}";
    hash = "sha256-JFBhrN9EKpgLOYGdSOlswBUzFKXbzeiXkeuxnDQJPKw=";
  };

  desktopItem = makeDesktopItem {
    name = "ru.linux_gaming.PortProton";
    exec = "portproton";
    icon = "ru.linux_gaming.PortProton";
    desktopName = "PortProton";
    genericName = "Wine/Proton Prefix Manager";
    comment = "Convenient graphical interface for managing Wine/Proton prefixes";
    categories = [
      "Game"
      "Utility"
    ];
    terminal = false;
    type = "Application";
  };

  runtimePath = lib.makeBinPath [
    bash
    cabextract
    coreutils
    curl
    file
    findutils
    gawk
    gnugrep
    gnused
    gnutar
    gzip
    icoutils
    jq
    lsof
    pciutils
    procps
    python3
    systemd
    xdg-utils
    unzip
    usbutils
    util-linux
    vulkan-tools
    wget
    which
    xrandr
    xz
    yad
    zenity
    zstd
  ];

in
let
  portprotonUnwrapped = stdenvNoCC.mkDerivation {
    inherit pname version src;

    nativeBuildInputs = [
      copyDesktopItems
      makeWrapper
    ];

    patchPhase = ''
      # PortProton checks if script_path == "/usr/bin" to determine
      # if it's already installed. On NixOS it runs from the Nix store,
      # so this check always fails and it re-installs on every launch.
      # Fix: use config file existence instead of script location.
      substituteInPlace portproton \
        --replace-fail 'if [[ "$script_path" == "/usr/bin" ]] \' 'if [[ -f "''${PP_CONFIG_FILE}" ]] \'

      # Preserve downloaded Wine/Proton builds (dist/) between launches
      substituteInPlace portproton \
        --replace-fail 'rm -fr "''${PORT_WINE_DATA_PATH}/dist/"' 'echo "Preserving dist/ (NixOS patch)"'
    '';

    installPhase = ''
      runHook preInstall

      mkdir -p $out/bin
      mkdir -p $out/share/applications
      mkdir -p $out/share/icons/hicolor/scalable/apps
      mkdir -p $out/share/metainfo
      mkdir -p $out/share/licenses/${pname}

      # Install main script
      install -Dm755 portproton $out/bin/.portproton-unwrapped

      # Install desktop extras
      install -Dm644 ru.linux_gaming.PortProton.svg \
        $out/share/icons/hicolor/scalable/apps/ru.linux_gaming.PortProton.svg
      install -Dm644 ru.linux_gaming.PortProton.metainfo.xml \
        $out/share/metainfo/ru.linux_gaming.PortProton.metainfo.xml
      install -Dm644 LICENSE \
        $out/share/licenses/${pname}/LICENSE

      # Wrap the script with PATH to all runtime deps
      wrapProgram $out/bin/.portproton-unwrapped \
        --prefix PATH : ${runtimePath}

      runHook postInstall
    '';

    desktopItems = [ desktopItem ];

    meta = with lib; {
      description = "Wine/Proton game launcher and prefix manager";
      longDescription = ''
        PortProton is a convenient graphical interface for managing Wine/Proton
        prefixes and installing/running Windows games and applications on Linux.
        It supports various Wine builds and Proton versions.
      '';
      homepage = "https://github.com/Castro-Fidel/PortProton_ALT";
      license = licenses.mit;
      maintainers = with maintainers; [ ];
      platforms = platforms.linux;
      mainProgram = "portproton";
    };
  };

  portprotonFhs = buildFHSEnv {
    name = "${pname}-fhs";

    targetPkgs = pkgs: [
      bash
      cabextract
      coreutils
      curl
      file
      findutils
      gawk
      gnugrep
      gnused
      gnutar
      gzip
      icoutils
      jq
      lsof
      pciutils
      procps
      python3
      systemd
      xdg-utils
      unzip
      usbutils
      util-linux
      vulkan-tools
      wget
      which
      xrandr
      xz
      yad
      zenity
      zstd
    ];

    # Keep PortProton in an FHS userspace for its downloaded helpers, but do
    # not launch it through steam-run/pressure-vessel. PortProton and Proton
    # manage their own runtime layers, and nesting Steam's runtime can break
    # winevulkan/DXVK extension enumeration on NixOS.
    multiPkgs = pkgs: [
      alsa-lib
      atk
      cairo
      dbus
      expat
      fontconfig
      freetype
      gdk-pixbuf
      glib
      gtk3
      libGL
      libglvnd
      libice
      libsm
      libxcb
      libx11
      libxcomposite
      libxcursor
      libxdamage
      libxext
      libxfixes
      libxi
      libxinerama
      libxkbcommon
      libxrandr
      libxrender
      libxtst
      mesa
      pango
      vulkan-loader
      wayland
      zlib
    ];

    runScript = "${portprotonUnwrapped}/bin/.portproton-unwrapped";
  };
in
stdenvNoCC.mkDerivation {
  inherit pname version;

  nativeBuildInputs = [ makeWrapper ];

  dontUnpack = true;

  installPhase = ''
    runHook preInstall

    mkdir -p $out/bin
    ln -s ${portprotonUnwrapped}/share $out/share

    makeWrapper ${portprotonFhs}/bin/${pname}-fhs $out/bin/portproton

    runHook postInstall
  '';

  meta = portprotonUnwrapped.meta;
}
