/* Amvora 17.7.0 — vitrine publique (/welcome) issue de la maquette
   - chargée avec la politique de sécurité de production, sans erreur, sans défilement horizontal
   - trois langues (ar RTL par défaut, fr, en), polices locales, aucune trace de l'ancienne marque
   - les boutons mènent à la vraie application (/#/signup, /#/login) */
import assert from 'node:assert/strict';
import { serve, launch } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
console.log('\n[vitrine Amvora]');
for (const [width, lang] of [[390, 'ar'], [390, 'fr'], [1360, 'en']]) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/vibrate|ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  await page.goto(url + 'welcome/index.html'); await page.waitForTimeout(1000);
  if (lang !== 'ar') { await page.evaluate(l => document.querySelector(`[data-lang="${l}"]`)?.click(), lang); await page.waitForTimeout(500); }
  await ok(`${lang}/${width} : sans erreur ni défilement horizontal, marque Amvora`, async () => {
    assert.deepEqual(errs, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
    const txt = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(txt, /\bDYT\b|Dream You Trade|OM Wallet/i);
    assert.ok(await page.evaluate(() => document.fonts.check('16px "Readex Pro"')));
  });
  await ok(`${lang}/${width} : boutons vers la vraie application`, async () => {
    const hrefs = await page.$$eval('header a.cta, .stores a.store', a => a.map(x => x.getAttribute('href')));
    assert.ok(hrefs.length >= 3 && hrefs.every(h => /^(\.\.)?\/#\/(signup|login)$/.test(h)), hrefs.join());
  });
  await ctx.close();
}
await browser.close(); srv.close();
if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall passed');
