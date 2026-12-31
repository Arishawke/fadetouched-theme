# Fadetouched for KDE Plasma 6

## Color scheme only

1. Download [Fadetouched.colors](Fadetouched.colors).
2. Open **System Settings > Colors & Themes > Colors**.
3. Install the scheme from the file.
4. Select **Fadetouched** and apply it.

Your desktop style, window decorations and cursor stay the same.

## Full desktop suite

The full suite still needs testing on CachyOS.

The Fadetouched global theme includes a Plasma style, Aurorae window decorations, wallpaper and a cursor. It uses Breeze Dark icons.

1. Install Kvantum with Qt 6 support.
2. Run the installer from the repository root.

   ```sh
   sh ports/kde-plasma/install.sh
   ```

3. Open **System Settings > Colors & Themes > Global Theme**.
4. Select **Fadetouched** and apply it.
5. Select **Fadetouched** in Kvantum Manager.
6. Enable KWin's **Blur** effect for translucent surfaces.
7. Restart open Qt applications.

The installer writes only to your `XDG_DATA_HOME` and `XDG_CONFIG_HOME` folders.

Plasma 6.6 uses Aurorae v2 by default. If window decorations render incorrectly, try the same SVG package with the legacy `org.kde.kwin.aurorae` engine.
