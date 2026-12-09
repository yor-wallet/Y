/* 20.1.1.2 — netteté « 4K » (demande du propriétaire, 06/12/2026) : sur un téléphone à 3 pixels par point (iPhone Pro, Android haut de gamme),
   - le graphique du Spot est dessiné à la densité de l'écran (3x), pas agrandi depuis 2x ;
   - chaque image matricielle des écrans principaux a au moins 3 pixels par point affiché (les SVG sont nets par nature) ;
   - les images de la vitrine (captures de téléphone) ont au moins 2 pixels par point (20.1.1.18 : vitrine refaite, plus d'icône de 96 points) ; 20.1.1.29 : le logo
     de la vitrine est le symbole peint par masque (720 pixels de haut), mesuré dans la page vivante, téléphone et ordinateur.
   Seule exception mesurée : le portrait de la mascotte de la vitrine, dont l'original du propriétaire ne fait que 750 pixels de large. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 6).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const DPR = 4;   /* 20.1.1.13 : « 8K », 4 pixels par point (était 3) */

/* every raster image drawn in the active screen (img and CSS backgrounds), with the pixels it has and the points it covers */
const rasters = page => page.evaluate(async () => {
  const out = [], scr = document.querySelector('.screen.active'); if (!scr) return out;
  for (const el of [scr, ...scr.querySelectorAll('*')]){
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 3 || r.height < 3 || cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (el.tagName === 'IMG'){
      const src = el.currentSrc || el.src; if (!src || /\.svg(\?|$)|^data:image\/svg/.test(src)) continue;
      if (!el.complete) await new Promise(res => { el.onload = el.onerror = res; setTimeout(res, 2000); });
      let w = r.width;
      if (el.naturalWidth && el.naturalHeight && /contain|cover/.test(cs.objectFit)){
        /* object-fit works in the CONTENT box: without the padding and the border, a logo drawn inside a plaque would be counted too large (20.1.1.19) */
        const cw = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
        const ch = r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth);
        const s = (cs.objectFit === 'contain' ? Math.min : Math.max)(cw / el.naturalWidth, ch / el.naturalHeight); w = el.naturalWidth * s;
      }
      out.push({ src: src.replace(location.origin, ''), nw: el.naturalWidth, w: +w.toFixed(1) });
    }
  }
  return out;
});

{
  console.log('\n[écrans principaux à 3 pixels par point]');
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'ar', theme: 'dark', settle: 900, admin: true, scale: DPR, ws: 'live' });
  await ok('Spot : le graphique est dessiné à la densité de l’écran (3x), pas agrandi', async () => {
    await page.evaluate(() => R.go('spot')); await wait(2200);
    const c = await page.evaluate(() => { const cv = document.getElementById('tr-cv'); const r = cv.getBoundingClientRect(); return { bw: cv.width, bh: cv.height, w: r.width, h: r.height }; });
    assert.equal(c.bw, Math.round(c.w * 3), 'largeur du tampon ' + c.bw + ' pour ' + c.w + ' points');
    assert.equal(c.bh, Math.round(c.h * 3), 'hauteur du tampon ' + c.bh + ' pour ' + c.h + ' points');
  });
  await ok('chaque image matricielle a au moins 3 pixels par point (accueil, services, actifs, échange, compte, transfert, factures, recharge, marchés)', async () => {
    const low = [];
    for (const id of ['home', 'svc', 'wallet', 'exchange', 'account', 'admin-transfer', 'admin-bills', 'topup', 'markets', 'spot']){
      await page.evaluate(i => R.go(i, { force: true }), id); await wait(700);
      for (const im of await rasters(page)) if (!im.nw || im.nw < im.w * DPR - 0.5) low.push(id + ': ' + im.src + ' ' + im.nw + ' px pour ' + im.w + ' points');
    }
    assert.deepEqual([...new Set(low)], []);
  });
  assert.deepEqual(logs.filter(l => /PAGEERROR/.test(l)), []);
  await ctx.close();
}
await ok('vitrine : chaque image matricielle a au moins 2 pixels par point (captures de téléphone, logo)', async () => {
  /* 20.1.1.18 — la vitrine est refaite (plus d'icône d'application de 96 points) : on contrôle chaque <img> .webp / .png de welcome/index.html dont la largeur
     déclarée est celle d'affichage (≤ 400 points). Les grandes illustrations (l'emblème, 1032 px) sont dimensionnées par la feuille de style, pas par l'attribut. */
  const pxWidth = f => {
    const b = fs.readFileSync(f);
    if (b.toString('ascii', 1, 4) === 'PNG') return b.readUInt32BE(16);
    assert.equal(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), 'RIFFWEBP', f);
    const kind = b.toString('ascii', 12, 16);
    return kind === 'VP8X' ? 1 + b.readUIntLE(24, 3) : kind === 'VP8L' ? 1 + (b.readUInt32LE(21) & 0x3FFF) : b.readUInt16LE(26) & 0x3FFF;
  };
  const html = fs.readFileSync('welcome/index.html', 'utf8');
  const imgs = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+\.(?:webp|png))"[^>]*\bwidth="(\d+)"/g)].map(m => ({ src: m[1].replace(/^\//, ''), pt: Number(m[2]) }));
  assert.ok(imgs.length >= 2, 'images not found: ' + imgs.length);   /* 20.1.1.29 : les deux captures de téléphone ; le logo n'est plus une image */
  let checked = 0;
  for (const { src, pt } of imgs){
    if (pt > 400) continue;
    assert.ok(fs.existsSync(src), 'missing ' + src);
    const w = pxWidth(src); checked++;
    assert.ok(w >= 2 * pt, src + ' : ' + w + ' px pour ' + pt + ' points');
  }
  assert.ok(checked >= 2, 'too few images checked: ' + checked);
});
await ok('vitrine : le symbole du logo (masques de 720 pixels de haut) a au moins 2 pixels par point, téléphone et ordinateur', async () => {
  for (const [w, h] of [[390, 844], [1440, 900]]){
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(url + 'welcome/index.html?lang=fr&theme=dark', { waitUntil: 'load' }); await wait(500);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.amv-sym')].map(el => { const r = el.getBoundingClientRect(); return { vis: r.width > 2 && r.height > 2 && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden', h: r.height }; }).filter(x => x.vis));
    assert.ok(rows.length >= 3, w + ' : symboles visibles ' + rows.length);
    for (const x of rows) assert.ok(720 / x.h >= 2, w + ' : symbole de ' + x.h.toFixed(0) + ' points sur 720 pixels');
    await ctx.close();
  }
});
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
