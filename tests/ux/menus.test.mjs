/* 20.1.1.65 — menus refaits et liste d'Activité rapide :
   - barre du bas : Activité, Plus, Services, Notifications appartiennent toujours au menu principal, avec leur onglet allumé (avant : la barre crypto restait, rien n'était allumé) ;
   - « Plus » = le menu de l'application (raccourcis, argent, compte, aide) ; « Paramètres » = les réglages : plus la même liste deux fois ;
   - aucune icône répétée dans un même groupe ;
   - Services rangés par famille ;
   - arabe : e-mail et identifiant en caractères latins, durées écrites en arabe ;
   - Activité : 600 opérations, seules les premières lignes sont dessinées, la suite arrive en défilant, un jour n'est jamais coupé en deux. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch();
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 12).join(' | ')); } };
const go = async (p, id, w = 700) => { await p.evaluate(i => R.go(i, { force: true }), id); await p.waitForTimeout(w); };
const bar = p => p.evaluate(() => ({ items: [...document.querySelectorAll('#bottom-nav .nav-item')].map(a => a.getAttribute('data-nav')), on: [...document.querySelectorAll('#bottom-nav [aria-current="page"]')].map(a => a.getAttribute('data-nav')) }));
const glyphs = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].map(g => [...g.querySelectorAll('.kr-i svg')].map(x => x.innerHTML)), sel);

{
  const { page: p, ctx, logs } = await openApp(b, url, { lang: 'fr', settle: 900 });
  console.log('[utilisateur]');
  await ok('barre du bas : onglet allumé et menu principal, même en venant de la crypto', async () => {
    for (const [id, on] of [['history', 'history'], ['account', 'account'], ['svc', 'svc'], ['profile', 'account'], ['help', 'account']]) {
      await go(p, 'markets'); assert.deepEqual((await bar(p)).on, ['markets']);
      await go(p, id); const r = await bar(p);
      assert.deepEqual(r.items, ['home', 'crypto', 'svc', 'history', 'account'], id); assert.deepEqual(r.on, [on], id);
    }
    await go(p, 'wallet'); await go(p, 'deposit'); assert.deepEqual((await bar(p)).on, ['crypto'], 'un dépôt ouvert depuis la crypto reste dans la crypto');
  });
  await ok('« Plus » : titre, fiche, quatre raccourcis, groupes propres, pas la copie des Paramètres', async () => {
    await go(p, 'account');
    const r = await p.evaluate(() => ({ h: document.querySelector('#account .ks-large').textContent, me: document.querySelectorAll('#account .k-me').length, q: [...document.querySelectorAll('#account .mn-q')].map(x => x.getAttribute('data-nav')), g: [...document.querySelectorAll('#account .kg-h')].map(x => x.textContent), admin: /admin/i.test(document.querySelector('#account').innerText), top: document.querySelector('#account .ks-large').getBoundingClientRect().top }));
    assert.equal(r.h, 'Plus'); assert.equal(r.me, 1); assert.deepEqual(r.q, ['deposit', 'withdraw', 'send-internal', 'svc']); assert.deepEqual(r.g, ['Mon argent', 'Compte', 'Aide']); assert.equal(r.admin, false);
    assert.ok(r.top >= 16, 'titre collé en haut : ' + r.top);
    await go(p, 'settings'); const s = await p.evaluate(() => [...document.querySelectorAll('#settings .kr-t')].map(x => x.textContent));
    await go(p, 'account'); const a = await p.evaluate(() => [...document.querySelectorAll('#account .kr-t')].map(x => x.textContent));
    assert.ok(a.filter(x => s.includes(x)).length <= 4, 'lignes en double : ' + a.filter(x => s.includes(x)).join(', '));
  });
  await ok('chaque ligne de « Plus » ouvre son écran ou sa feuille', async () => {
    const navs = await p.evaluate(() => [...document.querySelectorAll('#account .kr[data-nav],#account .mn-q')].map(x => x.getAttribute('data-nav')));
    for (const n of [...new Set(navs)]) { await go(p, 'account', 350); await p.evaluate(x => document.querySelector('#account [data-nav="' + x + '"]:is(.kr,.mn-q)').click(), n); await p.waitForTimeout(450); assert.equal(await p.evaluate(() => R.current()), n); }
    await go(p, 'account'); await p.click('#account [data-set="set-a-sec"]'); await p.waitForTimeout(900); assert.equal(await p.evaluate(() => R.current()), 'settings');
    const y = await p.evaluate(() => { const s = document.querySelector('#settings'), a = document.getElementById('set-a-sec').getBoundingClientRect().top; return { a, end: s.scrollTop + s.clientHeight >= s.scrollHeight - 2 }; }); assert.ok(y.a < 200 || y.end, 'section Sécurité : ' + y.a);
    await go(p, 'account'); await p.click('#account [data-k="notifs"]'); await p.waitForTimeout(500); assert.ok(await p.locator('#ov-root .ks-sheet').count());
  });
  await ok('aucune icône répétée dans un groupe', async () => {
    for (const id of ['account', 'settings']) { await go(p, id); for (const g of await glyphs(p, '#' + id + ' .kg')) assert.equal(new Set(g).size, g.length, id + ' : icône en double'); }
  });
  await ok('Services : cinq familles, quinze services, noms sur une ligne', async () => {
    await go(p, 'svc');
    const r = await p.evaluate(() => [...document.querySelectorAll('#svc .sv-fam')].map(f => [f.querySelector('h2').textContent, [...f.querySelectorAll('.sv-tile>b')].map(x => x.textContent)]));
    assert.deepEqual(r.map(x => x[0]), ['Factures', 'Afrique de l’Ouest', 'Nigeria', 'International', 'Cartes cadeaux']);
    assert.equal(r.flatMap(x => x[1]).length, 15); assert.deepEqual(r[0][1], ['Ooredoo', 'Omantel', 'Awasr']);
  });
  await ok('Activité : 600 opérations, peu de lignes au départ, tout en défilant, jours entiers', async () => {
    await p.evaluate(() => { const o = Runtime.transactions[0]; Runtime.transactions = Array.from({ length: 600 }, (_, i) => ({ ...o, id: 'X' + i, reference: 'R' + i, createdAt: Date.now() - i * 3.6e6 })); });
    await go(p, 'history', 300);
    const n0 = await p.locator('#history-list .tx-row').count(); assert.ok(n0 >= 20 && n0 <= 90, 'lignes au départ : ' + n0);
    for (let i = 0; i < 40; i++) { await p.evaluate(() => { const s = document.querySelector('#history'); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(60); }
    const r = await p.evaluate(() => { const d = [...document.querySelectorAll('#history-list .rv-day')].map(x => x.textContent), ids = [...document.querySelectorAll('#history-list .tx-row')].map(x => x.dataset.tx); return { d: d.length, u: new Set(d).size, n: ids.length, same: ids.every((x, i) => x === 'X' + i) }; });
    assert.equal(r.n, 600); assert.equal(r.d, r.u, 'jour coupé en deux'); assert.ok(r.same, 'ordre');
    await p.click('#history [data-hf="failed"]'); await p.waitForTimeout(200); assert.equal(await p.locator('#history-list .tx-row').count(), 0);
  });
  await ok('aucune erreur', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { page: p, ctx } = await openApp(b, url, { lang: 'fr', admin: true, settle: 900 });
  console.log('[administrateur]');
  await ok('« Plus » : raccourcis de travail et contrôle en premier', async () => {
    await go(p, 'account');
    const r = await p.evaluate(() => ({ q: [...document.querySelectorAll('#account .mn-q')].map(x => x.getAttribute('data-nav')), first: document.querySelector('#account .kg .kr').getAttribute('data-nav') }));
    assert.deepEqual(r.q, ['admin-transfer', 'topup', 'admin-bills', 'payouts']); assert.equal(r.first, 'dy-control');
  });
  await ok('console : douze rubriques en grille régulière, dans la seule langue choisie', async () => {
    await go(p, 'dy-control');
    const r = await p.evaluate(() => { const c = [...document.querySelectorAll('#dy-control .adm-tabs .chip')], b = c.map(x => x.getBoundingClientRect()); return { n: c.length, w: new Set(b.map(x => Math.round(x.width))).size, rows: new Set(b.map(x => Math.round(x.top))).size, over: c.filter(x => { const g = document.createRange(); g.selectNodeContents(x.querySelector('span')); return g.getBoundingClientRect().width > x.getBoundingClientRect().width; }).map(x => x.innerText), txt: document.querySelector('#dy-control').innerText }; });
    assert.equal(r.n, 12); assert.equal(r.w, 1, 'largeurs inégales'); assert.equal(r.rows, 3); assert.deepEqual(r.over, []);
    assert.doesNotMatch(r.txt, /[\u0600-\u06FF]|Control panel|Dashboard/);
  });
  await ctx.close();
}
{
  const { page: p, ctx } = await openApp(b, url, { lang: 'ar', width: 360, height: 740, settle: 900 });
  console.log('[arabe, 360 px]');
  await ok('e-mail et identifiant sans chiffres ni virgules arabes ; durée en arabe ; rien ne dépasse', async () => {
    for (const id of ['account', 'settings']) { await go(p, id); const f = await p.evaluate(i => [...document.querySelectorAll('#' + i + ' .k-me-body small, #' + i + ' .k-id span')].map(e => getComputedStyle(e).fontFamily), id); assert.ok(f.length >= 2); f.forEach(x => assert.doesNotMatch(x, /AR (Num|Digits)/)); }
    assert.deepEqual(await p.evaluate(() => [timeAgo(Date.now() - 7 * 36e5), timeAgo(Date.now() - 36e5), timeAgo(Date.now() - 5 * 6e4)]), ['قبل 7 ساعات', 'قبل ساعة', 'قبل 5 دقائق']);
    for (const id of ['account', 'svc', 'history']) { await go(p, id); assert.ok(await p.evaluate(i => { const e = document.getElementById(i); return e.scrollWidth <= e.clientWidth; }, id), id); }
  });
  await ctx.close();
}
await b.close(); srv.close(); console.log(bad ? bad + ' FAILURES' : 'OK'); process.exit(bad ? 1 : 0);
