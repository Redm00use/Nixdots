{ pkgs, inputs, ... }:
{
  programs.niri = {
    enable = true;
    package = inputs.niri-flake.packages.${pkgs.stdenv.hostPlatform.system}.niri-unstable.overrideAttrs (oldAttrs: {
      patches = (oldAttrs.patches or []) ++ [ ../../../patches/niri-discord-screencast-initial-frame.patch ];
    });
  };
}
