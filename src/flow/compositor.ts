/**
 * The only place where two images are combined.
 *
 *   result = lerp(base, blend(base, layer), mask * opacity)     (premultiplied RGBA)
 *
 * Blend modes are the browser's native W3C implementations, so no pixel loop runs
 * unless a mask field has to be turned into a canvas.
 */
export interface CompositeOptions {
  mode?: string;
  opacity?: number; // 0..1
  mask?: Float32Array;
}

export function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

const context = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;

export function toBlendOperation(mode = "source-over"): GlobalCompositeOperation {
  if (mode === "mix" || mode === "normal") return "source-over";
  if (mode === "add") return "lighter";
  return mode as GlobalCompositeOperation;
}

function alphaCanvas(mask: Float32Array, opacity: number, w: number, h: number) {
  const canvas = createCanvas(w, h);
  const ctx = context(canvas);
  const image = ctx.createImageData(w, h);
  for (let i = 0; i < mask.length; i++) {
    image.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, mask[i])) * opacity * 255);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Never mutates its inputs, so upstream results can safely feed several branches. */
export function composite(
  base: HTMLCanvasElement,
  layer: HTMLCanvasElement,
  { mode, opacity = 1, mask }: CompositeOptions,
  w: number,
  h: number
): HTMLCanvasElement {
  const amount = Math.min(1, Math.max(0, opacity));
  const blended = createCanvas(w, h);
  const top = context(blended);
  top.drawImage(base, 0, 0, w, h);
  top.globalCompositeOperation = toBlendOperation(mode);
  top.drawImage(layer, 0, 0, w, h);
  top.globalCompositeOperation = "source-over";
  if (!mask && amount >= 0.999) return blended;

  const weight = mask ? alphaCanvas(mask, amount, w, h) : createCanvas(w, h);
  if (!mask) {
    const ctx = context(weight);
    ctx.fillStyle = `rgba(0,0,0,${amount})`;
    ctx.fillRect(0, 0, w, h);
  }
  // base * (1 - m)
  const out = createCanvas(w, h);
  const ctx = context(out);
  ctx.drawImage(base, 0, 0, w, h);
  ctx.globalCompositeOperation = "destination-out";
  ctx.drawImage(weight, 0, 0);
  // + blended * m
  top.globalCompositeOperation = "destination-in";
  top.drawImage(weight, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(blended, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  return out;
}

/** Flattens several wires on one port, bottom layer first. */
export function flatten(layers: HTMLCanvasElement[], mode: string | undefined, w: number, h: number) {
  if (layers.length === 1) return layers[0];
  const out = createCanvas(w, h);
  const ctx = context(out);
  layers.forEach((layer, index) => {
    ctx.globalCompositeOperation = index ? toBlendOperation(mode) : "source-over";
    ctx.drawImage(layer, 0, 0, w, h);
  });
  ctx.globalCompositeOperation = "source-over";
  return out;
}
