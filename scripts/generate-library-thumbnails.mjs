import { mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const sourceDir = path.join(root, "public", "assets", "aistudio");
const thumbnailDir = path.join(sourceDir, "thumbnails");
const supportedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);

await mkdir(thumbnailDir, { recursive: true });

const sourceFiles = (await readdir(sourceDir, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && supportedExtensions.has(path.extname(entry.name).toLowerCase()))
  .map((entry) => entry.name);
const sourceNames = new Set(sourceFiles.map((file) => `${path.parse(file).name}.webp`));

await Promise.all(
  sourceFiles.map(async (file) => {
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
  })
);

const staleFiles = (await readdir(thumbnailDir))
  .filter((file) => file.endsWith(".webp") && !sourceNames.has(file));
await Promise.all(staleFiles.map((file) => rm(path.join(thumbnailDir, file))));

console.log(`Prepared ${sourceFiles.length} library thumbnails.`);
