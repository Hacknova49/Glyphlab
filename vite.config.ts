import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const aistudioDir = path.resolve(rootDir, "public/assets/aistudio");
const VIRTUAL_ID = "virtual:aistudio-assets";
const RESOLVED_ID = "\0" + VIRTUAL_ID;
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp"]);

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
    // WebP (extended format)
    if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      if (buf.toString("ascii", 12, 16) === "VP8X") {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width: w, height: h };
      }
    }
  } catch {
    // fall through
  }
  return { width: 0, height: 0 };
}

/**
 * Scans public/assets/aistudio at build/dev start and exposes the file list
 * (with pixel dimensions) through the `virtual:aistudio-assets` module.
 * In dev, folder changes invalidate the module and reload the page.
 */
function aistudioAssetsPlugin(): Plugin {
  let moduleCode = "export const aistudioAssets = [];\n";

  const scan = () => {
    const files = fs.existsSync(aistudioDir)
      ? fs
          .readdirSync(aistudioDir)
          .filter((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase()))
          .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
      : [];
    const entries = files.map((file) => {
      let width = 0;
      let height = 0;
      try {
        const size = readImageSize(fs.readFileSync(path.join(aistudioDir, file)));
        width = size.width;
        height = size.height;
      } catch {
        // unreadable file, keep zeros
      }
      return {
        file,
        thumb: `${path.parse(file).name}.webp`,
        width,
        height,
      };
    });
    moduleCode = `export const aistudioAssets = ${JSON.stringify(entries)};\n`;
  };

  scan();

  return {
    name: "aistudio-assets",
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      return id === RESOLVED_ID ? moduleCode : null;
    },
    configureServer(server) {
      const isInDir = (f: string) => {
        const rel = path.relative(aistudioDir, f);
        return !!rel && !rel.startsWith("..") && !path.isAbsolute(rel);
      };
      const invalidate = () => {
        scan();
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.add(aistudioDir);
      for (const event of ["add", "change", "unlink", "addDir", "unlinkDir"] as const) {
        server.watcher.on(event, (f) => {
          if (isInDir(f)) invalidate();
        });
      }
    },
  };
}

export default defineConfig(() => ({
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  esbuild: {
    jsx: "automatic",
  },
  plugins: [aistudioAssetsPlugin(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
}));
