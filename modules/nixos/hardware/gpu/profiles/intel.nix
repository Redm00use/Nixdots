{
  imports = [
    ../default.nix
  ];

  drivers.amdgpu.enable = false;
  drivers.intel.enable = true;
  drivers.nvidia.enable = false;
}
