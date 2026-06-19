{ lib, config, ... }:
{
  # Workaround: stylix uses old services.kmscon.config which was removed in nixpkgs 26.05.
  # Declare the option so stylix can set it, then convert to new extraConfig format.

  options.services.kmscon.config = lib.mkOption {
    type = lib.types.anything;
    default = {};
    description = "Deprecated, use extraConfig instead";
    visible = false;
  };

  config.services.kmscon.extraConfig = lib.mkIf (config.services.kmscon.config != {}) (
    lib.concatStringsSep "\n" (
      lib.mapAttrsToList (name: value:
        if lib.isString value then "${name}=${value}"
        else "${name}=${toString value}"
      ) (builtins.removeAttrs config.services.kmscon.config [ "_type" ])
    )
  );
}
