/* Reçu aux couleurs de l'application (20.1.1.50, demande du propriétaire du 18/12/2026 : « le reçu qui s'affiche, c'est un ancien reçu en dollars
   avec un fond vert ; il doit être adapté au thème, à l'apparence de mon site et aux dimensions »).
   Le reçu du kit garde sa structure, mais : couleurs de l'application (fond, cartes, textes, accent violet-bleu), plus aucun vert citron,
   plus d'équivalent en dollars pour une opération en rial, 2D à plat (aucune ombre), police de l'application ; clair et sombre. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const LIME = /208, 245, 29|231, 255, 118|d0f51d/i;
async function openReceipt(o) {
  const { ctx, page } = await openApp(browser, url, Object.assign({ lang: 'fr', admin: true, width: 390, height: 844 }, o));
  await page.evaluate(() => R.go('history')); await wait(1100);
  await page.click('#history .tx-row >> nth=0'); await page.click('#tx-detail.active [data-td="receipt"]'); await wait(3200);
  return { ctx, page };
}
const read = page => page.evaluate(() => {
  const sr = document.querySelector('#rcx').shadowRoot, q = s => sr.querySelector(s), cs = (s, p) => { const e = q(s); return e ? getComputedStyle(e)[p] : null; };
  const all = [...sr.querySelectorAll('*')].map(e => { const c = getComputedStyle(e); return [c.color, c.backgroundColor, c.backgroundImage, c.borderTopColor, c.fill, c.stroke].join(' '); }).join(' ');
  return { text: sr.getElementById('rc-root').textContent, core: cs('.rc-badge .core', 'backgroundImage') + ' ' + cs('.rc-badge .core', 'backgroundColor'), coreShadow: cs('.rc-badge .core', 'boxShadow'),
    ticketShadow: cs('.rc-ticket', 'boxShadow'), ticketBg: cs('.rc-ticket', 'backgroundColor'), btn: cs('.rc-btn.primary', 'backgroundImage'), btnColor: cs('.rc-btn.primary', 'color'),
    font: cs('.dyt-rc', 'fontFamily'), all, bodyBg: getComputedStyle(document.body).backgroundColor,
    s1: getComputedStyle(document.documentElement).getPropertyValue('--n-s1').trim() };
});

await ok('sombre : couleurs de l\'application, aucun vert citron, pas de dollars, à plat', async () => {
  const { ctx, page } = await openReceipt({ theme: 'dark' });
  const r = await read(page);
  assert.ok(/OMR/.test(r.text), 'opération en rial');
  assert.ok(!/\$/.test(r.text), 'plus d\'équivalent en dollars : ' + r.text.slice(0, 200));
  assert.ok(!LIME.test(r.all), 'plus aucun vert citron');
  assert.ok(/gradient/.test(r.core), 'pastille au dégradé violet-bleu : ' + r.core);
  assert.equal(r.coreShadow, 'none'); assert.equal(r.ticketShadow, 'none');
  assert.ok(/gradient/.test(r.btn) && r.btnColor === 'rgb(255, 255, 255)', 'bouton principal de l\'application : ' + r.btn);
  assert.ok(!/Satoshi/.test(r.font.split(',')[0]), 'police de l\'application : ' + r.font);
  await ctx.close();
});

await ok('clair : carte claire de l\'application, aucun vert citron', async () => {
  const { ctx, page } = await openReceipt({ theme: 'light' });
  const r = await read(page);
  assert.ok(!LIME.test(r.all), 'plus aucun vert citron');
  assert.equal(r.ticketBg, 'rgb(255, 255, 255)');
  await ctx.close();
});

await browser.close(); srv.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED'); process.exit(failed ? 1 : 0);
