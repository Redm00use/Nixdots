{ pkgs, ... }:

{
  environment.systemPackages = with pkgs; [
    anydesk
  ];

  systemd.services.anydesk = {
    description = "AnyDesk Service";
    after = [ "network.target" ];
    wantedBy = [ "multi-user.target" ];
    serviceConfig = {
      ExecStart = "${pkgs.anydesk}/bin/anydesk --service";
      Restart = "always";
    };
  };

  networking.firewall.allowedTCPPorts = [ 7070 ];
}
