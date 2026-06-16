{
  stdenv,
  lib,
  fetchurl,
  autoPatchelfHook,
  wrapGAppsHook3,
  makeWrapper,
  addDriverRunpath,
  alsa-lib,
  gtk3,
  nss,
  systemd,
  udev,
  vulkan-loader,
  wayland,
  libx11,
  libxcb,
  libxcomposite,
  libxdamage,
  libxext,
  libxfixes,
  libxrandr,
  at-spi2-atk,
  cups,
  libdrm,
  mesa,
  libxkbcommon,
  libGL,
}:

stdenv.mkDerivation rec {
  pname = "cider";
  version = "4.0.0-1";

  src = fetchurl {
    url = "https://repo.cider.sh/arch/cider-v4.0.0-linux-x86_64.pkg.tar.xz";
    sha256 = "781ab18c1672b69413b26887bd10f6dfc942fefe62a762812efef6e7132906d9";
  };

  nativeBuildInputs = [
    autoPatchelfHook
    wrapGAppsHook3
    addDriverRunpath
    makeWrapper
  ];

  postFixup = ''
    addDriverRunpath $out/lib/cider/Cider
    wrapProgram $out/bin/cider \
      --prefix LD_LIBRARY_PATH : ${lib.makeLibraryPath [ libGL wayland vulkan-loader ]} \
      --add-flags "--enable-features=Vulkan,UseSkiaRenderer,VaapiVideoDecoder" \
      --add-flags "--enable-webgpu-rendering" \
      --add-flags "--ignore-gpu-blocklist" \
      --add-flags "--enable-gpu-rasterization"
  '';

  gappsWrapperArgs = [
    "--prefix LD_LIBRARY_PATH : ${lib.makeLibraryPath [ libGL wayland vulkan-loader ]}"
  ];

  buildInputs = [
    alsa-lib
    gtk3
    nss
    systemd
    udev
    vulkan-loader
    wayland
    libx11
    libxcomposite
    libxdamage
    libxext
    libxfixes
    libxrandr
    libxcb
    at-spi2-atk
    cups
    libdrm
    mesa
    libxkbcommon
    libGL
  ];

  runtimeDependencies = [
    libGL
    wayland
    vulkan-loader
  ];

  unpackPhase = ''
    tar -xf $src
  '';

  installPhase = ''
    mkdir -p $out
    cp -r usr/* $out/

    # Correct permissions just in case
    chmod -R u+w $out
  '';

  meta = with lib; {
    description = "A powerful, feature-rich Apple Music client.";
    homepage = "https://cider.sh";
    license = licenses.unfree;
    platforms = [ "x86_64-linux" ];
    mainProgram = "cider";
  };
}
