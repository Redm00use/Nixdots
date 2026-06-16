{
  imports = [
    ../default.nix
  ];

  drivers.amdgpu.enable = true;
  drivers.intel.enable = false;
  drivers.nvidia.enable = false;
}
