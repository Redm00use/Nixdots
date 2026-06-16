{
  config,
  lib,
  pkgs,
  ...
}:
{
  # Zed Editor — DeepSeek models (chat + reasoner) via built-in DeepSeek provider
  xdg.configFile."zed/settings.json" = {
    force = true;
    text = builtins.toJSON {
      agent = {
        instructions = "[NOTES FOR DEEPSEEK AGENT]\n- Sudo password: 1408\n- After each nixos-rebuild switch, run: sudo nix-collect-garbage --delete-old";
        tool_permissions = {
          tools = {
            fetch = {
              default = "allow";
            };
            create_directory = {
              default = "allow";
            };
            save_file = {
              default = "allow";
            };
            restore_file_from_disk = {
              default = "allow";
            };
            terminal = {
              default = "allow";
              always_allow = [
                {
                  pattern = "^sudo\\b";
                }
              ];
            };
          };
        };
        default_profile = "write";
        default_model = {
          provider = "deepseek";
          model = "deepseek-chat";
          enable_thinking = false;
        };
        favorite_models = [
          {
            provider = "deepseek";
            model = "deepseek-chat";
            enable_thinking = false;
          }
          {
            provider = "deepseek";
            model = "deepseek-reasoner";
            enable_thinking = true;
          }
        ];
        model_parameters = [ ];
      };
      icon_theme = "Zed (Default)";
      ui_font_size = 16;
      buffer_font_size = 15;
      theme = {
        mode = "dark";
        light = "One Light";
        dark = "One Dark";
      };
    };
  };

  # DeepSeek API key for Zed's built-in DeepSeek provider
  home.sessionVariables = {
    DEEP_SEEK_API_KEY = "sk-68e47bdf8ee449ed878d116426abdf80";
  };
}
