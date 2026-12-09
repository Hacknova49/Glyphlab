# Glyphlab

Glyphlab is a browser-based image studio for character art, dithering, pixel textures, and print-inspired effects. Image and video previews are processed locally in the browser.

The interface uses Tailwind CSS v4 with Vite, plus custom component styles in `src/App.css`.

## Run locally

```sh
npm install
npm run dev
```

Open the Vite URL shown in the terminal. `npm run build` creates the production site in `dist/`; `npm run preview` serves that build locally.

## Studio features

- Upload or drop in an image or video, or start with the built-in sunset sample.
- Explore 12 realtime styles and filter them by category.
- Tune texture density, contrast, saturation, ink color, scanlines, vignette, and signal drift.
- Apply six built-in looks or describe a prompt to choose a local style-and-color recipe.
- Export a PNG at 1×, 2×, or 3×, or copy a text rendering to the clipboard.
- Use `/` to focus the style search and `Escape` to dismiss a dialog.

Prompt looks are local presets; they do not call an AI generation service.
