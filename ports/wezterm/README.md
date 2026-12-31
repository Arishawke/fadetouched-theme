# Fadetouched for WezTerm

1. Create a `colors` folder beside your WezTerm Lua config.
2. Save [`fadetouched.toml`](fadetouched.toml) there as `Fadetouched.toml`.
3. Set `config.color_scheme = "Fadetouched"` before `return config`.
4. Save the config.

If your config returns a table directly, add `color_scheme = "Fadetouched",` inside it.

Check `config.colors` for overrides if some colors stay the same.
