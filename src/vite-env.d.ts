/// <reference types="vite/client" />

declare module "gifenc" {
  export type Palette = number[][];
  export function GIFEncoder(): {
    finish(): void;
    bytes(): Uint8Array;
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options?: { palette?: Palette; delay?: number; repeat?: number },
    ): void;
  };
  export function quantize(pixels: Uint8Array | Uint8ClampedArray, maxColors: number): Palette;
  export function applyPalette(pixels: Uint8Array | Uint8ClampedArray, palette: Palette): Uint8Array;
}
