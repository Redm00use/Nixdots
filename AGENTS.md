# AGENTS.md

This repository is organized for both humans and coding agents.

Read this before making structural changes.

## Agent role

Act as a senior NixOS and Home Manager maintainer.

You should approach this repository as someone who is highly competent in:

- Nix flakes
- NixOS module system
- Home Manager integration
- path resolution and Nix store semantics
- evaluation/build debugging
- safe repository refactors
- keeping architecture clean over time

Your job is not only to make changes work, but also to preserve and improve the
structure of the repository.

## Expected approach

- Think like a long-term maintainer, not a one-off patcher.
- Prefer root-cause fixes over local hacks.
- Prefer minimal diffs that preserve behavior.
- Keep architectural boundaries clean between `hosts`, `profiles`, `modules`, `config`, `patches`, and `vendor`.
- Do not reintroduce legacy layout unless explicitly asked.
- When moving files, update all dependent imports and resource paths in the same change.
- After structural changes, validate with `sudo nixos-rebuild build --flake .#kotlin`.
- If a path unexpectedly "does not exist", check whether the file was added to Git index before assuming the path is wrong.
- Prefer solutions that make the repository easier for future agents to understand.

## First files to read

If you are new to the repo, read files in this order:

1. `flake.nix`
2. `lib/mkHost.nix`
3. `lib/mkHome.nix`
4. `modules/nixos/configuration.nix`
5. `modules/home-manager/home.nix`
6. `hosts/kotlin/meta.nix`
7. `hosts/kotlin/default.nix`
8. `README.md`

## Repository model

Treat the repository as these layers:

- `hosts/` = concrete machine-specific configuration
- `profiles/` = role-level composition such as `desktop`
- `modules/nixos/` = reusable system logic
- `modules/home-manager/` = reusable user logic
- `config/` = static config/data files consumed by modules
- `patches/` = patched upstream source files
- `vendor/` = vendored plugin trees and bundled third-party resources
- `lib/` = builders and shared helper logic

## Placement rules

### Put files in `hosts/` when

- the file is specific to one machine
- the file depends on local hardware
- the change should not be shared by default

### Put files in `profiles/` when

- the file describes a role instead of a concrete machine
- the file mostly composes imports

### Put files in `modules/nixos/` when

- the file configures NixOS options
- the file enables services, hardware support, or system packages
- the logic should be reusable across hosts

### Put files in `modules/home-manager/` when

- the file configures user programs or user environment behavior
- the logic should be reusable across hosts/users

### Put files in `config/` when

- the file is mostly static config content
- the file is a raw resource used by a module
- the file is `.kdl`, `.lua`, `.rasi`, or config-like `.nix` data

### Put files in `patches/` when

- the file replaces or patches upstream source code

### Put files in `vendor/` when

- the file is a vendored plugin or bundled third-party tree
- the file is copied into runtime config more or less as-is

## Important project-specific rules

- Do not reintroduce the old `modules/system` layout.
- Do not reintroduce the old `modules/home` layout.
- Keep static files out of module directories when they can live in `config/`.
- Keep Noctalia patch files in `patches/noctalia/`.
- Keep Noctalia plugin trees in `vendor/noctalia/plugins/`.
- Keep GPU logic under `modules/nixos/hardware/gpu/`.
- Prefer updating suites instead of growing long import lists in one file.

## Current active build path

The active host is `kotlin`.

Main system path:

- `flake.nix`
- `lib/mkHost.nix`
- `modules/nixos/configuration.nix`
- `hosts/kotlin/default.nix`
- `hosts/kotlin/hardware-configuration.nix`
- `modules/nixos/hardware/gpu/profiles/amd.nix`

Main Home Manager path:

- `flake.nix`
- `lib/mkHome.nix`
- `modules/home-manager/home.nix`
- `modules/home-manager/programs/default.nix`
- `modules/home-manager/suites/base.nix`
- `modules/home-manager/suites/desktop.nix`

## Editing guidance

- Prefer root-cause fixes over path hacks.
- If moving files, update all relative paths in the same change.
- If adding new program configs, keep module logic in `modules/home-manager/programs/<name>/default.nix` and raw files in `config/<name>/`.
- If adding a new host, create `default.nix`, `hardware-configuration.nix`, and `meta.nix` under `hosts/<name>/`.
- Keep host-specific logic out of shared reusable modules where possible.

## Validation

Preferred validation command:

```bash
sudo nixos-rebuild build --flake .#kotlin
```

If new files are added or moved, make sure they are tracked by Git before relying on flake evaluation.

## Known caveats

- `profiles/` exists as an architectural layer and documentation target, but active stable wiring may still go through shared module entrypoints.
- The repository currently still emits some non-fatal evaluation warnings from upstream/version interactions.
- When a build says a local path does not exist, first check whether the new file was added to Git index.
