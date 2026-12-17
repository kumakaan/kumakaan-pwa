/*
 * Builds every image derived from the official logo (public/brand/koumakaan-logo.png,
 * 1024 px on a white background):
 *   src/components/ui/brand/koumakaan-logo.webp      logo without its empty margins (home screen)
 *   src/components/ui/brand/koumakaan-wordmark.webp  the word "Koumakaan" alone (headers)
 *   public/icons/icon-192.png, icon-512.png, icon-maskable-512.png,
 *   public/icons/apple-touch-icon.png, favicon-32.png and public/favicon.ico
 * The app icon is the microphone of the logo on white. Run with `npm run icons`.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const logoUrl = new URL("../public/brand/koumakaan-logo.png", import.meta.url);
const brandDir = new URL("../src/components/ui/brand/", import.meta.url);
const iconsDir = new URL("../public/icons/", import.meta.url);
const publicDir = new URL("../public/", import.meta.url);
const white = { r: 255, g: 255, b: 255, alpha: 1 };

// Areas of the 1024 px logo, measured on the artwork.
const regions = {
  full: { left: 50, top: 290, width: 930, height: 450 },
  wordmark: { left: 62, top: 560, width: 906, height: 165 },
  mark: { left: 436, top: 312, width: 152, height: 216 },
};

const crop = (area) => sharp(logoUrl.pathname.replace(/^\/([A-Za-z]:)/, "$1")).extract(area);

/** An area of the logo for the screens. width is twice its largest size on screen (--kk-size-logo, --kk-size-wordmark). */
const brandImage = (area, width) =>
  crop(area).resize({ width }).webp({ quality: 90, smartSubsample: true, effort: 6 }).toBuffer();

/** The microphone of the logo, centered on a white square. markShare is the share of the height it fills. */
async function squareIcon(size, markShare, radius = 0) {
  const markHeight = Math.round(size * markShare);
  const mark = await crop(regions.mark).resize({ height: markHeight }).png().toBuffer();
  let icon = sharp({ create: { width: size, height: size, channels: 4, background: white } }).composite([
    { input: mark, gravity: "center" },
  ]);
  if (radius > 0) {
    const mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}"/></svg>`,
    );
    icon = sharp(await icon.png().toBuffer()).composite([{ input: mask, blend: "dest-in" }]);
  }
  return icon.png().toBuffer();
}

/** A .ico file holding PNG images (supported by every current browser). */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const at = 6 + index * 16;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

await mkdir(iconsDir, { recursive: true });
await mkdir(brandDir, { recursive: true });
await writeFile(new URL("koumakaan-logo.webp", brandDir), await brandImage(regions.full, 576));
await writeFile(new URL("koumakaan-wordmark.webp", brandDir), await brandImage(regions.wordmark, 288));
await writeFile(new URL("icon-192.png", iconsDir), await squareIcon(192, 0.62, 36));
await writeFile(new URL("icon-512.png", iconsDir), await squareIcon(512, 0.62, 96));
// Full square for the phone to cut: the K stays inside the safe circle of 40% of the width.
await writeFile(new URL("icon-maskable-512.png", iconsDir), await squareIcon(512, 0.5));
await writeFile(new URL("apple-touch-icon.png", iconsDir), await squareIcon(180, 0.58));
const favicon32 = await squareIcon(32, 0.9);
await writeFile(new URL("favicon-32.png", iconsDir), favicon32);
await writeFile(new URL("favicon.ico", publicDir), ico([
  { size: 32, data: favicon32 },
  { size: 48, data: await squareIcon(48, 0.9) },
]));
console.log("Brand images and icons written.");
