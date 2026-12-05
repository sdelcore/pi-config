{
  description = "Personal Pi coding agent configuration";

  inputs.pi.url = "github:earendil-works/pi/stable";

  outputs = { self, pi }: {
    packages.x86_64-linux.default = pi.packages.x86_64-linux.default;
    apps.x86_64-linux.default = pi.apps.x86_64-linux.default;
    homeManagerModules.default = import ./home-manager.nix { inherit self pi; };
  };
}
