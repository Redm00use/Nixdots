{
  lib,
  isDesktop ? false,
  ...
}:
{
  imports = [
    ./suites/base.nix
  ]
  ++ lib.optionals isDesktop [
    ./suites/desktop.nix
  ];
}
