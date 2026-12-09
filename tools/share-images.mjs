/* Images de partage de la vitrine (assets/share/og-{en,fr,ar}.png, 1200 × 630) — Amvora, 20.1.1.29 (demande du propriétaire, 09/12/2026 : « la vitrine utilise encore
   l'ancien logo ; nouveau »). Les anciennes images montraient « OM Wallet » et l'arche jaune : elles sont remplacées par le SYMBOLE du logo officiel au dégradé
   violet → turquoise (assets/brand/amvora-symbol.webp, jamais redessiné), bleu nuit, anneaux, le titre et la phrase d'accroche de la vitrine (mêmes mots que welcome/site.js).
   Rendu par Chromium (polices Sora et Readex Pro de l'application, auto-hébergées). Lancer depuis la racine du dépôt (Playwright requis) :
     NODE_PATH=$(npm root -g) node tools/share-images.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve, launch } from '../tests/ux/harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { srv, url } = await serve();
const browser = await launch();

const CARDS = {
  en: { dir: 'ltr', font: "'Sora'", h1: 'Your crypto wallet, <em>simple and safe.</em>', sub: 'Deposit, swap and track your crypto in one place. Every operation is checked before it is credited.', size: 64, lh: 1.08, ls: '-.025em', subSize: 26 },
  fr: { dir: 'ltr', font: "'Sora'", h1: 'Ton wallet crypto, <em>simple et sûr.</em>', sub: 'Dépose, échange et suis tes cryptos au même endroit. Chaque opération est vérifiée avant d’être créditée.', size: 62, lh: 1.08, ls: '-.025em', subSize: 25 },
  ar: { dir: 'rtl', font: "'Readex'", h1: 'محفظتك للعملات الرقمية، <em>بسيطة وآمنة.</em>', sub: 'أودِع عملاتك الرقمية وبادِلها وتابِعها في مكان واحد. نتحقّق من كل عملية قبل إضافتها إلى رصيدك.', size: 60, lh: 1.34, ls: '0', subSize: 28 },
};

const html = (o) => {
  const rtl = o.dir === 'rtl', side = rtl ? 'right' : 'left', art = rtl ? 'left' : 'right';
  return `<!doctype html><html lang="${rtl ? 'ar' : 'en'}" dir="${o.dir}"><head><meta charset="utf-8"><base href="${url}"><style>
@font-face{font-family:Sora;src:url(${url}assets/fonts/sora-latin-var.woff2) format("woff2");font-weight:100 800}
@font-face{font-family:Readex;src:url(${url}assets/fonts/readex-pro-arabic-var.woff2) format("woff2");font-weight:160 700}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;background:#070A13;overflow:hidden}
.card{position:relative;width:1200px;height:630px;overflow:hidden;direction:${o.dir};background:#070A13;font-family:${o.font},'Sora',sans-serif}
.glow{position:absolute;${art}:-80px;top:-120px;width:1000px;height:900px;background:radial-gradient(closest-side,rgba(63,104,245,.46),rgba(138,91,255,.20) 58%,transparent 100%)}
.ring{position:absolute;top:315px;${art}:${rtl ? 300 : 300}px;border-radius:50%;border:1px solid rgba(143,170,255,.2);transform:translate(${rtl ? '-50%' : '50%'},-50%)}
.r1{width:420px;height:420px;border-color:rgba(143,170,255,.30)}.r2{width:600px;height:600px;border-color:rgba(143,170,255,.18)}.r3{width:800px;height:800px;border-color:rgba(143,170,255,.10)}
.sym{position:absolute;top:315px;${art}:300px;width:262px;height:340px;transform:translate(${rtl ? '-50%' : '50%'},-50%);
  background:linear-gradient(135deg,#7A66FF 0%,#4C8CF5 48%,#2BE0C6 100%);-webkit-mask:url(${url}assets/brand/amvora-symbol.webp) center/contain no-repeat;mask:url(${url}assets/brand/amvora-symbol.webp) center/contain no-repeat}
.txt{position:absolute;${side}:84px;top:0;bottom:0;width:${rtl ? 700 : 640}px;display:flex;flex-direction:column;justify-content:center;gap:26px;text-align:${rtl ? 'right' : 'left'}}
.brand{display:flex;align-items:center;gap:16px;direction:ltr;justify-content:${rtl ? 'flex-end' : 'flex-start'}}
.brand i{display:block;width:35px;height:46px;background:linear-gradient(135deg,#7A66FF,#4C8CF5 50%,#2BE0C6);-webkit-mask:url(${url}assets/brand/amvora-symbol.webp) center/contain no-repeat;mask:url(${url}assets/brand/amvora-symbol.webp) center/contain no-repeat}
.brand b{font:800 26px/1 Sora,sans-serif;letter-spacing:.34em;background:linear-gradient(90deg,#9C8CFF,#6FA8FF 55%,#2BE0C6);-webkit-background-clip:text;background-clip:text;color:transparent}
h1{font-weight:700;font-size:${o.size}px;line-height:${o.lh};letter-spacing:${o.ls};color:#F4F7FF}
h1 em{font-style:normal;background:linear-gradient(90deg,#8FAAFF,#B79BFF);-webkit-background-clip:text;background-clip:text;color:transparent}
p{font-weight:400;font-size:${o.subSize}px;line-height:1.45;color:#AAB6CF}
.bar{position:absolute;left:0;right:0;bottom:0;height:6px;background:linear-gradient(90deg,#5B45D6,#3D6FE0 55%,#1EC6AE)}
</style></head><body><div class="card"><div class="glow"></div><i class="ring r3"></i><i class="ring r2"></i><i class="ring r1"></i><div class="sym"></div>
<div class="txt"><div class="brand"><i></i><b>AMVORA</b></div><h1>${o.h1}</h1><p>${o.sub}</p></div><div class="bar"></div></div></body></html>`;
};

for (const [lang, o] of Object.entries(CARDS)) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.route(url + 'og-card.html', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html(o) }));   /* même origine que les polices et les masques (CORS) */
  await page.goto(url + 'og-card.html', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(ROOT, `assets/share/og-${lang}.png`), clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await ctx.close();
  /* WhatsApp et d'autres réseaux refusent une image de plus de ~300 Ko : palette de 256 couleurs (Pillow), ~140 Ko, sans perte visible sur un aplat dégradé */
  const f = path.join(ROOT, `assets/share/og-${lang}.png`), before = fs.statSync(f).size;
  execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert("RGB")\nim.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG).save(sys.argv[1], optimize=True)', f]);
  const after = fs.statSync(f).size;
  console.log('og-' + lang + '.png', before, '->', after, after > 300 * 1024 ? 'TROP LOURD (> 300 Ko)' : 'ok');
  if (after > 300 * 1024) process.exitCode = 1;
}
await browser.close(); srv.close();
