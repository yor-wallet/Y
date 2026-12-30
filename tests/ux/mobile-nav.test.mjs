/* 20.1.1.77 — téléphone : le site vouvoie partout, l'onglet d'installation reste dans son cadre,
   les numéros des bénéficiaires ne sont pas coupés, les petites commandes se touchent sur au moins 36 px. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch(); const w = ms => new Promise(r => setTimeout(r, ms)); let failed = 0;
const ok = async (n, f) => { try { await f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).slice(0, 400)); } };
for (const width of [360, 390]) {
  const p = await (await b.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true })).newPage();
  for (const lang of ['fr', 'ar', 'en']) await ok(`site ${lang} ${width} : onglets d’installation dans leur cadre`, async () => {
    await p.goto(url + 'welcome/index.html?lang=' + lang); await w(700);
    const out = await p.evaluate(() => { const t = document.querySelector('#in-tab-ios').parentElement, r = t.getBoundingClientRect(); return [...t.children].filter(c => { const q = c.getBoundingClientRect(); return q.right > r.right + 1 || q.left < r.left - 1 || c.scrollWidth > c.clientWidth + 1; }).map(c => c.textContent.trim()); });
    assert.deepEqual(out, []);
  });
  await ok(`site fr ${width} : vouvoiement`, async () => {
    await p.goto(url + 'welcome/index.html?lang=fr'); await w(700);
    assert.doesNotMatch(await p.evaluate(() => document.body.textContent), /(^|[\s«(])(Ton|ton|Tes|tes|Dépose|suis tes)\s/);
  });
}
const cut = (page, q) => page.$$eval(q, a => a.filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim()));
{ const { page, ctx } = await openApp(b, url, { lang: 'fr', width: 360, height: 740, admin: true, settle: 900 });
  await ok('transfert : numéros entiers à 360 px', async () => { await page.evaluate(() => R.go('admin-transfer', { force: true })); await w(900); assert.deepEqual(await cut(page, '#admin-transfer small'), []); });
  await ok('activité : la ligne de détail tient ou passe à la ligne', async () => { await page.evaluate(() => R.go('history', { force: true })); await w(900); assert.deepEqual(await cut(page, '#history .item-sub'), []); });
  await ok('spot : raccourcis et retour au dernier cours ≥ 36 px', async () => { await page.evaluate(() => R.go('spot', { force: true })); await w(1200); assert.deepEqual(await page.$$eval('#spot [data-tr-pct],#spot .mc-now,#spot #tr-amt', a => a.map(e => e.offsetHeight).filter(h => h && h < 36)), []); });
  await ok('accueil : masquer le solde ≥ 40 px', async () => { await page.evaluate(() => R.go('home', { force: true })); await w(900); assert.deepEqual(await page.$$eval('#home .ah-eye', a => a.map(e => e.offsetHeight).filter(h => h && h < 40)), []); });
  await ctx.close(); }
await b.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
