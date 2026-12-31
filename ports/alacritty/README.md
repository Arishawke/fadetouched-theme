# Fadetouched for Alacritty

1. Save [`fadetouched.toml`](fadetouched.toml) beside `alacritty.toml`.
2. Add the import below to `alacritty.toml`.
3. Open a new window.

```toml
[general]
import = ["fadetouched.toml"]
```

Reuse any existing `[general]` section or import list. Local color settings override imported colors.
