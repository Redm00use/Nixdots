{ config, pkgs, ... }:
{
  programs.zsh.enable = true;

  users = {
    defaultUserShell = pkgs.zsh;

    users.kotlin = {
      isNormalUser = true;
      group = "kotlin";
      description = "Kotlin";
      initialPassword = "1408";
      extraGroups = [
        "networkmanager"
        "wheel"
        "kvm"
        "libvirtd"
        "plugdev"
        "video"
        "input"
      ];
      ignoreShellProgramCheck = true;
    };

    groups.kotlin = {};
  };
}
