/**
 * Retroman (multi-level dithering) and ImageTrack (blob tracking HUD) engines.
 *
 * Both are pure canvas functions: they draw into `ctx` from the already prepared
 * (cropped / colour-adjusted) source canvas, so the Studio and the Flow graph use
 * exactly the same code path through renderStudioCanvas().
 */
import type { StudioState, TrackShape } from "./types";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "").replace("#", "").trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const n = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 0..1 hash for per-region decisions (does not change frame to frame). */
function hash01(a: number, b: number, seed: number): number {
  let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519) ^ Math.imul(seed + 3266489917, 374761393);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/* ------------------------------------------------------------------ */
/* RETROMAN                                                            */
/* ------------------------------------------------------------------ */

const BAYER_2 = [
  [0, 2],
  [3, 1],
];
const BAYER_8: number[][] = (() => {
  // Recursive construction: B(2n) = [[4B, 4B+2], [4B+3, 4B+1]]
  let m: number[][] = [[0]];
  for (let size = 1; size < 8; size *= 2) {
    const next: number[][] = Array.from({ length: size * 2 }, () => new Array(size * 2).fill(0));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v + BAYER_2[0][0];
        next[y][x + size] = v + BAYER_2[0][1];
        next[y + size][x] = v + BAYER_2[1][0];
        next[y + size][x + size] = v + BAYER_2[1][1];
      }
    }
    m = next;
  }
  return m;
})();

/**
 * Tonal-layer dithering. `level` = number of output tones (2 = pure 1-bit).
 * Pixels are quantised to `level` evenly spaced tones between the dark and
 * light colour; the algorithm decides how the quantisation error is spread.
 */
export function renderRetromanEngine(
  ctx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  w: number,
  h: number,
  state: StudioState
) {
  const px = clamp(Math.round(state.retroScale), 1, 32);
  const cols = Math.max(8, Math.floor(w / px));
  const rows = Math.max(8, Math.floor(h / px));
  const L = clamp(Math.round(state.retroLevel), 2, 16);
  const steps = L - 1;

  const sample = document.createElement("canvas");
  sample.width = cols;
  sample.height = rows;
  const sCtx = sample.getContext("2d", { willReadFrequently: true })!;
  sCtx.drawImage(src, 0, 0, cols, rows);
  const img = sCtx.getImageData(0, 0, cols, rows);
  const d = img.data;

  // Brightness / contrast come from the shared Intensity group (-100..100)
  const cF = (100 + state.contrast) / 100;
  const bO = state.brightness / 100;
  const lum = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const o = i * 4;
    const raw = (d[o] * 0.2126 + d[o + 1] * 0.7152 + d[o + 2] * 0.0722) / 255;
    lum[i] = clamp((raw - 0.5) * cF + 0.5 + bO, 0, 1);
  }

  const idxOut = new Uint8Array(cols * rows);
  const algo = state.retroAlgorithm;

  if (algo === "Floyd–Steinberg" || algo === "Atkinson") {
    const buf = lum.slice();
    const spread = (x: number, y: number, e: number) => {
      if (x < 0 || x >= cols || y < 0 || y >= rows) return;
      buf[y * cols + x] += e;
    };
    for (let y = 0; y < rows; y++) {
      const ltr = algo === "Atkinson" || y % 2 === 0; // FS uses serpentine scanning
      const dir = ltr ? 1 : -1;
      for (let i = 0; i < cols; i++) {
        const x = ltr ? i : cols - 1 - i;
        const old = buf[y * cols + x];
        const k = clamp(Math.round(old * steps), 0, steps);
        idxOut[y * cols + x] = k;
        const err = old - k / steps;
        if (algo === "Floyd–Steinberg") {
          spread(x + dir, y, (err * 7) / 16);
          spread(x - dir, y + 1, (err * 3) / 16);
          spread(x, y + 1, (err * 5) / 16);
          spread(x + dir, y + 1, (err * 1) / 16);
        } else {
          // Atkinson only propagates 6/8 of the error: crisper, higher contrast
          const e = err / 8;
          spread(x + 1, y, e);
          spread(x + 2, y, e);
          spread(x - 1, y + 1, e);
          spread(x, y + 1, e);
          spread(x + 1, y + 1, e);
          spread(x, y + 2, e);
        }
      }
    }
  } else {
    const period = 5;
    const c45 = Math.SQRT1_2;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let t: number;
        if (algo === "Bayer 8×8") {
          t = (BAYER_8[y & 7][x & 7] + 0.5) / 64;
        } else {
          // Clustered dot: 45° Euclidean spot function (dot centre = highest threshold)
          const u = (x * c45 + y * c45) / period;
          const v = (-x * c45 + y * c45) / period;
          t = 0.5 + 0.25 * (Math.cos(2 * Math.PI * u) + Math.cos(2 * Math.PI * v));
        }
        const val = lum[y * cols + x];
        idxOut[y * cols + x] = clamp(Math.floor(val * steps + t), 0, steps);
      }
    }
  }

  // Map tone index -> colour ramp (dark -> light)
  const dark = hexToRgb(state.retroColorDark);
  const light = hexToRgb(state.retroColorLight);
  const ramp: [number, number, number][] = [];
  for (let k = 0; k <= steps; k++) {
    const f = k / steps;
    ramp.push([
      Math.round(dark[0] + (light[0] - dark[0]) * f),
      Math.round(dark[1] + (light[1] - dark[1]) * f),
      Math.round(dark[2] + (light[2] - dark[2]) * f),
    ]);
  }
  for (let i = 0; i < cols * rows; i++) {
    const c = ramp[idxOut[i]];
    const o = i * 4;
    d[o] = c[0];
    d[o + 1] = c[1];
    d[o + 2] = c[2];
    d[o + 3] = 255;
  }
  sCtx.putImageData(img, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sample, 0, 0, w, h);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* IMAGETRACK                                                          */
/* ------------------------------------------------------------------ */

interface Blob {
  cx: number;
  cy: number;
  x0: number;
  y0: number;
  bw: number;
  bh: number;
  area: number;
}

function detectBlobs(src: HTMLCanvasElement, w: number, h: number, state: StudioState): Blob[] {
  const gw = Math.min(240, Math.max(32, Math.round(w)));
  const scale = gw / w;
  const gh = Math.max(24, Math.round(h * scale));
  const g = document.createElement("canvas");
  g.width = gw;
  g.height = gh;
  const gctx = g.getContext("2d", { willReadFrequently: true })!;
  gctx.drawImage(src, 0, 0, gw, gh);
  const data = gctx.getImageData(0, 0, gw, gh).data;

  const lo = Math.min(state.trackRangeMin, state.trackRangeMax) / 100;
  const hi = Math.max(state.trackRangeMin, state.trackRangeMax) / 100;
  const mask = new Uint8Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) {
    const o = i * 4;
    const l = (data[o] * 0.2126 + data[o + 1] * 0.7152 + data[o + 2] * 0.0722) / 255;
    const inside = l >= lo && l <= hi;
    mask[i] = (state.trackInvert ? !inside : inside) ? 1 : 0;
  }

  // Connected components (8-connectivity), iterative flood fill
  const seen = new Uint8Array(gw * gh);
  const stack = new Int32Array(gw * gh);
  const blobs: Blob[] = [];
  for (let start = 0; start < gw * gh; start++) {
    if (!mask[start] || seen[start]) continue;
    let sp = 0;
    stack[sp++] = start;
    seen[start] = 1;
    let minX = gw, maxX = 0, minY = gh, maxY = 0, sx = 0, sy = 0, area = 0;
    while (sp > 0) {
      const p = stack[--sp];
      const x = p % gw;
      const y = (p / gw) | 0;
      area++;
      sx += x;
      sy += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= gh) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= gw || (dx === 0 && dy === 0)) continue;
          const q = ny * gw + nx;
          if (mask[q] && !seen[q]) {
            seen[q] = 1;
            stack[sp++] = q;
          }
        }
      }
    }
    if (area < 3) continue; // ignore single-pixel noise
    blobs.push({
      cx: ((sx / area) + 0.5) / scale,
      cy: ((sy / area) + 0.5) / scale,
      x0: minX / scale,
      y0: minY / scale,
      bw: (maxX - minX + 1) / scale,
      bh: (maxY - minY + 1) / scale,
      area,
    });
  }

  blobs.sort((a, b) => b.area - a.area || a.cx - b.cx);
  let kept: Blob[];
  if (state.trackFilterMode === "Count") {
    kept = blobs.slice(0, clamp(Math.round(state.trackBlobCount), 1, 120));
  } else {
    // Size mode: keep regions whose area is at least N% of the biggest one
    const biggest = blobs[0]?.area ?? 0;
    const minArea = biggest * (clamp(state.trackBlobSize, 0, 100) / 100) * 0.5;
    kept = blobs.filter((b) => b.area >= minArea).slice(0, 120);
  }
  return kept;
}

function shapePath(ctx: CanvasRenderingContext2D, shape: TrackShape, x: number, y: number, w: number, h: number) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.beginPath();
  if (shape === "Circle") {
    ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (shape === "Diamond") {
    ctx.moveTo(cx, y);
    ctx.lineTo(x + w, cy);
    ctx.lineTo(cx, y + h);
    ctx.lineTo(x, cy);
    ctx.closePath();
  } else if (shape === "Cross") {
    const tx = w / 3;
    const ty = h / 3;
    ctx.moveTo(x + tx, y);
    ctx.lineTo(x + 2 * tx, y);
    ctx.lineTo(x + 2 * tx, y + ty);
    ctx.lineTo(x + w, y + ty);
    ctx.lineTo(x + w, y + 2 * ty);
    ctx.lineTo(x + 2 * tx, y + 2 * ty);
    ctx.lineTo(x + 2 * tx, y + h);
    ctx.lineTo(x + tx, y + h);
    ctx.lineTo(x + tx, y + 2 * ty);
    ctx.lineTo(x, y + 2 * ty);
    ctx.lineTo(x, y + ty);
    ctx.lineTo(x + tx, y + ty);
    ctx.closePath();
  } else {
    ctx.rect(x, y, w, h);
  }
}

interface Pt {
  x: number;
  y: number;
}

function strokeLink(
  ctx: CanvasRenderingContext2D,
  a: Pt,
  b: Pt,
  style: StudioState["trackLineStyle"],
  rng: () => number,
  bend: number
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  if (style === "Straight") {
    ctx.lineTo(b.x, b.y);
  } else if (style === "Curved") {
    const off = len * 0.28 * bend;
    ctx.quadraticCurveTo((a.x + b.x) / 2 + nx * off, (a.y + b.y) / 2 + ny * off, b.x, b.y);
  } else if (style === "Snake") {
    const n = Math.max(14, Math.round(len / 5));
    const waves = 2 + Math.round(Math.abs(bend) * 2);
    const amp = Math.min(22, len * 0.09);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const wob = Math.sin(t * Math.PI * 2 * waves) * amp * Math.sin(t * Math.PI);
      ctx.lineTo(a.x + dx * t + nx * wob, a.y + dy * t + ny * wob);
    }
  } else {
    const n = Math.max(4, Math.round(len / 16));
    const amp = Math.min(18, len * 0.07) + 2;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const j = (rng() - 0.5) * 2 * amp;
      ctx.lineTo(a.x + dx * t + nx * j, a.y + dy * t + ny * j);
    }
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
}

export function renderImageTrackEngine(
  ctx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  w: number,
  h: number,
  state: StudioState,
  timeMs = 0
) {
  // 1. Base picture
  if (state.trackShowSource) {
    ctx.drawImage(src, 0, 0, w, h);
  } else {
    ctx.fillStyle = "#050507";
    ctx.fillRect(0, 0, w, h);
  }

  const blobs = detectBlobs(src, w, h, state);
  if (blobs.length === 0) return;

  const seed = Math.round(state.styleSeed || 1);
  // Only re-roll the "crazy" randomness over time when the style is animated
  const frame = state.animationEnabled ? Math.floor(timeMs / 110) : 0;
  const rng = mulberry32(seed * 7919 + frame * 104729);

  const minDim = Math.min(w, h);
  const crazy = clamp(state.trackCrazy, 0, 100) / 100;
  const sizeK = clamp(state.trackBoundSize, 20, 300) / 100;
  const stroke = clamp(state.trackStroke, 0.5, 8);

  const frameCol = state.trackFrameColor;
  const lineCol = state.trackSeparateColors ? state.trackLineColor : frameCol;
  const textCol = state.trackSeparateColors ? state.trackTextColor : frameCol;

  // 2. Geometry of every tracked region (box, optionally jittered)
  const boxes = blobs.map((b, i) => {
    let bw: number;
    let bh: number;
    if (state.trackSameSize) {
      bw = bh = Math.max(10, minDim * 0.07 * sizeK);
    } else {
      bw = Math.max(10, b.bw * sizeK);
      bh = Math.max(10, b.bh * sizeK);
    }
    const jx = crazy ? (rng() - 0.5) * crazy * bw * 0.8 : 0;
    const jy = crazy ? (rng() - 0.5) * crazy * bh * 0.8 : 0;
    const cx = b.cx + jx;
    const cy = b.cy + jy;
    return { i, cx, cy, x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
  });

  // 3. Connections
  const rate = clamp(state.trackConnRate, 0, 100) / 100;
  const edges = new Map<string, [number, number]>();
  const addEdge = (a: number, b: number) => {
    if (a === b) return;
    const k = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (!edges.has(k)) edges.set(k, [a, b]);
  };
  const nearestOf = (i: number, count: number) =>
    boxes
      .filter((_, j) => j !== i)
      .map((o) => ({ j: o.i, d: Math.hypot(o.cx - boxes[i].cx, o.cy - boxes[i].cy) }))
      .sort((p, q) => p.d - q.d)
      .slice(0, count)
      .map((e) => e.j);

  if (rate > 0 && boxes.length > 1) {
    if (state.trackConnection === "Chain") {
      const order = [...boxes].sort((a, b) => a.cx - b.cx || a.cy - b.cy);
      for (let k = 0; k < order.length - 1; k++) {
        if (hash01(order[k].i, order[k + 1].i, seed) < rate) addEdge(order[k].i, order[k + 1].i);
      }
    } else {
      for (const bx of boxes) {
        if (hash01(bx.i, 17, seed) >= rate) continue;
        if (state.trackConnection === "Nearest") {
          nearestOf(bx.i, rate > 0.66 ? 2 : 1).forEach((j) => addEdge(bx.i, j));
        } else if (state.trackConnection === "Mesh") {
          nearestOf(bx.i, 3).forEach((j) => addEdge(bx.i, j));
        } else {
          const j = Math.floor(hash01(bx.i, 91, seed) * boxes.length);
          addEdge(bx.i, j);
        }
      }
    }
  }

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = stroke;
  if (state.trackDashed) ctx.setLineDash([clamp(state.trackDashSize, 1, 40), clamp(state.trackGapSize, 1, 40)]);

  let hub: Pt | null = null;
  if (state.trackHub) {
    hub = {
      x: boxes.reduce((s, b) => s + b.cx, 0) / boxes.length,
      y: boxes.reduce((s, b) => s + b.cy, 0) / boxes.length,
    };
    for (const bx of boxes) {
      if (hash01(bx.i, 53, seed) < Math.max(rate, 0.15)) {
        const bend = hash01(bx.i, 7, seed) * 2 - 1;
        strokeLink(ctx, hub, { x: bx.cx, y: bx.cy }, state.trackLineStyle, rng, bend);
      }
    }
  }
  edges.forEach(([a, b]) => {
    const bend = hash01(a, b, seed) * 2 - 1;
    strokeLink(ctx, { x: boxes[a].cx, y: boxes[a].cy }, { x: boxes[b].cx, y: boxes[b].cy }, state.trackLineStyle, rng, bend || 0.5);
  });
  ctx.setLineDash([]);
  if (hub) {
    ctx.fillStyle = lineCol;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, Math.max(3, stroke * 2.2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Region frames
  const scratch = document.createElement("canvas");
  for (const bx of boxes) {
    ctx.save();
    ctx.lineWidth = stroke;
    ctx.strokeStyle = frameCol;
    ctx.fillStyle = frameCol;
    const rs = state.trackRegionStyle;

    if (rs === "Pixelate" || rs === "Invert") {
      shapePath(ctx, state.trackShape, bx.x, bx.y, bx.w, bx.h);
      ctx.save();
      ctx.clip();
      if (rs === "Pixelate") {
        const tw = Math.max(2, Math.round(bx.w / 9));
        const th = Math.max(2, Math.round(bx.h / 9));
        scratch.width = tw;
        scratch.height = th;
        const sctx = scratch.getContext("2d")!;
        sctx.drawImage(src, (bx.x / w) * src.width, (bx.y / h) * src.height, (bx.w / w) * src.width, (bx.h / h) * src.height, 0, 0, tw, th);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(scratch, 0, 0, tw, th, bx.x, bx.y, bx.w, bx.h);
        ctx.imageSmoothingEnabled = true;
      } else {
        ctx.globalCompositeOperation = "difference";
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx.x, bx.y, bx.w, bx.h);
      }
      ctx.restore();
      shapePath(ctx, state.trackShape, bx.x, bx.y, bx.w, bx.h);
      ctx.stroke();
    } else if (rs === "Corners" && state.trackShape === "Rectangle") {
      const c = Math.max(4, Math.min(bx.w, bx.h) * 0.28);
      ctx.beginPath();
      ctx.moveTo(bx.x, bx.y + c); ctx.lineTo(bx.x, bx.y); ctx.lineTo(bx.x + c, bx.y);
      ctx.moveTo(bx.x + bx.w - c, bx.y); ctx.lineTo(bx.x + bx.w, bx.y); ctx.lineTo(bx.x + bx.w, bx.y + c);
      ctx.moveTo(bx.x + bx.w, bx.y + bx.h - c); ctx.lineTo(bx.x + bx.w, bx.y + bx.h); ctx.lineTo(bx.x + bx.w - c, bx.y + bx.h);
      ctx.moveTo(bx.x + c, bx.y + bx.h); ctx.lineTo(bx.x, bx.y + bx.h); ctx.lineTo(bx.x, bx.y + bx.h - c);
      ctx.stroke();
    } else {
      shapePath(ctx, state.trackShape, bx.x, bx.y, bx.w, bx.h);
      if (rs === "Filled") {
        ctx.globalAlpha = 0.22;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Labels
  if (state.trackText) {
    const fs = clamp(state.trackFontSize, 6, 48);
    ctx.save();
    ctx.font = `600 ${fs}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    for (const bx of boxes) {
      let label: string;
      if (state.trackTextContent === "Count") label = String(bx.i + 1);
      else if (state.trackTextContent === "Random") label = String(Math.floor(rng() * 1000)).padStart(3, "0");
      else label = `x: ${Math.round(bx.cx)} y: ${Math.round(bx.cy)}`;

      let ty = bx.cy;
      ctx.textBaseline = "middle";
      if (state.trackTextPosition === "Above") {
        ctx.textBaseline = "alphabetic";
        ty = bx.y - 4;
      } else if (state.trackTextPosition === "Below") {
        ty = bx.y + bx.h + 4;
        ctx.textBaseline = "top";
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.strokeText(label, bx.cx, ty);
      ctx.fillStyle = textCol;
      ctx.fillText(label, bx.cx, ty);
    }
    ctx.restore();
  }
}
