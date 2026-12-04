// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Builds the PWA icons from an SVG in docs/icons (design 11.3: 192, 512,
// maskable, and 180 for Apple). Run: npm run gen:icons [-- path/to/icon.svg]
// The output is committed. Rerun it when the final icon is chosen (task 0.7).
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = path.resolve(root, process.argv[2] ?? "../docs/icons/entering-sky.svg");
const background = "#BFE0FF";

const svg = await readFile(source);
const outDir = path.join(root, "public", "icons");
await mkdir(outDir, { recursive: true });

const render = (size) => sharp(svg, { density: 300 }).resize(size, size).png();

await render(192).toFile(path.join(outDir, "icon-192.png"));
await render(512).toFile(path.join(outDir, "icon-512.png"));
// Apple and the browser tab use Next's file conventions in src/app.
await render(180).toFile(path.join(root, "src", "app", "apple-icon.png"));
await render(64).toFile(path.join(root, "src", "app", "icon.png"));

// Maskable: launchers crop to a shape inside the middle 80%, so shrink the
// art into that safe zone and fill the rest with the background colour.
const inner = Math.round(512 * 0.8);
const art = await render(inner).toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background } })
  .composite([{ input: art, gravity: "center" }])
  .png()
  .toFile(path.join(outDir, "icon-maskable-512.png"));

console.log(`Icons written from ${path.relative(root, source)}`);
