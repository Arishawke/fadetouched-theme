# Fadetouched for VS Code

A dark teal-green theme with a `#11201e` background.

## Install

1. Download the repository and extract it if needed.
2. Copy the entire [`ports/vscode`](./) folder into your VS Code extensions folder.
3. Rename the copy to `arishawke.fadetouched`.
4. Check that it contains `package.json` and the `themes` folder.
5. Restart VS Code.
6. Run **Preferences: Color Theme** from the Command Palette and select **Fadetouched**.

| System | Default extensions folder |
|---|---|
| Windows | `%USERPROFILE%\.vscode\extensions` |
| macOS and Linux | `~/.vscode/extensions` |

This is the VS Code port of [Fadetouched](https://github.com/Arishawke/fadetouched-theme).
The theme file (`themes/fadetouched-color-theme.json`) is generated from the
project's `palette.json` and is not edited by hand.

## Publishing (maintainer notes)

- Add a 128×128 `icon.png` here and re-add `"icon": "icon.png"` to `package.json`
  before publishing (Marketplace listing image).
- `npx @vscode/vsce package` then `npx @vscode/vsce publish` under the
  `Arishawke` publisher.
