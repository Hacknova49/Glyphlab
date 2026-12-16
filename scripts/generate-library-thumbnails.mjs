import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const sourceDir = path.join(root, "public", "assets", "aistudio");
const thumbnailDir = path.join(sourceDir, "thumbnails");
const supportedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const CONCURRENT_THUMBNAILS = 4;

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

await mkdir(thumbnailDir, { recursive: true });

const sourceFiles = (await readdir(sourceDir, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && supportedExtensions.has(path.extname(entry.name).toLowerCase()))
  .map((entry) => entry.name);

let generatedCount = 0;
await mapWithConcurrency(sourceFiles, CONCURRENT_THUMBNAILS, async (file) => {
    const sourcePath = path.join(sourceDir, file);
    const outputPath = path.join(thumbnailDir, `${path.parse(file).name}.webp`);
    const [sourceStat, outputStat] = await Promise.all([
      stat(sourcePath),
      stat(outputPath).catch(() => null),
    ]);
    if (outputStat && outputStat.mtimeMs >= sourceStat.mtimeMs) return;

    await sharp(sourcePath)
      .rotate()
      .resize({
        width: 640,
        height: 640,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 72, effort: 4 })
      .toFile(outputPath);
    generatedCount += 1;
});

// Thumbnails without a matching original are kept on purpose: the library is built
// from whatever is in the thumbnails folder.

console.log(`Prepared ${generatedCount} library thumbnails (${sourceFiles.length} sources scanned).`);
