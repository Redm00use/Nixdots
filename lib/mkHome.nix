{
  lib,
  inputs,
  pkgs,
  unstable,
  mynvim,
  noctalia,
}:
{
  role,
  hostName,
  username ? "kotlin",
  theme16,
}:
let
  isDesktop = role == "desktop";
  dev = import ../dev {
    inherit
      pkgs
      unstable
      mynvim
      role
      ;
  };

  hostHome = ../hosts/${hostName}/home.nix;
in
{
  home-manager.useGlobalPkgs = true;
  home-manager.useUserPackages = true;
  home-manager.backupFileExtension = "hm-backup";
  stylix.enableReleaseChecks = false;
  home-manager.extraSpecialArgs = {
    inherit
      inputs
      unstable
      mynvim
      noctalia
      role
      isDesktop
      hostName
      theme16
      username
      ;
  };
  home-manager.users.${username} = {
    imports = [
      ../modules/home-manager/home.nix
    ]
    ++ lib.optional (builtins.pathExists ../modules/home-manager/profiles/${role}.nix) ../modules/home-manager/profiles/${role}.nix
    ++ lib.optional (builtins.pathExists ../modules/home-manager/profiles/${role}-packages.nix) ../modules/home-manager/profiles/${role}-packages.nix
    ++ [
      inputs.niri-flake.homeModules.niri
      inputs.stylix.homeModules.stylix
      noctalia.homeModules.default
      inputs.dms.homeModules.dank-material-shell
    ]
    ++ lib.optional (builtins.pathExists hostHome) hostHome
    ++ [
      {
        home.username = username;
        home.packages = dev.extraPackages;
      }
    ];
  };
}
