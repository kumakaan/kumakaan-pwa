/*
 * Draws the app icon (a microphone) and writes it to public/icons/:
 * icon.svg, icon-192.png, icon-512.png and icon-maskable-512.png.
 * Run with `npm run icons` after changing the drawing or the colors of
 * src/theme/browser-colors.ts.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { browserColors } from "../src/theme/browser-colors.ts";

const outDir = new URL("../public/icons/", import.meta.url);
const { primary, onPrimary } = browserColors;

// The microphone stays inside the central safe zone of a maskable icon
// (a circle of 40% of the width), so one drawing fits both kinds of icon.
const microphone = `
  <rect x="206" y="116" width="100" height="170" rx="50" fill="${onPrimary}"/>
  <g fill="none" stroke="${onPrimary}" stroke-width="28" stroke-linecap="round">
    <path d="M156 246a100 100 0 0 0 200 0"/>
    <path d="M256 346v50M196 396h120"/>
  </g>`;

/** Rounded square for the browser tab and home screens that keep the shape as is. */
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="${primary}"/>${microphone}
</svg>
`;

/** Full square: the phone cuts it to its own shape (circle, squircle...). */
const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${primary}"/>${microphone}
</svg>
`;

const png = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();

await mkdir(outDir, { recursive: true });
await writeFile(new URL("icon.svg", outDir), iconSvg);
await writeFile(new URL("icon-192.png", outDir), await png(iconSvg, 192));
await writeFile(new URL("icon-512.png", outDir), await png(iconSvg, 512));
await writeFile(new URL("icon-maskable-512.png", outDir), await png(maskableSvg, 512));
console.log("Icons written to public/icons/");
