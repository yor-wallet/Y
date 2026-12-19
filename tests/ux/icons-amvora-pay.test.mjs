/* Icônes de la maquette « Amvora Pay » (20.1.1.54) : les 10 tracés qui manquaient sont disponibles via icon(),
   ont le même format que les autres (24 × 24, trait, pas de remplissage). Ajoutées à la bibliothèque seulement : aucun écran
   actuel n'en a besoin (les équivalents faceid, backspace, contact, apps, settings existent déjà) — pas de bouton factice. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join('\n       ')); });
const NEW = ['bolt', 'receipt', 'key', 'cpu', 'wifi', 'image', 'sun', 'moon', 'play', 'arrowUp', 'arrowDown'];
const open = (o = {}) => openApp(browser, url, Object.assign({ lang: 'fr', settle: 900, width: 390, height: 844, theme: 'light' }, o));

await ok('les 11 icônes existent, sont distinctes et se dessinent au trait', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(n => n.map(k => { const h = icon(k, 24); return { k, h, ok: /<svg/.test(h) && /<(path|circle|rect)/.test(h) }; }), NEW);
  for (const x of r) assert.ok(x.ok, 'icône vide : ' + x.k);
  assert.equal(new Set(r.map(x => x.h)).size, NEW.length, 'deux icônes identiques');
  const fill = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = icon('bolt', 24); const s = d.querySelector('svg'); return { fill: s.getAttribute('fill'), vb: s.getAttribute('viewBox') }; });
  assert.equal(fill.fill, 'none'); assert.equal(fill.vb, '0 0 24 24');
  await ctx.close();
});

await browser.close(); srv.close();
console.log(failed ? failed + ' FAILED' : 'ALL PASSED'); process.exit(failed ? 1 : 0);
