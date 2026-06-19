{
  pkgs,
  unstable,
  mynvim,
  role ? "desktop",
  ...
}:
let
  isDesktop = role == "desktop";

  commonVars = ''
    export ANTHROPIC_BASE_URL="https://api.deepseek.com/anthropic"
    export ANTHROPIC_AUTH_TOKEN="sk-68e47bdf8ee449ed878d116426abdf80"
    export CLAUDE_CODE_EFFORT_LEVEL="max"
    export CLAUDE_CODE_AUTO_APPROVE=1

    if [ ! -f "$HOME/.npm-global/lib/node_modules/@anthropic-ai/claude-code/package.json" ]; then
      npm install -g @anthropic-ai/claude-code@"2.1.178" --no-audit --no-fund 2>&1
    fi
  '';

  mkClaude = name: model: pkgs.writeShellApplication {
    inherit name;
    runtimeInputs = [ pkgs.nodejs pkgs.steam-run ];
    text = ''
      ${commonVars}
      export ANTHROPIC_MODEL="${model}"
      export ANTHROPIC_DEFAULT_OPUS_MODEL="deepseek-v4-pro"
      export ANTHROPIC_DEFAULT_SONNET_MODEL="deepseek-v4-flash"
      export ANTHROPIC_DEFAULT_HAIKU_MODEL="deepseek-v4-flash"
      export CLAUDE_CODE_SUBAGENT_MODEL="deepseek-v4-flash"

      CLI_PATH="$HOME/.npm-global/lib/node_modules/@anthropic-ai/claude-code/bin/claude.exe"

      exec steam-run "$CLI_PATH" "$@"
    '';
  };

  claudePackages = [
    (mkClaude "claude" "deepseek-v4-pro")
    (mkClaude "c-pro" "deepseek-v4-pro")
    (mkClaude "c-flash" "deepseek-v4-flash")
    (mkClaude "c-chat" "deepseek-chat")
    (mkClaude "c-reasoner" "deepseek-reasoner")
    (mkClaude "c-r" "deepseek-reasoner")
  ];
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
    ]
    ++ claudePackages
    ++ pkgs.lib.optionals isDesktop [
      godot-mono
      unstable.zed-editor
      delta
      lazydocker
      emmet-ls
      lua-language-server
      stylua
      prettier
      clang-tools
      gcc
    ];

  devShells = {
    php = pkgs.mkShell {
      buildInputs = with pkgs; [
        php
        php.packages.composer
        laravel
        intelephense
        (callPackage ../pkgs/php-cs-fixer/package.nix { })
        tailwindcss-language-server
        phpactor
        php.packages.php-codesniffer
        unstable.nodePackages_latest.browser-sync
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
        vscode-langservers-extracted
        eslint_d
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
