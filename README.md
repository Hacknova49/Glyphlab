# Glyphlab

Glyphlab is a browser-based image stage and node graph for character art, dithering, pixel textures, and print-inspired effects. Image and video previews are processed locally in the browser.

The interface uses Tailwind CSS v4 with Vite, plus custom component styles in `src/app/App.css`.

## Run locally

```sh
npm install
npm run dev
```

Open the Vite URL shown in the terminal. `npm run build` creates the production site in `dist/`; `npm run preview` serves that build locally.

## Deploy to Cloudflare Workers

The Git-connected Workers Builds setup deploys this Vite SPA as a Worker with static assets. Configure:

- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Node.js version:** `22`
- **Build environment variable:** `GLYPHLAB_CLOUDFLARE_STATIC_ASSETS=1`

`wrangler.jsonc` serves `dist/` and falls back to `index.html` for client-side routes. The `workers_dev` endpoint is enabled so the site is reachable at its `workers.dev` URL. Cloudflare Workers limits each static asset to 25 MiB; the build checks this when `GLYPHLAB_CLOUDFLARE_STATIC_ASSETS=1` is set.

The oversized videos have been removed from the project. **An R2 bucket is not required** unless you later want to host larger videos without compressing them.

For deployment under a project subpath, set `GLYPHLAB_BASE_PATH` to the path segment (for example, `Glyphlab`) before building.

Run `npm run typecheck` to validate the TypeScript application graph.

## Project structure

- `src/app/` — application routes and global app styles.
- `src/components/` — shared UI components used by the app.
- `src/studio/` — Stage workspace, state, catalog, rendering, and controls.
- `src/flow/` — Graph workspace implementation.
- `public/assets/aistudio/` — local image library assets and thumbnails.
- `scripts/` — build-time asset generation.

## Stage features

- Start with the included wallpaper or upload, drop, or paste an image; drag across the preview to bend the output. Videos are supported too.
- Open and edit text documents, search within them, view document statistics, and render the text as artwork.
- Explore the style catalog and filter it by category.
- Tune texture density, contrast, saturation, character sets, color palettes, themes, pixel scale, brightness, warp, jitter, glow, and finishing effects.
- Shape the live render with backdrop modes, custom glyphs, blend and opacity controls, shadow/coverage tuning, blur, depth parallax and fog, animated glyph motion, up to four draggable lights, color filters and gradient maps, post-processing effects, and freehand/rectangle/ellipse masks.
- **Retroman** dithering styles (Retro Bayer, Retro Floyd–Steinberg, Retro Atkinson, Retro Clustered Dot) with a multi-tone **Level** slider, scale, brightness/contrast and a two-colour ramp. Find them under Print & Paper.
- **Image Track** blob-tracking HUD (Glitch & Signal): brightness-range detection, region count/size filter, box shapes and fill styles, straight/curved/snake/lightning links, dashed lines, center hub, coordinate/random/count labels and separate colours. Works on images and video, in both Stage and Graph.
- Apply six built-in looks or describe a prompt to choose a local style-and-color recipe.
- Use the Graph workspace at `/graph` to connect source, style, finishing, and output nodes. Its typed multi-socket graph (`image`, `mask`, `source`) uses producer/processor/consumer roles, reconciles node execution lifecycles as topology changes, supports fan-out and multiple incoming branches composited in vertical canvas order, and pulls only the nodes needed by an output. See [GRAPH_RULES.md](./GRAPH_RULES.md) for the complete Graph ruleset and compositing guide.
- Export a PNG at 1×, 2×, or 3×, save a text rendering, or copy it to the clipboard.
- Use `/` to focus the style search and `Escape` to dismiss a dialog.

Prompt looks are local presets; they do not call an AI generation service.

GIF encoding uses [`gifenc`](https://github.com/mattdesl/gifenc).
