/* Barre d'onglets façon iPhone (20.1.1.49, demande du propriétaire du 18/12/2026 : « garder les onglets, refaire l'apparence »).
   Mêmes onglets qu'avant ; capsule flottante à plat (rayon ≥ 30, aucune ombre), plus de séparateurs entre les onglets ;
   une pastille teintée glisse sous l'onglet actif (icône + texte à la couleur d'accent) ; arabe : la pastille suit l'onglet ;
   mouvement réduit : la pastille saute sans glisser. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const open = (o = {}) => openApp(browser, url, Object.assign({ lang: 'fr', settle: 1100, width: 390, height: 844, theme: 'light', admin: true }, o));
const measure = page => page.evaluate(() => {
  const nav = document.getElementById('bottom-nav'), d = nav.querySelector('.nav-dock'), ind = nav.querySelector('.nav-ind'), a = nav.querySelector('.nav-item[aria-current="page"]');
  const dr = d.getBoundingClientRect(), ir = ind.getBoundingClientRect(), ar = a.getBoundingClientRect(), dcs = getComputedStyle(d), ics = getComputedStyle(ind);
  const sep = [...nav.querySelectorAll('.nav-item')].map(x => getComputedStyle(x, '::before').content).filter(c => c && c !== 'none' && c !== 'normal').length;
  return { items: [...nav.querySelectorAll('.nav-item')].map(x => x.dataset.nav), radius: parseFloat(dcs.borderTopLeftRadius), h: dr.height, dshadow: dcs.boxShadow, sep,
    ind: { op: +ics.opacity, disp: ics.display, bg: ics.backgroundColor, img: ics.backgroundImage, shadow: ics.boxShadow, cx: ir.left + ir.width / 2, w: ir.width, h: ir.height, tr: ics.transitionDuration },
    act: { cx: ar.left + ar.width / 2, w: ar.width, color: getComputedStyle(a).color, bg: getComputedStyle(a).backgroundColor, lb: getComputedStyle(a.querySelector('.nav-lb')).fontWeight }, key: a.dataset.nav,
    ink: getComputedStyle(document.documentElement).getPropertyValue('--n-ink').trim() };
});

await ok('mêmes onglets ; capsule à plat, sans séparateurs ; pastille teintée sous l\'onglet actif', async () => {
  const { ctx, page } = await open();
  const m = await measure(page);
  assert.deepEqual(m.items, ['home', 'crypto', 'telecom', 'history', 'account']);   /* 20.1.1.83 : « Télécom » à la place de « Transferts » */
  assert.ok(m.radius >= 30, 'capsule : ' + m.radius);
  assert.notEqual(m.dshadow, 'none', 'relief léger sous la barre (20.1.1.71)'); assert.doesNotMatch(m.dshadow, /inset/, 'ni biseau ni reflet');
  assert.equal(m.sep, 0, 'plus de séparateurs');
  assert.equal(m.ind.disp, 'block'); assert.ok(m.ind.op > .9, 'pastille visible : ' + m.ind.op);
  assert.ok(m.ind.bg !== 'rgba(0, 0, 0, 0)' && m.ind.img === 'none', 'pastille teintée unie : ' + m.ind.bg + ' ' + m.ind.img);
  assert.equal(m.ind.shadow, 'none');
  assert.ok(Math.abs(m.ind.cx - m.act.cx) < 2, 'sous l\'onglet actif');
  assert.ok(m.ind.h >= 44 && m.ind.h < m.h, 'hauteur de la pastille : ' + m.ind.h);
  assert.equal(m.act.bg, 'rgba(0, 0, 0, 0)', 'l\'onglet lui-même reste transparent');
  assert.equal(m.act.color, 'rgb(17, 72, 216)', 'onglet actif à la couleur d\'accent');
  assert.ok(+m.act.lb >= 650);
  await ctx.close();
});

await ok('la pastille glisse vers l\'onglet touché', async () => {
  const { ctx, page } = await open();
  const a = await measure(page);
  await page.click('#bottom-nav .nav-item[data-nav="history"]');
  await wait(120);
  const mid = await measure(page);
  await wait(900);
  const b = await measure(page);
  assert.equal(b.key, 'history');
  assert.ok(Math.abs(b.ind.cx - b.act.cx) < 2, 'arrivée sous Historique');
  assert.ok(mid.ind.cx > a.ind.cx && mid.ind.cx < b.ind.cx + 1, 'en mouvement : ' + [a.ind.cx, mid.ind.cx, b.ind.cx].map(Math.round));
  assert.ok(parseFloat(b.ind.tr) > 0.2, 'transition : ' + b.ind.tr);
  await ctx.close();
});

await ok('sombre et arabe : pastille sous l\'onglet actif ; mouvement réduit : pas de glissement', async () => {
  for (const o of [{ theme: 'dark' }, { lang: 'ar' }, { reduced: true }]) {
    const { ctx, page } = await open(o);
    const m = await measure(page);
    assert.ok(m.ind.op > .9 && Math.abs(m.ind.cx - m.act.cx) < 2, JSON.stringify(o) + ' pastille sous l\'onglet');
    if (o.reduced) assert.ok(m.ind.tr.split(',').every(v => parseFloat(v) < 0.01), 'pas de glissement : ' + m.ind.tr);
    await ctx.close();
  }
});

await browser.close(); srv.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED'); process.exit(failed ? 1 : 0);
