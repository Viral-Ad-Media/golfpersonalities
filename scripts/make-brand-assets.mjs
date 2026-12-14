/**
 * Builds the favicon, app icons and PWA icons from the SVG sources in brand/.
 * Run with `npm run brand:assets` after changing a mark, then commit the output.
 *
 *   brand/mark-small.svg  -> src/app/icon.svg, src/app/favicon.ico (16/32/48)
 *   brand/mark.svg        -> public/icons/icon-192.png, icon-512.png
 *   brand/mark-square.svg -> src/app/apple-icon.png (180), public/icons/icon-maskable-512.png
 */
import { copyFile, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const png = (svg, size) => sharp(svg, { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

// An .ico file whose entries are PNGs (supported by every current browser).
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

const small = await readFile("brand/mark-small.svg");
const full = await readFile("brand/mark.svg");
const square = await readFile("brand/mark-square.svg");

await copyFile("brand/mark-small.svg", "src/app/icon.svg");
await writeFile("src/app/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(small, size) })))));
await writeFile("src/app/apple-icon.png", await png(square, 180));
await writeFile("public/icons/icon-192.png", await png(full, 192));
await writeFile("public/icons/icon-512.png", await png(full, 512));
await writeFile("public/icons/icon-maskable-512.png", await png(square, 512));
console.log("Brand assets written.");
