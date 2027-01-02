# Fadetouched for SillyTavern

Based on the lovely [Moonlit Echoes](https://github.com/RivelleDays/SillyTavern-MoonlitEchoesTheme) by Rivelle.

![Duet and Veil with Pei Heng and Inês de Moura, Presets, and Characters](duet.png)

## Install

1. In SillyTavern, open **Extensions > Install Extension**.
2. Paste `https://github.com/Arishawke/fadetouched-theme` into the URL field.
3. Enter `sillytavern` in **Branch or tag name**. Install the extension and reload SillyTavern.
4. Open [Fadetouched.json](Fadetouched.json) and choose **Download raw file**.
5. Under **User Settings > UI Theme**, import the JSON file and select **Fadetouched**.

If you installed from the SillyTavern branch before 0.3.56, update Fadetouched once in **Manage Extensions** and reload. Future updates are eligible for automatic installation when SillyTavern updates. The theme JSON is imported separately.

Leave Custom CSS on. If you have Moonlit Echoes installed, disable it in **Manage Extensions**.

If you don't see a branch field, [download the extension ZIP](https://github.com/Arishawke/fadetouched-theme/archive/refs/heads/sillytavern.zip). Extract it, copy the folder containing `manifest.json` into `data/<your user>/extensions/`, and reload SillyTavern. Then follow steps 4 and 5.

If you installed Fadetouched manually, move the old copy out of the extensions folder before switching to the link.

## Layouts

Under **Extensions > Fadetouched**, expand **Layout** to preview message layouts and choose a composer. Use **Glass** to adjust opacity and blur, and use **Interface** to choose views for individual panels. Search across all three sections or star settings to find them under **Favorites**. The defaults are Haze and Veil. Message opacity starts at 85%, and side panels start at 80%. Your saved settings stay the same. The theme follows the reduced motion setting in SillyTavern and on your device.

- **Message layout** lets you choose Haze, Whisper, Duet, Nightfall, or Dusk.
- **Composer** lets you choose Veil for a compact text box, Echo for your persona portrait, or Letter for a larger draft with formatting and a word count.

The first screenshot shows Duet with Veil. To match it, set chat message opacity to 85%, side panel opacity to 70%, center menu opacity to 85%, glass blur to 10px, and wallpaper blur to 2px.

### Haze with Veil

![Haze with the Veil composer](haze.png)

### Welcome

![Bookmark view with a featured chat and recent conversations](welcome.png)

### Lorebook

![Desk with the entry list beside the selected entry](desk.png)

### User Settings

![Index with the Appearance settings open](index.png)

The previews use sample conversations and the [Dusk Pines wallpaper](../../assets/wallpapers/Fadetouched%20Dusk%20Pines%201440p.png). **No Blur Effect** keeps your slider settings.

## Development

Edit [Fadetouched/](Fadetouched/) on `main`. After the checks pass, GitHub syncs changes in that folder to the [sillytavern branch](https://github.com/Arishawke/fadetouched-theme/tree/sillytavern). Keep the Custom CSS marker in the theme JSON. To run the [browser checks](tests/browser.html), serve this folder over local HTTP.

## License

[AGPL-3.0](Fadetouched/LICENSE). The styles in `characters.css`, `chat.css`, `controls.css`, and `panels.css` adapt [Moonlit Echoes 3.1.1](https://github.com/RivelleDays/SillyTavern-MoonlitEchoesTheme/tree/5336f368a41871275317c60a5bc9a806d59f4000).
