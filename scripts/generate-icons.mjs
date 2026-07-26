import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const rootDir = path.resolve(import.meta.dirname, "..");
const sourceSvgPath = path.join(rootDir, "src", "icons", "icon_iruda.svg");
const publicIconsDir = path.join(rootDir, "public", "icons");
const sizes = [16, 32, 48, 120, 128, 256, 512];

async function main() {
  const svgBuffer = await readFile(sourceSvgPath);
  await mkdir(publicIconsDir, { recursive: true });

  await Promise.all(
    sizes.map(async (size) => {
      const outputPath = path.join(publicIconsDir, `icon${size}.png`);
      const pngBuffer = await sharp(svgBuffer, { density: 1024 })
        .resize(size, size, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toBuffer();

      await writeFile(outputPath, pngBuffer);
    }),
  );
}

await main();
