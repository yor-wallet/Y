/* Amvora 18.0.0 — la coque Amvora (écrans de la maquette) sur l'accueil, avec les VRAIES données
   - visible sur l'accueil d'une personne connectée, cachée ailleurs ; aucune donnée d'exemple de la maquette
   - nom, soldes, historique réels ; les opérations d'argent ouvrent les écrans réels
   - fonction absente côté serveur : la dernière étape dit « Bientôt disponible », rien n'est débité, aucun reçu
   20.9.9 — la coque appartient à la matière « Amvora » (mat: 'plain') ; sous « Liquid Glass » (par défaut) l'accueil est celui de
   l'application, en verre, et la coque ne s'affiche jamais. Les prix en direct la mettent à jour EN PLACE : aucun élément recréé,
   aucune animation rejouée (avant : tout était réécrit toutes les 4 s, la mascotte et les reflets repartaient de zéro). */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
console.log('\n[coque Amvora]');
const { page, logs } = await openApp(browser, url, { lang: 'fr', amv: true, mat: 'plain' });
await page.waitForTimeout(3000);
const fr = page.frame({ url: /\/amv\// });
const on = () => page.evaluate(() => document.getElementById('amv-frame').classList.contains('on'));
await ok('affichée sur l’accueil, avec le vrai nom et sans données d’exemple', async () => {
  assert.ok(fr, 'cadre /amv/'); assert.equal(await on(), true);
  const txt = await fr.evaluate(() => document.body.innerText);
  const name = await page.evaluate(() => { const p = Runtime.profile || {}; return String(p.displayName || p.firstName || ''); });
  assert.ok(name && txt.includes(name.split(' ')[0]), 'nom réel');
  assert.doesNotMatch(txt, /Adam|5,477|Salim\b.*9123|ADAM26/);
});
await ok('tous les soldes : les comptes en rial (OMR) sont listés avec les cryptos', async () => {
  const acc = await page.evaluate(() => (Runtime.accounts || []).filter(a => String(a.currency).toUpperCase() === 'OMR').reduce((s, a) => s + Number(a.balance || 0), 0));
  assert.ok(acc > 0, 'le compte de test a un solde OMR');
  const txt = await fr.locator('body').innerText();
  assert.match(txt, /OMR/);
  assert.ok(await fr.evaluate(() => { const s = parent.AMVBridge.snapshot(); const o = s.assets.find(a => a.sym === 'OMR'); return !!o && o.qty > 0 && s.fiatUsd === 0; }), 'OMR dans les soldes, jamais compté deux fois');
});
await ok('historique réel : autant de lignes que d’opérations visibles', async () => {
  await fr.locator('#tabbar [data-n="3"]').click(); await page.waitForTimeout(800);
  const n = await fr.locator('#hl [data-act="rcpt"]').count();
  const real = await page.evaluate(() => visibleTransactions(Runtime.transactions || []).length);
  assert.equal(n, Math.min(real, 200));
  await fr.locator('#tabbar [data-n="0"]').click(); await page.waitForTimeout(600);
});
await ok('Échanger ouvre le vrai Swap, l’accueil ramène la coque', async () => {
  await fr.locator('.qa [data-act="swap"]').click(); await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => R.current()), 'exchange'); assert.equal(await on(), false);
  await page.evaluate(() => R.go('home')); await page.waitForTimeout(700);
  assert.equal(await on(), true);
});
await ok('Acheter ouvre le vrai écran Spot en achat, l’accueil ramène la coque', async () => {
  await fr.locator('.qa [data-act="buy"]').click(); await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => R.current()), 'spot'); assert.equal(await on(), false);
  await page.evaluate(() => R.go('home')); await page.waitForTimeout(700);
  assert.equal(await on(), true);
});
await ok('appui sur une crypto : feuille Acheter · Vendre · Échanger · Recevoir', async () => {
  await fr.locator('#tabbar [data-n="1"]').click(); await page.waitForTimeout(600);
  await fr.locator('.list [data-act="coinsvc"]').first().click(); await page.waitForTimeout(700);
  const svc = await fr.locator('.sheet.open .set').innerText();
  assert.match(svc, /Acheter/); assert.match(svc, /Vendre/); assert.match(svc, /Échanger/); assert.match(svc, /Recevoir/);
  await fr.locator('.sheet.open [data-act="cs-sell"]').click(); await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => R.current()), 'spot'); assert.equal(await on(), false);
  await page.evaluate(() => R.go('home')); await page.waitForTimeout(700);
  assert.equal(await on(), true);
});
await ok('crédit (client) : la dernière étape dit « Bientôt disponible », aucun reçu', async () => {
  await fr.locator('.qa [data-act="transfer"]').click(); await page.waitForTimeout(800);
  await fr.locator('#num').fill('92888435'); await fr.locator('[data-act="to-next"]').click(); await page.waitForTimeout(800);
  await fr.locator('[data-act="quick"][data-v="2"]').click(); await fr.locator('[data-act="amt-review"]').click(); await page.waitForTimeout(1600);
  const kb = await fr.locator('#sl .knob').boundingBox(), sw = (await fr.locator('#sl').boundingBox()).width;
  const cx = kb.x + kb.width / 2, cy = kb.y + kb.height / 2;   /* the knob is round: grab it by its centre */
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + sw, cy, { steps: 12 }); await page.mouse.up();
  await page.waitForTimeout(3200);
  const bs = await fr.locator('#bs').innerText();
  assert.match(bs, /Bientôt disponible/); assert.match(bs, /Aucun montant/);
  assert.equal(await fr.locator('.sheet.rc').count(), 0);
});
await ok('prix en direct : mise à jour en place, aucun élément recréé, aucune animation rejouée', async () => {
  await fr.evaluate(() => { window.__an = 0; window.__first = document.querySelector('#pager .pg'); window.__kids = [...window.__first.querySelectorAll('*')].slice(0, 40);
    document.addEventListener('animationstart', e => { if (e.target.closest && e.target.closest('#pager')) window.__an++; }, true); });
  await page.waitForTimeout(400);
  await fr.evaluate(() => { window.__an = 0; });
  await page.evaluate(() => { AMVShell.tick(); AMVShell.tick(); });
  await page.waitForTimeout(900);
  const r = await fr.evaluate(() => ({ an: window.__an, same: window.__kids.filter(k => k.isConnected).length, total: window.__kids.length }));
  assert.equal(r.an, 0, 'animations rejouées : ' + r.an);
  assert.equal(r.same, r.total, 'éléments recréés : ' + (r.total - r.same) + ' / ' + r.total);
});
await ok('cachée, la coque ne se redessine pas', async () => {
  await page.evaluate(() => R.go('wallet')); await page.waitForTimeout(700);
  assert.equal(await on(), false);
  const n = await fr.evaluate(() => { let c = 0; const r = window.AMV.refresh, k = window.AMV.tick; window.AMV.refresh = function(){ c++; return r.apply(this, arguments); }; window.AMV.tick = function(){ c++; return k.apply(this, arguments); }; window.__cnt = () => c; return 0; });
  await page.evaluate(() => { AMVShell.tick(); AMVShell.refresh(); });
  assert.equal(await fr.evaluate(() => window.__cnt()), n);
  await page.evaluate(() => R.go('home')); await page.waitForTimeout(700);
  assert.equal(await on(), true);
});
await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
console.log('\n[matière « Liquid Glass » : l’accueil de l’application, jamais l’ancienne coque]');
{
  const g = await openApp(browser, url, { lang: 'fr', amv: true });
  await g.page.waitForTimeout(1500);
  await ok('sous le verre, la coque /amv/ ne couvre pas l’accueil', async () => {
    const st = await g.page.evaluate(() => ({ mat: document.documentElement.dataset.mat, cur: R.current(), frame: !!document.querySelector('#amv-frame.on'), amvOn: document.documentElement.classList.contains('amv-on'), home: !!document.querySelector('#home.active .gl-hero, #home.active .gl-op, #home.active .gl-list') }));
    assert.equal(st.mat, 'glass'); assert.equal(st.cur, 'home');
    assert.equal(st.frame, false, 'coque affichée'); assert.equal(st.amvOn, false);
    assert.ok(st.home, 'accueil de l’application (cartes de verre)');
  });
  await ok('passer à la matière « Amvora » ramène la coque, revenir au verre la retire', async () => {
    await g.page.evaluate(() => AMVGlass.set('plain')); await g.page.evaluate(() => R.go('home', { force: true })); await g.page.waitForTimeout(1500);
    assert.equal(await g.page.evaluate(() => !!document.querySelector('#amv-frame.on')), true);
    await g.page.evaluate(() => AMVGlass.set('glass')); await g.page.evaluate(() => R.go('home', { force: true })); await g.page.waitForTimeout(600);
    assert.equal(await g.page.evaluate(() => !!document.querySelector('#amv-frame.on')), false);
  });
  await ok('verre : les cartes montent à l’ouverture d’un écran, jamais quand le même écran se redessine', async () => {
    const anim = () => g.page.evaluate(() => { const c = document.querySelector('#home.active :is(.gl-op,.mq-card,.omx-card,.omx-list,.tile,.kg)'); return c ? getComputedStyle(c).animationName : 'absent'; });
    await g.page.evaluate(() => R.go('wallet')); await g.page.waitForTimeout(1200);
    await g.page.evaluate(() => R.go('home'));
    assert.equal(await anim(), 'amvRise', 'ouverture de l’accueil');
    await g.page.waitForTimeout(1200);
    await g.page.evaluate(() => R.go('home', { force: true }));
    assert.equal(await anim(), 'none', 'nouveau rendu du même écran');
  });
  await ok('aucune erreur de page (verre)', async () => { assert.deepEqual(g.logs, []); });
  await g.ctx.close();
}
await browser.close(); srv.close();
if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall passed');
