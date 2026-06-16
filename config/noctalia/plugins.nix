{
  # Plugins are managed declaratively via Home Manager.
  # Keep the official source present but disabled: Noctalia injects it back
  # automatically when the source list is empty.
  sources = [
    {
      enabled = false;
      name = "Noctalia Plugins";
      url = "https://github.com/noctalia-dev/noctalia-plugins";
    }
  ];
  states = {
    calibre-provider = {
      enabled = true;
      sourceUrl = "https://github.com/noctalia-dev/noctalia-plugins";
    };
    mpris-lyric = {
      enabled = true;
      sourceUrl = "https://github.com/noctalia-dev/noctalia-plugins";
    };
    niri-overview-launcher = {
      enabled = true;
      sourceUrl = "https://github.com/noctalia-dev/noctalia-plugins";
    };
    screen-recorder = {
      enabled = true;
      sourceUrl = "https://github.com/noctalia-dev/noctalia-plugins";
    };
    workspace-overview = {
      enabled = true;
      sourceUrl = "https://github.com/noctalia-dev/noctalia-plugins";
    };
  };
  version = 2;
}
