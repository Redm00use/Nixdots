{
  services.accounts-daemon.enable = true;
  system.activationScripts.script.text = ''
    cp /home/kotlin/.face /var/lib/AccountsService/icons/orion
  '';
}
