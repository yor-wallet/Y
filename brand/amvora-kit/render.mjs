/* AMVORA — rend les 5 maîtres SVG de brand/amvora-kit/ en PNG 1024 dans brand/amvora-kit/png/.
   Chromium (déjà installé) plutôt que cairosvg : le rendu est celui d'un vrai navigateur, donc exactement
   ce que l'utilisateur verra, dégradés radiaux et clip-path compris.
   Usage (racine du dépôt) :  node brand/amvora-kit/render.mjs
   Puis :                     python3 -I brand/make_amvora_icon.py        (écrit tous les assets de l'app) */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/* playwright vit dans /opt/node-tools (hors du dépôt) : la résolution ESM ne l'y trouve pas, createRequire si. */
const { chromium } = createRequire(import.meta.url)('playwright');

const KIT = dirname(fileURLToPath(import.meta.url));
const SUB = process.argv[2] || '';
const KITD = join(KIT, SUB);
const OUT = join(KITD, 'png');
const MASTERS = SUB ? ['icon-dark','icon-maskable','icon-fg','icon-bg','favicon','favicon-16','logo-horizontal-white','logo-horizontal'] : ['icon-dark', 'icon-maskable', 'icon-fg', 'icon-bg', 'favicon', 'favicon-16'];
const SIZE = 1024;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });

for (const name of MASTERS) {
  const svg = readFileSync(join(KITD, `${name}.svg`), 'utf8');
  // fond transparent : le PNG garde l'alpha (indispensable pour icon-fg)
  await page.setContent(
    `<!doctype html><meta charset="utf-8">` +
    `<style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style>${svg}`,
    { waitUntil: 'load' },
  );
  const buf = await page.locator('svg').screenshot({ omitBackground: true, type: 'png', scale: 'css' });
  writeFileSync(join(OUT, `${name}-1024.png`), buf);
  console.log(`${name}-1024.png  ${(buf.length / 1024).toFixed(0)} Ko`);
}

await browser.close();
console.log('maîtres PNG écrits dans', OUT);
