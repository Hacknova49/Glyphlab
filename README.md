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

- Start with the included wallpaper or upload, drop, or paste an image; drag across the preview to bend the output. Videos are supported too.
- Open and edit text documents, search within them, view document statistics, and render the text as artwork.
- Explore 12 realtime styles and filter them by category.
- Tune texture density, contrast, saturation, character sets, color palettes, themes, pixel scale, brightness, warp, jitter, glow, and finishing effects.
- Shape the live render with backdrop modes, custom glyphs, blend and opacity controls, shadow/coverage tuning, blur, depth parallax and fog, animated glyph motion, up to four draggable lights, color filters and gradient maps, post-processing effects, and freehand/rectangle/ellipse masks.
- Apply six built-in looks or describe a prompt to choose a local style-and-color recipe.
- Use the Flow workspace at `/flow` to connect source, style, finishing, and output nodes.
- Browse 734 animated ASCII pieces at `/motion`, with category and tag search, 11 character looks, custom glyphs, piece parameters, playback controls, and local PNG, GIF, and WebM export.
- Copy an embed snippet for any selected animation or export it to common wallpaper and social-image sizes.
- Export a PNG at 1×, 2×, or 3×, save a text rendering, or copy it to the clipboard.
- Use `/` to focus the style search and `Escape` to dismiss a dialog.

Prompt looks are local presets; they do not call an AI generation service.

The animated library and its rendering engine use [`ascii-magic-art`](https://github.com/kailashsr38/ascii-magic-art) under the MIT License. GIF encoding uses [`gifenc`](https://github.com/mattdesl/gifenc). See [`public/third-party-notices.txt`](./public/third-party-notices.txt) for license and photo-scene notices. The catalog metadata is generated from the installed library before `npm run dev`, `npm start`, or `npm run build`.
