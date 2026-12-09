/* Rend un SVG en PNG à fond transparent avec Chromium (filtres, flous, dégradés).
   Usage : node tools/render-svg.mjs <entrée.svg> <sortie.png> <largeur> <hauteur> [échelle=2] */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [, , inp, out, w, h, sc] = process.argv;
if (!inp || !out || !w || !h) { console.error('usage: node tools/render-svg.mjs in.svg out.png width height [scale]'); process.exit(2); }
const svg = fs.readFileSync(inp, 'utf8');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(sc || 2) });
const page = await ctx.newPage();
await page.setContent('<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}svg{display:block}</style>' + svg);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(150);
await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: +w, height: +h } });
await browser.close();
