{ config, pkgs, lib, ... }:
let
  serverDir = "/var/lib/minecraft-server";
  tunnelDir = "/var/lib/cloudflared-tunnel";
in
{
  networking.firewall.allowedTCPPorts = [ 25565 ];

  systemd.tmpfiles.rules = [
    "d ${serverDir} 0755 minecraft minecraft"
    "d ${tunnelDir} 0755 root root"
  ];

  # ── Minecraft Server ─────────────────────────────────────────────────────
  systemd.services.minecraft-server = {
    description = "PaperMC Minecraft Server";
    after = [ "network.target" ];
    wantedBy = [ "multi-user.target" ];

    serviceConfig = {
      User = "minecraft";
      Group = "minecraft";
      WorkingDirectory = serverDir;
      ExecStart = "${pkgs.jdk25}/bin/java -jar ${serverDir}/fabric-server-launch.jar nogui";
      Restart = "on-failure";
      RestartSec = "10s";
      StateDirectory = "minecraft-server";
      StateDirectoryMode = "0755";
    };

    preStart = ''
      # EULA
      echo "eula=true" > "${serverDir}/eula.txt"

      # Server properties (first run only)
      if [ ! -f "${serverDir}/server.properties" ]; then
        cat > "${serverDir}/server.properties" << 'EOFPROPS'
server-port=25565
difficulty=easy
gamemode=survival
max-players=10
motd=Kotlin Minecraft Server
enable-command-block=false
spawn-protection=16
online-mode=true
pvp=true
allow-nether=true
keep-inventory=true
white-list=false
enforce-whitelist=false
level-type=default
level-name=world
view-distance=10
simulation-distance=10
max-world-size=29999984
EOFPROPS
      fi

      # Ops list (Redm00us has full cheats)
      if [ ! -f "${serverDir}/ops.json" ]; then
        cat > "${serverDir}/ops.json" << 'EOFJSON'
[
  {
    "uuid": "",
    "name": "Redm00us",
    "level": 4,
    "bypassesPlayerLimit": true
  }
]
EOFJSON
      fi

      # Проверка что Fabric сервер установлен
      if [ ! -f "${serverDir}/fabric-server-launch.jar" ] || [ ! -f "${serverDir}/server.jar" ]; then
        echo "Fabric server not installed."
        echo "Run: nix shell nixpkgs#fabric-installer -c 'cd ${serverDir} && fabric-installer server -mcversion 26.1.2 -loader 0.19.3 -downloadMinecraft'"
        echo "Then: chown -R minecraft:minecraft ${serverDir}/libraries ${serverDir}/server.jar ${serverDir}/fabric-server-launch.jar ${serverDir}/versions"
        exit 1
      fi
    '';
  };

  # ── Tunnel (Cloudflare) ─────────────────────────────────────────────────
  # Адрес: minecraft.redm00us.xyz:25565

  environment.systemPackages = [ pkgs.cloudflared ];

  systemd.services.cloudflared-tunnel = {
    description = "Cloudflare Tunnel for Minecraft";
    after = [ "network.target" "minecraft-server.service" ];
    requires = [ "minecraft-server.service" ];
    wantedBy = [ "multi-user.target" ];

    serviceConfig = {
      Type = "simple";
      ExecStart = "${lib.getExe pkgs.cloudflared} tunnel --protocol http2 --config ${tunnelDir}/config.yml run";
      Restart = "on-failure";
      RestartSec = "5s";
    };
  };

  # ── Users ───────────────────────────────────────────────────────────────
  users.users.minecraft = {
    description = "Minecraft Server";
    group = "minecraft";
    isSystemUser = true;
    home = serverDir;
    createHome = true;
  };

  users.groups.minecraft = {};
}
