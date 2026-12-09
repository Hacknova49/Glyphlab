import {
  ALL_CHARACTER_SETS,
  DITHER_PALETTE_COLORS,
  getStyleById,
  LIBRARY_ITEMS,
  PHOTO_FILTERS,
} from "./catalog";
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

const sampleCache = new Map<string, HTMLCanvasElement>();

export function buildProceduralSource(item: LibraryItem): HTMLCanvasElement {
  const cached = sampleCache.get(item.id);
  if (cached) return cached;

  const w = 640;
  const h = Math.round((item.height / Math.max(1, item.width)) * w);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const [c0, c1, c2] = item.palette;

  if (item.scene === "portrait") {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, h * 0.75);
    bg.addColorStop(0, "#3b2d54");
    bg.addColorStop(0.5, "#191c2c");
    bg.addColorStop(1, "#090b12");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Dramatic rim lighting & stylized portrait silhouette + features
    const halo = ctx.createRadialGradient(w * 0.52, h * 0.38, 10, w * 0.52, h * 0.38, w * 0.42);
    halo.addColorStop(0, "rgba(75, 226, 213, 0.48)");
    halo.addColorStop(0.5, "rgba(230, 92, 123, 0.25)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Shoulders
    const coat = ctx.createLinearGradient(0, h * 0.6, w, h);
    coat.addColorStop(0, "#1c2438");
    coat.addColorStop(0.5, "#3e2648");
    coat.addColorStop(1, "#111622");
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h);
    ctx.quadraticCurveTo(w * 0.2, h * 0.64, w * 0.5, h * 0.63);
    ctx.quadraticCurveTo(w * 0.8, h * 0.64, w * 0.9, h);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = "#c9857d";
    ctx.fillRect(w * 0.43, h * 0.52, w * 0.14, h * 0.15);

    // Head with split cyan/coral lighting
    const face = ctx.createLinearGradient(w * 0.28, h * 0.22, w * 0.72, h * 0.56);
    face.addColorStop(0, "#55efe0");
    face.addColorStop(0.35, "#f1b5a2");
    face.addColorStop(0.7, "#e6647d");
    face.addColorStop(1, "#2a1930");
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.38, w * 0.18, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair silhouette
    ctx.fillStyle = "#11131e";
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.33, w * 0.205, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(w * 0.73, h * 0.46, w * 0.67, h * 0.52);
    ctx.quadraticCurveTo(w * 0.62, h * 0.29, w * 0.5, h * 0.26);
    ctx.quadraticCurveTo(w * 0.35, h * 0.29, w * 0.32, h * 0.51);
    ctx.closePath();
    ctx.fill();

    // Eyes & highlight
    ctx.fillStyle = "#12131c";
    ctx.beginPath();
    ctx.ellipse(w * 0.43, h * 0.38, 14, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(w * 0.57, h * 0.38, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(w * 0.435, h * 0.378, 3, 0, Math.PI * 2);
    ctx.arc(w * 0.575, h * 0.378, 3, 0, Math.PI * 2);
    ctx.fill();
    // Lips
    ctx.fillStyle = "#c7395c";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.47, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.scene === "neon") {
    ctx.fillStyle = "#08090d";
    ctx.fillRect(0, 0, w, h);
    const centers = [
      [0.5, 0.45],
      [0.18, 0.14],
      [0.85, 0.16],
      [0.14, 0.84],
      [0.86, 0.82],
    ];
    centers.forEach(([cx, cy], idx) => {
      const x = cx * w;
      const y = cy * h;
      const rw = idx === 0 ? w * 0.28 : w * 0.2;
      const rh = idx === 0 ? h * 0.15 : h * 0.11;
      // Tentacles
      for (let t = -3; t <= 3; t++) {
        ctx.strokeStyle = t % 2 === 0 ? "#e624ff" : "#9b24ff";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x + t * (rw * 0.24), y + rh * 0.7);
        ctx.quadraticCurveTo(x + t * (rw * 0.36), y + rh * 1.4, x + t * (rw * 0.28), y + rh * 2.1);
        ctx.stroke();
      }
      // Eye outer
      ctx.fillStyle = "#7c1fff";
      ctx.beginPath();
      ctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      // Sclera cyan
      ctx.fillStyle = "#52f7ff";
      ctx.beginPath();
      ctx.ellipse(x, y, rw * 0.82, rh * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      // Iris pink
      ctx.fillStyle = "#ff2b6b";
      ctx.beginPath();
      ctx.arc(x, y, rh * 0.65, 0, Math.PI * 2);
      ctx.fill();
      // Pupil
      ctx.fillStyle = "#0b0914";
      ctx.beginPath();
      ctx.ellipse(x, y, rh * 0.22, rh * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x - rh * 0.14, y - rh * 0.16, rh * 0.12, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (item.scene === "temple") {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#102833");
    sky.addColorStop(0.55, "#74b6ba");
    sky.addColorStop(1, "#e2a274");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    // Clouds
    ctx.fillStyle = "rgba(255, 246, 232, 0.85)";
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(w * (0.15 + i * 0.09), h * (0.28 + (i % 3) * 0.08), 54 - (i % 2) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Columns & ruins
    ctx.fillStyle = "#2b3b44";
    ctx.fillRect(w * 0.56, h * 0.22, w * 0.28, h * 0.08);
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = col % 2 === 0 ? "#d99d6e" : "#875c48";
      ctx.fillRect(w * (0.58 + col * 0.065), h * 0.3, w * 0.04, h * 0.48);
    }
    ctx.fillStyle = "#182830";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.38, h * 0.58);
    ctx.lineTo(w * 0.74, h * 0.68);
    ctx.lineTo(w, h * 0.62);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    // Foliage accent
    ctx.fillStyle = "#f28b79";
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc(w * (0.45 + (i % 4) * 0.06), h * (0.58 + Math.floor(i / 4) * 0.05), 24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c0);
    grad.addColorStop(0.55, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const orb = ctx.createRadialGradient(w * 0.64, h * 0.36, 12, w * 0.64, h * 0.36, w * 0.34);
    orb.addColorStop(0, "#fff8e8");
    orb.addColorStop(0.35, c2);
    orb.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(8, 12, 18, 0.72)";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.7);
    ctx.quadraticCurveTo(w * 0.25, h * 0.45, w * 0.52, h * 0.66);
    ctx.quadraticCurveTo(w * 0.78, h * 0.85, w, h * 0.54);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(w * 0.35, h * 0.45, 36 + i * 28, 0, Math.PI * 1.4);
      ctx.stroke();
    }
  }

  sampleCache.set(item.id, c);
  return c;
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
  const rot = ((state.crop.rotation % 360) + 360) % 360;
  if (rot !== 0) {
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    const dw = rot === 90 || rot === 270 ? targetH : targetW;
    const dh = rot === 90 || rot === 270 ? targetW : targetH;
    ctx.drawImage(source, sx, sy, cw, ch, -dw / 2, -dh / 2, dw, dh);
  } else {
    ctx.drawImage(source, sx, sy, cw, ch, 0, 0, targetW, targetH);
  }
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
    state.ditherPalette === "Original colours (preserve)"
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

export function applyPostFXChain(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  state: StudioState,
  timeMs: number,
  onlyIds?: PostFXId[]
) {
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
        const mono = (Math.random() - 0.5) * grainAmt;
        const cr = colorNoise > 0 ? (Math.random() - 0.5) * grainAmt * colorNoise : 0;
        const cg = colorNoise > 0 ? (Math.random() - 0.5) * grainAmt * colorNoise : 0;
        const cb = colorNoise > 0 ? (Math.random() - 0.5) * grainAmt * colorNoise : 0;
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
        const x = Math.floor(Math.random() * w);
        const y = Math.floor(Math.random() * h);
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
}

export function renderTextLayers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layers: TextOverlayLayer[]
) {
  for (const layer of layers) {
    if (!layer.enabled || !layer.text.trim()) continue;
    ctx.save();
    ctx.globalAlpha = layer.opacity / 100;
    const fontSizePx = Math.max(10, (layer.size / 100) * h);
    ctx.font = `${layer.italic ? "italic " : ""}${layer.weight} ${fontSizePx}px "${layer.font}", Inter, sans-serif`;
    ctx.textAlign = layer.align;
    ctx.textBaseline = "middle";

    const cx = (layer.x / 100) * w;
    const cy = (layer.y / 100) * h;
    const lines = layer.text.split("\n");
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
  options?: { width?: number; height?: number; skipText?: boolean; skipPostFX?: boolean }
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
  const styleDef = getStyleById(state.styleId);

  // 1. Backdrop
  ctx.clearRect(0, 0, outW, outH);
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

  // 2. Style Engine Render
  const engine = styleDef.engine;

  if (engine === "dither") {
    renderDitherEngine(ctx, prepared, outW, outH, state);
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
    sCtx.drawImage(prepared, 0, 0, cols, rows);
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

        let fill = `rgb(${r},${g},${b})`;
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
    sCtx.drawImage(prepared, 0, 0, cols, rows);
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
    renderExtendedStyleEngine(ctx, prepared, outW, outH, state, timeMs);
  }

  // 3. Depth Fog
  if (state.depthEnabled && state.depthFog > 0) {
    const fogGrad = ctx.createLinearGradient(0, outH * (1 - state.depthFalloff / 100), 0, outH);
    fogGrad.addColorStop(0, "rgba(180,210,235,0)");
    fogGrad.addColorStop(1, `rgba(180,210,235,${(state.depthFog / 100) * 0.55})`);
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, outW, outH);
  }

  // 4. Interactive Lights
  if (state.lightsEnabled && state.lights.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const light of state.lights) {
      const lx = light.x * outW;
      const ly = light.y * outH;
      const rad = Math.max(20, (light.radius / 100) * Math.max(outW, outH) * 0.75);
      const [lr, lg, lb] = hexToRgb(light.color || "#fff4d2");
      const alpha = light.intensity / 100;
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, rad);
      g.addColorStop(0, `rgba(${lr},${lg},${lb},${alpha})`);
      g.addColorStop(1, `rgba(${lr},${lg},${lb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.restore();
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
      ctx.save();
      if (state.maskInvert) {
        const inv = document.createElement("canvas");
        inv.width = outW;
        inv.height = outH;
        const invCtx = inv.getContext("2d")!;
        invCtx.fillStyle = "#ffffff";
        invCtx.fillRect(0, 0, outW, outH);
        invCtx.globalCompositeOperation = "destination-out";
        invCtx.drawImage(maskCanvas, 0, 0, outW, outH);
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(inv, 0, 0);
      } else {
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(maskCanvas, 0, 0, outW, outH);
      }
      ctx.restore();

      if (state.maskShowOverlay) {
        ctx.save();
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = "rgba(255, 56, 92, 0.25)";
        ctx.fillRect(0, 0, outW, outH);
        ctx.restore();
      }
    } else if (!state.maskInvert) {
      // Empty mask renders black (matches ascii-magic behavior!)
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
  timeMs: number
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

    if (id === "blueprint" || id === "cyanotype") {
      ctx.fillStyle = id === "blueprint" ? "#0a224e" : "#0b2545";
      ctx.fillRect(0, 0, w, h);
    } else if (id === "comic" || id === "risograph" || id === "sketch" || id === "crosshatch" || id === "crumpled-print") {
      ctx.fillStyle = "#f4efe6";
      ctx.fillRect(0, 0, w, h);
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

export function renderStyleThumbnail(styleId: string): string {
  const item = LIBRARY_ITEMS[0];
  const src = buildProceduralSource(item);
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 120;
  const def = getStyleById(styleId);
  const st: StudioState = {
    ...(def.defaults ?? {}),
    styleId: def.id,
    backdropMode: "Blurred Image",
    backdropSoftness: 6,
    backdropOpacity: 100,
    fontSize: 8,
    characterSetName: "Standard",
    customChars: def.defaults?.customChars ?? "@#S08Xx+=-;:. ",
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
    postFXEnabled: {} as Record<PostFXId, boolean>,
    postFXParams: {} as never,
    maskEnabled: false,
    maskTool: "Freehand",
    maskBrushSize: 30,
    maskShowOverlay: false,
    maskInvert: false,
    textLayers: [],
    activeTextId: null,
    crop: { x: 0, y: 0, w: 1, h: 1, rotation: 0, ratio: "Free" },
    styleIntensity: 65,
    styleScale: 8,
    styleDetail: 65,
    styleSeed: 1,
  };
  renderStudioCanvas(c, src, st, 0, null, { width: 160, height: 120, skipText: true, skipPostFX: true });
  return c.toDataURL("image/jpeg", 0.75);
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
      ctx.filter = `saturate(${Number(effect.params.saturation ?? 140)}%)`;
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
    const amt = Number(effect.params.amount ?? 35) * 0.22;
    ctx.save();
    ctx.filter = `blur(${amt.toFixed(1)}px)`;
    ctx.drawImage(snap, 0, 0);
    if (effect.effectId === "Tilt-Shift") {
      ctx.filter = "none";
      ctx.drawImage(snap, 0, h * 0.34, w, h * 0.32, 0, h * 0.34, w, h * 0.32);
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

export function exportStudioOutput(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  scale: 1 | 2 | 3 | 4,
  state: StudioState,
  filenameBase = "glyphlab"
) {
  if (format === "PNG" || format === "JPG") {
    const out = document.createElement("canvas");
    out.width = canvas.width * scale;
    out.height = canvas.height * scale;
    const ctx = out.getContext("2d")!;
    if (format === "JPG") {
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    const mime = format === "JPG" ? "image/jpeg" : "image/png";
    out.toBlob(
      (blob) => {
        if (!blob) return;
        downloadFile(blob, `${filenameBase}-${state.styleId}-${scale}x.${format.toLowerCase()}`);
      },
      mime,
      0.94
    );
    return;
  }

  // Text / HTML / SVG / JSON / Markdown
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
    downloadFile(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }), `${filenameBase}.txt`);
  } else if (format === "Markdown") {
    const md = `# GlyphLab — ${getStyleById(state.styleId).name}\n\n\`\`\`text\n${lines.join("\n")}\n\`\`\`\n`;
    downloadFile(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${filenameBase}.md`);
  } else if (format === "JSON") {
    const json = JSON.stringify({ style: state.styleId, cols, rows, grid: matrix }, null, 2);
    downloadFile(new Blob([json], { type: "application/json;charset=utf-8" }), `${filenameBase}.json`);
  } else if (format === "HTML") {
    const htmlRows = matrix
      .map(
        (row) =>
          row.map((cell) => `<span style="color:${cell.color}">${escapeHtml(cell.ch)}</span>`).join("")
      )
      .join("\n");
    const html = `<!doctype html><html><body style="margin:0;background:#0a0a0a;display:grid;place-items:center;min-height:100vh"><pre style="font:11px/1.05 monospace;margin:24px">${htmlRows}</pre></body></html>`;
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
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cw}" height="${rows * ch}" viewBox="0 0 ${cols * cw} ${rows * ch}" style="background:#0a0a0a;font:11px monospace">${svgCells}</svg>`;
    downloadFile(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${filenameBase}.svg`);
  }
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
  for (let i = 0; i < frameCount; i++) {
    const data = await captureFrame(i);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, width, height, { palette, delay: delayMs });
    onProgress?.((i + 1) / frameCount);
    // Yield to the event loop so the UI stays responsive
    await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  downloadFile(new Blob([gif.bytes() as unknown as BlobPart], { type: "image/gif" }), filename);
}

const VIDEO_MIME_CANDIDATES = [
  'video/mp4;codecs="avc1.42E01E"',
  "video/mp4",
  'video/webm;codecs="vp9"',
  "video/webm",
];

export function pickVideoMime(): { mime: string; ext: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") return { mime: "video/webm", ext: "webm" };
  for (const m of VIDEO_MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(m)) {
      return { mime: m, ext: m.includes("mp4") ? "mp4" : "webm" };
    }
  }
  return { mime: "video/webm", ext: "webm" };
}

/**
 * Record a canvas to a video file (MP4 when the browser supports it, WebM otherwise)
 * using MediaRecorder over canvas.captureStream().
 */
export async function recordCanvasVideo(
  canvas: HTMLCanvasElement,
  durationMs: number,
  filename: string,
  onProgress?: (p: number) => void
): Promise<"mp4" | "webm"> {
  const { mime, ext } = pickVideoMime();
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e: BlobEvent) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });
  recorder.start(250);

  const started = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const p = Math.min(1, (performance.now() - started) / durationMs);
      onProgress?.(p);
      if (p >= 1) resolve();
      else requestAnimationFrame(tick);
    };
    tick();
  });

  recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  await stopped;
  downloadFile(new Blob(chunks, { type: mime.split(";")[0] }), `${filename}.${ext}`);
  return ext;
}

