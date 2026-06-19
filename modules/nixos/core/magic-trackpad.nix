{
  pkgs,
  config,
  lib,
  ...
}:
let
  # Apple Magic Trackpad 1 USB vendor/product IDs
  vendor = "05ac";
  product = "030e";
in
{
  # ── fuzz fix ──────────────────────────────────────────────────────────────
  # Kernel reports fuzz=4 for ABS_X/Y and ABS_MT_POSITION_X/Y via uhid,
  # but does not set the corresponding LIBINPUT_FUZZ_* udev properties.
  # Without them, libinput emits warnings and skips fuzz filtering,
  # causing cursor jitter when fingers are still.
  services.udev.extraRules = ''
    # Apple Magic Trackpad 1 — supply missing LIBINPUT_FUZZ_* from kernel fuzz
    ACTION=="add|change", SUBSYSTEM=="input", \
      ATTRS{id/vendor}=="${vendor}", ATTRS{id/product}=="${product}", \
      ENV{LIBINPUT_FUZZ_00}="4", \
      ENV{LIBINPUT_FUZZ_01}="4", \
      ENV{LIBINPUT_FUZZ_35}= "4", \
      ENV{LIBINPUT_FUZZ_36}= "4"

    # Disable middle-button area on Magic Trackpad 1.
    # Without this, pressing near the middle vertical strip emits BTN_MIDDLE
    # instead of BTN_LEFT — confusing for single-physical-button trackpad.
    ACTION=="add|change", SUBSYSTEM=="input", \
      ATTRS{id/vendor}=="${vendor}", ATTRS{id/product}=="${product}", \
      ENV{LIBINPUT_ATTR_MIDDLE_BUTTON_AREA_ENABLED}="0"
  '';

  # ── libinput touchpad settings ───────────────────────────────────────────
  services.libinput = {
    enable = true;

    touchpad = {
      # Core behaviour
      tapping = true;
      tappingButtonMap = "lrm"; # 1-finger=left, 2-finger=right, 3-finger=middle
      naturalScrolling = true;
      accelSpeed = "0.3"; # moderate speed for large trackpad surface

      # Click configuration (Magic Trackpad 1 is one big button)
      clickMethod = "clickfinger"; # 1-finger=left, 2-finger=right
      middleEmulation = false;

      # Scroll
      scrollMethod = "twofinger";

      # Convenience
      disableWhileTyping = true;
    };
  };
}
