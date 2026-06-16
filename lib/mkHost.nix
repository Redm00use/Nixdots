# Helper function to create a NixOS host configuration
# This encapsulates the common host creation logic
{
  nixpkgs,
  pkgs,
  home-manager,
  inputs,
  nur,
  sharedHomeManager,
  unstable,
  theme16,
}:
name:
let
  metaPath = ../hosts/${name}/meta.nix;
  meta = if builtins.pathExists metaPath then import metaPath else { };
  role = meta.role or "desktop";
  isDesktop = meta.isDesktop or (role == "desktop");
  hostName = meta.hostName or name;
  username = meta.username or "kotlin";
  system = "x86_64-linux";
in
nixpkgs.lib.nixosSystem {
  inherit system;
  inherit pkgs;
  specialArgs = {
    inherit
      inputs
      unstable
      role
      isDesktop
      hostName
      theme16
      ;
  };
  modules = [
    ../modules/nixos/configuration.nix
    ../hosts/${name}/default.nix
    nur.modules.nixos.default
    inputs.stylix.nixosModules.stylix
    inputs.nix-flatpak.nixosModules.nix-flatpak
    home-manager.nixosModules.home-manager
    (sharedHomeManager {
      inherit role hostName username theme16;
    })
  ];
}
