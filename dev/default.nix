{
  pkgs,
  unstable,
  mynvim,
  role ? "desktop",
  ...
}:
let
  isDesktop = role == "desktop";
in
{
  extraPackages =
    with pkgs;
    [
      mynvim.packages.${stdenv.hostPlatform.system}.nvim
      gh
      fd
      jq
      ripgrep
      nodejs
      shellcheck
      nixd
      nil
      bash-language-server
      nixfmt-rfc-style
      gnumake
      shfmt
      lazygit
      (pkgs.writeShellApplication {
        name = "deepseek-code";
        runtimeInputs = [ pkgs.nodejs ];
        text = ''
          exec node /home/kotlin/nixdots/dev/deepseek-code/src/index.js "$@"
        '';
      })
    ]
    ++ pkgs.lib.optionals isDesktop [
      godot-mono
      unstable.zed-editor
      delta
      lazydocker
      emmet-ls
      lua-language-server
      stylua
      nodePackages.prettier
      clang-tools
      gcc
    ];

  devShells = {
    php = pkgs.mkShell {
      buildInputs = with pkgs; [
        php
        php.packages.composer
        laravel
        nodePackages.intelephense
        (callPackage ../pkgs/php-cs-fixer/package.nix { })
        tailwindcss-language-server
        phpactor
        php.packages.php-codesniffer
        nodePackages.browser-sync
      ];
    };

    go = pkgs.mkShell {
      buildInputs = with pkgs; [
        go
        unstable.gopls
        libwebp
      ];
    };

    rust = pkgs.mkShell {
      buildInputs = with pkgs; [
        cargo
        rustc
        rust-analyzer
        clippy
        rustfmt
        pkg-config
        openssl
      ];
    };

    node = pkgs.mkShell {
      buildInputs = with pkgs; [
        nodejs
        bun
        vtsls
        nodePackages.vscode-langservers-extracted
        nodePackages.eslint_d
        unstable.vue-language-server
        tailwindcss-language-server
      ];
    };

    python = pkgs.mkShell {
      buildInputs = with pkgs; [
        python313
        black
        pyright
        python313Packages.tkinter
      ];
    };

    java = pkgs.mkShell {
      buildInputs = with pkgs; [
        openjdk21
        jdt-language-server
        maven
      ];
    };

    csharp = pkgs.mkShell {
      buildInputs = with pkgs; [
        roslyn-ls
        dotnet-sdk_8
        dotnet-aspnetcore_8
        netcoredbg
      ];
    };

    C = pkgs.mkShell {
      nativeBuildInputs = with pkgs; [
        stdenv.cc
        clang-tools
        cmake
        pkg-config
        gnumake
      ];

      buildInputs = with pkgs; [
        glibc.dev
        readline
        editline
      ];

      shellHook = ''
        export C_INCLUDE_PATH="${pkgs.glibc.dev}/include:$C_INCLUDE_PATH"
        export CPLUS_INCLUDE_PATH="${pkgs.glibc.dev}/include:$CPLUS_INCLUDE_PATH"
      '';
    };

    flutter = pkgs.mkShell {
      buildInputs = with pkgs; [
        flutter
        android-tools
        jdk21
      ];
    };

    qml = pkgs.mkShell {
      buildInputs = with pkgs; [
        quickshell
        alejandra
        statix
        deadnix
        shfmt
        shellcheck
        jsonfmt
        lefthook
        kdePackages.qtdeclarative
      ];
    };
  };
}
