// make-og.mjs — rasterize public/og.svg → public/og.png for social cards.
//
// Most OG scrapers (LinkedIn, X, Facebook) don't render SVG, so we ship a PNG.
// Run automatically as the `prebuild` npm hook, or manually: `node scripts/make-og.mjs`.
//
// Dependency: @resvg/resvg-js (prebuilt, pure — runs on Node 18+). If it isn't
// installed we WARN and exit 0 so a missing dep never breaks the build; the page
// just ships without a social image until `npm install` brings the dep in.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const svgPath = join(here, '..', 'public', 'og.svg');
const pngPath = join(here, '..', 'public', 'og.png');

let Resvg;
try {
  ({ Resvg } = await import('@resvg/resvg-js'));
} catch {
  console.warn('[make-og] @resvg/resvg-js not installed — skipping og.png. Run `npm install` then rebuild.');
  process.exit(0);
}

try {
  const svg = await readFile(svgPath);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    // Keep the card monospace even where the preferred web fonts aren't installed:
    // fall back to a near-universal Linux mono face rather than resvg's serif default.
    font: { loadSystemFonts: true, defaultFontFamily: 'DejaVu Sans Mono' },
  });
  const png = resvg.render().asPng();
  await writeFile(pngPath, png);
  console.log(`[make-og] wrote ${pngPath} (${png.length} bytes)`);
} catch (err) {
  console.warn(`[make-og] failed to render og.png: ${err?.message ?? err} — continuing without it.`);
  process.exit(0);
}
