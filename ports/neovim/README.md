# Fadetouched for Neovim

1. Run `:echo stdpath('config')` to find your config folder.
2. Create a `colors` folder there.
3. Save [`colors/fadetouched.lua`](colors/fadetouched.lua) inside it as `fadetouched.lua`.
4. Run `:colorscheme fadetouched` to preview the theme.

Add these lines to `init.lua` after any plugins that set a colorscheme.

```lua
vim.opt.termguicolors = true
vim.cmd.colorscheme("fadetouched")
```
