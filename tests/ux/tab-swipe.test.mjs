/* 20.1.1.16 — glisser à gauche / à droite change d'onglet (Accueil · Marchés · Échange · Actifs · Compte) ; arabe : sens inversé ;
   un glissement vertical ne change rien ; fond du mode sombre = bleu nuit uni ; onglet actif en dégradé.
   20.1.1.19 — la rangée Services de l'accueil défile à l'horizontale : un glissement qui part de dessus fait défiler la rangée et ne change pas d'onglet ;
   les autres glissements partent d'un endroit neutre (ni champ, ni graphique, ni zone qui défile). */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch('--window-size=500,1000');
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
/* a height where nothing that scrolls sideways, no field and no chart sits under the finger (the Services strip of the home does) */
const neutralY = page => page.evaluate(() => {
  const NO = 'input,textarea,select,[contenteditable],canvas,svg.omx-chart,.omx-ch,[data-noswipe],.omx-sheet,#bottom-nav';
  const sx = el => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 2) { const o = getComputedStyle(el).overflowX; if (o === 'auto' || o === 'scroll') return true; } return false; };
  for (const y of [620, 660, 580, 540, 700, 420, 460, 500, 340, 300, 250, 120]){ const el = document.elementFromPoint(200, y); if (el && !el.closest(NO) && !sx(el)) return y; }
  return 620;
});
async function swipe(page, cdp, x0, x1, y0, y1){
  if (y0 == null) y0 = await neutralY(page); if (y1 == null) y1 = y0;
  const pt = (x, y) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let k = 1; k <= 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8) }); await wait(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(700);
}
for (const lang of ['en', 'ar']){
  const { page } = await openApp(browser, url, { theme: 'dark', lang });
  const cdp = await page.context().newCDPSession(page);
  console.log('\n[' + lang + ']');
  await page.evaluate(() => R.go('home', { force: true })); await wait(800);
  const fwd = lang === 'ar' ? [60, 330] : [330, 60], bwd = [fwd[1], fwd[0]];
  await ok('accueil : un glissement qui part de la rangée Services la fait défiler, sans changer d’onglet', async () => {
    const r0 = await page.evaluate(() => { const s = document.querySelector('.sv-strip'), b = s.getBoundingClientRect(); return { y: Math.round(b.top + b.height / 2), left: s.scrollLeft, over: s.scrollWidth - s.clientWidth }; });
    assert.ok(r0.over > 40, 'la rangée doit déborder pour défiler (' + r0.over + ' px)');
    await swipe(page, cdp, fwd[0], fwd[1], r0.y, r0.y);
    assert.equal(await page.evaluate(() => R.current()), 'home', 'l’onglet a changé alors que le doigt était sur la rangée');
    const left = await page.evaluate(() => document.querySelector('.sv-strip').scrollLeft);
    assert.ok(Math.abs(left - r0.left) > 40, 'la rangée n’a pas défilé (' + r0.left + ' → ' + left + ')');
    await page.evaluate(() => { document.querySelector('.sv-strip').scrollLeft = 0; });
  });
  /* 20.1.1.36 (OMPay) : Accueil → Crypto (on entre dans la zone crypto, dont la barre est Accueil · Crypto · Marchés · Échanger · Actifs) → Marchés */
  await ok('glisser vers la suite : Accueil → Crypto → Marchés', async () => {
    await swipe(page, cdp, ...fwd); assert.equal(await page.evaluate(() => R.current()), 'crypto');
    await swipe(page, cdp, ...fwd); assert.equal(await page.evaluate(() => R.current()), 'markets');
  });
  await ok('glisser en sens inverse : retour à Crypto', async () => {
    await swipe(page, cdp, ...bwd); assert.equal(await page.evaluate(() => R.current()), 'crypto');
  });
  await ok('un glissement vertical ne change pas d’onglet', async () => {
    await swipe(page, cdp, 200, 210, 600, 300); assert.equal(await page.evaluate(() => R.current()), 'crypto');
  });
  await ok('l’écran ne reste pas décalé', async () => {
    const t = await page.evaluate(() => document.getElementById('crypto').style.transform); assert.ok(!t || t === 'none', t);
  });
  if (lang === 'en') await ok('fond du mode sombre = noir uni (20.1.1.34, plus d’image derrière les cartes) ; onglet actif sans pastille (20.1.1.36)', async () => {
    const r = await page.evaluate(() => ({ bg: getComputedStyle(document.getElementById('aurora')).backgroundColor, logo: getComputedStyle(document.querySelector('.amv-logo .amv-sym-body')).backgroundImage, ind: getComputedStyle(document.querySelector('#bottom-nav .nav-item[aria-current="page"]')).backgroundImage }));
    assert.equal(r.bg, 'rgb(3, 10, 31)');   /* 20.1.1.40 : bleu nuit de la nouvelle interface (noir iOS en 20.1.1.34) */ assert.match(r.logo, /rgb\(122, 102, 255\)/, 'symbole au dégradé clair du thème sombre : ' + r.logo);   /* 20.1.1.27 */ assert.equal(r.ind, 'none', '20.1.1.36 (OMPay) : onglet actif sans pastille, seulement l’icône et le texte en indigo');
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
