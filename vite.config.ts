import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const configuredBase = process.env.GLYPHLAB_BASE_PATH?.trim();
const base = configuredBase
  ? `/${configuredBase.replace(/^\/+|\/+$/g, "")}/`
  : "/";
const isCloudflareStaticAssetsBuild = process.env.GLYPHLAB_CLOUDFLARE_STATIC_ASSETS === "1";
const MAX_CLOUDFLARE_ASSET_BYTES = 25 * 1024 * 1024;
const aistudioDir = path.resolve(rootDir, "public/assets/aistudio");
const videoDir = path.resolve(rootDir, "public/assets/video");
const thumbnailDir = path.join(aistudioDir, "thumbnails");
const VIRTUAL_ID = "virtual:aistudio-assets";
const RESOLVED_ID = "\0" + VIRTUAL_ID;
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp"]);
const VIDEO_EXTS = new Set([".mp4", ".m4v", ".mov", ".webm", ".ogv"]);

/** Read intrinsic pixel size from PNG / JPEG / GIF / WebP headers. */
function readImageSize(buf: Buffer): { width: number; height: number } {
  try {
    // PNG
    if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // GIF
    if (buf.length > 10 && buf.toString("ascii", 0, 3) === "GIF") {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
    // JPEG
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let off = 2;
      while (off + 9 < buf.length) {
        if (buf[off] !== 0xff) {
          off += 1;
          continue;
        }
        const marker = buf[off + 1];
        const len = buf.readUInt16BE(off + 2);
        const isSOF =
          marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSOF) {
          return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
        }
        off += 2 + len;
      }
    }
    // WebP (VP8X extended, VP8 lossy, VP8L lossless)
    if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8X") {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width: w, height: h };
      }
      if (chunk === "VP8 ") {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
      if (chunk === "VP8L") {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
    }
  } catch {
    // fall through
  }
  return { width: 0, height: 0 };
}

/**
 * Scans the AI Studio thumbnail folder and video asset folder into the virtual
 * library module. In dev, additions and removals invalidate the module.
 */
function aistudioAssetsPlugin(): Plugin {
  let moduleCode = "export const aistudioAssets = [];\nexport const videoAssets = [];\n";

  const isImage = (f: string) => IMAGE_EXTS.has(path.extname(f).toLowerCase());
  const isVideo = (f: string) => VIDEO_EXTS.has(path.extname(f).toLowerCase());
  const stemOf = (f: string) => path.parse(f).name.toLowerCase();
  const listVideoFiles = (dir: string, prefix = ""): string[] => {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return listVideoFiles(path.join(dir, entry.name), relativePath);
      return isVideo(entry.name) ? [relativePath] : [];
    });
  };
  const readVideoSize = (file: string) => {
    const match = path.basename(file).match(/(?:^|[_-])(\d{3,5})[_x](\d{3,5})(?:[_-]\d+fps)?(?=\.[^.]+$)/i);
    return match
      ? { width: Number(match[1]), height: Number(match[2]) }
      : { width: 1920, height: 1080 };
  };
  const sizeOf = (full: string) => {
    try {
      return readImageSize(fs.readFileSync(full));
    } catch {
      return { width: 0, height: 0 };
    }
  };

  const scan = () => {
    const thumbs = fs.existsSync(thumbnailDir)
      ? fs
          .readdirSync(thumbnailDir)
          .filter(isImage)
          .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
      : [];
    const originals = new Map<string, string>();
    if (fs.existsSync(aistudioDir)) {
      for (const entry of fs.readdirSync(aistudioDir, { withFileTypes: true })) {
        if (entry.isFile() && isImage(entry.name)) originals.set(stemOf(entry.name), entry.name);
      }
    }
    const entries = thumbs.map((thumb) => {
      const original = originals.get(stemOf(thumb));
      const thumbSize = sizeOf(path.join(thumbnailDir, thumb));
      const size = original ? sizeOf(path.join(aistudioDir, original)) : thumbSize;
      return {
        // path relative to public/assets/aistudio
        file: original ?? `thumbnails/${thumb}`,
        thumb,
        width: size.width || thumbSize.width,
        height: size.height || thumbSize.height,
      };
    });
    const videoFiles = listVideoFiles(videoDir)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
      .map((file) => ({
        file,
        ...readVideoSize(file),
        bytes: fs.statSync(path.join(videoDir, file)).size,
      }));
    const oversizedVideos = videoFiles.filter(({ bytes }) => bytes > MAX_CLOUDFLARE_ASSET_BYTES);
    if (isCloudflareStaticAssetsBuild && oversizedVideos.length) {
      throw new Error(
        `Cloudflare Workers limits each static asset to 25 MiB. Remove or reduce these videos before deploying: ${oversizedVideos.map(({ file }) => file).join(", ")}`
      );
    }
    const videos = videoFiles.map(({ bytes: _bytes, ...asset }) => asset);
    moduleCode = `export const aistudioAssets = ${JSON.stringify(entries)};\nexport const videoAssets = ${JSON.stringify(videos)};\n`;
  };

  try {
    scan();
  } catch (error) {
    if (isCloudflareStaticAssetsBuild) throw error;
    console.error("Could not scan local library assets:", error);
  }

  return {
    name: "aistudio-assets",
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      return id === RESOLVED_ID ? moduleCode : null;
    },
    configureServer(server) {
      const isInDir = (dir: string, f: string) => {
        const rel = path.relative(dir, f);
        return !!rel && !rel.startsWith("..") && !path.isAbsolute(rel);
      };
      const isLibraryAsset = (f: string) => isInDir(aistudioDir, f) || isInDir(videoDir, f);
      const invalidate = () => {
        scan();
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.add(aistudioDir);
      server.watcher.add(videoDir);
      for (const event of ["add", "change", "unlink", "addDir", "unlinkDir"] as const) {
        server.watcher.on(event, (f) => { if (isLibraryAsset(f)) invalidate(); });
      }
    },
    writeBundle(options) {
      if (!isCloudflareStaticAssetsBuild) return;
      const outputDir = path.resolve(rootDir, options.dir ?? "dist");
      const remainingOversizedFiles: string[] = [];
      const inspectOutput = (directory: string) => {
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
          const entryPath = path.join(directory, entry.name);
          if (entry.isDirectory()) inspectOutput(entryPath);
          else if (fs.statSync(entryPath).size > MAX_CLOUDFLARE_ASSET_BYTES) {
            remainingOversizedFiles.push(path.relative(outputDir, entryPath));
          }
        }
      };
      inspectOutput(outputDir);
      if (remainingOversizedFiles.length) {
        throw new Error(
          `Cloudflare Workers static assets must be 25 MiB or smaller. Remove or reduce these files: ${remainingOversizedFiles.join(", ")}`
        );
      }
    },
  };
}

export default defineConfig(() => ({
  base,
  server: {
    host: process.env.GLYPHLAB_NETWORK === "1" ? "0.0.0.0" : "127.0.0.1",
    port: 3000,
    allowedHosts: process.env.GLYPHLAB_NETWORK === "1" ? (true as const) : undefined,
  },
  plugins: [
    react(),
    aistudioAssetsPlugin(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
}));
