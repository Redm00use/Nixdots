{
  ...
}:
let
  catppuccinMochaThemeId = "bkkmolkhemgaeaeggcmfbghljjjoofoh";
  stylusExtensionId = "clngdbkpkpeebahjckkjfobafhncgmne";
  chromeWebStoreUpdateUrl = "https://clients2.google.com/service/update2/crx";
in
{
  environment.etc."opt/chrome/policies/managed/10-catppuccin-mocha.json".text = builtins.toJSON {
    ExtensionSettings = {
      "*" = {
        installation_mode = "allowed";
      };
      "${catppuccinMochaThemeId}" = {
        installation_mode = "normal_installed";
        update_url = chromeWebStoreUpdateUrl;
      };
      "${stylusExtensionId}" = {
        installation_mode = "normal_installed";
        update_url = chromeWebStoreUpdateUrl;
      };
    };
  };
}
