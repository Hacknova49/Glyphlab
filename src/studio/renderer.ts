import {
  ALL_CHARACTER_SETS,
  DITHER_PALETTE_COLORS,
  getStyleById,
  LIBRARY_ITEMS,
  PHOTO_FILTERS,
  RETRO_TRACK_DEFAULTS,
} from "./catalog";
import { renderImageTrackEngine, renderRetromanEngine } from "./retrotrack";
import { renderAndExportVideo } from "./videoExport";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import type {
  ColorBlendMode,
  ExportFormat,
  FlowEffectNodeData,
  LibraryItem,
  PostFXId,
  StudioState,
  TextOverlayLayer,
} from "./types";

const BAYER_2 = [
  [0, 2],
  [3, 1],
];

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const BAYER_8 = Array.from({ length: 8 }, (_, y) =>
  Array.from({ length: 8 }, (_, x) => {
    const b4 = BAYER_4[y % 4][x % 4];
    const b2 = BAYER_2[Math.floor(y / 4)][Math.floor(x / 4)];
    return b4 * 4 + b2;
  })
);

const COLOR_BLEND_TO_CANVAS: Record<ColorBlendMode, GlobalCompositeOperation> = {
  Multiply: "multiply",
  Overlay: "overlay",
  Screen: "screen",
  Color: "color",
  Hue: "hue",
  Saturation: "saturation",
  Luminosity: "luminosity",
  "Soft Light": "soft-light",
  "Hard Light": "hard-light",
  "Color Burn": "color-burn",
  "Color Dodge": "color-dodge",
};

const GRADIENT_MAP_STOPS: Record<string, [number, number, number][]> = {
  Mono: [[10, 10, 12], [128, 128, 134], [248, 248, 250]],
  Fire: [[18, 6, 8], [188, 28, 18], [255, 136, 20], [255, 242, 150]],
  Ice: [[8, 16, 38], [24, 106, 178], [130, 224, 248], [245, 252, 255]],
  Sepia: [[28, 18, 10], [116, 80, 48], [202, 165, 118], [248, 236, 210]],
  Viridis: [[68, 1, 84], [49, 104, 142], [53, 183, 121], [253, 231, 37]],
  Magma: [[0, 0, 4], [114, 31, 129], [241, 96, 93], [252, 253, 191]],
  Sunset: [[28, 14, 58], [176, 40, 112], [244, 114, 72], [255, 224, 138]],
};

const COLOR_PRESET_CSS: Record<string, string> = {
  None: "",
  "B&W": "grayscale(1) contrast(1.08)",
  Sepia: "sepia(0.92)",
  Warm: "sepia(0.32) saturate(1.32) brightness(1.03)",
  Cool: "hue-rotate(185deg) saturate(0.88)",
  Vintage: "sepia(0.34) contrast(0.9) brightness(1.04) saturate(0.8)",
  Fade: "contrast(0.82) brightness(1.1) saturate(0.72)",
  Cyber: "hue-rotate(250deg) saturate(1.55) contrast(1.14)",
};

const imageElementCache = new Map<string, HTMLImageElement>();
const imageLoadCallbacks = new Map<string, Set<() => void>>();
const imageLoadErrorCallbacks = new Map<string, Set<() => void>>();

function getLoadingCanvas(item: LibraryItem): HTMLCanvasElement {
  const w = 640;
  const h = Math.max(1, Math.round((item.height / Math.max(1, item.width)) * w));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = item.palette[0] ?? "#0a0a0a";
    ctx.fillRect(0, 0, w, h);
  }
  return c;
}

export function loadLibrarySource(
  item: LibraryItem,
  onLoad?: () => void,
  onError?: () => void
): HTMLImageElement | HTMLCanvasElement {
  if (item.url) {
    let img = imageElementCache.get(item.url);
    if (!img) {
      img = new Image();
      img.crossOrigin = "anonymous";
      const url = item.url;
      img.onload = () => {
        const cbs = imageLoadCallbacks.get(url);
        if (cbs) {
          cbs.forEach((cb) => cb());
          cbs.clear();
        }
      };
      img.onerror = () => {
        const cbs = imageLoadErrorCallbacks.get(url);
        if (cbs) {
          cbs.forEach((cb) => cb());
          cbs.clear();
        }
      };
      img.src = url;
      imageElementCache.set(url, img);
    }
    if (img.complete) {
      if (img.naturalWidth > 0) return img;
      onError?.();
    }
    if (onLoad) {
      let cbs = imageLoadCallbacks.get(item.url);
      if (!cbs) {
        cbs = new Set();
        imageLoadCallbacks.set(item.url, cbs);
      }
      cbs.add(onLoad);
    }
    if (onError) {
      let cbs = imageLoadErrorCallbacks.get(item.url);
      if (!cbs) {
        cbs = new Set();
        imageLoadErrorCallbacks.set(item.url, cbs);
      }
      cbs.add(onError);
    }
  }
  return getLoadingCanvas(item);
}

export function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  targetW: number,
  targetH: number
) {
  const srcW = "videoWidth" in source ? source.videoWidth : "naturalWidth" in source ? source.naturalWidth : source.width;
  const srcH = "videoHeight" in source ? source.videoHeight : "naturalHeight" in source ? source.naturalHeight : source.height;
  const sw = Math.max(1, srcW);
  const sh = Math.max(1, srcH);
  const targetRatio = targetW / Math.max(1, targetH);
  const srcRatio = sw / sh;
  let sx = 0;
  let sy = 0;
  let cw = sw;
  let ch = sh;
  if (srcRatio > targetRatio) {
    cw = sh * targetRatio;
    sx = (sw - cw) / 2;
  } else if (srcRatio < targetRatio) {
    ch = sw / targetRatio;
    sy = (sh - ch) / 2;
  }
  ctx.drawImage(source, sx, sy, cw, ch, 0, 0, targetW, targetH);
}

export function drawContainImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  targetW: number,
  targetH: number
) {
  const srcW = "videoWidth" in source ? source.videoWidth : "naturalWidth" in source ? source.naturalWidth : source.width;
  const srcH = "videoHeight" in source ? source.videoHeight : "naturalHeight" in source ? source.naturalHeight : source.height;
  if (srcW <= 0 || srcH <= 0 || targetW <= 0 || targetH <= 0) return;

  const scale = Math.min(targetW / srcW, targetH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  ctx.drawImage(source, 0, 0, srcW, srcH, (targetW - drawW) / 2, (targetH - drawH) / 2, drawW, drawH);
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return [r, g, b];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function applyInteractiveLights(
  source: HTMLCanvasElement,
  state: StudioState,
  width: number,
  height: number
): HTMLCanvasElement {
  if (!state.lightsEnabled || state.lights.length === 0) return source;

  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  const maxRadius = Math.max(width, height);

  for (let i = 0; i < data.length; i += 4) {
    const px = (i / 4) % width;
    const py = Math.floor(i / 4 / width);
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    for (const light of state.lights) {
      const dx = px - light.x * width;
      const dy = py - light.y * height;
      const radius = Math.max(20, (light.radius / 100) * maxRadius * 0.75);
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance >= radius) continue;

      const falloff = 1 - distance / radius;
      const amount = falloff * falloff * (light.intensity / 100);
      const [lr, lg, lb] = hexToRgb(light.color || "#fff4d2");
      r += (lr - r) * amount * 0.78;
      g += (lg - g) * amount * 0.78;
      b += (lb - b) * amount * 0.78;
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

function sampleGradientMap(name: string, t: number): [number, number, number] {
  const stops = GRADIENT_MAP_STOPS[name];
  if (!stops || stops.length < 2) return [Math.round(t * 255), Math.round(t * 255), Math.round(t * 255)];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * frac),
    Math.round(a[1] + (b[1] - a[1]) * frac),
    Math.round(a[2] + (b[2] - a[2]) * frac),
  ];
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function applyLightcraftEditorAdjustments(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: StudioState
) {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const exposure = Math.pow(2, state.exposure);
  const highlights = state.highlights / 100;
  const shadows = state.shadows / 100;
  const whites = state.whites / 100;
  const blacks = state.blacks / 100;
  const texture = state.texture / 100;
  const clarity = state.clarity / 100;
  const dehaze = state.dehaze / 100;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * exposure;
    let g = d[i + 1] * exposure;
    let b = d[i + 2] * exposure;

    let luma = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
    const highlightMask = smoothstep(0.55, 1, luma);
    const shadowMask = 1 - smoothstep(0, 0.45, luma);
    const whiteMask = smoothstep(0.75, 1, luma);
    const blackMask = 1 - smoothstep(0, 0.25, luma);
    const tonalShift =
      highlights * highlightMask * -38 +
      shadows * shadowMask * 42 +
      whites * whiteMask * 34 +
      blacks * blackMask * -34;

    r += tonalShift;
    g += tonalShift;
    b += tonalShift;

    if (clarity !== 0) {
      const midtone = 1 - Math.min(1, Math.abs(luma - 0.5) * 2);
      const avg = (r + g + b) / 3;
      const clarityAmount = clarity * midtone * 0.28;
      r += (r - avg) * clarityAmount;
      g += (g - avg) * clarityAmount;
      b += (b - avg) * clarityAmount;
    }

    if (texture !== 0) {
      const px = (i / 4) % width;
      const py = Math.floor(i / 4 / width);
      let neighborCount = 0;
      let neighborAvg = 0;
      const addNeighbor = (nx: number, ny: number) => {
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) return;
        const ni = (ny * width + nx) * 4;
        neighborAvg += (d[ni] + d[ni + 1] + d[ni + 2]) / 3;
        neighborCount++;
      };
      addNeighbor(px - 1, py);
      addNeighbor(px + 1, py);
      addNeighbor(px, py - 1);
      addNeighbor(px, py + 1);
      if (neighborCount > 0) {
        const detail = (r + g + b) / 3 - neighborAvg / neighborCount;
        r += detail * texture * 0.24;
        g += detail * texture * 0.24;
        b += detail * texture * 0.24;
      }
    }

    if (dehaze !== 0) {
      const avg = (r + g + b) / 3;
      const hazeAmount = dehaze * 0.34;
      r = 128 + (r - 128) * (1 + hazeAmount);
      g = 128 + (g - 128) * (1 + hazeAmount);
      b = 128 + (b - 128) * (1 + hazeAmount);
      const saturationBoost = 1 + dehaze * 0.22;
      r = avg + (r - avg) * saturationBoost;
      g = avg + (g - avg) * saturationBoost;
      b = avg + (b - avg) * saturationBoost;
    }

    if (state.blackAndWhite) {
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      let hue = 0;
      if (delta > 0) {
        if (max === r) hue = ((g - b) / delta) * 60;
        else if (max === g) hue = (2 + (b - r) / delta) * 60;
        else hue = (4 + (r - g) / delta) * 60;
        if (hue < 0) hue += 360;
      }
      const band = Math.round(hue / 45) % 8;
      const saturation = delta / Math.max(1, max);
      luma = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
      luma += (state.bwMix[band] / 100) * saturation * 0.65;
      const mono = clampByte(luma * 255);
      r = mono;
      g = mono;
      b = mono;
    }

    d[i] = clampByte(r);
    d[i + 1] = clampByte(g);
    d[i + 2] = clampByte(b);
  }

  ctx.putImageData(img, 0, 0);
}

function nearestPaletteColor(r: number, g: number, b: number, palette: [number, number, number][]): [number, number, number] {
  let best = palette[0];
  let minD = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i];
    const dr = p[0] - r;
    const dg = p[1] - g;
    const db = p[2] - b;
    const d = dr * dr + dg * dg + db * db;
    if (d < minD) {
      minD = d;
      best = p;
    }
  }
  return best;
}

export function prepareCroppedColorSource(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  state: StudioState,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  const srcW = "videoWidth" in source ? source.videoWidth : "naturalWidth" in source ? source.naturalWidth : source.width;
  const srcH = "videoHeight" in source ? source.videoHeight : "naturalHeight" in source ? source.naturalHeight : source.height;
  const sw = Math.max(1, srcW);
  const sh = Math.max(1, srcH);

  const sx = Math.max(0, Math.min(0.95, state.crop.x)) * sw;
  const sy = Math.max(0, Math.min(0.95, state.crop.y)) * sh;
  const cw = Math.max(8, Math.min(sw - sx, state.crop.w * sw));
  const ch = Math.max(8, Math.min(sh - sy, state.crop.h * sh));

  const out = document.createElement("canvas");
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;

  const pf = PHOTO_FILTERS.find((f) => f.name === state.photoFilter);
  const filterChain = [
    COLOR_PRESET_CSS[state.colorPreset] ?? "",
    pf?.css ?? "",
    state.saturation !== 100 ? `saturate(${state.saturation}%)` : "",
    state.hue !== 0 ? `hue-rotate(${state.hue}deg)` : "",
    state.grayscale > 0 ? `grayscale(${state.grayscale}%)` : "",
    state.invertImage ? "invert(1)" : "",
  ]
    .filter(Boolean)
    .join(" ");

  ctx.save();
  ctx.filter = filterChain || "none";
  const rot = (((state.crop.rotation + state.crop.straighten) % 360) + 360) % 360;
  ctx.translate(targetW / 2, targetH / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.scale(state.crop.flipX ? -1 : 1, state.crop.flipY ? -1 : 1);
  const quarterTurn = state.crop.rotation === 90 || state.crop.rotation === 270;
  const dw = quarterTurn ? targetH : targetW;
  const dh = quarterTurn ? targetW : targetH;
  ctx.drawImage(source, sx, sy, cw, ch, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  if (pf?.tint) {
    ctx.save();
    ctx.globalCompositeOperation = "color";
    ctx.fillStyle = `rgba(${pf.tint[0]}, ${pf.tint[1]}, ${pf.tint[2]}, ${pf.tint[3]})`;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.restore();
  }

  if (state.tintOpacity > 0) {
    ctx.save();
    ctx.globalCompositeOperation = COLOR_BLEND_TO_CANVAS[state.colorBlend] ?? "multiply";
    ctx.globalAlpha = state.tintOpacity / 100;
    ctx.fillStyle = state.tint;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.restore();
  }

  applyLightcraftEditorAdjustments(ctx, targetW, targetH, state);

  if (state.vibrance !== 0 || state.gradientMap !== "None") {
    const img = ctx.getImageData(0, 0, targetW, targetH);
    const d = img.data;
    const vib = state.vibrance / 100;
    const useGrad = state.gradientMap !== "None";
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];
      if (vib !== 0) {
        const max = Math.max(r, g, b);
        const avg = (r + g + b) / 3;
        const amt = ((Math.abs(max - avg) * 2) / 255) * vib;
        r = clampByte(r + (r - avg) * -amt * 0.5 + (r - avg) * vib * 0.7);
        g = clampByte(g + (g - avg) * -amt * 0.5 + (g - avg) * vib * 0.7);
        b = clampByte(b + (b - avg) * -amt * 0.5 + (b - avg) * vib * 0.7);
      }
      if (useGrad) {
        const luma = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
        const [gr, gg, gb] = sampleGradientMap(state.gradientMap, luma);
        r = gr;
        g = gg;
        b = gb;
      }
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
    ctx.putImageData(img, 0, 0);
  }

  return out;
}

function getAnimatedCellOffsets(
  x: number,
  y: number,
  cols: number,
  rows: number,
  luma: number,
  state: StudioState,
  timeMs: number
): { dx: number; dy: number; lumaBoost: number; jitterSeed: number } {
  let dx = 0;
  let dy = 0;
  let lumaBoost = 0;
  const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;

  if (state.depthEnabled) {
    const t = timeMs * 0.0012;
    dx += Math.sin(t + y * 0.04) * (state.depthParallax / 100) * (1 - luma) * 8;
  }

  if (!state.animationEnabled) {
    return { dx, dy, lumaBoost, jitterSeed: hash };
  }

  const speedMap = [0.15, 0.35, 0.65, 1.0, 1.5, 2.2, 3.0, 4.2];
  const speed = speedMap[Math.max(0, Math.min(7, Math.round(state.animationSpeed)))] ?? 1;
  const amp = (state.animationIntensity / 100) * 6;
  const rand = (state.animationRandomness / 100) * ((hash % 100) / 100);
  const t = timeMs * 0.003 * speed;

  switch (state.animationStyle) {
    case "Wave":
      dx += Math.sin(y * 0.25 + t + rand * 2) * amp;
      dy += Math.cos(x * 0.18 + t) * amp * 0.45;
      break;
    case "Ripple In": {
      const cx = x / Math.max(1, cols) - 0.5;
      const cy = y / Math.max(1, rows) - 0.5;
      const dist = Math.sqrt(cx * cx + cy * cy);
      const wave = Math.sin(dist * 18 + t * 2);
      dx += cx * wave * amp * 1.4;
      dy += cy * wave * amp * 1.4;
      lumaBoost += wave * 0.14 * (state.animationIntensity / 100);
      break;
    }
    case "Pulse":
      lumaBoost += Math.sin(t * 1.6 + rand) * 0.28 * (state.animationIntensity / 100);
      break;
    case "Cascade Left → Right":
      lumaBoost += Math.sin(x * 0.22 - t * 2.2) * 0.28 * (state.animationIntensity / 100);
      break;
    case "Cascade Right → Left":
      lumaBoost += Math.sin(x * 0.22 + t * 2.2) * 0.28 * (state.animationIntensity / 100);
      break;
    case "Cascade Top → Bottom":
      lumaBoost += Math.sin(y * 0.22 - t * 2.2) * 0.28 * (state.animationIntensity / 100);
      break;
    case "Cascade Bottom → Top":
      lumaBoost += Math.sin(y * 0.22 + t * 2.2) * 0.28 * (state.animationIntensity / 100);
      break;
    case "Diagonal ↘":
      lumaBoost += Math.sin((x + y) * 0.18 - t * 2.2) * 0.28 * (state.animationIntensity / 100);
      break;
    case "Diagonal ↗":
      lumaBoost += Math.sin((x - y) * 0.18 - t * 2.2) * 0.28 * (state.animationIntensity / 100);
      break;
  }

  if (state.animationType === "Shimmer") {
    lumaBoost += Math.sin(t * 3.1 + hash * 0.01) * 0.22 * (state.animationIntensity / 100);
  }

  return { dx, dy, lumaBoost, jitterSeed: hash + Math.floor(t * 6) };
}

function adjustLuma(rawLuma: number, brightness: number, contrast: number): number {
  const cFactor = (100 + contrast) / 100;
  const bOffset = brightness / 100;
  return Math.max(0, Math.min(1, (rawLuma - 0.5) * cFactor + 0.5 + bOffset));
}

function renderDitherEngine(
  ctx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  w: number,
  h: number,
  state: StudioState
) {
  const px = Math.max(1, Math.round(state.ditherPixelSize));
  const cols = Math.max(12, Math.floor(w / px));
  const rows = Math.max(12, Math.floor(h / px));
  const sample = document.createElement("canvas");
  sample.width = cols;
  sample.height = rows;
  const sCtx = sample.getContext("2d", { willReadFrequently: true })!;
  sCtx.drawImage(srcCanvas, 0, 0, cols, rows);
  const img = sCtx.getImageData(0, 0, cols, rows);
  const data = img.data;

  const strength = state.ditherStrength / 100;
  const contrastFactor = state.ditherContrast / 100;
  const threshBias = (state.ditherThreshold - 50) / 100;

  let palette: [number, number, number][] | null =
    state.gradientMap !== "None" || state.ditherPalette === "Original colours (preserve)"
      ? null
      : state.ditherPalette === "Custom palette…"
        ? state.customPaletteHex
            .split(",")
            .map((s) => hexToRgb(s))
            .filter((_, i) => i < 16)
        : DITHER_PALETTE_COLORS[state.ditherPalette] ?? DITHER_PALETTE_COLORS["Mono 1-bit"];
  if (palette && palette.length === 0) palette = DITHER_PALETTE_COLORS["Mono 1-bit"];

  // Pre-adjust contrast & threshold
  const buf = new Float32Array(cols * rows * 3);
  for (let i = 0; i < cols * rows; i++) {
    const o = i * 4;
    let r = data[o];
    let g = data[o + 1];
    let b = data[o + 2];
    if (state.ditherChroma === "Luminance only") {
      const lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
      r = g = b = lum;
    }
    buf[i * 3] = clampByte((r - 128) * contrastFactor + 128 - threshBias * 140);
    buf[i * 3 + 1] = clampByte((g - 128) * contrastFactor + 128 - threshBias * 140);
    buf[i * 3 + 2] = clampByte((b - 128) * contrastFactor + 128 - threshBias * 140);
  }

  const algo = state.ditherAlgorithm;
  const isErrorDiff =
    algo === "Floyd–Steinberg" ||
    algo === "Atkinson" ||
    algo === "Stucki" ||
    algo === "Sierra Lite";

  const distribute = (x: number, y: number, er: number, eg: number, eb: number, weight: number) => {
    if (x < 0 || x >= cols || y < 0 || y >= rows) return;
    const idx = (y * cols + x) * 3;
    buf[idx] += er * weight * strength;
    buf[idx + 1] += eg * weight * strength;
    buf[idx + 2] += eb * weight * strength;
  };

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 3;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];

      let nr = r;
      let ng = g;
      let nb = b;

      if (isErrorDiff) {
        if (palette) {
          const matched = nearestPaletteColor(clampByte(r), clampByte(g), clampByte(b), palette);
          nr = matched[0];
          ng = matched[1];
          nb = matched[2];
        } else {
          nr = Math.round(clampByte(r) / 64) * 64;
          ng = Math.round(clampByte(g) / 64) * 64;
          nb = Math.round(clampByte(b) / 64) * 64;
        }
        const er = r - nr;
        const eg = g - ng;
        const eb = b - nb;

        if (algo === "Floyd–Steinberg") {
          distribute(x + 1, y, er, eg, eb, 7 / 16);
          distribute(x - 1, y + 1, er, eg, eb, 3 / 16);
          distribute(x, y + 1, er, eg, eb, 5 / 16);
          distribute(x + 1, y + 1, er, eg, eb, 1 / 16);
        } else if (algo === "Atkinson") {
          distribute(x + 1, y, er, eg, eb, 1 / 8);
          distribute(x + 2, y, er, eg, eb, 1 / 8);
          distribute(x - 1, y + 1, er, eg, eb, 1 / 8);
          distribute(x, y + 1, er, eg, eb, 1 / 8);
          distribute(x + 1, y + 1, er, eg, eb, 1 / 8);
          distribute(x, y + 2, er, eg, eb, 1 / 8);
        } else if (algo === "Stucki") {
          distribute(x + 1, y, er, eg, eb, 8 / 42);
          distribute(x + 2, y, er, eg, eb, 4 / 42);
          distribute(x - 2, y + 1, er, eg, eb, 2 / 42);
          distribute(x - 1, y + 1, er, eg, eb, 4 / 42);
          distribute(x, y + 1, er, eg, eb, 8 / 42);
          distribute(x + 1, y + 1, er, eg, eb, 4 / 42);
          distribute(x + 2, y + 1, er, eg, eb, 2 / 42);
          distribute(x - 1, y + 2, er, eg, eb, 2 / 42);
          distribute(x, y + 2, er, eg, eb, 4 / 42);
          distribute(x + 1, y + 2, er, eg, eb, 2 / 42);
        } else {
          // Sierra Lite
          distribute(x + 1, y, er, eg, eb, 2 / 4);
          distribute(x - 1, y + 1, er, eg, eb, 1 / 4);
          distribute(x, y + 1, er, eg, eb, 1 / 4);
        }
      } else {
        // Ordered / Noise / Pattern dither
        let tVal = 0.5;
        if (algo === "Bayer 2×2") tVal = BAYER_2[y % 2][x % 2] / 4;
        else if (algo === "Bayer 4×4") tVal = BAYER_4[y % 4][x % 4] / 16;
        else if (algo === "Bayer 8×8") tVal = BAYER_8[y % 8][x % 8] / 64;
        else if (algo === "Bayer 16×16") tVal = (BAYER_8[y % 8][x % 8] * 4 + BAYER_2[(y >> 3) % 2][(x >> 3) % 2]) / 256;
        else if (algo === "Halftone (clustered dot)") {
          const dx = (x % 4) - 1.5;
          const dy = (y % 4) - 1.5;
          tVal = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 2.2);
        } else if (algo === "Radial") {
          const cx = x / cols - 0.5;
          const cy = y / rows - 0.5;
          tVal = (Math.sin(Math.sqrt(cx * cx + cy * cy) * 60) + 1) * 0.5;
        } else if (algo === "Horizontal Lines") tVal = (y % 3) / 3;
        else if (algo === "Vertical Lines") tVal = (x % 3) / 3;
        else if (algo === "Diagonal Lines") tVal = ((x + y) % 4) / 4;
        else if (algo === "White Noise") tVal = ((((x * 374761393) ^ (y * 668265263)) >>> 0) % 1000) / 1000;
        else tVal = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;

        const offset = (tVal - 0.5) * 140 * strength;
        if (palette) {
          if (state.ditherChroma === "Per-channel R/G/B") {
            const pr = nearestPaletteColor(clampByte(r + offset), 0, 0, palette)[0];
            const pg = nearestPaletteColor(0, clampByte(g + offset), 0, palette)[1];
            const pb = nearestPaletteColor(0, 0, clampByte(b + offset), palette)[2];
            nr = pr;
            ng = pg;
            nb = pb;
          } else {
            const matched = nearestPaletteColor(clampByte(r + offset), clampByte(g + offset), clampByte(b + offset), palette);
            nr = matched[0];
            ng = matched[1];
            nb = matched[2];
          }
        } else {
          nr = Math.round(clampByte(r + offset) / 48) * 48;
          ng = Math.round(clampByte(g + offset) / 48) * 48;
          nb = Math.round(clampByte(b + offset) / 48) * 48;
        }
      }

      const o = (y * cols + x) * 4;
      data[o] = nr;
      data[o + 1] = ng;
      data[o + 2] = nb;
      data[o + 3] = 255;
    }
  }

  sCtx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sample, 0, 0, w, h);
  ctx.restore();
}

/** Repeatable noise, so preview, export and re-renders match. */
function seededRandom(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let v = Math.imul(t ^ (t >>> 15), 1 | t);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

export function applyPostFXChain(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  state: StudioState,
  timeMs: number,
  onlyIds?: PostFXId[]
) {
  const random = seededRandom(Math.floor(timeMs / (1000 / 24)) + 1);
  const w = canvas.width;
  const h = canvas.height;

  const enabled = state.postFXEnabled;
  const p = state.postFXParams;
  const isOn = (id: PostFXId) => (onlyIds ? onlyIds.includes(id) && enabled[id] : enabled[id]);

  // 1. Geometric / Distortion warps first
  const warpIds: PostFXId[] = ["crtCurvature", "pinch", "spherize", "twirl", "zigZag", "ripple", "polar", "shear", "fragment"];
  if (warpIds.some((id) => isOn(id))) {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    const srcPx = snap.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
    const dst = ctx.getImageData(0, 0, w, h);
    const dstPx = dst.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x - w / 2) / (w / 2);
        const ny = (y - h / 2) / (h / 2);
        const r = Math.sqrt(nx * nx + ny * ny);
        let sx = x;
        let sy = y;

        if (isOn("crtCurvature")) {
          const k = (p.crtCurvature.curvature / 100) * 0.28;
          const f = 1 + r * r * k;
          sx = (nx * f * w) / 2 + w / 2;
          sy = (ny * f * h) / 2 + h / 2;
        }
        if (isOn("pinch")) {
          const amt = (p.pinch.amount / 100) * 0.55;
          const f = 1 + r * amt;
          sx = (nx * f * w) / 2 + w / 2;
          sy = (ny * f * h) / 2 + h / 2;
        }
        if (isOn("spherize")) {
          const amt = (p.spherize.amount / 100) * 0.45;
          const f = Math.max(0.25, 1 - (1 - Math.min(1, r)) * amt);
          sx = (nx * f * w) / 2 + w / 2;
          sy = (ny * f * h) / 2 + h / 2;
        }
        if (isOn("twirl") && r < 0.95) {
          const angle = (1 - r / 0.95) * ((p.twirl.angle * Math.PI) / 180) * 1.4;
          sx = (Math.cos(angle) * nx - Math.sin(angle) * ny) * (w / 2) + w / 2;
          sy = (Math.sin(angle) * nx + Math.cos(angle) * ny) * (h / 2) + h / 2;
        }
        if (isOn("zigZag")) {
          sx += Math.sin((y / h) * (p.zigZag.frequency * 0.8)) * p.zigZag.amplitude * 0.8;
        }
        if (isOn("ripple")) {
          sy += Math.sin(r * (p.ripple.wavelength * 0.8) - timeMs * 0.008) * p.ripple.amplitude * 0.6;
        }
        if (isOn("polar")) {
          const blend = p.polar.amount / 100;
          const px = (Math.atan2(ny, nx) / (Math.PI * 2) + 0.5) * w;
          const py = Math.min(h - 1, (r / 1.35) * h);
          sx = sx * (1 - blend) + px * blend;
          sy = sy * (1 - blend) + py * blend;
        }
        if (isOn("shear")) {
          sx += ny * p.shear.amount * 1.5;
        }
        if (isOn("fragment") && (x + y) % 64 < 6) {
          sx += p.fragment.offset * 0.8;
        }

        const rx = Math.max(0, Math.min(w - 1, Math.round(sx)));
        const ry = Math.max(0, Math.min(h - 1, Math.round(sy)));
        const si = (ry * w + rx) * 4;
        const di = (y * w + x) * 4;
        dstPx[di] = srcPx[si];
        dstPx[di + 1] = srcPx[si + 1];
        dstPx[di + 2] = srcPx[si + 2];
        dstPx[di + 3] = srcPx[si + 3];
      }
    }
    ctx.putImageData(dst, 0, 0);
  }

  // 2. Blur / Diffuse / Pixelate
  if (isOn("pixelate")) {
    const s = Math.max(2, p.pixelate.size);
    const tiny = document.createElement("canvas");
    tiny.width = Math.max(8, Math.round(w / s));
    tiny.height = Math.max(8, Math.round(h / s));
    tiny.getContext("2d")!.drawImage(canvas, 0, 0, tiny.width, tiny.height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(tiny, 0, 0, w, h);
    ctx.restore();
  }

  if (isOn("blur") || isOn("diffuse")) {
    const amount = isOn("blur") ? p.blur.amount * 0.2 : p.diffuse.amount * 0.14;
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.filter = `blur(${amount.toFixed(1)}px)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  }

  // 3. Bloom / Character Bloom
  if (isOn("bloom") || isOn("characterBloom")) {
    const intensity = isOn("bloom") ? p.bloom.intensity / 100 : p.characterBloom.intensity / 100;
    const spread = isOn("bloom") ? Math.max(2, p.bloom.spread * 0.35) : 6;
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = Math.min(0.85, 0.15 + intensity * 0.55);
    ctx.filter = `blur(${spread}px) brightness(1.15)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  }

  // 4. Chromatic / RGB Split / Character Chromatic
  if (isOn("chromatic") || isOn("rgbSplit") || isOn("characterChromatic")) {
    const offset = isOn("chromatic")
      ? p.chromatic.offset
      : isOn("rgbSplit")
        ? p.rgbSplit.offset
        : p.characterChromatic.offset;
    const angle = isOn("chromatic") ? (p.chromatic.angle * Math.PI) / 180 : 0;
    const ox = Math.cos(angle) * offset * 1.4;
    const oy = Math.sin(angle) * offset * 1.4;
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.28;
    ctx.drawImage(snap, -ox, -oy);
    ctx.drawImage(snap, ox, oy);
    ctx.restore();
  }

  // 5. Glitch slices
  if (isOn("glitch")) {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    const sliceH = Math.max(2, p.glitch.sliceSize);
    const amt = p.glitch.intensity;
    for (let y = 0; y < h; y += sliceH * 2) {
      const hash = Math.sin(y * 12.98 + timeMs * 0.015);
      if (Math.abs(hash) > 0.55) {
        const shift = hash * amt * 0.9;
        ctx.drawImage(snap, 0, y, w, sliceH, shift, y, w, sliceH);
      }
    }
  }

  // 6. Scan Lines & Halftone overlay
  if (isOn("scanLines")) {
    const step = Math.max(2, p.scanLines.spacing + p.scanLines.thickness);
    ctx.save();
    ctx.globalAlpha = p.scanLines.intensity / 100;
    ctx.fillStyle = p.scanLines.colour || "#000000";
    for (let y = 0; y < h; y += step) {
      ctx.fillRect(0, y, w, p.scanLines.thickness);
    }
    ctx.restore();
  }

  if (isOn("halftone")) {
    const sp = Math.max(3, p.halftone.size * 2);
    ctx.save();
    ctx.fillStyle =
      p.halftone.colour === "White"
        ? "rgba(255,255,255,0.22)"
        : "rgba(0,0,0,0.32)";
    for (let y = sp / 2; y < h; y += sp) {
      for (let x = sp / 2; x < w; x += sp) {
        ctx.beginPath();
        if (p.halftone.shape === "Squares") {
          ctx.fillRect(x - sp * 0.2, y - sp * 0.2, sp * 0.4, sp * 0.4);
        } else if (p.halftone.shape === "Lines") {
          ctx.fillRect(0, y, w, sp * 0.22);
          break;
        } else {
          ctx.arc(x, y, sp * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  // 7. Pixel-level adjustments: Levels, Curves, Threshold, Sharpen, ReduceNoise, Grain, Noise, Dust
  const needsPixelPass =
    isOn("levels") ||
    isOn("curves") ||
    isOn("threshold") ||
    isOn("sharpen") ||
    isOn("reduceNoise") ||
    isOn("filmGrain") ||
    isOn("noise") ||
    isOn("filmDust");

  if (needsPixelPass) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const bp = p.levels.blackPoint;
    const wp = Math.max(bp + 10, p.levels.whitePoint);
    const grainAmt = isOn("filmGrain") ? p.filmGrain.intensity * 0.75 : isOn("noise") ? p.noise.amount * 0.85 : 0;
    const colorNoise = isOn("filmGrain") ? p.filmGrain.colour / 100 : isOn("noise") ? p.noise.colour / 100 : 0;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];

      if (isOn("levels")) {
        r = clampByte(((r - bp) / (wp - bp)) * 255);
        g = clampByte(((g - bp) / (wp - bp)) * 255);
        b = clampByte(((b - bp) / (wp - bp)) * 255);
      }
      if (isOn("curves")) {
        const gm = 1 / Math.max(0.2, p.curves.gamma);
        r = clampByte(Math.pow(r / 255, gm) * 255 * p.curves.gain + p.curves.lift);
        g = clampByte(Math.pow(g / 255, gm) * 255 * p.curves.gain + p.curves.lift);
        b = clampByte(Math.pow(b / 255, gm) * 255 * p.curves.gain + p.curves.lift);
      }
      if (isOn("reduceNoise")) {
        const q = Math.max(4, Math.round(p.reduceNoise.strength * 0.35));
        r = Math.round(r / q) * q;
        g = Math.round(g / q) * q;
        b = Math.round(b / q) * q;
      }
      if (isOn("sharpen")) {
        const s = 1 + (p.sharpen.amount / 100) * 0.65;
        r = clampByte((r - 128) * s + 128);
        g = clampByte((g - 128) * s + 128);
        b = clampByte((b - 128) * s + 128);
      }
      if (isOn("threshold")) {
        const lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
        const v = lum > (p.threshold.level / 100) * 255 ? 255 : 0;
        r = g = b = v;
      }
      if (grainAmt > 0) {
        const mono = (random() - 0.5) * grainAmt;
        const cr = colorNoise > 0 ? (random() - 0.5) * grainAmt * colorNoise : 0;
        const cg = colorNoise > 0 ? (random() - 0.5) * grainAmt * colorNoise : 0;
        const cb = colorNoise > 0 ? (random() - 0.5) * grainAmt * colorNoise : 0;
        r = clampByte(r + mono + cr);
        g = clampByte(g + mono + cg);
        b = clampByte(b + mono + cb);
      }
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }

    if (isOn("filmDust")) {
      const specks = Math.round(p.filmDust.density * 8);
      for (let s = 0; s < specks; s++) {
        const x = Math.floor(random() * w);
        const y = Math.floor(random() * h);
        const o = (y * w + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = 240;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // 8. ASCII post-overlay
  if (isOn("ascii")) {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    const cols = Math.max(40, Math.round(40 + p.ascii.density * 0.9));
    const rows = Math.round(cols * (h / w));
    const cellW = w / cols;
    const cellH = h / rows;
    const px = snap.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
    const ramp = "@#S08Xx+=-;:. ";
    ctx.save();
    ctx.globalAlpha = p.ascii.opacity / 100;
    ctx.font = `${Math.max(6, cellH)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const o = (Math.floor(y * cellH) * w + Math.floor(x * cellW)) * 4;
        const lum = (px[o] * 0.2126 + px[o + 1] * 0.7152 + px[o + 2] * 0.0722) / 255;
        const ch = ramp[Math.round((1 - lum) * (ramp.length - 1))];
        if (ch !== " ") {
          ctx.fillStyle = `rgb(${px[o]},${px[o + 1]},${px[o + 2]})`;
          ctx.fillText(ch, x * cellW + cellW / 2, y * cellH + cellH / 2);
        }
      }
    }
    ctx.restore();
  }

  // 9. Vignette
  if (isOn("vignette")) {
    const v = p.vignette;
    const cx = (v.positionX / 100) * w;
    const cy = (v.positionY / 100) * h;
    const innerR = Math.min(w, h) * 0.15 * (v.size / 50);
    const outerR = Math.max(w, h) * (0.48 + (v.feather / 100) * 0.48);
    const [vr, vg, vb] = hexToRgb(v.colour || "#000000");
    const alpha = Math.min(0.95, v.amount / 100);
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, `rgba(${vr},${vg},${vb},0)`);
    grad.addColorStop(1, `rgba(${vr},${vg},${vb},${alpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // 10. Object / point-of-interest tracking HUD
  if (isOn("objectTrack")) {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    const t = p.objectTrack;
    const trackState: StudioState = {
      ...state,
      animationEnabled: t.animationSpeed > 0,
      trackShowSource: true,
      trackRangeMin: t.rangeMin,
      trackRangeMax: t.rangeMax,
      trackInvert: false,
      trackShape: "Rectangle",
      trackRegionStyle: "Corners",
      trackFilterMode: "Count",
      trackBlobCount: t.maxObjects,
      trackBoundSize: t.boundSize,
      trackSameSize: false,
      trackStroke: 1.5,
      trackConnection: "Nearest",
      trackConnRate: t.connectionRate,
      trackHub: false,
      trackLineStyle: t.lineStyle,
      trackDashed: t.showTrails,
      trackDashSize: 7,
      trackGapSize: 5,
      trackCrazy: t.animationSpeed > 0 ? 18 : 0,
      trackText: t.showCoordinates,
      trackTextContent: "Position",
      trackTextPosition: "Above",
      trackFontSize: 12,
      trackSeparateColors: false,
      trackFrameColor: t.color,
      trackLineColor: t.color,
      trackTextColor: t.color,
    };
    renderImageTrackEngine(ctx, snap, w, h, trackState, timeMs * t.animationSpeed);
  }

  const flowEffectIds: PostFXId[] = [
    "faceMapping",
    "splitRender",
    "segmentedBlur",
    "datamosh",
    "flashLight",
    "receiptTicket",
    "crt",
    "oneBitDither",
    "pinkPhosphor",
  ];
  for (const effectId of flowEffectIds) {
    if (!isOn(effectId)) continue;
    applySingleFlowEffect(
      canvas,
      {
        effectId,
        label: effectId,
        category: "Post FX",
        enabled: true,
        params: { ...p[effectId] },
      },
      state,
      timeMs
    );
  }
}

export function renderTextLayers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layers: TextOverlayLayer[]
) {
  const wrapLine = (text: string, maxWidth: number, ctx: CanvasRenderingContext2D): string[] => {
    const words = text.trim().split(/\s+/);
    if (words.length === 0) return [""];
    const lines: string[] = [];
    let line = "";
    words.forEach((word) => {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !line) {
        line = candidate;
        return;
      }
      lines.push(line);
      line = word;
    });
    if (line) lines.push(line);
    return lines;
  };

  for (const layer of layers) {
    if (!layer.enabled || !layer.text.trim()) continue;
    ctx.save();
    ctx.globalAlpha = layer.opacity / 100;
    const maxWidth = Math.max(20, (layer.widthPct / 100) * w);
    let fontSizePx = Math.max(10, (layer.size / 100) * h);
    ctx.font = `${layer.italic ? "italic " : ""}${layer.weight} ${fontSizePx}px "${layer.font}", Inter, sans-serif`;
    const rawLines = layer.text.replace(/\r/g, "").split("\n");
    let lines = rawLines.flatMap((line) => wrapLine(line, maxWidth, ctx));
    const widest = Math.max(1, ...lines.map((line) => ctx.measureText(line).width));
    if (widest > maxWidth) {
      fontSizePx = Math.max(10, fontSizePx * (maxWidth / widest));
      ctx.font = `${layer.italic ? "italic " : ""}${layer.weight} ${fontSizePx}px "${layer.font}", Inter, sans-serif`;
      lines = rawLines.flatMap((line) => wrapLine(line, maxWidth, ctx));
    }
    ctx.textAlign = layer.align;
    ctx.textBaseline = "middle";

    const cx = (layer.x / 100) * w;
    const cy = (layer.y / 100) * h;
    const lineHeight = fontSizePx * 1.15;
    const totalH = lines.length * lineHeight;
    const startY = cy - totalH / 2 + lineHeight / 2;

    if (layer.shadowEnabled) {
      const [sr, sg, sb] = hexToRgb(layer.shadowColour);
      const sa = layer.shadowOpacity / 100;
      if (layer.shadowType === "Box") {
        const maxW = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 60);
        const padX = fontSizePx * 0.35 + layer.shadowSpread;
        const padY = fontSizePx * 0.22 + layer.shadowSpread;
        ctx.fillStyle = `rgba(${sr},${sg},${sb},${sa})`;
        ctx.fillRect(
          cx - (layer.align === "center" ? maxW / 2 : layer.align === "right" ? maxW : 0) - padX + layer.shadowX,
          cy - totalH / 2 - padY + layer.shadowY,
          maxW + padX * 2,
          totalH + padY * 2
        );
      } else {
        ctx.shadowColor = `rgba(${sr},${sg},${sb},${sa})`;
        ctx.shadowOffsetX = layer.shadowX;
        ctx.shadowOffsetY = layer.shadowY;
        ctx.shadowBlur = layer.shadowBlur;
      }
    }

    ctx.fillStyle = layer.colour;
    lines.forEach((line, idx) => {
      const ly = startY + idx * lineHeight;
      if (layer.tracking === 0) {
        ctx.fillText(line, cx, ly);
      } else {
        // Manual character tracking
        const chars = Array.from(line);
        const widths = chars.map((ch) => ctx.measureText(ch).width + layer.tracking);
        const totalW = widths.reduce((a, b) => a + b, 0) - layer.tracking;
        let xCursor =
          layer.align === "center" ? cx - totalW / 2 : layer.align === "right" ? cx - totalW : cx;
        ctx.textAlign = "left";
        chars.forEach((ch, ci) => {
          ctx.fillText(ch, xCursor, ly);
          xCursor += widths[ci];
        });
        ctx.textAlign = layer.align;
      }
    });
    ctx.restore();
  }
}

export function renderStudioCanvas(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  state: StudioState,
  timeMs = 0,
  maskCanvas: HTMLCanvasElement | null = null,
  options?: {
    width?: number;
    height?: number;
    skipText?: boolean;
    skipPostFX?: boolean;
    previewMaskOverlay?: boolean;
    transparentBackdrop?: boolean;
  }
) {
  const srcW = "videoWidth" in source ? source.videoWidth : "naturalWidth" in source ? source.naturalWidth : source.width;
  const srcH = "videoHeight" in source ? source.videoHeight : "naturalHeight" in source ? source.naturalHeight : source.height;
  const aspect = Math.max(0.25, Math.min(4, (srcW * state.crop.w) / Math.max(1, srcH * state.crop.h)));
  const outW = options?.width ?? (aspect >= 1 ? 960 : Math.round(960 * aspect));
  const outH = options?.height ?? (aspect >= 1 ? Math.round(960 / aspect) : 960);

  if (canvas.width !== outW) canvas.width = outW;
  if (canvas.height !== outH) canvas.height = outH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const prepared = prepareCroppedColorSource(source, state, outW, outH);
  const engineSource = applyInteractiveLights(prepared, state, outW, outH);
  const styleDef = getStyleById(state.styleId);

  // 1. Backdrop
  ctx.clearRect(0, 0, outW, outH);
  if (!options?.transparentBackdrop) {
    if (state.backdropMode === "Solid Black") {
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, outW, outH);
    } else if (state.backdropMode === "Blurred Image" || state.backdropMode === "Original Image") {
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, outW, outH);
      ctx.save();
      ctx.globalAlpha = state.backdropOpacity / 100;
      if (state.backdropMode === "Blurred Image" && state.backdropSoftness > 0) {
        ctx.filter = `blur(${state.backdropSoftness}px)`;
      }
      ctx.drawImage(prepared, 0, 0, outW, outH);
      ctx.restore();
    }
  }

  // 2. Style Engine Render
  const engine = styleDef.engine;

  if (engine === "dither") {
    renderDitherEngine(ctx, engineSource, outW, outH, state);
  } else if (engine === "retroman") {
    renderRetromanEngine(ctx, engineSource, outW, outH, state);
  } else if (engine === "track") {
    renderImageTrackEngine(ctx, engineSource, outW, outH, state, timeMs);
  } else if (engine === "characters" || engine === "asciiStudio" || engine === "keycap" || engine === "disco") {
    const fontSize = Math.max(3, Math.min(80, state.fontSize));
    const cellH = Math.max(4, fontSize * 1.12);
    const cellW = engine === "keycap" ? cellH * 1.05 : cellH * 0.68;
    const cols = Math.max(8, Math.floor(outW / cellW));
    const rows = Math.max(8, Math.floor(outH / cellH));

    const sample = document.createElement("canvas");
    sample.width = cols;
    sample.height = rows;
    const sCtx = sample.getContext("2d", { willReadFrequently: true })!;
    sCtx.drawImage(engineSource, 0, 0, cols, rows);
    const px = sCtx.getImageData(0, 0, cols, rows).data;

    const chars = Array.from(state.customChars || ALL_CHARACTER_SETS[state.characterSetName] || "@#S08Xx+=-;:. ");
    const safeChars = chars.length > 0 ? chars : ["@", "#", "+", "."];

    ctx.save();
    ctx.globalAlpha = state.charOpacity / 100;
    ctx.globalCompositeOperation =
      state.blendMode === "Normal"
        ? "source-over"
        : state.blendMode === "Overlay"
          ? "overlay"
          : state.blendMode === "Color Dodge"
            ? "color-dodge"
            : state.blendMode === "Screen"
              ? "screen"
              : "lighter";
    ctx.font = `${engine === "asciiStudio" ? "600 " : ""}${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const o = (y * cols + x) * 4;
        const r = px[o];
        const g = px[o + 1];
        const b = px[o + 2];
        const rawLum = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
        let lum = adjustLuma(rawLum, state.brightness, state.contrast);
        if (state.invertMapping) lum = 1 - lum;

        const anim = getAnimatedCellOffsets(x, y, cols, rows, lum, state, timeMs);
        lum = Math.max(0, Math.min(1, lum + anim.lumaBoost));

        const covHash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        if (covHash % 100 >= state.coverage) continue;
        if (state.hideShadows > 0 && lum * 100 < state.hideShadows) continue;

        let idx = Math.round((1 - lum) * (safeChars.length - 1));
        if (state.randomizeCharacters) {
          idx = (anim.jitterSeed + idx) % safeChars.length;
        }
        const ch = safeChars[Math.max(0, Math.min(safeChars.length - 1, idx))];
        if (ch === " " && engine !== "keycap") continue;

        const cx = x * cellW + cellW / 2 + anim.dx;
        const cy = y * cellH + cellH / 2 + anim.dy;

        let fill =
          state.characterColorMode === "Ink"
            ? state.characterInk
            : `rgb(${r},${g},${b})`;
        if (engine === "disco") {
          const uni = state.uniformity / 100;
          const hueShift = ((covHash % 360) * (1 - uni) + ((x + y) * 14) * uni) % 360;
          fill = `hsl(${Math.round(hueShift)}, 92%, ${Math.round(38 + lum * 45)}%)`;
        }

        if (engine === "keycap") {
          ctx.fillStyle = `rgba(${Math.round(r * 0.3)},${Math.round(g * 0.3)},${Math.round(b * 0.3)},0.92)`;
          ctx.fillRect(cx - cellW * 0.44, cy - cellH * 0.44, cellW * 0.88, cellH * 0.88);
          ctx.strokeStyle = fill;
          ctx.lineWidth = 1;
          ctx.strokeRect(cx - cellW * 0.4, cy - cellH * 0.4, cellW * 0.8, cellH * 0.8);
          ctx.fillStyle = "#f5f5f5";
          ctx.fillText(ch === " " ? "·" : ch, cx, cy);
        } else {
          if (engine === "asciiStudio") {
            ctx.fillStyle = `rgba(${r},${g},${b},0.16)`;
            ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
          }
          ctx.fillStyle = fill;
          ctx.fillText(ch, cx, cy);
        }
      }
    }

    if (state.dotGridOverlay) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          ctx.fillRect(x * cellW, y * cellH, 1, 1);
        }
      }
    }
    ctx.restore();
  } else if (engine === "pixel" || engine === "mosaic" || engine === "lego" || engine === "voxel") {
    const size = Math.max(4, state.cellSize);
    const tileW = engine === "mosaic" && state.tileShape === "Wide" ? size * 1.6 : engine === "mosaic" && state.tileShape === "Tall" ? size * 0.72 : size;
    const tileH = engine === "mosaic" && state.tileShape === "Tall" ? size * 1.6 : engine === "mosaic" && state.tileShape === "Wide" ? size * 0.72 : size;
    const stepX = tileW * (engine === "voxel" ? state.hSpacing / 100 : 1);
    const stepY = tileH * (engine === "voxel" ? state.vSpacing / 100 : 1);
    const cols = Math.max(6, Math.floor(outW / stepX));
    const rows = Math.max(6, Math.floor(outH / stepY));

    const sample = document.createElement("canvas");
    sample.width = cols;
    sample.height = rows;
    const sCtx = sample.getContext("2d", { willReadFrequently: true })!;
    sCtx.drawImage(engineSource, 0, 0, cols, rows);
    const px = sCtx.getImageData(0, 0, cols, rows).data;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const o = (y * cols + x) * 4;
        const r = px[o];
        const g = px[o + 1];
        const b = px[o + 2];
        const lum = adjustLuma((r * 0.2126 + g * 0.7152 + b * 0.0722) / 255, state.brightness, state.contrast);
        if (state.hideShadows > 0 && lum * 100 < state.hideShadows * 0.6) continue;
        const pxX = x * stepX;
        const pxY = y * stepY;

        if (state.styleId === "led-matrix") {
          ctx.fillStyle = "#08080a";
          ctx.fillRect(pxX, pxY, stepX, stepY);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.beginPath();
          ctx.arc(pxX + stepX / 2, pxY + stepY / 2, Math.min(stepX, stepY) * (0.2 + lum * 0.28), 0, Math.PI * 2);
          ctx.fill();
        } else if (engine === "pixel") {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(pxX, pxY, stepX + 0.5, stepY + 0.5);
        } else if (engine === "mosaic") {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          const gap = Math.max(1, stepX * 0.08);
          ctx.fillRect(pxX + gap, pxY + gap, Math.max(1, stepX - gap * 2), Math.max(1, stepY - gap * 2));
        } else if (engine === "lego") {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(pxX + 0.5, pxY + 0.5, stepX - 1, stepY - 1);
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.beginPath();
          ctx.arc(pxX + stepX / 2, pxY + stepY / 2, Math.min(stepX, stepY) * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          // Voxel 3D isometric cube look
          const topMul = state.topShade;
          const leftMul = state.flipLight ? state.darkSide : state.lightSide;
          const rightMul = state.flipLight ? state.lightSide : state.darkSide;
          const hScale = 0.35 + lum * 0.65;
          const cw = stepX * 0.92;
          const ch = stepY * 0.92 * hScale;
          const topY = pxY + (stepY - ch);

          ctx.fillStyle = `rgb(${clampByte(r * topMul)},${clampByte(g * topMul)},${clampByte(b * topMul)})`;
          ctx.fillRect(pxX, topY, cw, ch * 0.45);
          ctx.fillStyle = `rgb(${clampByte(r * leftMul)},${clampByte(g * leftMul)},${clampByte(b * leftMul)})`;
          ctx.fillRect(pxX, topY + ch * 0.45, cw * 0.5, ch * 0.55);
          ctx.fillStyle = `rgb(${clampByte(r * rightMul)},${clampByte(g * rightMul)},${clampByte(b * rightMul)})`;
          ctx.fillRect(pxX + cw * 0.5, topY + ch * 0.45, cw * 0.5, ch * 0.55);
          if (state.outline > 0) {
            ctx.strokeStyle = "rgba(0,0,0,0.6)";
            ctx.lineWidth = state.outline;
            ctx.strokeRect(pxX, topY, cw, ch);
          }
        }
      }
    }
  } else {
    // Rich category-specific procedural shaders for Geometric, Print, Distort, Blur, Glitch, Light & Color, Glass, Material
    renderExtendedStyleEngine(ctx, engineSource, outW, outH, state, timeMs, Boolean(options?.transparentBackdrop));
  }

  // 3. Depth Fog
  if (state.depthEnabled && state.depthFog > 0) {
    const fogGrad = ctx.createLinearGradient(0, outH * (1 - state.depthFalloff / 100), 0, outH);
    fogGrad.addColorStop(0, "rgba(180,210,235,0)");
    fogGrad.addColorStop(1, `rgba(180,210,235,${(state.depthFog / 100) * 0.55})`);
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, outW, outH);
  }

  // 5. Engine Blur
  if (state.blurType !== "Off" && state.blurAmount > 0) {
    const snap = document.createElement("canvas");
    snap.width = outW;
    snap.height = outH;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    const amt = state.blurAmount * 0.22;
    ctx.save();
    ctx.filter = `blur(${amt.toFixed(1)}px)`;
    ctx.drawImage(snap, 0, 0);
    if (state.blurType === "Directional") {
      ctx.globalAlpha = 0.45;
      ctx.drawImage(snap, amt * 2, 0);
    } else if (state.blurType === "Zoom" || state.blurType === "Radial") {
      ctx.globalAlpha = 0.35;
      ctx.drawImage(snap, -amt * 1.5, -amt * 1.5, outW + amt * 3, outH + amt * 3);
    } else if (state.blurType === "Tilt-Shift") {
      ctx.restore();
      ctx.save();
      ctx.drawImage(snap, 0, outH * 0.33, outW, outH * 0.34, 0, outH * 0.33, outW, outH * 0.34);
    }
    ctx.restore();
  }

  // 6. Post FX stack
  if (!options?.skipPostFX) {
    applyPostFXChain(ctx, canvas, state, timeMs);
  }

  // 7. Mask
  if (state.maskEnabled) {
    if (maskCanvas) {
      const styled = document.createElement("canvas");
      styled.width = outW;
      styled.height = outH;
      styled.getContext("2d")!.drawImage(canvas, 0, 0);

      let maskForBlend = maskCanvas;
      if (state.maskInvert) {
        const inverse = document.createElement("canvas");
        inverse.width = outW;
        inverse.height = outH;
        const inverseCtx = inverse.getContext("2d")!;
        inverseCtx.fillStyle = "#ffffff";
        inverseCtx.fillRect(0, 0, outW, outH);
        inverseCtx.globalCompositeOperation = "destination-out";
        inverseCtx.drawImage(maskCanvas, 0, 0, outW, outH);
        maskForBlend = inverse;
      }

      const maskedStyled = document.createElement("canvas");
      maskedStyled.width = outW;
      maskedStyled.height = outH;
      const maskedCtx = maskedStyled.getContext("2d")!;
      maskedCtx.drawImage(styled, 0, 0);
      maskedCtx.globalCompositeOperation = "destination-in";
      maskedCtx.drawImage(maskForBlend, 0, 0, outW, outH);

      ctx.save();
      ctx.clearRect(0, 0, outW, outH);
      ctx.drawImage(prepared, 0, 0);
      ctx.drawImage(maskedStyled, 0, 0);
      ctx.restore();

      if (state.maskShowOverlay && options?.previewMaskOverlay) {
        const overlay = document.createElement("canvas");
        overlay.width = outW;
        overlay.height = outH;
        const overlayCtx = overlay.getContext("2d")!;
        overlayCtx.fillStyle = "rgba(201, 164, 92, 0.25)";
        overlayCtx.fillRect(0, 0, outW, outH);
        overlayCtx.globalCompositeOperation = "destination-in";
        overlayCtx.drawImage(maskCanvas, 0, 0, outW, outH);
        ctx.save();
        ctx.drawImage(overlay, 0, 0);
        ctx.restore();
      }
    } else if (!state.maskInvert) {
      // Empty masks render black for consistent GlyphLab output.
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, outW, outH);
    }
  }

  // 8. Text overlay layers
  if (!options?.skipText && state.textLayers.length > 0) {
    renderTextLayers(ctx, outW, outH, state.textLayers);
  }
}

function renderExtendedStyleEngine(
  ctx: CanvasRenderingContext2D,
  prepared: HTMLCanvasElement,
  w: number,
  h: number,
  state: StudioState,
  timeMs: number,
  transparentBackdrop = false
) {
  const id = state.styleId;
  const def = getStyleById(id);
  const scale = Math.max(4, state.styleScale || 12);

  if (def.engine === "geometric" || def.engine === "print") {
    const cols = Math.max(12, Math.floor(w / scale));
    const rows = Math.max(12, Math.floor(h / scale));
    const sample = document.createElement("canvas");
    sample.width = cols;
    sample.height = rows;
    const sCtx = sample.getContext("2d", { willReadFrequently: true })!;
    sCtx.drawImage(prepared, 0, 0, cols, rows);
    const px = sCtx.getImageData(0, 0, cols, rows).data;

    if (!transparentBackdrop) {
      if (id === "blueprint" || id === "cyanotype") {
        ctx.fillStyle = id === "blueprint" ? "#0a224e" : "#0b2545";
        ctx.fillRect(0, 0, w, h);
      } else if (id === "comic" || id === "risograph" || id === "sketch" || id === "crosshatch" || id === "crumpled-print") {
        ctx.fillStyle = "#f4efe6";
        ctx.fillRect(0, 0, w, h);
      }
    }

    const cw = w / cols;
    const ch = h / rows;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const o = (y * cols + x) * 4;
        const r = px[o];
        const g = px[o + 1];
        const b = px[o + 2];
        const lum = adjustLuma((r * 0.2126 + g * 0.7152 + b * 0.0722) / 255, state.brightness, state.contrast);
        const cx = x * cw + cw / 2;
        const cy = y * ch + ch / 2;

        if (id === "cross") {
          ctx.strokeStyle = `rgb(${r},${g},${b})`;
          ctx.lineWidth = Math.max(1, lum * cw * 0.25);
          ctx.beginPath();
          ctx.moveTo(cx - cw * 0.36, cy);
          ctx.lineTo(cx + cw * 0.36, cy);
          ctx.moveTo(cx, cy - ch * 0.36);
          ctx.lineTo(cx, cy + ch * 0.36);
          ctx.stroke();
        } else if (id === "diamond") {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          const rad = Math.max(1, lum * Math.min(cw, ch) * 0.48);
          ctx.beginPath();
          ctx.moveTo(cx, cy - rad);
          ctx.lineTo(cx + rad, cy);
          ctx.lineTo(cx, cy + rad);
          ctx.lineTo(cx - rad, cy);
          ctx.closePath();
          ctx.fill();
        } else if (id === "lines" || id === "diagonal" || id === "engraving" || id === "woodblock" || id === "topography") {
          ctx.strokeStyle = id === "woodblock" ? "#f5efe6" : `rgb(${r},${g},${b})`;
          ctx.lineWidth = Math.max(1, lum * ch * 0.7);
          ctx.beginPath();
          if (id === "diagonal") {
            ctx.moveTo(x * cw, y * ch + ch);
            ctx.lineTo(x * cw + cw, y * ch);
          } else {
            const wave = id === "topography" ? Math.sin(x * 0.3 + lum * 6) * ch * 0.4 : 0;
            ctx.moveTo(x * cw, cy + wave);
            ctx.lineTo(x * cw + cw, cy + wave);
          }
          ctx.stroke();
        } else if (id === "truchet" || id === "flow-field" || id === "schematic" || id === "neon-grid") {
          ctx.strokeStyle = id === "neon-grid" ? `hsl(${Math.round(lum * 160 + 180)}, 95%, 62%)` : `rgb(${r},${g},${b})`;
          ctx.lineWidth = Math.max(1, cw * 0.14);
          ctx.beginPath();
          if ((x + y + Math.round(lum * 3)) % 2 === 0) {
            ctx.arc(x * cw, y * ch, cw * 0.5, 0, Math.PI * 0.5);
          } else {
            ctx.arc(x * cw + cw, y * ch + ch, cw * 0.5, Math.PI, Math.PI * 1.5);
          }
          ctx.stroke();
        } else if (id === "low-poly" || id === "forms") {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.beginPath();
          if ((x + y) % 2 === 0) {
            ctx.moveTo(x * cw, y * ch);
            ctx.lineTo(x * cw + cw, y * ch);
            ctx.lineTo(cx, y * ch + ch);
          } else {
            ctx.moveTo(x * cw, y * ch + ch);
            ctx.lineTo(x * cw + cw, y * ch + ch);
            ctx.lineTo(cx, y * ch);
          }
          ctx.closePath();
          ctx.fill();
        } else if (id === "blueprint" || id === "cyanotype") {
          const val = Math.round(lum * 255);
          ctx.fillStyle = id === "blueprint" ? `rgb(${Math.round(val * 0.4)},${Math.round(val * 0.78)},${val})` : `rgb(${Math.round(val * 0.32)},${Math.round(val * 0.65)},${Math.min(255, val + 40)})`;
          ctx.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
        } else if (id === "cmyk-drops") {
          const rad = (1 - lum) * cw * 0.42;
          ctx.fillStyle = "rgba(0, 180, 240, 0.7)";
          ctx.beginPath(); ctx.arc(cx - 1.5, cy, rad, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(235, 0, 140, 0.7)";
          ctx.beginPath(); ctx.arc(cx + 1.5, cy - 1, rad, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(255, 220, 0, 0.7)";
          ctx.beginPath(); ctx.arc(cx, cy + 1.5, rad, 0, Math.PI * 2); ctx.fill();
        } else if (id === "warhol" || id === "posterize") {
          const qR = Math.round(r / 85) * 85;
          const qG = Math.round(g / 85) * 85;
          const qB = Math.round(b / 85) * 85;
          ctx.fillStyle = id === "warhol" ? `hsl(${(qR + qG) % 360}, 90%, ${25 + Math.round(lum * 50)}%)` : `rgb(${qR},${qG},${qB})`;
          ctx.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
        } else if (id === "sketch" || id === "crosshatch") {
          ctx.strokeStyle = `rgba(20, 20, 24, ${Math.max(0.15, 1 - lum)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x * cw, y * ch + ch);
          ctx.lineTo(x * cw + cw, y * ch);
          if (lum < 0.45) {
            ctx.moveTo(x * cw, y * ch);
            ctx.lineTo(x * cw + cw, y * ch + ch);
          }
          ctx.stroke();
        } else {
          // Halftone / Stippling / Pointillize / Risograph / Mezzotint / Honeycomb / Specimen / Droste / Lattice
          ctx.fillStyle = id === "risograph" ? (lum > 0.5 ? "#ff5c4d" : "#1f3a93") : `rgb(${r},${g},${b})`;
          const rad = Math.max(0.8, (id === "stippling" ? 1 - lum : lum) * Math.min(cw, ch) * 0.48);
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    return;
  }

  // Pixel-shader effects (Distort, Blur, Glitch, Light & Color, Glass, Material)
  ctx.drawImage(prepared, 0, 0, w, h);
  const srcImg = ctx.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const out = ctx.createImageData(w, h);
  const dst = out.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - w / 2) / (w / 2);
      const ny = (y - h / 2) / (h / 2);
      const rad = Math.sqrt(nx * nx + ny * ny);
      let sx = x;
      let sy = y;

      if (def.engine === "distort") {
        if (id === "twirl") {
          if (rad < 0.95) {
            const ang = (1 - rad / 0.95) * 2.2;
            sx = (Math.cos(ang) * nx - Math.sin(ang) * ny) * (w / 2) + w / 2;
            sy = (Math.sin(ang) * nx + Math.cos(ang) * ny) * (h / 2) + h / 2;
          }
        } else if (id === "pinch") {
          const f = 1 + rad * 0.45;
          sx = (nx * f * w) / 2 + w / 2;
          sy = (ny * f * h) / 2 + h / 2;
        } else if (id === "spherize") {
          const f = Math.max(0.3, 1 - (1 - Math.min(1, rad)) * 0.4);
          sx = (nx * f * w) / 2 + w / 2;
          sy = (ny * f * h) / 2 + h / 2;
        } else if (id === "zigzag") {
          sx += Math.sin(y * 0.08) * 24;
        } else if (id === "ripple-distort") {
          sy += Math.sin(rad * 28 - timeMs * 0.008) * 14;
        } else if (id === "polar") {
          sx = (Math.atan2(ny, nx) / (Math.PI * 2) + 0.5) * w;
          sy = Math.min(h - 1, (rad / 1.4) * h);
        } else if (id === "shear") {
          sx += ny * 55;
        } else if (id === "smudge") {
          sx += Math.sin(y * 0.035 + x * 0.01) * 28;
        }
      } else if (def.engine === "glass") {
        if (id === "fluted-glass") {
          sx = Math.floor(x / 18) * 18 + ((x % 18) - 9) * 0.35 + 9;
        } else if (id === "cross-reeded") {
          sx = Math.floor(x / 20) * 20 + 10;
          sy = Math.floor(y / 20) * 20 + 10;
        } else if (id === "glass-orb" && rad < 0.85) {
          const f = 0.5 + rad * 0.5;
          sx = (nx * f * w) / 2 + w / 2;
          sy = (ny * f * h) / 2 + h / 2;
        } else if (id === "glass-pixel") {
          sx = Math.floor(x / 16) * 16 + 8;
          sy = Math.floor(y / 16) * 16 + 8;
        } else {
          sx += Math.sin(y * 0.14 + x * 0.05) * 10;
          sy += Math.cos(x * 0.14 + y * 0.05) * 10;
        }
      } else if (id === "kaleidoscope") {
        const ang = Math.abs(((Math.atan2(ny, nx) + Math.PI) % (Math.PI / 3)) - Math.PI / 6);
        sx = Math.cos(ang) * rad * (w / 2) + w / 2;
        sy = Math.sin(ang) * rad * (h / 2) + h / 2;
      } else if (id === "pixel-sort") {
        const rowLum = src[(y * w + x) * 4];
        if (rowLum > 110) sx = (x + Math.round((rowLum - 110) * 0.35)) % w;
      } else if (id === "digital-distortion" || id === "datamosh") {
        if (Math.floor(y / 14) % 4 === 0) sx += Math.sin(y) * 24;
      }

      const rx = Math.max(0, Math.min(w - 1, Math.round(sx)));
      const ry = Math.max(0, Math.min(h - 1, Math.round(sy)));
      const si = (ry * w + rx) * 4;
      const di = (y * w + x) * 4;
      let r = src[si];
      let g = src[si + 1];
      let b = src[si + 2];
      const lum = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;

      if (id === "thermal") {
        const [tr, tg, tb] = sampleGradientMap("Fire", lum);
        r = tr; g = tg; b = tb;
      } else if (id === "duotone") {
        const [dr, dg, db] = sampleGradientMap("Sunset", lum);
        r = dr; g = dg; b = db;
      } else if (id === "anaglyph-3d" || id === "rgb-split" || id === "aberration" || id === "prism") {
        const off = id === "anaglyph-3d" ? 8 : 5;
        const rxL = Math.max(0, rx - off);
        const rxR = Math.min(w - 1, rx + off);
        r = src[(ry * w + rxL) * 4];
        b = src[(ry * w + rxR) * 4 + 2];
      } else if (id === "edge-glow" || id === "forensics") {
        const rx2 = Math.min(w - 1, rx + 1);
        const ry2 = Math.min(h - 1, ry + 1);
        const diff =
          Math.abs(r - src[(ry * w + rx2) * 4]) +
          Math.abs(g - src[(ry2 * w + rx) * 4 + 1]);
        const edge = Math.min(255, diff * 4);
        r = id === "forensics" ? edge : Math.round(edge * 0.4);
        g = edge;
        b = id === "forensics" ? Math.round(edge * 0.4) : 255;
      } else if (id === "emboss") {
        const rx2 = Math.max(0, rx - 1);
        const ry2 = Math.max(0, ry - 1);
        const diff = r - src[(ry2 * w + rx2) * 4];
        r = g = b = clampByte(128 + diff * 2.5);
      } else if (id === "chrome" || id === "molten-metal" || id === "thin-film" || id === "petrol-sheen") {
        const wave = Math.sin(lum * 14);
        if (id === "chrome") {
          const c = clampByte((wave * 0.5 + 0.5) * 255);
          r = g = b = c;
        } else {
          r = clampByte(128 + Math.sin(lum * 10) * 120);
          g = clampByte(128 + Math.sin(lum * 10 + 2.1) * 120);
          b = clampByte(128 + Math.sin(lum * 10 + 4.2) * 120);
        }
      }

      dst[di] = r;
      dst[di + 1] = g;
      dst[di + 2] = b;
      dst[di + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);

  if (def.engine === "blur") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.filter = "blur(6px)";
    ctx.drawImage(snap, 0, 0);
    if (id === "tilt-shift") {
      ctx.filter = "none";
      ctx.drawImage(snap, 0, h * 0.34, w, h * 0.32, 0, h * 0.34, w, h * 0.32);
    }
    ctx.restore();
  }

  if (id === "crt-screen" || id === "scanline" || id === "lofi") {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
  }
}

export function renderStyleThumbnail(styleId: string, onLoad?: () => void): string {
  const item = LIBRARY_ITEMS[2] ?? LIBRARY_ITEMS[0];
  const src = loadLibrarySource(item, onLoad);
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 120;
  const def = getStyleById(styleId);
  const st: StudioState = {
    ...RETRO_TRACK_DEFAULTS,
    ...(def.defaults ?? {}),
    styleId: def.id,
    backdropMode: "Blurred Image",
    backdropSoftness: 6,
    backdropOpacity: 100,
    fontSize: 8,
    characterSetName: "Standard",
    customChars: def.defaults?.customChars ?? "@#S08Xx+=-;:. ",
    characterColorMode: "Original Palette",
    characterInk: "#ffffff",
    blendMode: def.defaults?.blendMode ?? "Normal",
    charOpacity: 100,
    invertMapping: false,
    dotGridOverlay: false,
    randomizeCharacters: false,
    uniformity: 80,
    ditherAlgorithm: "Floyd–Steinberg",
    ditherPalette: "Mono 1-bit",
    ditherChroma: "Standard",
    ditherPixelSize: 2,
    ditherStrength: 100,
    ditherContrast: 110,
    ditherThreshold: 50,
    customPaletteHex: "#000000,#ffffff",
    cellSize: 8,
    tileShape: "Square",
    hSpacing: 100,
    vSpacing: 100,
    topShade: 1.35,
    lightSide: 1.0,
    darkSide: 0.55,
    outline: 0,
    flipLight: false,
    coverage: 100,
    hideShadows: 30,
    brightness: 0,
    contrast: 20,
    exposure: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    texture: 0,
    clarity: 0,
    dehaze: 0,
    blurType: "Off",
    blurAmount: 0,
    depthEnabled: false,
    depthParallax: 0,
    depthFog: 0,
    depthFalloff: 50,
    animationEnabled: false,
    animationType: "Signature",
    animationSpeed: 3,
    animationStyle: "Wave",
    animationIntensity: 0,
    animationRandomness: 0,
    lightsEnabled: false,
    lights: [],
    colorPreset: "None",
    photoFilter: "None",
    tint: "#FF0000",
    tintOpacity: 0,
    colorBlend: "Multiply",
    saturation: 100,
    vibrance: 0,
    hue: 0,
    gradientMap: "None",
    grayscale: 0,
    invertImage: false,
    blackAndWhite: false,
    bwMix: [0, 0, 0, 0, 0, 0, 0, 0],
    postFXEnabled: {} as Record<PostFXId, boolean>,
    postFXParams: {} as never,
    maskEnabled: false,
    maskTool: "Freehand",
    maskBrushSize: 30,
    maskShowOverlay: false,
    maskInvert: false,
    textLayers: [],
    activeTextId: null,
    crop: { x: 0, y: 0, w: 1, h: 1, rotation: 0, straighten: 0, flipX: false, flipY: false, ratio: "Free" },
    styleIntensity: 65,
    styleScale: 8,
    styleDetail: 65,
    styleSeed: 1,
  };
  renderStudioCanvas(c, src, st, 0, null, { width: 160, height: 120, skipText: true, skipPostFX: true });
  return c.toDataURL("image/jpeg", 0.75);
}

function createEffectSnapshot(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const snap = document.createElement("canvas");
  snap.width = canvas.width;
  snap.height = canvas.height;
  snap.getContext("2d")!.drawImage(canvas, 0, 0);
  return snap;
}

function effectHash(x: number, y: number, timeMs = 0): number {
  let hash = Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.floor(timeMs / 120);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return (hash >>> 0) / 4294967295;
}

function applyFaceMappingEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const snap = createEffectSnapshot(canvas);
  const snapCtx = snap.getContext("2d", { willReadFrequently: true })!;
  const src = snapCtx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  const cx = (Number(params.positionX ?? 50) / 100) * w;
  const cy = (Number(params.positionY ?? 50) / 100) * h;
  const radius = Math.min(w, h) * (Number(params.radius ?? 42) / 100);
  const amount = Number(params.amount ?? 35) / 100;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      let sx = x;
      let sy = y;
      if (dist < radius) {
        const norm = dist / Math.max(1, radius);
        const warp = 1 + amount * (1 - norm) * 0.48;
        sx = cx + dx * warp;
        sy = cy + dy * warp;
      }
      const sampleX = Math.max(0, Math.min(w - 1, Math.round(sx)));
      const sampleY = Math.max(0, Math.min(h - 1, Math.round(sy)));
      const srcIndex = (sampleY * w + sampleX) * 4;
      const dstIndex = (y * w + x) * 4;
      out.data[dstIndex] = src.data[srcIndex];
      out.data[dstIndex + 1] = src.data[srcIndex + 1];
      out.data[dstIndex + 2] = src.data[srcIndex + 2];
      out.data[dstIndex + 3] = 255;
    }
  }

  ctx.putImageData(out, 0, 0);
  const mesh = Number(params.mesh ?? 50) / 100;
  if (mesh > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${0.06 + mesh * 0.12})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 0.72, radius, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 1; i < 7; i += 1) {
      const offset = (i / 7 - 0.5) * radius * 1.35;
      ctx.beginPath();
      ctx.moveTo(cx + offset, cy - radius);
      ctx.quadraticCurveTo(cx + offset * 0.45, cy, cx + offset, cy + radius);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function applySplitRenderEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const snap = createEffectSnapshot(canvas);
  const segments = Math.max(2, Math.min(24, Math.round(Number(params.segments ?? 6))));
  const offset = Number(params.offset ?? 18);
  const jitter = Number(params.jitter ?? 20);
  const direction = String(params.direction ?? "Horizontal");
  const vertical = direction === "Vertical";
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < segments; i += 1) {
    const size = vertical ? w / segments : h / segments;
    const start = Math.round(i * size);
    const end = Math.round((i + 1) * size);
    const shift = (i % 2 === 0 ? 1 : -1) * (offset + effectHash(i, 4) * jitter);
    ctx.save();
    ctx.beginPath();
    if (vertical) ctx.rect(start, 0, end - start, h);
    else ctx.rect(0, start, w, end - start);
    ctx.clip();
    ctx.drawImage(snap, vertical ? shift : 0, vertical ? 0 : shift);
    ctx.restore();
  }
  ctx.restore();
}

function applySegmentedBlurEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const snap = createEffectSnapshot(canvas);
  const segments = Math.max(2, Math.min(24, Math.round(Number(params.segments ?? 6))));
  const amount = Number(params.amount ?? 30);
  const focus = Number(params.focus ?? 50) / 100;
  const vertical = String(params.direction ?? "Horizontal") === "Vertical";
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < segments; i += 1) {
    const size = vertical ? w / segments : h / segments;
    const start = Math.round(i * size);
    const end = Math.round((i + 1) * size);
    const center = (start + end) / 2;
    const position = vertical ? center / w : center / h;
    const blur = amount * (0.25 + Math.abs(position - focus) * 1.5);
    ctx.save();
    ctx.beginPath();
    if (vertical) ctx.rect(start, 0, end - start, h);
    else ctx.rect(0, start, w, end - start);
    ctx.clip();
    ctx.filter = `blur(${blur.toFixed(1)}px)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function applyDatamoshEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>,
  timeMs: number
) {
  const w = canvas.width;
  const h = canvas.height;
  const snap = createEffectSnapshot(canvas);
  const blockSize = Math.max(4, Math.round(Number(params.blockSize ?? 24)));
  const amount = Number(params.amount ?? 45) / 100;
  const drift = Number(params.drift ?? 35);
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y += blockSize) {
    for (let x = 0; x < w; x += blockSize) {
      const bw = Math.min(blockSize, w - x);
      const bh = Math.min(blockSize, h - y);
      const seed = effectHash(x / blockSize, y / blockSize, timeMs);
      const shiftX = Math.round((seed - 0.5) * drift * amount * 2);
      const shiftY = Math.round((effectHash(y / blockSize, x / blockSize, timeMs) - 0.5) * drift * amount);
      const sx = Math.max(0, Math.min(w - bw, x + shiftX));
      const sy = Math.max(0, Math.min(h - bh, y + shiftY));
      ctx.drawImage(snap, sx, sy, bw, bh, x, y, bw, bh);
    }
  }
  ctx.restore();
}

function applyFlashLightEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const cx = (Number(params.positionX ?? 50) / 100) * w;
  const cy = (Number(params.positionY ?? 50) / 100) * h;
  const radius = Math.min(w, h) * (Number(params.radius ?? 45) / 100);
  const intensity = Number(params.intensity ?? 60) / 100;
  const color = String(params.color ?? "#ffffff");
  const rgb = hexToRgb(color);
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gradient.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${intensity})`);
  gradient.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${intensity * 0.45})`);
  gradient.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function applyReceiptTicketEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const contrast = 1 + Number(params.contrast ?? 35) / 100;
  const texture = Number(params.texture ?? 20) / 100;
  const ink = hexToRgb(String(params.ink ?? "#17130f"));
  const paper = hexToRgb(String(params.paper ?? "#f3ead7"));
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = (y * w + x) * 4;
      const luma = (data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722) / 255;
      const adjusted = Math.max(0, Math.min(1, (luma - 0.5) * contrast + 0.5));
      const grain = (effectHash(x, y) - 0.5) * texture;
      const inkAmount = Math.max(0, Math.min(1, 1 - adjusted + grain));
      data[index] = paper[0] * (1 - inkAmount) + ink[0] * inkAmount;
      data[index + 1] = paper[1] * (1 - inkAmount) + ink[1] * inkAmount;
      data[index + 2] = paper[2] * (1 - inkAmount) + ink[2] * inkAmount;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  ctx.restore();
}

function applyCrtEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const snap = createEffectSnapshot(canvas);
  const curvature = Number(params.curvature ?? 25) / 100;
  const scanlines = Number(params.scanlines ?? 45) / 100;
  const glow = Number(params.glow ?? 35) / 100;
  const tint = String(params.tint ?? "#ff67d4");
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1 + curvature * 0.035, 1 + curvature * 0.035);
  ctx.translate(-w / 2, -h / 2);
  ctx.filter = `contrast(${1.1 + curvature * 0.35}) saturate(${1.15 + glow * 0.45})`;
  ctx.drawImage(snap, 0, 0);
  ctx.filter = "none";
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = glow * 0.18;
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = scanlines * 0.32;
  ctx.fillStyle = "#000000";
  const spacing = Math.max(2, Math.round(6 - scanlines * 3));
  for (let y = 0; y < h; y += spacing) ctx.fillRect(0, y, w, 1);
  ctx.restore();
}

function applyOneBitDitherEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const threshold = Number(params.threshold ?? 128);
  const contrast = 1 + Number(params.contrast ?? 35) / 100;
  const invert = Boolean(params.invert);
  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = (y * w + x) * 4;
      const luma = (data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722);
      const adjusted = Math.max(0, Math.min(255, (luma - 127.5) * contrast + 127.5));
      const dither = (bayer[y % 4][x % 4] / 15 - 0.5) * 72;
      let value = adjusted + dither >= threshold ? 255 : 0;
      if (invert) value = 255 - value;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function applyPinkPhosphorEffect(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  params: Record<string, number | string | boolean>
) {
  const w = canvas.width;
  const h = canvas.height;
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const tint = hexToRgb(String(params.tint ?? "#ff2e93"));
  const contrast = 1 + Number(params.contrast ?? 30) / 100;
  const glow = Number(params.glow ?? 45) / 100;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = (y * w + x) * 4;
      const luma = (data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722) / 255;
      const adjusted = Math.max(0, Math.min(1, (luma - 0.5) * contrast + 0.5));
      data[index] = clampByte(tint[0] * adjusted + 255 * glow * adjusted * adjusted);
      data[index + 1] = clampByte(tint[1] * adjusted * 0.45);
      data[index + 2] = clampByte(tint[2] * adjusted + 70 * glow * adjusted);
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = Number(params.scanlines ?? 35) / 100 * 0.45;
  ctx.fillStyle = "#000000";
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  ctx.restore();
}

function applyAdjustment(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effect: FlowEffectNodeData
) {
  const param = (key: string) => Number(effect.params[key] ?? 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;

  if (effect.effectId === "exposure") {
    // Gain is applied in linear light, like a camera stop.
    const gain = 2 ** param("stops");
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = 255 * Math.min(1, (v / 255) ** 2.2 * gain) ** (1 / 2.2);
    for (let i = 0; i < d.length; i += 4) {
      d[i] = lut[d[i]];
      d[i + 1] = lut[d[i + 1]];
      d[i + 2] = lut[d[i + 2]];
    }
  } else if (effect.effectId === "tone") {
    const shadows = param("shadows") * 0.6;
    const highlights = param("highlights") * 0.6;
    const warmth = param("temperature") * 0.4;
    for (let i = 0; i < d.length; i += 4) {
      const luma = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      const lift = shadows * (1 - luma) ** 2 + highlights * luma ** 2;
      d[i] += lift + warmth;
      d[i + 1] += lift;
      d[i + 2] += lift - warmth;
    }
  } else {
    // Clarity: boost or soften the difference from a blurred copy.
    const soft = document.createElement("canvas");
    soft.width = w;
    soft.height = h;
    const softCtx = soft.getContext("2d", { willReadFrequently: true })!;
    softCtx.filter = `blur(${Math.max(1, Math.round(Math.min(w, h) / 150))}px)`;
    softCtx.drawImage(ctx.canvas, 0, 0);
    const b = softCtx.getImageData(0, 0, w, h).data;
    const k = param("clarity") / 100;
    for (let i = 0; i < d.length; i += 4) {
      for (let c = 0; c < 3; c++) d[i + c] += (d[i + c] - b[i + c]) * k;
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function applySingleFlowEffect(
  canvas: HTMLCanvasElement,
  effect: FlowEffectNodeData,
  baseState: StudioState,
  timeMs: number
) {
  if (!effect.enabled) return;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  if (effect.effectId === "faceMapping") {
    applyFaceMappingEffect(ctx, canvas, effect.params);
    return;
  }
  if (effect.effectId === "splitRender") {
    applySplitRenderEffect(ctx, canvas, effect.params);
    return;
  }
  if (effect.effectId === "segmentedBlur") {
    applySegmentedBlurEffect(ctx, canvas, effect.params);
    return;
  }
  if (effect.effectId === "datamosh") {
    applyDatamoshEffect(ctx, canvas, effect.params, timeMs);
    return;
  }
  if (effect.effectId === "flashLight") {
    applyFlashLightEffect(ctx, canvas, effect.params);
    return;
  }
  if (effect.effectId === "receiptTicket") {
    applyReceiptTicketEffect(ctx, canvas, effect.params);
    return;
  }
  if (effect.effectId === "crt") {
    applyCrtEffect(ctx, canvas, effect.params);
    return;
  }
  if (effect.effectId === "oneBitDither") {
    applyOneBitDitherEffect(ctx, canvas, effect.params);
    return;
  }
  if (effect.effectId === "pinkPhosphor") {
    applyPinkPhosphorEffect(ctx, canvas, effect.params);
    return;
  }

  if (["exposure", "tone", "clarity"].includes(effect.effectId)) {
    applyAdjustment(ctx, w, h, effect);
    return;
  }

  if (effect.category === "Colour") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    ctx.save();
    if (effect.effectId === "grayscale") {
      ctx.filter = `grayscale(${Number(effect.params.amount ?? 100)}%)`;
      ctx.drawImage(snap, 0, 0);
    } else if (effect.effectId === "saturation") {
      const sat = Number(effect.params.saturation ?? 140);
      const vib = Number(effect.params.vibrance ?? 0);
      ctx.filter = `saturate(${Math.max(0, sat + vib * 0.5)}%)`;
      ctx.drawImage(snap, 0, 0);
    } else if (effect.effectId === "colorAdjust") {
      const hue = Number(effect.params.hue ?? 0);
      ctx.filter = hue ? `hue-rotate(${hue}deg)` : "none";
      ctx.drawImage(snap, 0, 0);
      const tintOp = Number(effect.params.tintOpacity ?? 0);
      if (tintOp > 0) {
        ctx.filter = "none";
        ctx.globalCompositeOperation = "color";
        ctx.globalAlpha = tintOp / 100;
        ctx.fillStyle = String(effect.params.tint ?? "#38BDF8");
        ctx.fillRect(0, 0, w, h);
      }
    }
    ctx.restore();
    return;
  }

  if (effect.category === "Blur & Lens") {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    snap.getContext("2d")!.drawImage(canvas, 0, 0);
    const rawAmt = Number(effect.params.amount ?? 35);
    const amt = rawAmt * 0.22;

    if (effect.effectId === "Directional") {
      const angleRad = (Number(effect.params.angle ?? 0) * Math.PI) / 180;
      const steps = 6;
      const dist = Math.max(2, rawAmt * 0.28);
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 1 / steps;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1) - 0.5;
        ctx.drawImage(snap, Math.cos(angleRad) * dist * t, Math.sin(angleRad) * dist * t);
      }
      ctx.restore();
      return;
    }

    if (effect.effectId === "Zoom") {
      const steps = 5;
      const maxScale = 1 + (rawAmt / 100) * 0.24;
      const focusX = Math.max(0, Math.min(100, Number(effect.params.focusX ?? 50))) / 100;
      const focusY = Math.max(0, Math.min(100, Number(effect.params.focusY ?? 50))) / 100;
      ctx.save();
      ctx.globalAlpha = 0.3;
      for (let i = 1; i <= steps; i++) {
        const sc = 1 + ((maxScale - 1) * i) / steps;
        const dw = w * sc;
        const dh = h * sc;
        ctx.drawImage(snap, focusX * (w - dw), focusY * (h - dh), dw, dh);
      }
      ctx.restore();
      return;
    }

    if (effect.effectId === "Radial") {
      ctx.save();
      ctx.filter = `blur(${(amt * 1.1).toFixed(1)}px)`;
      ctx.drawImage(snap, 0, 0);
      ctx.filter = "none";
      const centerX = (Math.max(0, Math.min(100, Number(effect.params.centerX ?? 50))) / 100) * w;
      const centerY = (Math.max(0, Math.min(100, Number(effect.params.centerY ?? 50))) / 100) * h;
      ctx.beginPath();
      ctx.arc(centerX, centerY, Math.min(w, h) * 0.28, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(snap, 0, 0);
      ctx.restore();
      return;
    }

    if (effect.effectId === "Glassy") {
      const cell = Math.max(4, Math.round(4 + (rawAmt / 100) * 10));
      ctx.save();
      ctx.filter = `blur(${(amt * 0.55).toFixed(1)}px)`;
      ctx.drawImage(snap, 0, 0);
      ctx.filter = "none";
      ctx.globalAlpha = 0.35;
      for (let x = 0; x < w; x += cell) {
        ctx.drawImage(snap, x, 0, cell, h, x + (x % (cell * 2) === 0 ? 2 : -2), 0, cell, h);
      }
      ctx.restore();
      return;
    }

    if (effect.effectId === "Perspective") {
      ctx.save();
      ctx.filter = `blur(${(amt * 1.15).toFixed(1)}px)`;
      ctx.drawImage(snap, 0, 0);
      ctx.filter = "none";
      const focus = Math.max(0, Math.min(100, Number(effect.params.focus ?? 48))) / 100;
      ctx.beginPath();
      ctx.rect(0, h * focus, w, h * (1 - focus));
      ctx.clip();
      ctx.drawImage(snap, 0, 0);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.filter =
      effect.effectId === "Lens"
        ? `blur(${amt.toFixed(1)}px) contrast(1.08) saturate(1.12)`
        : `blur(${amt.toFixed(1)}px)`;
    ctx.drawImage(snap, 0, 0);
    if (effect.effectId === "Tilt-Shift") {
      ctx.filter = "none";
      const focus = Math.max(0, Math.min(100, Number(effect.params.focus ?? 50))) / 100;
      const sharpHeight = h * 0.32;
      const sharpY = Math.max(0, Math.min(h - sharpHeight, focus * h - sharpHeight / 2));
      ctx.drawImage(snap, 0, sharpY, w, sharpHeight, 0, sharpY, w, sharpHeight);
    }
    ctx.restore();
    return;
  }

  // Post FX node
  const pfxId = effect.effectId as PostFXId;
  const cloned: StudioState = {
    ...baseState,
    postFXEnabled: { ...baseState.postFXEnabled, [pfxId]: true },
    postFXParams: {
      ...baseState.postFXParams,
      [pfxId]: { ...(baseState.postFXParams[pfxId] as object), ...effect.params },
    },
  };
  applyPostFXChain(ctx, canvas, cloned, timeMs, [pfxId]);
}

export function renderEffectThumbnail(
  effectItem: { id: string; label: string; category: "Colour" | "Blur & Lens" | "Post FX"; defaults: Record<string, number | string | boolean> },
  sampleItem: LibraryItem,
  baseState: StudioState,
  onLoad?: () => void
): string {
  const src = loadLibrarySource(sampleItem, onLoad);
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return "";
  drawCoverImage(ctx, src, 160, 120);

  const previewParams: Record<string, number | string | boolean> = { ...effectItem.defaults };
  if (effectItem.id === "saturation") previewParams.saturation = 200;
  if (effectItem.id === "colorAdjust") {
    previewParams.hue = 42;
    previewParams.tintOpacity = 38;
  }
  if (effectItem.id === "levels") {
    previewParams.blackPoint = 35;
    previewParams.whitePoint = 210;
  }
  if (effectItem.id === "curves") {
    previewParams.gamma = 1.45;
    previewParams.gain = 1.2;
  }
  if (effectItem.id === "vignette") previewParams.amount = 78;
  if (effectItem.id === "scanLines") {
    previewParams.intensity = 65;
    previewParams.spacing = 2;
  }
  if (effectItem.id === "glitch") previewParams.intensity = 42;
  if (effectItem.id === "rgbSplit") previewParams.offset = 5;
  if (effectItem.id === "pixelate") previewParams.size = 7;

  applySingleFlowEffect(
    c,
    {
      effectId: effectItem.id as FlowEffectNodeData["effectId"],
      label: effectItem.label,
      category: effectItem.category,
      enabled: true,
      params: previewParams,
    },
    baseState,
    1200
  );
  return c.toDataURL("image/jpeg", 0.78);
}

export async function exportStudioOutput(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  scale: 1 | 2 | 3 | 4,
  state: StudioState,
  filenameBase = "glyphlab"
): Promise<number | null> {
  if (format === "PNG" || format === "JPG") {
    const sourceWidth = canvas.width;
    const sourceHeight = canvas.height;
    if (sourceWidth < 1 || sourceHeight < 1) throw new Error("The canvas has no image to export.");
    const maxDimension = 8192;
    const maxPixels = 40_000_000;
    const safeScale = Math.min(
      scale,
      maxDimension / Math.max(sourceWidth, sourceHeight),
      Math.sqrt(maxPixels / (sourceWidth * sourceHeight))
    );
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.floor(sourceWidth * safeScale));
    out.height = Math.max(1, Math.floor(sourceHeight * safeScale));
    const ctx = out.getContext("2d");
    if (!ctx) throw new Error("Could not create an image export canvas.");
    if (format === "JPG") {
      ctx.fillStyle = "#0b0a09";
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    const mime = format === "JPG" ? "image/jpeg" : "image/png";
    const blob = await new Promise<Blob>((resolve, reject) => {
      out.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("The browser could not encode this image. Try a smaller export size."));
      }, mime, 0.94);
    });
    const actualScale = Math.min(out.width / sourceWidth, out.height / sourceHeight);
    downloadFile(blob, `${filenameBase}-${state.styleId}-${actualScale.toFixed(2)}x.${format.toLowerCase()}`);
    return actualScale;
  }

  // Text-like formats sample the rendered canvas and are an approximation of the selected renderer.
  const cols = Math.max(48, Math.round(canvas.width / Math.max(4, state.fontSize * 0.72)));
  const rows = Math.max(24, Math.round(cols * (canvas.height / canvas.width) * 0.55));
  const tmp = document.createElement("canvas");
  tmp.width = cols;
  tmp.height = rows;
  const tCtx = tmp.getContext("2d", { willReadFrequently: true })!;
  tCtx.drawImage(canvas, 0, 0, cols, rows);
  const px = tCtx.getImageData(0, 0, cols, rows).data;
  const ramp = Array.from(state.customChars || ALL_CHARACTER_SETS[state.characterSetName] || "@#S08Xx+=-;:. ");
  const safeRamp = ramp.length > 0 ? ramp : ["@", "#", "+", ".", " "];

  const lines: string[] = [];
  const matrix: { ch: string; color: string }[][] = [];

  for (let y = 0; y < rows; y++) {
    let line = "";
    const rowArr: { ch: string; color: string }[] = [];
    for (let x = 0; x < cols; x++) {
      const o = (y * cols + x) * 4;
      const r = px[o];
      const g = px[o + 1];
      const b = px[o + 2];
      const lum = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
      const ch = safeRamp[Math.round((1 - lum) * (safeRamp.length - 1))];
      line += ch;
      rowArr.push({ ch, color: `rgb(${r},${g},${b})` });
    }
    lines.push(line);
    matrix.push(rowArr);
  }

  if (format === "Text") {
    const text = `# Approximation — sampled from the rendered canvas; style-specific layout may differ.\n${lines.join("\n")}`;
    downloadFile(new Blob([text], { type: "text/plain;charset=utf-8" }), `${filenameBase}.txt`);
  } else if (format === "Markdown") {
    const content = lines.join("\n");
    const longestFence = Math.max(0, ...Array.from(content.matchAll(/`+/g), (match) => match[0].length));
    const fence = "`".repeat(Math.max(3, longestFence + 1));
    const md = `# GlyphLab — ${getStyleById(state.styleId).name}\n\n> Approximation sampled from the rendered canvas; style-specific layout may differ.\n\n${fence}text\n${content}\n${fence}\n`;
    downloadFile(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${filenameBase}.md`);
  } else if (format === "JSON") {
    const json = JSON.stringify({
      style: state.styleId,
      approximate: true,
      note: "Sampled from the rendered canvas; style-specific layout may differ.",
      cols,
      rows,
      grid: matrix,
    }, null, 2);
    downloadFile(new Blob([json], { type: "application/json;charset=utf-8" }), `${filenameBase}.json`);
  } else if (format === "HTML") {
    const htmlRows = matrix
      .map(
        (row) =>
          row.map((cell) => `<span style="color:${cell.color}">${escapeHtml(cell.ch)}</span>`).join("")
      )
      .join("\n");
    const html = `<!doctype html><html><body style="margin:0;background:#0a0a0a;color:#aaa;display:grid;place-items:center;min-height:100vh"><main><p>Approximation sampled from the rendered canvas; style-specific layout may differ.</p><pre style="font:11px/1.05 monospace;margin:24px">${htmlRows}</pre></main></body></html>`;
    downloadFile(new Blob([html], { type: "text/html;charset=utf-8" }), `${filenameBase}.html`);
  } else if (format === "SVG") {
    const cw = 8;
    const ch = 13;
    const svgCells = matrix
      .flatMap((row, y) =>
        row.map((cell, x) =>
          cell.ch === " "
            ? ""
            : `<text x="${x * cw}" y="${y * ch + 10}" fill="${cell.color}">${escapeHtml(cell.ch)}</text>`
        )
      )
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cw}" height="${rows * ch}" viewBox="0 0 ${cols * cw} ${rows * ch}" style="background:#0a0a0a;font:11px monospace"><!-- Approximation sampled from the rendered canvas; style-specific layout may differ. -->${svgCells}</svg>`;
    downloadFile(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${filenameBase}.svg`);
  }
  return null;
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

// ─── Animated exports (GIF / MP4) ────────────────────────────────────────────

export const GIF_EXPORT_FPS = 12;

/**
 * Encode a GIF from a sequence of frames.
 * `captureFrame` must render frame `index` (0-based) and return its pixel data.
 */
export async function encodeGif(
  frameCount: number,
  delayMs: number,
  width: number,
  height: number,
  captureFrame: (index: number) => Promise<Uint8ClampedArray>,
  filename: string,
  onProgress?: (p: number) => void
): Promise<void> {
  const gif = GIFEncoder();
  let palette: number[][] | null = null;
  for (let i = 0; i < frameCount; i++) {
    const data = await captureFrame(i);
    if (!palette) palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, width, height, { palette, delay: delayMs, repeat: 0, first: i === 0 });
    onProgress?.((i + 1) / frameCount);
    // Yield to the event loop so the UI stays responsive
    await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  downloadFile(new Blob([gif.bytes() as unknown as BlobPart], { type: "image/gif" }), filename);
}

/**
 * Render and encode an opaque video on a fixed timeline using WebCodecs.
 */
export async function recordRenderedVideo(options: {
  width: number;
  height: number;
  durationMs: number;
  filename: string;
  renderFrame: (ctx: CanvasRenderingContext2D, timeMs: number, width: number, height: number) => void | Promise<void>;
  onProgress?: (p: number) => void;
  signal?: AbortSignal;
}): Promise<"mp4" | "webm"> {
  return renderAndExportVideo(options);
}

/**
 * Render a canvas to a video file (MP4 when the browser supports it, WebM otherwise)
 * using a fixed frame timeline and WebCodecs.
 */
export async function recordCanvasVideo(
  canvas: HTMLCanvasElement,
  durationMs: number,
  filename: string,
  onProgress?: (p: number) => void
): Promise<"mp4" | "webm"> {
  return recordRenderedVideo({
    width: canvas.width,
    height: canvas.height,
    durationMs,
    filename,
    onProgress,
    renderFrame: (ctx, _t, w, h) => {
      ctx.drawImage(canvas, 0, 0, w, h);
    },
  });
}

