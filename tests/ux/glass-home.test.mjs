/* 20.9.11 — Accueil « Liquid Glass » (la maquette du propriétaire, posée sur les vraies données) : le COMPORTEMENT.
   L'aspect (rôle par rôle, valeur de style par valeur de style) est vérifié par glass-parity.test.mjs, contre la maquette elle-même.
   Ici : composition et ordre des actifs, masquage du solde, filtre (persistant), boutons Dépôt / Retrait de chaque carte,
   clavier, cloche, liste récente, carte d'installation, barres de répartition qui suivent les cours, arabe (RTL), aucun emoji. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const cur = page => page.evaluate(() => R.current());
const home = async page => { await page.evaluate(() => R.go('home', { force: true })); await wait(900); };
const txt = (page, sel) => page.$$eval(sel, a => a.map(x => x.textContent.trim()));
const hiddenSyms = page => page.$$eval('#home .gl-op', a => a.filter(c => getComputedStyle(c).display === 'none').map(c => c.querySelector('[data-omx-asset]').getAttribute('data-omx-asset')));
const visibleSyms = page => page.$$eval('#home .gl-op', a => a.filter(c => getComputedStyle(c).display !== 'none').map(c => c.querySelector('[data-omx-asset]').getAttribute('data-omx-asset')));

/* six operations, the newest « En cours » : the home shows four at most */
const seedTx = page => page.evaluate(() => {
  const now = Date.now(), mk = (i, o) => Object.assign({ id: 'tx-gl-' + i, reference: 'GL-' + i, type: 'TRANSFER', currency: 'OMR', amount: 5 + i, fee: 0, total: 5 + i, createdAt: now - i * 3600e3, beneficiary: { name: 'Contact ' + i } }, o);
  Runtime.transactions = [mk(0, { kind: 'INTERNAL_SEND', direction: 'OUT', status: 'PENDING' }), mk(1, { kind: 'INTERNAL_SEND', direction: 'IN', status: 'SUCCESS' }), mk(2, { kind: 'INTERNAL_SEND', direction: 'OUT', status: 'SUCCESS' }),
    mk(3, { kind: 'INTERNAL_SEND', direction: 'IN', status: 'SUCCESS' }), mk(4, { kind: 'INTERNAL_SEND', direction: 'OUT', status: 'SUCCESS' }), mk(5, { kind: 'INTERNAL_SEND', direction: 'OUT', status: 'SUCCESS' })];
});

{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  await seedTx(page); await home(page);
  console.log('\n[accueil en verre — français, solde masqué (réglage par défaut)]');

  await ok('composition : le titre, le total, les barres, les quatre actions, les quatre cartes dans l’ordre, la liste', async () => {
    assert.equal(await cur(page), 'home');
    assert.equal(await page.locator('#home .gl-home').count(), 1);
    assert.equal(await page.locator('#home .gl-top .gl-title').count(), 1);
    assert.deepEqual(await page.$$eval('#home .gl-acts > [data-nav]', a => a.map(b => b.getAttribute('data-nav'))), ['deposit', 'withdraw', 'send-internal', 'exchange']);
    assert.deepEqual(await page.$$eval('#home .gl-op-head[data-omx-asset]', a => a.map(b => b.getAttribute('data-omx-asset'))), ['BTC', 'ETH', 'USDT', 'XRP']);
    assert.ok(await page.locator('#home .gl-bars i').count() >= 2, 'des barres de répartition');
    assert.match((await txt(page, '#home .gl-chip'))[0], /^2 actifs$/);                                   /* Bitcoin et Tether : les deux actifs réellement possédés */
    assert.equal(await page.locator('#home .gl-list .gl-row').count(), 4, 'quatre opérations au plus');
  });

  await ok('masqué : aucun montant réel (total, soldes, valeurs, liste) ; seuls les cours publics restent visibles', async () => {
    assert.deepEqual(await txt(page, '#home .gl-big [data-omx-total]'), ['••••••']);
    for (const s of await txt(page, '#home .gl-stat b')) assert.ok(!/\d/.test(s), 'un chiffre est visible dans un solde masqué : ' + s);
    assert.deepEqual([...new Set(await txt(page, '#home .gl-list .gl-ra'))], ['••••']);
    assert.equal(await page.getAttribute('#home [data-action="toggle-balance"]', 'aria-pressed'), 'true');
    assert.match((await txt(page, '#home .gl-op-num'))[0], /BTC · \$97,000\.00/, 'le cours public du Bitcoin reste affiché');
  });

  await ok('œil : le solde découvert est le vrai total (cours simulés) avec les soldes et valeurs des cartes ; le recacher remasque tout', async () => {
    await page.click('#home [data-action="toggle-balance"]'); await wait(1000);
    const expect = 0.01 * 97000 + 250 * (1 / 1.0002) + 1284.5 * 2.6008;
    const shown = Number((await page.locator('#home [data-omx-total]').innerText()).replace(/,/g, ''));
    assert.ok(Math.abs(shown - expect) < 0.02, shown + ' ≠ ' + expect);
    assert.equal(await page.getAttribute('#home [data-action="toggle-balance"]', 'aria-pressed'), 'false');
    const btc = page.locator('#home .gl-op').first();
    assert.match((await btc.locator('.gl-stat b').nth(0).innerText()).trim(), /^0\.01\s+BTC$/);
    assert.match((await btc.locator('.gl-stat b').nth(1).innerText()).trim(), /^\$970\.00$/);
    assert.ok((await txt(page, '#home .gl-list .gl-ra')).every(s => /\d/.test(s)), 'les montants de la liste sont lisibles');
    await page.click('#home [data-action="toggle-balance"]'); await wait(1000);
    assert.deepEqual(await txt(page, '#home .gl-big [data-omx-total]'), ['••••••']);
    await page.click('#home [data-action="toggle-balance"]'); await wait(1000);              /* on le laisse découvert pour la suite */
  });

  await ok('filtre « Possédés » : les actifs que l’on ne possède pas disparaissent ; la pastille et aria-selected suivent', async () => {
    await page.click('#home [data-gl-f="held"]'); await wait(300);
    assert.deepEqual(await hiddenSyms(page), ['ETH', 'XRP']); assert.deepEqual(await visibleSyms(page), ['BTC', 'USDT']);
    assert.deepEqual(await page.$$eval('#home .gl-seg [data-gl-f]', a => a.map(b => b.getAttribute('aria-selected'))), ['false', 'true', 'false']);
    assert.equal(await page.$eval('#home .gl-seg', s => s.style.getPropertyValue('--i')), '1');
  });

  await ok('filtre : le choix survit à un nouveau rendu de l’accueil (changement de cours, retour sur l’écran)', async () => {
    await home(page);
    assert.deepEqual(await hiddenSyms(page), ['ETH', 'XRP']);
    assert.equal(await page.$eval('#home .gl-seg', s => s.style.getPropertyValue('--i')), '1');
    assert.equal(await page.$eval('#home .gl-seg button.on', b => b.getAttribute('data-gl-f')), 'held');
  });

  await ok('filtre « Favoris » : sans favori, l’état vide explique ; avec un favori, sa carte revient et l’état vide disparaît', async () => {
    await page.click('#home [data-gl-f="fav"]'); await wait(300);
    assert.deepEqual(await visibleSyms(page), []);
    assert.equal(await page.$eval('#home [data-gl-none="fav"]', m => m.hidden), false); assert.equal(await page.$eval('#home [data-gl-none="held"]', m => m.hidden), true);
    assert.ok((await page.locator('#home [data-gl-none="fav"] b').innerText()).trim().length > 3, 'un titre à l’état vide');
    await page.evaluate(() => { Runtime.settings = Object.assign({}, Runtime.settings, { omxFavorites: ['ETH'] }); }); await home(page);
    assert.deepEqual(await visibleSyms(page), ['ETH']);
    assert.equal(await page.$eval('#home [data-gl-none="fav"]', m => m.hidden), true);
    await page.evaluate(() => { Runtime.settings = Object.assign({}, Runtime.settings, { omxFavorites: [] }); });
  });

  await ok('filtre « Tout » : toutes les cartes reviennent', async () => {
    await page.click('#home [data-gl-f="all"]'); await wait(300);
    assert.deepEqual(await hiddenSyms(page), []); assert.deepEqual(await visibleSyms(page), ['BTC', 'ETH', 'USDT', 'XRP']);
    assert.equal(await page.$eval('#home .gl-seg', s => s.style.getPropertyValue('--i')), '0');
  });

  await ok('cartes : « Dépôt » ouvre le dépôt de CET actif (et seulement lui), pas la fiche de l’actif', async () => {
    await home(page);
    await page.click('#home [data-gl-go="dep"][data-sym="USDT"]'); await wait(800);
    assert.equal(await cur(page), 'deposit');
    assert.equal(await page.evaluate(() => OMX.state.dep.asset), 'USDT');
    await home(page);
  });

  await ok('cartes : « Retrait » ouvre le retrait crypto de CET actif', async () => {
    await home(page);
    await page.click('#home [data-gl-go="wd"][data-sym="BTC"]'); await wait(800);
    assert.equal(await cur(page), 'withdraw-crypto');
    assert.equal(await page.evaluate(() => OMXWithdraw.state.form.c.asset), 'BTC');
    await home(page);
  });

  await ok('cartes : toucher l’en-tête d’une carte ouvre la fiche de l’actif', async () => {
    await home(page);
    await page.click('#home .gl-op-head[data-omx-asset="ETH"]'); await wait(800);
    assert.equal(await cur(page), 'asset'); assert.equal(await page.evaluate(() => OMX.state.cur), 'ETH');
    await home(page);
  });

  await ok('clavier : Entrée active une action ronde, Espace l’en-tête d’une carte (rôle « bouton »)', async () => {
    await home(page);
    await page.locator('#home .gl-ab[data-nav="exchange"]').focus(); await page.keyboard.press('Enter'); await wait(800);
    assert.equal(await cur(page), 'exchange'); await home(page);
    await page.locator('#home .gl-op-head[data-omx-asset="BTC"]').focus(); await page.keyboard.press('Space'); await wait(800);
    assert.equal(await cur(page), 'asset'); await home(page);
  });

  await ok('actions rondes : Déposer, Retirer, Envoyer, Échanger ouvrent leur écran', async () => {
    for (const [i, to] of [[0, 'deposit'], [1, 'withdraw'], [2, 'send-internal'], [3, 'exchange']]) {
      await home(page);
      await page.evaluate(k => document.querySelectorAll('#home .gl-acts > [role="button"]')[k].click(), i); await wait(800);
      assert.equal(await cur(page), to);
    }
    await home(page);
  });

  await ok('cloche : le point n’existe que s’il y a des notifications non lues, et porte leur nombre', async () => {
    await home(page);
    await page.evaluate(() => { Runtime.notifications = [{ id: 'n1', read: true, title: 'a', createdAt: Date.now() }]; }); await home(page);
    assert.equal(await page.locator('#home .gl-dot').count(), 0);
    await page.evaluate(() => { Runtime.notifications = [{ id: 'n1', read: false, title: 'a', createdAt: Date.now() }, { id: 'n2', read: false, title: 'b', createdAt: Date.now() }, { id: 'n3', read: true, title: 'c', createdAt: Date.now() }]; }); await home(page);
    assert.equal(await page.locator('#home .gl-dot').count(), 1); assert.equal(await page.getAttribute('#home .gl-dot', 'data-n'), '2');
    await page.click('#home .gl-orb'); await wait(800); assert.equal(await cur(page), 'notifications'); await home(page);
  });

  await ok('liste récente : l’opération « En cours » porte sa pastille, les confirmées non ; une entrée reçue est en vert ; toucher une ligne ouvre le reçu', async () => {
    await home(page);
    const rows = await page.$$eval('#home .gl-list .gl-row', a => a.map(r => ({ cls: r.className, st: !!r.querySelector('.gl-st'), credit: r.querySelector('.gl-ra').classList.contains('credit'), tx: r.getAttribute('data-tx') })));
    assert.equal(rows.length, 4); assert.equal(rows[0].tx, 'tx-gl-0');
    assert.deepEqual(rows.map(r => r.st), [true, false, false, false]);
    assert.match(await page.locator('#home .gl-list .gl-row').first().locator('.gl-st').innerText(), /En cours/);
    assert.deepEqual(rows.map(r => r.credit), [false, true, false, true]);
    await page.click('#home .gl-list .gl-row >> nth=1'); await wait(1200);
    assert.equal(await cur(page), 'receipt'); await home(page);
  });

  await ok('aucun emoji et aucun symbole texte (✓ ↗) dans l’accueil', async () => {
    const all = await page.evaluate(() => document.getElementById('home').innerText + ' ' + [...document.querySelectorAll('#home [aria-label],#home [title],#home [placeholder]')].map(e => e.getAttribute('aria-label') + e.getAttribute('title')).join(' '));
    assert.ok(!/\p{Extended_Pictographic}|[✓✔✗↗↘➜]/u.test(all), 'un emoji ou symbole texte : ' + (all.match(/\p{Extended_Pictographic}|[✓✔✗↗↘➜]/u) || [])[0]);
  });

  await ok('carte d’installation : sur iPhone (Safari) elle apparaît sous la liste avec ses trois étapes ; « Plus tard » la retire pour de bon', async () => {
    await page.evaluate(() => { try { localStorage.removeItem('fp_install_later'); } catch (e) {} Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }); });
    await home(page);
    assert.equal(await page.locator('#home .gl-pi [data-pi-card]').count(), 1);
    assert.equal(await page.locator('#home .gl-pi .mq-pi-steps li').count(), 3);
    assert.ok(await page.evaluate(() => { const l = document.querySelector('#home .gl-list'), c = document.querySelector('#home .gl-pi'); return !!(l.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING); }), 'la carte est après la liste récente');
    await page.click('#home .gl-pi [data-pi="later"]'); await wait(300);
    assert.equal(await page.locator('#home .gl-pi [data-pi-card]').count(), 0);
    await home(page); assert.equal(await page.locator('#home .gl-pi [data-pi-card]').count(), 0, 'toujours retirée après un nouveau rendu');
    await page.evaluate(() => { try { localStorage.removeItem('fp_install_later'); } catch (e) {} delete navigator.userAgent; });
  });

  await ok('barres de répartition : quand les cours changent, elles suivent (part de chaque actif dans le total, somme = 100)', async () => {
    await home(page);
    const read = () => page.evaluate(() => { const g = {}; document.querySelectorAll('#home [data-gl-bar]').forEach(i => { g[i.getAttribute('data-gl-bar')] = parseFloat(i.style.flexGrow); });
      const tt = OMX.totals(), btc = OMX.holdings().find(h => h.sym === 'BTC'); return { g, sum: Object.values(g).reduce((a, b) => a + b, 0), want: OMXMarket.get('BTC').price * btc.qty / tt.usd * 100, total: document.querySelector('#home [data-omx-total]').textContent }; });
    const before = await read();
    assert.ok(Math.abs(before.g.BTC - before.want) < 0.05, 'au départ : ' + before.g.BTC + ' vs ' + before.want); assert.ok(Math.abs(before.sum - 100) < 0.1);
    await page.route(/data-api\.binance\.vision\/api\/v3\/ticker\/24hr/, route => {
      const syms = JSON.parse(new URL(route.request().url()).searchParams.get('symbols') || '[]');
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(syms.map(s => { const p = s === 'BTCUSDT' ? 291000 : s === 'USDCUSDT' ? 1.0002 : 10; return { symbol: s, lastPrice: String(p), openPrice: String(p), highPrice: String(p), lowPrice: String(p), volume: '1', quoteVolume: '1' }; })) });
    });
    await page.evaluate(() => OMXMarket.refresh()); await wait(1500);
    const after = await read();
    assert.ok(Math.abs(after.g.BTC - after.want) < 0.05, 'après le nouveau cours : ' + after.g.BTC + ' vs ' + after.want);
    assert.ok(after.g.BTC > before.g.BTC + 15, 'la part du Bitcoin a grandi : ' + before.g.BTC + ' → ' + after.g.BTC); assert.ok(Math.abs(after.sum - 100) < 0.1);
    assert.notEqual(after.total, before.total, 'le total suit aussi');
  });

  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}

for (const lang of ['fr', 'ar']) {
  const { ctx, page, logs } = await openApp(browser, url, { lang, settle: 900 });
  const rtl = lang === 'ar';
  console.log('\n[accueil en verre — ' + (rtl ? 'arabe (de droite à gauche)' : 'français') + ', géométrie]');
  await ok('sens de lecture : titre et cloche aux bons bords, « Tout voir » du côté opposé au titre de section', async () => {
    assert.equal(await page.evaluate(() => document.documentElement.dir), rtl ? 'rtl' : 'ltr');
    const g = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), W = innerWidth, h = r('#home .gl-hero');
      return { W, heroL: h.left, heroR: h.right, titleL: r('#home .gl-top > div').left, titleR: r('#home .gl-top > div').right, orbL: r('#home .gl-orb').left, orbR: r('#home .gl-orb').right, linkL: r('#home .gl-sec-row .gl-link').left }; });
    const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 6, what + ' : ' + Math.round(a) + ' ≠ ' + Math.round(b) + ' (bord de la carte)');
    if (rtl) { near(g.titleR, g.heroR, 'titre calé à droite'); near(g.orbL, g.heroL, 'cloche à gauche'); assert.ok(g.linkL < g.W / 2, '« Tout voir » à gauche'); }
    else { near(g.titleL, g.heroL, 'titre calé à gauche'); near(g.orbR, g.heroR, 'cloche à droite'); assert.ok(g.linkL > g.W / 2, '« Tout voir » à droite'); }
  });
  await ok('les nombres restent de gauche à droite, même en arabe (total, soldes, pourcentages, montants)', async () => {
    const bad = await page.$$eval('#home .gl-big [data-omx-total], #home .gl-stat b, #home .gl-op-plan, #home .gl-op-num, #home .gl-ra', a => a.filter(x => getComputedStyle(x).direction !== 'ltr').map(x => x.className || x.tagName));
    assert.deepEqual(bad, []);
  });
  await ok('la pastille du filtre se place sous l’option choisie, dans les trois positions', async () => {
    for (const k of ['held', 'fav', 'all']) {
      await page.click('#home [data-gl-f="' + k + '"]'); await wait(900);
      const m = await page.evaluate(k2 => { const b = document.querySelector('#home .gl-seg [data-gl-f="' + k2 + '"]').getBoundingClientRect(), p = document.querySelector('#home .gl-seg-pill').getBoundingClientRect();
        return { dx: Math.abs((b.left + b.width / 2) - (p.left + p.width / 2)), dw: Math.abs(b.width - p.width) }; }, k);
      assert.ok(m.dx <= 1.5, k + ' : pastille décalée de ' + m.dx.toFixed(1) + ' px'); assert.ok(m.dw <= 1.5, k + ' : largeur ' + m.dw.toFixed(1));
    }
    const order = await page.$$eval('#home .gl-seg [data-gl-f]', a => a.map(b => b.getBoundingClientRect().left));
    assert.ok(rtl ? order[0] > order[1] && order[1] > order[2] : order[0] < order[1] && order[1] < order[2], 'ordre des options : ' + order.map(Math.round).join(' '));
  });
  await ok('rien ne dépasse de l’écran (largeur 390)', async () => {
    const o = await page.evaluate(() => { const W = document.documentElement.clientWidth, bad = [];
      document.querySelectorAll('#home .gl-home *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > W + 1) && getComputedStyle(e).position !== 'absolute' && !e.closest('.gl-bars') && !e.closest('.hide')) bad.push(e.className + ' ' + Math.round(r.left) + '→' + Math.round(r.right)); }); return { bad: bad.slice(0, 6), sw: document.documentElement.scrollWidth, W }; });
    assert.deepEqual(o.bad, []); assert.ok(o.sw <= o.W, 'défilement horizontal : ' + o.sw + ' > ' + o.W);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}

await browser.close(); srv.close();
if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall passed');
