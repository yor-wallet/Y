/* Régénère les images du site complet (exchange/img/{desktop,markets}-{fr,en,ar}.webp) : captures des PAGES PUBLIQUES réelles, visiteur non connecté,
   avec les vrais cours du moment (aucune donnée d'exemple, aucun compte). Lancer depuis la racine, après node tools/build-exchange.mjs :
     NODE_PATH=$(npm root -g) node tools/exchange-shots.mjs
   Ordinateur de 1440 × 900 px capturé à 2x, réduit à 1200 × 750 en WebP (Pillow requis). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { serve } from '../tests/ux/exchange-bench.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'exchange/img'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'exchange-shots-'));
const proxy = process.env.HTTPS_PROXY, { srv, url } = await serve(), browser = await chromium.launch({ args: ['--no-sandbox'], ...(proxy ? { proxy: { server: proxy, bypass: '127.0.0.1' } } : {}) });
const PAGES = { desktop: ['trade/BTC_USDT/', '.t-book .bk button, .t-book [data-px], .t-book li'], markets: ['markets/', '.tb a'] }, bad = [];
await Promise.all(['fr', 'en', 'ar'].flatMap(lang => Object.entries(PAGES).map(async ([name, [to]]) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce', timezoneId: 'Asia/Muscat' }), page = await ctx.newPage(); page.on('pageerror', e => bad.push(name + '-' + lang + ' : ' + e.message));
  await ctx.addInitScript(l => { try { localStorage.setItem('amvora-site-lang', l); localStorage.setItem('amvora-site-theme', 'dark'); } catch(e){} }, lang);
  await page.goto(url + '/exchange/' + to, { waitUntil: 'load' }); await page.waitForFunction(() => /\d{4,}|\d,\d{3}/.test(document.querySelector('#view').innerText), null, { timeout: 30000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(4000);
  await page.addStyleTag({ content: '#chat{display:none!important}' }); await page.screenshot({ path: path.join(TMP, name + '-' + lang + '.png') }); await ctx.close();
}))); await browser.close(); srv.close(); if (bad.length) throw new Error(bad.join('\n'));
fs.mkdirSync(OUT, { recursive: true });
console.log(execFileSync('python3', ['-I', '-c', `
import sys, os
from PIL import Image
a, b = sys.argv[1:3]
for f in sorted(os.listdir(a)):
    im = Image.open(os.path.join(a, f)).convert('RGB').resize((1200, 750), Image.LANCZOS); o = os.path.join(b, f[:-4] + '.webp'); im.save(o, 'WEBP', quality=84, method=6); print(os.path.basename(o), round(os.path.getsize(o) / 1024), 'Ko')
`, TMP, OUT], { encoding: 'utf8' }));
fs.rmSync(TMP, { recursive: true, force: true });
