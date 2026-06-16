{
  imports = [
    ../default.nix
  ];

  drivers.amdgpu.enable = false;
  drivers.intel.enable = false;
  drivers.nvidia.enable = true;
}
