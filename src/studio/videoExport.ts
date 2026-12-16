import {
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
  getFirstEncodableVideoCodec,
  type VideoCodec,
} from "mediabunny";

export type VideoExportFormat = "mp4" | "webm";

export interface RenderedVideoExportOptions {
  width: number;
  height: number;
  durationMs: number;
  filename: string;
  renderFrame: (
    ctx: CanvasRenderingContext2D,
    timeMs: number,
    width: number,
    height: number
  ) => void | Promise<void>;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

const EXPORT_FPS = 30;
const EXPORT_BITRATE_720P = 12_000_000;

const FORMAT_CANDIDATES: Array<{
  format: "mp4" | "webm";
  codecs: VideoCodec[];
}> = [
  { format: "mp4", codecs: ["avc"] },
  { format: "webm", codecs: ["vp9", "vp8"] },
];

function throwIfAborted(signal?: AbortSignal) {
  if (!signal?.aborted) return;
  if (signal.reason instanceof Error) throw signal.reason;
  throw new DOMException("Video export was canceled.", "AbortError");
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

async function exportCandidate(
  canvas: HTMLCanvasElement,
  candidate: (typeof FORMAT_CANDIDATES)[number],
  options: RenderedVideoExportOptions,
  frameCount: number,
  frameDurationSeconds: number
): Promise<VideoExportFormat | null> {
  const { width, height, signal } = options;
  const pixelScale = (width * height) / (1280 * 720);
  const bitrate = Math.max(2_000_000, Math.round(EXPORT_BITRATE_720P * pixelScale));
  const quality = new Quality({
    bitrate,
    bitrateMode: "variable",
  });
  const codec = await getFirstEncodableVideoCodec(candidate.codecs, {
    width,
    height,
    frameRate: EXPORT_FPS,
    quality,
  });
  throwIfAborted(signal);
  if (!codec) return null;

  const target = new BufferTarget();
  const format =
    candidate.format === "mp4"
      ? new Mp4OutputFormat()
      : new WebMOutputFormat();
  const output = new Output({ format, target });
  const source = new CanvasSource(canvas, {
    codec,
    quality,
    keyFrameInterval: 2,
  });
  output.addVideoTrack(source, { frameRate: EXPORT_FPS });

  try {
    await output.start();
    throwIfAborted(signal);

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Could not create the video export canvas.");

    for (let index = 0; index < frameCount; index += 1) {
      throwIfAborted(signal);
      ctx.fillStyle = "#0b0a09";
      ctx.fillRect(0, 0, width, height);
      await options.renderFrame(ctx, index * frameDurationSeconds * 1000, width, height);
      await source.add(index * frameDurationSeconds, frameDurationSeconds);
      options.onProgress?.((index + 1) / frameCount);
    }

    throwIfAborted(signal);
    await output.finalize();
    throwIfAborted(signal);

    const buffer = target.buffer;
    if (!buffer) throw new Error("The video export buffer was not created.");
    downloadBlob(
      new Blob([buffer], { type: format.mimeType }),
      `${options.filename}.${candidate.format}`
    );
    return candidate.format;
  } finally {
    if (output.state !== "finalized" && output.state !== "canceled") {
      await output.cancel();
    }
  }
}

/**
 * Renders a fixed frame timeline and encodes it with WebCodecs/Mediabunny.
 * Unlike MediaRecorder, this does not wait for real time or depend on animation frames.
 */
export async function renderAndExportVideo(
  options: RenderedVideoExportOptions
): Promise<VideoExportFormat> {
  const width = Math.max(2, options.width & ~1);
  const height = Math.max(2, options.height & ~1);
  const durationSeconds = Math.max(0.001, options.durationMs / 1000);
  const frameCount = Math.max(2, Math.round(durationSeconds * EXPORT_FPS));
  const frameDurationSeconds = durationSeconds / frameCount;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.style.cssText =
    "position:fixed;left:-99999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
  document.body.appendChild(canvas);

  let lastError: unknown;
  try {
    for (const candidate of FORMAT_CANDIDATES) {
      throwIfAborted(options.signal);
      try {
        const result = await exportCandidate(
          canvas,
          candidate,
          { ...options, width, height },
          frameCount,
          frameDurationSeconds
        );
        if (result) return result;
      } catch (error) {
        throwIfAborted(options.signal);
        lastError = error;
      }
    }
  } finally {
    canvas.remove();
  }

  if (lastError instanceof Error) throw lastError;
  throw new Error("This browser cannot encode MP4 or WebM video.");
}
