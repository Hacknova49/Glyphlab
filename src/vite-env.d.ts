/// <reference types="vite/client" />

declare module "ascii-magic-art/runtime/canvas.js" {
  import type { ArtFrame, ArtPiece } from "./ascii-art-types";

  export const PRESETS: Record<string, {
    label: string;
    width: number;
    height: number;
    fit: "contain" | "cover";
  }>;
  export function renderTo(
    canvas: HTMLCanvasElement,
    frame: ArtFrame,
    palette: Record<string, string> | undefined,
    options: {
      width: number;
      height: number;
      bg?: string;
      ink?: string;
      fit?: "contain" | "cover";
      margin?: number;
      meta?: ArtPiece;
      look?: Record<string, unknown>;
    },
  ): HTMLCanvasElement;
}

declare module "ascii-magic-art/runtime/glyphs.js" {
  export const LOOKS: Record<string, { label: string; chars: string | null }>;
}

declare module "ascii-magic-art/runtime/player.js" {
  import type { PieceModule, PieceParameters } from "./ascii-art-types";
  export function withParams(module: PieceModule, values?: PieceParameters): PieceModule;
}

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
