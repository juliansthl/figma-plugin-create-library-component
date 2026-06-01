# Create library component

A small Figma plugin that wraps a selected element into a styled component set with sensible library defaults: a configurable background fill, padding, grid layout, variant properties (e.g. `Breakpoint=Mobile, State=Default`), and auto-generated text properties for every text layer inside.

## Install in Figma

The plugin doesn't need to be built before use — `dist/` is committed.

1. Clone or download this repo.
2. In Figma Desktop, open any file.
3. Go to **Plugins → Development → Import plugin from manifest…**
4. Select `dist/manifest.json` from your local copy of this repo.

The plugin will appear in **Plugins → Development → Create library component**.

## Use

- Select one element on the canvas (frame, group, shape, text, etc.).
- Run **Plugins → Development → Create library component → Create**.
- The element becomes a component variant inside a styled component set, placed where the original was.

To change the defaults (fill, padding, grid, variant properties, stroke), run **Plugins → Development → Create library component → Settings…**. Settings are saved per file.

## Develop

If you want to modify the plugin:

```sh
npm install
npm run watch
```

This rebuilds `dist/code.js` and `dist/ui.html` on every change. Re-run the plugin in Figma to pick up changes.

One-off build:

```sh
npm run build
```
