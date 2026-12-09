import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const piecesDir = path.join(root, "node_modules", "ascii-magic-art", "pieces");
const outputFile = path.join(root, "src", "generated", "ascii-art-catalog.ts");
const files = (await readdir(piecesDir)).filter((file) => file.endsWith(".js"));
const catalog = await Promise.all(files.map(async (file) => {
  const moduleUrl = pathToFileURL(path.join(piecesDir, file)).href;
  const { meta } = await import(moduleUrl);
  if (!meta?.slug || !meta.name || !meta.category) {
    throw new Error(`Missing catalog metadata in ${file}`);
  }
  return {
    slug: meta.slug,
    name: meta.name,
    category: meta.category,
    note: meta.note ?? "",
    tags: meta.tags ?? [],
    cols: meta.cols,
    rows: meta.rows,
    fps: meta.fps,
    params: meta.params,
    cell: meta.cell,
    dots: meta.dots,
    still: meta.still,
  };
}));

catalog.sort((a, b) => a.name.localeCompare(b.name));
await mkdir(path.dirname(outputFile), { recursive: true });
await writeFile(outputFile, `export default ${JSON.stringify(catalog)};\n`, "utf8");
console.log(`Prepared catalog metadata for ${catalog.length} animated pieces.`);
