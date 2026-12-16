import { applyStyleDefaults, DEFAULT_STUDIO_STATE } from "../studio/catalog";
import { applySingleFlowEffect, renderStudioCanvas } from "../studio/renderer";
import type {
  FlowGraphState,
  FlowMaskConfig,
  FlowMaskMathOp,
  FlowMaskType,
  FlowMixOperation,
  FlowMultiMixDriver,
  FlowNode,
  StudioState,
} from "../studio/types";
import { FlowGraphRuntime, getFlowExecutionPlan } from "./engine";

export interface FlowRenderPacket {
  canvas: HTMLCanvasElement;
  originalSource: HTMLCanvasElement | null;
  maskField?: Float32Array;
  width: number;
  height: number;
}

export interface FlowRenderCallbacks {
  getSourceImage: (node: FlowNode) => HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
  drawCoverImage: (
    ctx: CanvasRenderingContext2D,
    src: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    w: number,
    h: number
  ) => void;
  drawContainImage: (
    ctx: CanvasRenderingContext2D,
    src: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    w: number,
    h: number
  ) => void;
  compositeSourceCanvas: (
    ctx: CanvasRenderingContext2D,
    sourceCanvas: HTMLCanvasElement,
    node: FlowNode,
    w: number,
    h: number
  ) => void;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const span = Math.max(0.0001, edge1 - edge0);
  const t = clamp01((x - edge0) / span);
  return t * t * (3 - 2 * t);
};

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function canvasToMaskField(canvas: HTMLCanvasElement, w: number, h: number): Float32Array {
  const tmp = canvas.width === w && canvas.height === h ? canvas : createCanvas(w, h);
  if (tmp !== canvas) {
    const tCtx = tmp.getContext("2d", { willReadFrequently: true });
    tCtx?.drawImage(canvas, 0, 0, w, h);
  }
  const ctx = tmp.getContext("2d", { willReadFrequently: true });
  const field = new Float32Array(w * h);
  if (!ctx) {
    field.fill(1);
    return field;
  }
  const data = ctx.getImageData(0, 0, w, h).data;
  for (let i = 0, p = 0; i < field.length; i++, p += 4) {
    const luma = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
    field[i] = luma * (data[p + 3] / 255);
  }
  return field;
}

export function maskFieldToCanvas(field: Float32Array, w: number, h: number): HTMLCanvasElement {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let i = 0, p = 0; i < field.length; i++, p += 4) {
    const v = Math.round(clamp01(field[i]) * 255);
    data[p] = v;
    data[p + 1] = v;
    data[p + 2] = v;
    data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function generateMaskField(
  maskType: FlowMaskType,
  config: FlowMaskConfig | undefined,
  sourceCanvas: HTMLCanvasElement | null,
  w: number,
  h: number
): Float32Array {
  const minVal = clamp01((config?.min ?? 35) / 100);
  const maxVal = clamp01((config?.max ?? 100) / 100);
  const feather = clamp01((config?.feather ?? 15) / 100) + 0.005;
  const angleRad = ((config?.angle ?? 0) * Math.PI) / 180;
  const offset = clamp01((config?.offset ?? 50) / 100);
  const scale = Math.max(1, config?.scale ?? 6);
  const centerX = clamp01((config?.centerX ?? 50) / 100);
  const centerY = clamp01((config?.centerY ?? 50) / 100);
  const radius = Math.max(0.02, (config?.radius ?? 45) / 100);
  const invert = Boolean(config?.invert);

  const field = new Float32Array(w * h);

  if (maskType === "luminance" || maskType === "edge" || maskType === "subject") {
    const luma = sourceCanvas ? canvasToMaskField(sourceCanvas, w, h) : new Float32Array(w * h).fill(0.5);

    if (maskType === "luminance") {
      const lo = Math.min(minVal, maxVal);
      const hi = Math.max(minVal, maxVal);
      for (let i = 0; i < field.length; i++) {
        const v = luma[i];
        const up = smoothstep(lo - feather, lo + feather, v);
        const down = 1 - smoothstep(hi - feather, hi + feather, v);
        field[i] = up * down;
      }
    } else if (maskType === "edge") {
      for (let y = 0; y < h; y++) {
        const ym = Math.max(0, y - 1);
        const yp = Math.min(h - 1, y + 1);
        for (let x = 0; x < w; x++) {
          const xm = Math.max(0, x - 1);
          const xp = Math.min(w - 1, x + 1);
          const tl = luma[ym * w + xm];
          const tc = luma[ym * w + x];
          const tr = luma[ym * w + xp];
          const ml = luma[y * w + xm];
          const mr = luma[y * w + xp];
          const bl = luma[yp * w + xm];
          const bc = luma[yp * w + x];
          const br = luma[yp * w + xp];
          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const mag = clamp01(Math.sqrt(gx * gx + gy * gy) * (scale / 3));
          field[y * w + x] = smoothstep(minVal - feather, minVal + feather, mag);
        }
      }
    } else {
      // "subject": combines center-radial weight + local contrast so foreground subjects stand out
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        const ym = Math.max(0, y - 2);
        const yp = Math.min(h - 1, y + 2);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const xm = Math.max(0, x - 2);
          const xp = Math.min(w - 1, x + 2);
          const dx = nx - centerX;
          const dy = ny - centerY;
          const radial = 1 - smoothstep(radius * 0.5, radius + feather, Math.sqrt(dx * dx + dy * dy));
          const c = luma[y * w + x];
          const localAvg = (luma[ym * w + x] + luma[yp * w + x] + luma[y * w + xm] + luma[y * w + xp]) * 0.25;
          const detail = clamp01(Math.abs(c - localAvg) * 6);
          field[y * w + x] = clamp01(radial * 0.72 + detail * 0.45 * radial);
        }
      }
    }
  } else if (maskType === "radial") {
    const aspect = w / Math.max(1, h);
    for (let y = 0; y < h; y++) {
      const ny = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x++) {
        const nx = x / Math.max(1, w - 1);
        const dx = (nx - centerX) * aspect;
        const dy = ny - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        field[y * w + x] = 1 - smoothstep(radius - feather, radius + feather, dist);
      }
    }
  } else if (maskType === "linear") {
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);
    for (let y = 0; y < h; y++) {
      const ny = y / Math.max(1, h - 1) - 0.5;
      for (let x = 0; x < w; x++) {
        const nx = x / Math.max(1, w - 1) - 0.5;
        const proj = nx * cosA + ny * sinA + 0.5;
        field[y * w + x] = smoothstep(offset - feather, offset + feather, proj);
      }
    }
  } else if (maskType === "checker") {
    const cells = Math.max(2, Math.round(scale * 2));
    for (let y = 0; y < h; y++) {
      const cy = Math.floor((y / Math.max(1, h)) * cells);
      for (let x = 0; x < w; x++) {
        const cx = Math.floor((x / Math.max(1, w)) * cells);
        field[y * w + x] = (cx + cy) % 2 === 0 ? 1 : 0;
      }
    }
  } else if (maskType === "noise") {
    for (let y = 0; y < h; y++) {
      const ny = (y / Math.max(1, h)) * scale;
      for (let x = 0; x < w; x++) {
        const nx = (x / Math.max(1, w)) * scale;
        const n = valueNoise2D(nx, ny) * 0.65 + valueNoise2D(nx * 2.1, ny * 2.1) * 0.35;
        field[y * w + x] = smoothstep(minVal - feather, minVal + feather, n);
      }
    }
  } else if (maskType === "chroma") {
    const cleanHex = (config?.colorHex ?? "#c9a45c").replace("#", "").trim();
    const n = parseInt(cleanHex.length === 3 ? cleanHex.replace(/(.)/g, "$1$1") : cleanHex.slice(0, 6), 16);
    const tr = Number.isNaN(n) ? 201 : (n >> 16) & 255;
    const tg = Number.isNaN(n) ? 164 : (n >> 8) & 255;
    const tb = Number.isNaN(n) ? 92 : n & 255;
    const tol = Math.max(0.03, (config?.tolerance ?? 35) / 100);
    const srcCtx = sourceCanvas?.getContext("2d", { willReadFrequently: true });
    if (srcCtx) {
      const data = srcCtx.getImageData(0, 0, w, h).data;
      for (let i = 0, p = 0; i < field.length; i++, p += 4) {
        const dr = (data[p] - tr) / 255;
        const dg = (data[p + 1] - tg) / 255;
        const db = (data[p + 2] - tb) / 255;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db) / 1.732;
        field[i] = 1 - smoothstep(tol - feather, tol + feather, dist);
      }
    }
  } else if (maskType === "voronoi") {
    const cells = Math.max(2, Math.round(scale * 1.5));
    for (let y = 0; y < h; y++) {
      const gy = (y / Math.max(1, h)) * cells;
      const cy = Math.floor(gy);
      for (let x = 0; x < w; x++) {
        const gx = (x / Math.max(1, w)) * cells;
        const cx = Math.floor(gx);
        let bestDist = 99;
        let bestId = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = cx + ox;
            const ny = cy + oy;
            const px = nx + hash2D(nx * 13 + 1, ny * 29 + 7);
            const py = ny + hash2D(nx * 41 + 3, ny * 17 + 11);
            const d = (gx - px) * (gx - px) + (gy - py) * (gy - py);
            if (d < bestDist) {
              bestDist = d;
              bestId = hash2D(nx + 101, ny + 211);
            }
          }
        }
        field[y * w + x] = smoothstep(minVal - feather, minVal + feather, bestId);
      }
    }
  }

  if (invert) {
    for (let i = 0; i < field.length; i++) field[i] = 1 - field[i];
  }
  return field;
}

export function applyMaskMath(
  op: FlowMaskMathOp,
  a: Float32Array,
  b: Float32Array | undefined,
  value = 50,
  w = 1,
  h = 1
): Float32Array {
  if (op === "feather" && w > 1 && h > 1) {
    const radius = Math.max(1, Math.min(24, Math.round((value / 100) * 18)));
    const temp = new Float32Array(a.length);
    const out = new Float32Array(a.length);
    // Horizontal pass
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let sum = 0;
        let count = 0;
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(w - 1, x + radius);
        for (let k = x0; k <= x1; k++) {
          sum += a[row + k];
          count++;
        }
        temp[row + x] = sum / count;
      }
    }
    // Vertical pass
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(h - 1, y + radius);
      for (let x = 0; x < w; x++) {
        let sum = 0;
        let count = 0;
        for (let k = y0; k <= y1; k++) {
          sum += temp[k * w + x];
          count++;
        }
        out[y * w + x] = sum / count;
      }
    }
    return out;
  }

  const out = new Float32Array(a.length);
  const k = clamp01(value / 100);
  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b ? b[i] : k;
    switch (op) {
      case "invert":
        out[i] = 1 - va;
        break;
      case "multiply":
        out[i] = va * vb;
        break;
      case "max":
        out[i] = va > vb ? va : vb;
        break;
      case "subtract":
        out[i] = clamp01(va - vb);
        break;
      case "ramp":
        out[i] = smoothstep(Math.max(0, k - 0.15), Math.min(1, k + 0.15), va);
        break;
      default:
        out[i] = va;
        break;
    }
  }
  return out;
}

function compositeMultiSlots(
  slots: HTMLCanvasElement[],
  driverMode: FlowMultiMixDriver,
  externalMask: Float32Array | undefined,
  originalSource: HTMLCanvasElement | null,
  featherPct: number,
  seed: number,
  w: number,
  h: number
): HTMLCanvasElement {
  if (slots.length === 0) return createCanvas(w, h);
  if (slots.length === 1) return slots[0];

  let driver: Float32Array;
  if (driverMode === "mask" && externalMask) {
    driver = externalMask;
  } else if (driverMode === "radial") {
    driver = generateMaskField("radial", { radius: 65, feather: 45, invert: true }, originalSource, w, h);
  } else if (driverMode === "linear") {
    driver = generateMaskField("linear", { angle: (seed * 37) % 360, offset: 50, feather: 45 }, originalSource, w, h);
  } else if (driverMode === "checker") {
    driver = new Float32Array(w * h);
    const cells = Math.max(2, (seed % 6) + 3);
    for (let y = 0; y < h; y++) {
      const cy = Math.floor((y / Math.max(1, h)) * cells);
      for (let x = 0; x < w; x++) {
        const cx = Math.floor((x / Math.max(1, w)) * cells);
        driver[y * w + x] = ((cx + cy) % slots.length) / Math.max(1, slots.length - 1);
      }
    }
  } else if (driverMode === "voronoi") {
    driver = new Float32Array(w * h);
    const cells = Math.max(3, (seed % 8) + 4);
    for (let y = 0; y < h; y++) {
      const gy = (y / Math.max(1, h)) * cells;
      const cy = Math.floor(gy);
      for (let x = 0; x < w; x++) {
        const gx = (x / Math.max(1, w)) * cells;
        const cx = Math.floor(gx);
        let bestDist = 99;
        let bestVal = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = cx + ox;
            const ny = cy + oy;
            const px = nx + hash2D(nx * 19 + seed, ny * 31 + seed);
            const py = ny + hash2D(nx * 43 + seed, ny * 11 + seed);
            const d = (gx - px) * (gx - px) + (gy - py) * (gy - py);
            if (d < bestDist) {
              bestDist = d;
              bestVal = hash2D(nx + seed * 7, ny + seed * 13);
            }
          }
        }
        driver[y * w + x] = bestVal;
      }
    }
  } else {
    // "bands": luminance of clean originalSource (or slot 0)
    driver = canvasToMaskField(originalSource ?? slots[0], w, h);
  }

  const slotData = slots.map((c) => {
    const ctx = c.getContext("2d", { willReadFrequently: true });
    return ctx ? ctx.getImageData(0, 0, w, h).data : new Uint8ClampedArray(w * h * 4);
  });

  const out = createCanvas(w, h);
  const outCtx = out.getContext("2d");
  if (!outCtx) return slots[0];
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;
  const n = slots.length;
  const feather = clamp01(featherPct / 100) * 0.48;
  const len = w * h;

  for (let i = 0, p = 0; i < len; i++, p += 4) {
    const t = clamp01(driver[i]) * (n - 1);
    const idx0 = Math.min(n - 1, Math.floor(t));
    const idx1 = Math.min(n - 1, idx0 + 1);
    const frac = t - idx0;
    const w1 = feather <= 0.005 ? (frac >= 0.5 ? 1 : 0) : smoothstep(0.5 - feather, 0.5 + feather, frac);
    const w0 = 1 - w1;
    const s0 = slotData[idx0];
    const s1 = slotData[idx1];
    dst[p] = Math.round(s0[p] * w0 + s1[p] * w1);
    dst[p + 1] = Math.round(s0[p + 1] * w0 + s1[p + 1] * w1);
    dst[p + 2] = Math.round(s0[p + 2] * w0 + s1[p + 2] * w1);
    dst[p + 3] = Math.round(s0[p + 3] * w0 + s1[p + 3] * w1);
  }
  outCtx.putImageData(outImg, 0, 0);
  return out;
}

function mixOpToComposite(op: FlowMixOperation): GlobalCompositeOperation {
  switch (op) {
    case "add":
      return "lighter";
    case "multiply":
      return "multiply";
    case "screen":
      return "screen";
    case "overlay":
      return "overlay";
    case "difference":
      return "difference";
    case "darken":
      return "darken";
    case "lighten":
      return "lighten";
    case "color-dodge":
      return "color-dodge";
    default:
      return "source-over";
  }
}

export function compositeWithMask(
  baseCanvas: HTMLCanvasElement,
  topCanvas: HTMLCanvasElement,
  maskField: Float32Array | undefined,
  mixRatio: number,
  op: FlowMixOperation,
  w: number,
  h: number
): HTMLCanvasElement {
  const blended = createCanvas(w, h);
  const bCtx = blended.getContext("2d", { willReadFrequently: true });
  if (!bCtx) return topCanvas;

  bCtx.drawImage(baseCanvas, 0, 0, w, h);
  bCtx.globalCompositeOperation = mixOpToComposite(op);
  bCtx.drawImage(topCanvas, 0, 0, w, h);
  bCtx.globalCompositeOperation = "source-over";

  const strength = clamp01(mixRatio);
  if (!maskField && strength >= 0.999) {
    return blended;
  }

  const baseCtx = baseCanvas.getContext("2d", { willReadFrequently: true });
  if (!baseCtx) return blended;

  const baseData = baseCtx.getImageData(0, 0, w, h).data;
  const topImg = bCtx.getImageData(0, 0, w, h);
  const topData = topImg.data;
  const len = w * h;

  for (let i = 0, p = 0; i < len; i++, p += 4) {
    const m = maskField ? clamp01(maskField[i]) * strength : strength;
    const inv = 1 - m;
    topData[p] = Math.round(baseData[p] * inv + topData[p] * m);
    topData[p + 1] = Math.round(baseData[p + 1] * inv + topData[p + 1] * m);
    topData[p + 2] = Math.round(baseData[p + 2] * inv + topData[p + 2] * m);
    topData[p + 3] = Math.round(baseData[p + 3] * inv + topData[p + 3] * m);
  }
  bCtx.putImageData(topImg, 0, 0);
  return blended;
}

function resolveMaskFromInput(
  packet: FlowRenderPacket | undefined,
  w: number,
  h: number
): Float32Array | undefined {
  if (!packet) return undefined;
  if (packet.maskField && packet.maskField.length === w * h) {
    return packet.maskField;
  }
  return canvasToMaskField(packet.canvas, w, h);
}

export function evaluateFlowGraphV2(
  runtime: FlowGraphRuntime,
  graph: FlowGraphState,
  targetNodeId: string,
  outW: number,
  outH: number,
  timeMs: number,
  callbacks: FlowRenderCallbacks
): HTMLCanvasElement {
  const plan = getFlowExecutionPlan(graph, targetNodeId);
  if (plan.length === 0) return createCanvas(outW, outH);

  const resultPorts = runtime.evaluatePorts<FlowRenderPacket>(
    targetNodeId,
    (node, inputsByPort, hasAnyInput): Record<string, FlowRenderPacket> => {
      const imageInputs = inputsByPort["image"] ?? [];
      const firstImage = imageInputs[0]?.value;
      const maskInput = inputsByPort["mask"]?.[0]?.value;
      const sourceOverride = inputsByPort["source"]?.[0]?.value;

      const baseCanvas = firstImage?.canvas ?? createCanvas(outW, outH);
      const originalSource = sourceOverride?.canvas ?? firstImage?.originalSource ?? null;
      const maskField = resolveMaskFromInput(maskInput, outW, outH);

      if (node.muted) {
        const passthrough: FlowRenderPacket = {
          canvas: baseCanvas,
          originalSource,
          maskField: firstImage?.maskField ?? maskField,
          width: outW,
          height: outH,
        };
        return { image: passthrough, layer: passthrough, mask: passthrough, source: passthrough };
      }

      if (node.kind === "source") {
        const rawSrc = callbacks.getSourceImage(node);
        const sourceCanvas = createCanvas(outW, outH);
        const sCtx = sourceCanvas.getContext("2d");
        if (sCtx) {
          if (node.sourceImageFit === "Fit") callbacks.drawContainImage(sCtx, rawSrc, outW, outH);
          else callbacks.drawCoverImage(sCtx, rawSrc, outW, outH);
        }
        const nextCanvas = createCanvas(outW, outH);
        const nCtx = nextCanvas.getContext("2d");
        if (nCtx) {
          if (hasAnyInput && imageInputs.length > 0) {
            nCtx.drawImage(baseCanvas, 0, 0, outW, outH);
          }
          callbacks.compositeSourceCanvas(nCtx, sourceCanvas, node, outW, outH);
        }
        const packet: FlowRenderPacket = {
          canvas: nextCanvas,
          originalSource: nextCanvas,
          width: outW,
          height: outH,
        };
        return { image: packet, source: packet };
      }

      if (node.kind === "mask") {
        const refCanvas = firstImage?.canvas ?? originalSource;
        const field = generateMaskField(node.maskType ?? "luminance", node.maskConfig, refCanvas, outW, outH);
        const preview = maskFieldToCanvas(field, outW, outH);
        const packet: FlowRenderPacket = {
          canvas: preview,
          originalSource,
          maskField: field,
          width: outW,
          height: outH,
        };
        return { mask: packet, image: packet };
      }

      if (node.kind === "maskMath") {
        const aInput = inputsByPort["A"]?.[0]?.value ?? firstImage;
        const bInput = inputsByPort["B"]?.[0]?.value;
        const fieldA = resolveMaskFromInput(aInput, outW, outH) ?? new Float32Array(outW * outH).fill(1);
        const fieldB = resolveMaskFromInput(bInput, outW, outH);
        const outField = applyMaskMath(node.maskMathOp ?? "invert", fieldA, fieldB, node.maskMathValue ?? 50, outW, outH);
        const preview = maskFieldToCanvas(outField, outW, outH);
        const packet: FlowRenderPacket = {
          canvas: preview,
          originalSource: aInput?.originalSource ?? originalSource,
          maskField: outField,
          width: outW,
          height: outH,
        };
        return { mask: packet, image: packet };
      }

      if (node.kind === "multiMix") {
        const slotIds = ["slot1", "slot2", "slot3", "slot4"] as const;
        const slotCanvases: HTMLCanvasElement[] = [];
        let slotOrig: HTMLCanvasElement | null = originalSource;
        for (const sid of slotIds) {
          const inp = inputsByPort[sid]?.[0]?.value;
          if (inp) {
            slotCanvases.push(inp.canvas);
            if (!slotOrig && inp.originalSource) slotOrig = inp.originalSource;
          }
        }
        if (slotCanvases.length === 0 && firstImage) {
          slotCanvases.push(firstImage.canvas);
        }
        const driverMode: FlowMultiMixDriver = maskInput
          ? node.multiMixMode ?? "mask"
          : node.multiMixMode === "mask"
            ? "bands"
            : node.multiMixMode ?? "bands";
        const routed = compositeMultiSlots(
          slotCanvases,
          driverMode,
          maskField,
          slotOrig,
          node.multiMixFeather ?? 25,
          node.multiMixSeed ?? 1,
          outW,
          outH
        );
        return {
          image: {
            canvas: routed,
            originalSource: slotOrig,
            width: outW,
            height: outH,
          },
        };
      }

      if (node.kind === "mix") {
        const aPacket = inputsByPort["A"]?.[0]?.value ?? firstImage;
        const bPacket = inputsByPort["B"]?.[0]?.value ?? imageInputs[1]?.value;
        const canvasA = aPacket?.canvas ?? createCanvas(outW, outH);
        const canvasB = bPacket?.canvas ?? canvasA;
        const mixStrength = (node.mix ?? 100) / 100;
        const mixed = compositeWithMask(
          canvasA,
          canvasB,
          maskField,
          mixStrength,
          node.mixOperation ?? "mix",
          outW,
          outH
        );
        const packet: FlowRenderPacket = {
          canvas: mixed,
          originalSource: aPacket?.originalSource ?? bPacket?.originalSource ?? originalSource,
          width: outW,
          height: outH,
        };
        return { image: packet };
      }

      if (node.kind === "style" && node.styleEnabled !== false) {
        const layerMode = node.styleLayerMode ?? "replace";
        const st: StudioState = {
          ...applyStyleDefaults(DEFAULT_STUDIO_STATE, node.styleId ?? "characters"),
          ...(node.styleConfig ?? {}),
          styleId: node.styleId ?? "characters",
        };
        const sampleSource =
          layerMode === "source-sample" && originalSource ? originalSource : baseCanvas;
        const styleLayer = createCanvas(outW, outH);
        renderStudioCanvas(styleLayer, sampleSource, st, timeMs, null, {
          width: outW,
          height: outH,
          skipText: true,
          transparentBackdrop: layerMode !== "replace",
        });

        let composited: HTMLCanvasElement;
        const mixStrength = (node.mix ?? 100) / 100;
        if (layerMode === "replace" && !maskField && mixStrength >= 0.999 && (node.mixBlend ?? "source-over") === "source-over") {
          composited = styleLayer;
        } else {
          composited = compositeWithMask(
            baseCanvas,
            styleLayer,
            maskField,
            mixStrength,
            (node.mixBlend as FlowMixOperation) ?? "mix",
            outW,
            outH
          );
        }

        return {
          image: { canvas: composited, originalSource, width: outW, height: outH },
          layer: { canvas: styleLayer, originalSource, width: outW, height: outH },
        };
      }

      if (node.kind === "effect" && node.effect && node.effect.enabled) {
        const fxCanvas = createCanvas(outW, outH);
        const fxCtx = fxCanvas.getContext("2d", { willReadFrequently: true });
        if (fxCtx) {
          fxCtx.drawImage(baseCanvas, 0, 0, outW, outH);
          applySingleFlowEffect(fxCanvas, node.effect, DEFAULT_STUDIO_STATE, timeMs);
        }
        const mixStrength = (node.mix ?? 100) / 100;
        const composited =
          maskField || mixStrength < 0.999 || (node.mixBlend ?? "source-over") !== "source-over"
            ? compositeWithMask(
                baseCanvas,
                fxCanvas,
                maskField,
                mixStrength,
                (node.mixBlend as FlowMixOperation) ?? "mix",
                outW,
                outH
              )
            : fxCanvas;
        return {
          image: { canvas: composited, originalSource, width: outW, height: outH },
        };
      }

      // Output or fallback multi-branch merge
      if (imageInputs.length > 1) {
        const merged = createCanvas(outW, outH);
        const mCtx = merged.getContext("2d");
        if (mCtx) {
          imageInputs.forEach((inp, idx) => {
            mCtx.globalCompositeOperation = idx > 0 ? node.mergeBlend ?? "source-over" : "source-over";
            mCtx.drawImage(inp.value.canvas, 0, 0, outW, outH);
          });
          mCtx.globalCompositeOperation = "source-over";
        }
        const outCanvas = maskField
          ? compositeWithMask(createCanvas(outW, outH), merged, maskField, 1, "mix", outW, outH)
          : merged;
        return { image: { canvas: outCanvas, originalSource, width: outW, height: outH } };
      }

      const finalCanvas = maskField
        ? compositeWithMask(createCanvas(outW, outH), baseCanvas, maskField, 1, "mix", outW, outH)
        : baseCanvas;
      return { image: { canvas: finalCanvas, originalSource, width: outW, height: outH } };
    }
  );

  return resultPorts["image"]?.canvas ?? resultPorts["mask"]?.canvas ?? createCanvas(outW, outH);
}
