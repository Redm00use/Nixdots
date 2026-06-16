{
  lib,
  role ? "desktop",
  ...
}:
let
  isDesktop = role == "desktop";
in
{
  imports = [
    ../suites/base.nix
  ]
  ++ lib.optionals isDesktop [
    ../suites/desktop.nix
  ];
}
