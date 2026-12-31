# Fadetouched for the web

1. Save [`fadetouched.css`](fadetouched.css) beside your HTML file.
2. Link it before your own stylesheet.

```html
<link rel="stylesheet" href="fadetouched.css">
```

Use the properties from `:root` in your stylesheet.

```css
body {
  background: var(--ft-bg);
  color: var(--ft-text);
}

a {
  color: var(--ft-accent);
}
```
