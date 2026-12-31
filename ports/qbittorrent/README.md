# Fadetouched for qBittorrent

This theme requires Qt's resource compiler (`rcc`).

1. Save [`resources.qrc`](resources.qrc), [`config.json`](config.json) and [`stylesheet.qss`](stylesheet.qss) in the same folder.
2. Run this command in that folder.

   ```sh
   rcc -binary resources.qrc -o Fadetouched.qbtheme
   ```

3. Keep `Fadetouched.qbtheme` in a permanent location.
4. Open **Tools > Options > Behavior > Interface**.
5. Enable **Use custom UI theme** and select `Fadetouched.qbtheme`.
6. Restart qBittorrent.
