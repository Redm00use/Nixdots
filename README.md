# nixdots

Personal NixOS + Home Manager configuration with a layered structure for:

- `hosts` — machine-specific configuration
- `profiles` — high-level role wiring like `desktop`
- `modules/nixos` — system modules
- `modules/home-manager` — user modules
- `config` — static config files and data
- `patches` — local patches for upstream projects
- `vendor` — bundled local plugins and third-party resources

This repository is organized around one main idea:

- **hosts describe machines**
- **profiles describe roles**
- **modules describe reusable behavior**
- **config/patches/vendor describe resources consumed by modules**

The goal of this structure is to make the repository easier to grow without
mixing host-specific logic, reusable module logic, and raw resource files in the
same place.

## Previews

![Preview1](./assets/previews/preview1.png)
![Preview2](./assets/previews/preview2.png)

<details>
  <summary>SDDM</summary>
  <img src="./assets/previews/preview3.png"/>
</details>

## Stack

- **Window Manager** — Niri
- **Shell** — Zsh + Oh My Zsh
- **Terminal** — WezTerm
- **Panel / Shell** — Noctalia
- **File Manager** — Yazi
- **Editor** — Neovim
- **Theme Layer** — Stylix

## Repository Layout

```text
.
├── assets/                      # images, wallpapers, previews
├── config/                      # static configs used by modules
│   ├── niri/
│   ├── noctalia/
│   ├── rofi/
│   └── yazi/
├── dev/                         # devShell and development helpers
├── hosts/                       # machine-specific configs
│   ├── common/
│   └── kotlin/
├── lib/                         # helper builders and shared values
├── modules/
│   ├── home-manager/            # Home Manager modules
│   │   ├── programs/
│   │   └── suites/
│   └── nixos/                   # NixOS modules
│       ├── core/
│       │   └── suites/
│       └── hardware/
│           └── gpu/
├── patches/                     # local source patches
│   └── noctalia/
├── pkgs/                        # custom packages
├── profiles/                    # top-level role wiring
│   ├── common/
│   └── desktop/
└── vendor/                      # bundled plugins / third-party local code
    └── noctalia/
```

## Detailed Module Trees

Below is a more concrete view of the current reusable module layout.

### `modules/nixos/`

```text
modules/nixos/
├── configuration.nix
├── packages.nix
├── core/
│   ├── accountservice.nix
│   ├── bluetooth.nix
│   ├── cloudflare-warp.nix
│   ├── default.nix
│   ├── flatpak.nix
│   ├── gamemode.nix
│   ├── greetd.nix
│   ├── nbfc.nix
│   ├── niri.nix
│   ├── opentablet.nix
│   ├── pipewire.nix
│   ├── polkit.nix
│   ├── portals.nix
│   ├── steam.nix
│   ├── thermald.nix
│   ├── udisk.nix
│   ├── user.nix
│   ├── virt-manager.nix
│   ├── xserver.nix
│   ├── zram.nix
│   └── suites/
│       ├── base.nix
│       ├── desktop.nix
│       └── non-desktop.nix
└── hardware/
    └── gpu/
        ├── default.nix
        ├── amd.nix
        ├── intel.nix
        ├── nvidia.nix
        └── profiles/
            ├── amd.nix
            ├── intel.nix
            └── nvidia.nix
```

### `modules/home-manager/`

```text
modules/home-manager/
├── home.nix
├── programs/
│   ├── default.nix
│   ├── btop/
│   ├── cava/
│   ├── direnv/
│   ├── fastfetch/
│   ├── lazygit/
│   ├── niri/
│   ├── noctalia/
│   ├── rofi/
│   ├── shell/
│   ├── sioyek/
│   ├── starship.bak/
│   ├── stylix/
│   ├── discord/
│   ├── wezterm/
│   └── yazi/
└── suites/
    ├── base.nix
    └── desktop.nix
```

These trees are intentionally more detailed than the top-level layout, because
they are the directories you will most often edit.

## Complete Directory Guide

This section explains the purpose of each top-level directory in detail.

### `assets/`

This directory stores non-executable resources used mainly for presentation and
personalization.

Typical contents:

- preview screenshots
- wallpapers
- profile pictures
- image resources used by terminal/UI tools

Examples in this repository:

- `assets/previews/` — screenshots for the README
- `assets/wallpapers/` — wallpaper collection
- `assets/profile.png` — user picture linked by Home Manager

Rule of thumb:

- if a file is mostly a visual asset and not a config file, it belongs here

### `config/`

This directory stores static configuration files and data files that are used by
modules, but should not live inside the module folders themselves.

This is important because it separates:

- **module logic**
- from **raw configuration content**

Current subdirectories:

- `config/niri/` — Niri config files
- `config/rofi/` — Rofi theme and launcher config files
- `config/yazi/` — Yazi Lua config
- `config/noctalia/` — Noctalia-related data/config nix files

Examples:

- `config/niri/config.kdl`
- `config/rofi/config.rasi`
- `config/rofi/meowrch.rasi`
- `config/yazi/main.lua`
- `config/noctalia/colors.nix`

Rule of thumb:

- if a file is copied/sourced/read by a module and mostly contains static data,
  it belongs in `config/`

### `dev/`

This directory contains development-related wiring such as dev shells and helper
logic used while hacking on the repository or related tools.

In this repository it is also used by the flake to construct role-aware dev
environments.

Rule of thumb:

- if something is needed for development workflows and not for system runtime,
  it belongs here

### `hosts/`

This directory stores machine-specific configuration.

Each host should describe only what is unique to that machine.

Current structure:

- `hosts/common/` — compatibility/shared host layer
- `hosts/kotlin/` — current machine definition

Typical files inside a host:

- `default.nix` — machine-specific system settings
- `hardware-configuration.nix` — generated hardware configuration
- `meta.nix` — declarative metadata describing the host
- optionally `home.nix` — host-specific Home Manager overrides

Current example:

- `hosts/kotlin/default.nix`
- `hosts/kotlin/hardware-configuration.nix`
- `hosts/kotlin/meta.nix`

Rule of thumb:

- if it would differ from one machine to another, it probably belongs in
  `hosts/`

### `lib/`

This directory contains reusable helper functions and shared values that are
used by the flake and the module graph.

Current important files:

- `lib/mkHost.nix` — constructs a NixOS host
- `lib/mkHome.nix` — constructs shared Home Manager wiring
- `lib/theme.nix` — shared theme color data

Rule of thumb:

- if something is not a module but helps construct modules/configurations, it
  belongs in `lib/`

### `modules/`

This is the main reusable logic layer of the repository.

It is split into two worlds:

- `modules/nixos/` — system-level modules
- `modules/home-manager/` — user-level modules

These modules should be as reusable as possible and avoid storing raw resource
files when those can live in `config/`, `patches/`, or `vendor/`.

### `modules/nixos/`

This directory contains NixOS modules used to configure the operating system.

Current substructure:

- `modules/nixos/configuration.nix` — main shared NixOS entry module
- `modules/nixos/packages.nix` — package layer
- `modules/nixos/core/` — reusable system feature modules
- `modules/nixos/core/suites/` — grouped imports for system feature sets
- `modules/nixos/hardware/` — hardware-related logic

Examples inside `core/`:

- Bluetooth
- PipeWire
- Polkit
- Virt-manager
- Portals
- Greetd
- Niri system integration

Rule of thumb:

- if it configures NixOS options, services, kernel, hardware, or system-level
  packages, it belongs in `modules/nixos/`

### `modules/home-manager/`

This directory contains Home Manager modules used for user environment setup.

Current substructure:

- `modules/home-manager/home.nix` — shared home-level module
- `modules/home-manager/programs/` — per-program Home Manager modules
- `modules/home-manager/suites/` — grouped Home Manager import sets

Examples inside `programs/`:

- `niri`
- `rofi`
- `wezterm`
- `noctalia`
- `yazi`
- `shell`
- `stylix`

Rule of thumb:

- if it configures user programs, dotfiles, XDG files, shell aliases, or home
  packages, it belongs in `modules/home-manager/`

### `patches/`

This directory stores local patches or override files that modify upstream
projects.

In this repository it is currently used for Noctalia QML patching.

Current example:

- `patches/noctalia/LauncherCore.qml`
- `patches/noctalia/Bar.qml`
- `patches/noctalia/MainScreen.qml`

Rule of thumb:

- if a file is effectively a patch or replacement for upstream source, put it in
  `patches/`

### `pkgs/`

This directory stores custom packages and package definitions.

Current example:

- `pkgs/php-cs-fixer/package.nix`

Rule of thumb:

- if you are packaging software rather than configuring it, it belongs in
  `pkgs/`

### `profiles/`

This directory stores high-level role wiring.

Profiles are intended to describe *what kind of machine this is*, instead of
describing the unique details of one machine.

Current examples:

- `profiles/common/` — common role-independent system layer
- `profiles/desktop/` — desktop-oriented role layer

Profiles are a good place for:

- role-based import composition
- future desktop/server/laptop specialization
- keeping host files small

Rule of thumb:

- if it describes a machine role rather than a concrete machine, it belongs in
  `profiles/`

### `vendor/`

This directory stores bundled third-party resources or local plugin trees that
are copied into runtime configuration.

Current example:

- `vendor/noctalia/plugins/*`

Rule of thumb:

- if it is external-style code/resources vendored into the repository, it
  belongs in `vendor/`

## Layering Model

The repository is intended to be read from top to bottom like this:

1. `flake.nix` defines the global entrypoints
2. `lib/` builds host/home wiring
3. `profiles/` describe high-level role composition
4. `hosts/` provide machine-specific details
5. `modules/` implement reusable configuration logic
6. `config/`, `patches/`, and `vendor/` provide raw resources consumed by modules

### `hosts/`

Each host contains machine-specific settings only.

For example, `hosts/kotlin` contains:

- `default.nix` — host-specific system settings
- `hardware-configuration.nix` — generated hardware config
- `meta.nix` — host metadata like role, gpu and username

### `profiles/`

Profiles describe the high-level role of a machine.

- `profiles/common` — shared system-level wiring
- `profiles/desktop` — desktop-oriented wiring layered on top of common

The host imports a profile, then adds machine-specific overrides.

Even if not every profile is currently active in the final wiring, the
directory exists to keep the architecture future-friendly.

### `modules/nixos/`

Contains reusable NixOS modules.

- `core/` — common system features
- `core/suites/` — grouped imports like base/desktop/non-desktop
- `hardware/gpu/` — consolidated GPU options and GPU profile selectors

The NixOS side is responsible for:

- services
- hardware support
- system packages
- networking
- locale
- display/session integration
- low-level OS behavior

### `modules/home-manager/`

Contains reusable Home Manager modules.

- `programs/` — per-program modules
- `suites/` — grouped program sets like `base` and `desktop`
- `home.nix` — shared home-level wiring and packages

The Home Manager side is responsible for:

- user packages
- user dotfiles
- shell aliases and shell behavior
- XDG config files
- program-specific home configuration

### `config/`

Static configuration files that should not live inside module folders.

Examples:

- `config/niri/config.kdl`
- `config/rofi/*.rasi`
- `config/yazi/main.lua`
- `config/noctalia/colors.nix`

This directory intentionally keeps module folders cleaner by moving raw config
content out of the module implementation directories.

### `patches/`

Local patches applied to upstream projects.

Currently used for Noctalia QML patching:

- `patches/noctalia/*.qml`

These files are not regular “settings”; they are effectively maintained source
overrides.

### `vendor/`

Bundled local plugins and third-party resources that are copied into config.

Currently used for Noctalia plugins:

- `vendor/noctalia/plugins/*`

These plugin trees are copied into XDG config locations by modules and are kept
outside the module directory so the module itself stays focused on wiring.

## Build Flow

At a high level:

1. `flake.nix` defines inputs and outputs
2. `lib/mkHost.nix` builds a host from metadata
3. `lib/mkHome.nix` wires Home Manager users and shared HM imports
4. host imports a top-level profile
5. profile imports reusable modules
6. modules consume static files from `config/`, `patches/`, and `vendor/`

More concretely:

- `flake.nix` creates preconfigured package sets
- `lib/mkHost.nix` builds the NixOS host definition
- `lib/mkHome.nix` attaches Home Manager configuration for the user
- `modules/nixos/configuration.nix` becomes the main shared system base
- `modules/home-manager/home.nix` becomes the main shared home base
- individual program modules pull their static inputs from `config/`
- Noctalia patching reads from `patches/noctalia/`
- Noctalia plugin installation reads from `vendor/noctalia/plugins/`

## Active Build Path For `kotlin`

This is the practical path the current host follows during evaluation.

### System side

1. `flake.nix`
2. `lib/mkHost.nix`
3. `modules/nixos/configuration.nix`
4. `modules/nixos/packages.nix`
5. `modules/nixos/core/default.nix`
6. `modules/nixos/core/suites/base.nix`
7. `modules/nixos/core/suites/desktop.nix`
8. `hosts/kotlin/default.nix`
9. `hosts/kotlin/hardware-configuration.nix`
10. `modules/nixos/hardware/gpu/profiles/amd.nix`
11. `modules/nixos/hardware/gpu/default.nix`
12. `modules/nixos/hardware/gpu/amd.nix`

### Home Manager side

1. `flake.nix`
2. `lib/mkHome.nix`
3. `modules/home-manager/home.nix`
4. `modules/home-manager/programs/default.nix`
5. `modules/home-manager/suites/base.nix`
6. `modules/home-manager/suites/desktop.nix`
7. individual program modules such as:
   - `modules/home-manager/programs/noctalia/default.nix`
   - `modules/home-manager/programs/niri/default.nix`
   - `modules/home-manager/programs/rofi/default.nix`
   - `modules/home-manager/programs/yazi/default.nix`
   - `modules/home-manager/programs/shell/default.nix`

### Resource path examples

Examples of where modules pull raw resources from:

- `modules/home-manager/programs/niri/default.nix` -> `config/niri/config.kdl`
- `modules/home-manager/programs/rofi/default.nix` -> `config/rofi/meowrch.rasi`
- `modules/home-manager/programs/yazi/default.nix` -> `config/yazi/main.lua`
- `modules/home-manager/programs/noctalia/default.nix` -> `config/noctalia/colors.nix`
- `modules/home-manager/home.nix` -> `patches/noctalia/*.qml`
- `modules/home-manager/programs/noctalia/default.nix` -> `vendor/noctalia/plugins/*`

This section is intentionally concrete: it shows the actual active path for the
current host, not just the idealized architecture.

## Main Entry Points

- `flake.nix`
- `lib/mkHost.nix`
- `lib/mkHome.nix`
- `profiles/common/default.nix`
- `profiles/desktop/default.nix`
- `hosts/kotlin/default.nix`
- `hosts/kotlin/meta.nix`

If you are new to the repository, start reading in this order:

1. `flake.nix`
2. `lib/mkHost.nix`
3. `lib/mkHome.nix`
4. `modules/nixos/configuration.nix`
5. `modules/home-manager/home.nix`
6. `hosts/kotlin/meta.nix`
7. `hosts/kotlin/default.nix`

## Recommended Reading Order

If you want to understand the repository from scratch, read the files in this
order.

### Step 1 — flake entry

- `flake.nix`

This tells you:

- what inputs are used
- what package sets are constructed
- where host construction starts

### Step 2 — shared builders

- `lib/mkHost.nix`
- `lib/mkHome.nix`
- `lib/theme.nix`

This tells you:

- how a host is assembled
- how Home Manager is wired in
- what shared theme data exists

### Step 3 — active host

- `hosts/kotlin/meta.nix`
- `hosts/kotlin/default.nix`
- `hosts/kotlin/hardware-configuration.nix`

This tells you:

- what machine is being built
- which host-specific settings exist
- which GPU profile is selected

### Step 4 — shared system base

- `modules/nixos/configuration.nix`
- `modules/nixos/packages.nix`
- `modules/nixos/core/default.nix`
- `modules/nixos/core/suites/base.nix`
- `modules/nixos/core/suites/desktop.nix`

This tells you:

- what the shared NixOS base is
- which system features are always enabled
- which ones are desktop-only

### Step 5 — shared home base

- `modules/home-manager/home.nix`
- `modules/home-manager/programs/default.nix`
- `modules/home-manager/suites/base.nix`
- `modules/home-manager/suites/desktop.nix`

This tells you:

- what the shared home setup is
- what base programs are enabled
- what desktop extras are enabled

### Step 6 — individual program modules

Most important first:

- `modules/home-manager/programs/noctalia/default.nix`
- `modules/home-manager/programs/niri/default.nix`
- `modules/home-manager/programs/rofi/default.nix`
- `modules/home-manager/programs/yazi/default.nix`
- `modules/home-manager/programs/shell/default.nix`

This tells you how the user environment is actually wired.

### Step 7 — static resources

- `config/niri/config.kdl`
- `config/rofi/*.rasi`
- `config/yazi/main.lua`
- `config/noctalia/colors.nix`
- `patches/noctalia/*.qml`
- `vendor/noctalia/plugins/*`

This tells you what raw files the modules depend on.

## Host Metadata

Each host can expose metadata through `meta.nix`.

Current example in `hosts/kotlin/meta.nix`:

- `hostName`
- `username`
- `role`
- `gpu`
- `isDesktop`

This keeps machine identity and role selection out of the main flake logic.

That means the flake can stay focused on wiring, while host metadata remains
close to the actual machine definition.

## GPU Configuration

GPU logic is consolidated under:

- `modules/nixos/hardware/gpu/default.nix`
- `modules/nixos/hardware/gpu/amd.nix`
- `modules/nixos/hardware/gpu/intel.nix`
- `modules/nixos/hardware/gpu/nvidia.nix`
- `modules/nixos/hardware/gpu/profiles/*`

Host hardware config imports the selected GPU profile directly.

This avoids splitting GPU logic across unrelated directories.

Current organization:

- `hardware/gpu/*.nix` — actual option modules and implementation
- `hardware/gpu/profiles/*.nix` — selection modules that turn one GPU family on

## Home Manager Suites

Grouped Home Manager imports live in:

- `modules/home-manager/suites/base.nix`
- `modules/home-manager/suites/desktop.nix`

This keeps `programs/default.nix` small and makes it easier to add future suites.

Examples of future suites that would fit naturally:

- `dev.nix`
- `laptop.nix`
- `minimal.nix`

## NixOS Core Suites

Grouped system imports live in:

- `modules/nixos/core/suites/base.nix`
- `modules/nixos/core/suites/desktop.nix`
- `modules/nixos/core/suites/non-desktop.nix`

This avoids long import lists in one aggregator file.

It also makes it easier to split shared system features from role-specific ones.

For example:

- `base` — always-on common system modules
- `desktop` — modules only useful for desktop machines
- `non-desktop` — modules useful for headless/server/laptop-special cases

## File Placement Rules

When adding new files, use these rules.

### Put files in `hosts/` when

- they describe one concrete machine
- they depend on one machine’s hardware
- they should not be shared by default

### Put files in `profiles/` when

- they define a role such as desktop/server/laptop
- they mainly compose other modules
- they are not tied to one physical machine

### Put files in `modules/nixos/` when

- they set NixOS options
- they manage services or hardware support
- they are reusable across machines

### Put files in `modules/home-manager/` when

- they configure user programs
- they create user dotfiles or XDG configs
- they are reusable across users/hosts

### Put files in `config/` when

- they are static config resources
- they are loaded by modules but are not the module logic itself
- they are `.kdl`, `.lua`, `.rasi`, or config-like `.nix` data files

### Put files in `patches/` when

- they replace or patch upstream source files
- they are maintained overrides for an external project

### Put files in `vendor/` when

- they are local plugin trees
- they are bundled external resources
- they are copied into runtime config locations as-is

## Current Important Files

Below is a more concrete map of the important files in the current repository.

### Top-level wiring

- `flake.nix` — flake inputs, outputs, package sets, host registration
- `flake.lock` — locked dependency versions

### Shared builders

- `lib/mkHost.nix` — NixOS host constructor
- `lib/mkHome.nix` — Home Manager shared constructor
- `lib/theme.nix` — shared base16 theme values

### Active host

- `hosts/kotlin/default.nix` — machine-specific settings
- `hosts/kotlin/hardware-configuration.nix` — hardware scan output + GPU profile import
- `hosts/kotlin/meta.nix` — host metadata

### Shared system modules

- `modules/nixos/configuration.nix` — main shared NixOS base
- `modules/nixos/packages.nix` — common system package wiring
- `modules/nixos/core/default.nix` — system suite aggregator

### Shared home modules

- `modules/home-manager/home.nix` — shared HM base, packages, Noctalia patching, common home setup
- `modules/home-manager/programs/default.nix` — HM suite aggregator

### Program modules

- `modules/home-manager/programs/niri/default.nix`
- `modules/home-manager/programs/rofi/default.nix`
- `modules/home-manager/programs/noctalia/default.nix`
- `modules/home-manager/programs/yazi/default.nix`
- `modules/home-manager/programs/shell/default.nix`

### Static resources consumed by modules

- `config/niri/config.kdl`
- `config/rofi/*.rasi`
- `config/yazi/main.lua`
- `config/noctalia/colors.nix`

### Patched resources

- `patches/noctalia/*.qml`

### Vendored runtime plugins

- `vendor/noctalia/plugins/*`

## How The Pieces Relate

Here is the practical dependency direction:

- `flake.nix` depends on `lib/`
- `lib/` depends on `hosts/`, `modules/`, and flake inputs
- `hosts/` depend on `modules/nixos/` and host-specific generated files
- `modules/home-manager/` depend on `config/`, `patches/`, and `vendor/`
- `modules/nixos/` depend mostly on reusable NixOS logic and package sets

This direction is intentional.

Try to avoid the opposite direction, such as:

- putting host-specific logic inside reusable modules
- storing raw config files next to module logic when they can live in `config/`
- mixing vendored plugin trees with module implementation files

## Quick Start

```bash
git clone https://github.com/viitorags/nixdots.git
cd nixdots
sudo nixos-rebuild switch --flake .#kotlin
```

To test without switching:

```bash
sudo nixos-rebuild build --flake .#kotlin
```

## Useful Commands

```bash
sudo nixos-rebuild switch --flake .#kotlin
sudo nixos-rebuild build --flake .#kotlin
nix flake show
```

## How To Extend

### Add a new host

1. Create `hosts/<name>/default.nix`
2. Add `hosts/<name>/hardware-configuration.nix`
3. Add `hosts/<name>/meta.nix`
4. Register it in `flake.nix`

Optional additions:

5. Add `hosts/<name>/home.nix` if the machine needs host-specific HM overrides
6. Import the correct GPU profile from `modules/nixos/hardware/gpu/profiles/`

### Add a new Home Manager program module

1. Create `modules/home-manager/programs/<name>/default.nix`
2. Put static files in `config/<name>/` if needed
3. Add it to the right suite in `modules/home-manager/suites/`

Recommended pattern:

- keep logic in `modules/home-manager/programs/<name>/default.nix`
- keep raw config in `config/<name>/`

### Add a new system module

1. Create the module under `modules/nixos/`
2. Add it to the proper suite
3. Keep host-specific data out of the module when possible

Recommended pattern:

- put reusable feature logic in `modules/nixos/core/` or another appropriate subtree
- compose features via suites instead of growing one giant import list

### Add a local plugin or patched upstream resource

- put reusable static config in `config/`
- put upstream patch files in `patches/`
- put bundled plugins in `vendor/`

Use this split consistently:

- `config/` = plain config content
- `patches/` = maintained upstream source overrides
- `vendor/` = bundled plugin/resource trees

## Notes

- `hosts/common` is currently a lightweight compatibility layer.
- Some relative paths remain intentionally, but the longer ones were centralized through local `let` bindings where that improved readability.
- `profiles/` already documents the intended architecture, even if some active build wiring still goes through the stable shared module path.
- The current structure is optimized for readability, incremental evolution, and easier future multi-host growth.
