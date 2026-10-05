#!/usr/bin/env node
// Regenerates the images under public/ that are drawn rather than written by hand:
//
//   public/og.png                1200x630 social card, from scripts/og.html
//   public/apple-touch-icon.png  180x180, from public/favicon.svg
//   public/favicon.ico           32x32, from public/favicon.svg
//
// Needs Chrome and playwright-core, which the site itself does not depend on:
//
//   npm install --no-save playwright-core && node scripts/images.mjs
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const browser = await chromium.launch({ channel: "chrome" });

const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await card.goto(pathToFileURL(file("scripts/og.html")).href);
await card.evaluate(() => document.fonts.ready);
await card.screenshot({ path: file("public/og.png") });

const favicon = await readFile(file("public/favicon.svg"), "utf8");
async function icon(size, svg) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  const png = await page.screenshot({ omitBackground: true });
  await page.close();
  return png;
}
// Phones round the corners themselves, so the touch icon is drawn edge to edge.
await writeFile(file("public/apple-touch-icon.png"), await icon(180, favicon.replace('rx="7"', 'rx="0"')));

// An .ico file is a six-byte header, one sixteen-byte entry per image, then the images. PNG data is allowed.
const png = await icon(32, favicon);
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // one image
header.writeUInt8(32, 6); // width
header.writeUInt8(32, 7); // height
header.writeUInt16LE(1, 10); // colour planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(header.length, 18); // offset of the image data
await writeFile(file("public/favicon.ico"), Buffer.concat([header, png]));

await browser.close();
console.log("wrote public/og.png, public/apple-touch-icon.png and public/favicon.ico");
