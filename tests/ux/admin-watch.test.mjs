/* 20.1.1.95 — « augmentation des graphiques au maximum et des sentinelles » (demande du propriétaire, 29/12/2026) : console de l'administrateur.
   - tableau de bord : chaque graphique vient des chiffres du serveur (total affiché = somme des jours), période au choix, tableau des mêmes chiffres,
     panne = message et « Réessayer », aucune donnée = une phrase, jamais une courbe inventée ;
   - onglet « Sentinelles » : neuf sentinelles et leur dernier passage, alertes à traiter, qui a essayé de se connecter (IP, appareil, motif),
     points faibles ; une sentinelle arrêtée se voit ; une nouvelle alerte s'annonce sans bouger la liste ;
   - une connexion refusée est signalée au serveur (jamais une coupure de réseau) ;
   - une personne ordinaire ne charge jamais le moteur des graphiques. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch('--window-size=1500,1100');
let bad = 0; const ONLY = process.env.ONLY || '';
const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const flat = s => s.replace(/\s+/g, ' ').trim();
const until = async (p, f, a, ms = 7000) => { const t0 = Date.now(); for (;;) { if (await p.evaluate(f, a)) return; if (Date.now() - t0 > ms) throw new Error('jamais atteint : ' + String(f).slice(0, 160)); await wait(80); } };
const open = async (o = {}) => {
  const r = await openApp(b, url, { lang: 'fr', theme: 'light', admin: true, width: 390, height: 1000, ...o });
  if (o.admin !== false) { await r.page.evaluate(() => R.go('dy-control', { force: true })); await r.page.waitForSelector('#dy-control.active #adm-main', { timeout: 9000 }); }
  if (o.tab) { await r.page.evaluate(k => document.querySelector('#dy-control [data-adm="' + k + '"]').click(), o.tab); await r.page.waitForSelector(o.tab === 'sec' ? '#aw-sec .aw-state' : '#aw-dash'); }
  return r;
};
const plots = (p, h) => until(p, s => { const l = [...document.querySelectorAll(s + ' .x-plot')]; return l.length === 6 && l.every(x => x.querySelector('svg')); }, h);
const clean = logs => assert.deepEqual(logs.filter(l => /pageerror|Uncaught|\[admin\]/i.test(l)), []);
const txt = (p, s) => p.locator(s).innerText().then(flat);
const run = async (n, f) => { if (!ONLY || n.includes(ONLY)) await f(); };

await run('tableau', async () => {
  const { ctx, page, logs } = await open();
  await ok('tableau de bord : six graphiques, chacun nommé ; les totaux sont la somme des jours du serveur', async () => {
    await plots(page, '#aw-dash');
    const r = await page.evaluate(() => { const s = AdminWatch.state.charts.series, sum = k => s.reduce((a, x) => a + Number(x[k]), 0), big = id => document.getElementById(id).closest('.aw-p').querySelector('.aw-big b').textContent;
      return { days: s.length, n: [big('aw-n'), sum('n')], mail: [big('aw-mail'), sum('mail')], names: [...document.querySelectorAll('#aw-dash .x-plot')].map(x => (x.getAttribute('aria-label') || '').length), bars: document.querySelectorAll('#aw-n svg .bar, #aw-n svg rect').length }; });
    assert.equal(r.days, 30); for (const k of ['n', 'mail']) assert.equal(Number(r[k][0].replace(/\D/g, '')), r[k][1], k); assert.ok(r.names.every(x => x > 8), JSON.stringify(r.names)); assert.ok(r.bars > 5, 'colonnes : ' + r.bars);
  });
  await ok('la période change les chiffres et le graphique, et reste en place quand la page se relit', async () => {
    const was = await txt(page, '#aw-dash .aw-p:has(#aw-n) .aw-big'); await page.click('#aw-dash [data-aw="days:90"]');
    await until(page, () => AdminWatch.state.charts.series.length === 90 && document.querySelector('#aw-dash [data-aw="days:90"]').getAttribute('aria-pressed') === 'true'); await plots(page, '#aw-dash');
    assert.deepEqual(await page.evaluate(() => window.__chartCalls), [30, 90]); const now = await txt(page, '#aw-dash .aw-p:has(#aw-n) .aw-big'); assert.match(now, /90 jours/); assert.notEqual(now, was);
    const same = await page.evaluate(async () => { const a = document.querySelector('#aw-n svg'); await AdminWatch.loadCharts(); return document.querySelector('#aw-n svg') === a; }); assert.ok(same, 'mêmes chiffres : le graphique ne se redessine pas');
  });
  await ok('le doigt sur une colonne donne le jour et la valeur', async () => {
    const q = await page.evaluate(() => { const e = document.querySelector('#aw-n'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width * .62, y: r.top + r.height * .5 }; }); await wait(400);
    await page.mouse.move(q.x, q.y); await wait(250); const t = await page.evaluate(() => { const t = document.querySelector('.x-tip'); return t && getComputedStyle(t).visibility !== 'hidden' && Number(getComputedStyle(t).opacity) > .5 ? t.textContent : ''; }); assert.match(t, /\d/, 'bulle : « ' + t + ' »');
  });
  await ok('« Voir les chiffres » : le tableau dit la même chose que les graphiques', async () => {
    await page.evaluate(() => { document.querySelector('#aw-dash .aw-data').open = true; }); const r = await page.evaluate(() => { const s = AdminWatch.state.charts.series; return { rows: document.querySelectorAll('#aw-dash .aw-data tbody tr').length, sum: [...document.querySelectorAll('#aw-dash .aw-data tbody tr')].reduce((a, x) => a + Number(x.cells[1].textContent.replace(/\D/g, '')), 0), n: s.reduce((a, x) => a + x.n, 0) }; });
    assert.ok(r.rows > 10); assert.equal(r.sum, r.n);
  });
  await ok('une valeur que le serveur n’a pas s’écrit « — », jamais un chiffre', async () => { const t = await txt(page, '#aw-dash'); assert.match(t, /—/); assert.doesNotMatch(t, /NaN|undefined|null|Infinity/); });
  clean(logs); await ctx.close();
});
await run('panne', async () => {
  const { ctx, page } = await open({ fx: { chartsDown: true } });
  await ok('serveur en panne : un message et « Réessayer », aucune courbe ; puis tout revient', async () => {
    await page.waitForSelector('#aw-dash [data-aw="charts"]'); assert.equal(await page.locator('#aw-dash svg.x-svg, #aw-dash .x-plot svg').count(), 0);
    await page.evaluate(() => { window.__FX.chartsDown = false; }); await page.click('#aw-dash [data-aw="charts"]'); await plots(page, '#aw-dash');
  });
  await ctx.close();
  const e = await open({ fx: { chartsEmpty: true } });
  await ok('aucune opération : une phrase à la place du graphique, pas une ligne plate', async () => { await e.page.waitForSelector('#aw-dash .aw-p'); await wait(900); assert.equal(await e.page.locator('#aw-n svg').count(), 0); assert.match(await txt(e.page, '#aw-dash .aw-p:has(.aw-none) >> nth=0'), /Rien|Aucun|Pas/i); });
  clean(e.logs); await e.ctx.close();
});
await run('sentinelles', async () => {
  const { ctx, page, logs } = await open({ tab: 'sec', fx: { sentinels: '' } });
  await ok('neuf sentinelles, leur dernier passage, et l’état en une phrase', async () => {
    assert.equal(await page.locator('[data-aw-g]').count(), 9); const s = await txt(page, '.aw-state'); assert.match(s, /9 sentinelles veillent/); assert.match(s, /3 alertes à regarder, dont 1 grave/); assert.match(s, /Dernier contrôle il y a \d+ s/);
    assert.match(await txt(page, '[data-aw-g="login"]'), /2 à regarder/); assert.match(await txt(page, '[data-aw-g="money"]'), /Rien à signaler/); await plots(page, '#aw-plots');
  });
  await ok('une alerte dit quoi, qui, d’où ; « Marquer comme traitée » l’envoie au serveur une fois et met l’état à jour', async () => {
    const a = await txt(page, '[data-aw-al="94"]'); for (const w of ['Mots de passe faux répétés', 'amira@gmail.com', '203.0.113.24', 'Grave']) assert.ok(a.includes(w), a);
    await page.click('[data-aw="seen:94"]'); await until(page, () => document.querySelector('[data-aw-al="94"]').classList.contains('done')); assert.deepEqual(await page.evaluate(() => window.__seenCalls), [94]);
    assert.match(await txt(page, '.aw-state'), /2 alertes à regarder$|2 alertes à regarder Dernier/); assert.match(await txt(page, '[data-aw-al="94"]'), /Traitée/);
    await page.click('[data-aw="seenall"]'); await until(page, () => /Aucune alerte à regarder/.test(document.querySelector('.aw-state').textContent)); assert.deepEqual(await page.evaluate(() => window.__seenCalls), [94, null]); assert.equal(await page.locator('[data-aw="seenall"]').count(), 0);
  });
  await ok('qui a essayé de se connecter : résultat, motif, site, appareil et adresse IP ; « Refusées » ne garde que les refus', async () => {
    const t = await txt(page, '#aw-logins'); for (const w of ['Refusée', 'mot de passe faux', 'Windows · Chrome', '203.0.113.24', 'e-mail non confirmé', '2001:db8:4a::19', 'iPhone · Safari']) assert.ok(t.toLowerCase().includes(w.toLowerCase()), w + ' : ' + t.slice(0, 400));
    assert.equal(await page.locator('#aw-logins tbody tr').count(), 8); await page.click('[data-aw="more:lg"]'); assert.equal(await page.locator('#aw-logins tbody tr').count(), 17);
    await page.click('[data-aw="only:no"]'); assert.equal(await page.locator('#aw-logins tbody tr').count(), 2); assert.equal(await page.locator('#aw-logins td.res.ok').count(), 0); await page.click('[data-aw="only:all"]');
  });
  await ok('une nouvelle alerte s’annonce sans bouger la liste ; toucher l’annonce la montre', async () => {
    const top = () => page.evaluate(() => document.querySelector('[data-aw-al]').getAttribute('data-aw-al')), was = await top();
    await page.evaluate(async () => { window.__sentNew = 1; await AdminWatch.tick(); }); assert.match(await txt(page, '#adm-main .tx-new'), /Nouvelles alertes \(1\)/); assert.equal(await top(), was);
    await page.click('#adm-main .tx-new'); await until(page, x => document.querySelector('[data-aw-al]') && document.querySelector('[data-aw-al]').getAttribute('data-aw-al') !== x, was); assert.match(await txt(page, '.aw-als li >> nth=0'), /15[\s\u202f\u00a0,]?000/);
  });
  await ok('la période des graphiques de sécurité change', async () => { await page.click('#aw-plots [data-aw="sdays:7"]'); await until(page, () => AdminWatch.state.sec.series.length === 7 && document.querySelectorAll('#aw-plots .x-plot').length === 6); assert.match(await txt(page, '#aw-plots .aw-p:has(#aw-in)'), /7 jours/); });
  await ok('« Activer ma double vérification » mène à la section Sécurité des réglages', async () => { await page.click('[data-aw="mfa"]'); await until(page, () => { const a = document.getElementById('set-a-sec'); return R.current() === 'settings' && a && a.getBoundingClientRect().top < innerHeight / 2; }); });
  clean(logs); await ctx.close();
});
await run('arrêt', async () => {
  const s = await open({ tab: 'sec', fx: { sentinels: 'stopped' } });
  await ok('une sentinelle arrêtée se voit tout de suite : jamais un vert trompeur', async () => { assert.match(await txt(s.page, '.aw-state'), /1 sentinelle en panne/); assert.ok(await s.page.$eval('.aw-state', e => e.classList.contains('bad'))); assert.match(await txt(s.page, '[data-aw-g="ledger"]'), /En panne/); assert.ok(await s.page.$eval('[data-aw-g="ledger"]', e => e.classList.contains('bad'))); });
  await s.ctx.close();
  const q = await open({ tab: 'sec', fx: { sentinels: 'quiet', meMfa: true } });
  await ok('rien à signaler : l’écran le dit ; double vérification active = plus de bouton', async () => {
    assert.match(await txt(q.page, '.aw-state'), /9 sentinelles veillent Aucune alerte à regarder/); assert.equal(await q.page.locator('[data-aw-al]').count(), 0); await until(q.page, () => document.querySelector('#aw-plots .x-plot svg'));
    assert.equal(await q.page.locator('#aw-bad svg').count(), 0, 'aucun refus : pas de graphique vide'); assert.equal(await q.page.locator('[data-aw="mfa"]').count(), 0);
  });
  clean(q.logs); await q.ctx.close();
});
await run('largeurs', async () => {
  for (const [lang, theme] of [['fr', 'light'], ['ar', 'dark'], ['en', 'dark']]) for (const width of lang === 'en' ? [360] : [320, 768, 1024, 1440]) {
    const { ctx, page, logs } = await open({ lang, theme, width, height: 900 });
    await ok(lang + ' ' + width + ' px : rien ne dépasse, aucun mot coupé, les adresses restent lisibles', async () => {
      await plots(page, '#aw-dash');
      const over = () => page.evaluate(() => { const m = document.getElementById('adm-main').getBoundingClientRect(), hid = e => { for (let x = e.parentElement; x && x.id !== 'adm-main'; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowX)) return true; return false; };
        const out = [...document.querySelectorAll('#adm-main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.right > m.right + 1.5 || r.left < m.left - 1.5) && !hid(e) && !e.closest('svg') && getComputedStyle(e).position !== 'absolute'; }).slice(0, 4).map(e => e.className + ' : ' + e.textContent.slice(0, 40));
        const cut = [...document.querySelectorAll('#adm-main :is(h2,h3,b,button,dt)')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && getComputedStyle(e).display !== 'inline').slice(0, 4).map(e => 'coupé : ' + e.textContent.slice(0, 40));
        return { page: document.documentElement.scrollWidth - innerWidth, out, cut }; });
      assert.deepEqual(await over(), { page: 0, out: [], cut: [] }); await page.evaluate(() => document.querySelector('#dy-control [data-adm="sec"]').click()); await page.waitForSelector('#aw-sec .aw-state'); await plots(page, '#aw-plots'); assert.deepEqual(await over(), { page: 0, out: [], cut: [] });
      /* en arabe, les règles des chiffres rendaient « gmail,com » et des adresses illisibles : ces textes gardent les chiffres latins */
      assert.equal(await page.$$eval('#adm-main :is([data-aw-al],#aw-logins) .ltr', l => l.filter(e => /[@:]|\d\.\d+\./.test(e.textContent) && !e.hasAttribute('data-latin')).length), 0);
    });
    if (width === 1440) await ok(lang + ' ordinateur : l’état du système est visible, un seul menu, Télécom dedans', async () => {
      await wait(500);   /* le changement d'onglet glisse 300 ms */
      const r = await page.evaluate(() => { document.querySelector('.adm-right').scrollIntoView({ block: 'center', behavior: 'instant' }); const q = document.querySelector('.adm-right').getBoundingClientRect(), e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { seen: !!e.closest('.adm-right'), nav: getComputedStyle(document.getElementById('bottom-nav')).display, tel: !!document.querySelector('#side-nav [data-nav="telecom"]') }; });
      assert.deepEqual(r, { seen: true, nav: 'none', tel: true });
    });
    clean(logs); await ctx.close();
  }
});
await run('refus', async () => {
  const { ctx, page } = await openApp(b, url, { lang: 'fr', signedOut: true, width: 390, settle: 900 });
  await ok('connexion refusée dans l’application : signalée une fois, avec le motif ; une coupure de réseau ne l’est pas', async () => {
    await page.evaluate(() => R.go('login', { force: true })); await page.waitForSelector('#login.active input[type="password"]');
    const go = async (m, p) => { await page.evaluate(([m, p]) => AuthEngine.signIn(m, p).catch(() => {}), [m, p]); await wait(250); };
    await go('adam@gmail.com', 'wrong'); assert.deepEqual(await page.evaluate(() => window.__refused), [{ p_site: 'app', p_email: 'adam@gmail.com', p_why: 'password' }]);
    await page.evaluate(() => { sb.auth.signInWithPassword = () => Promise.resolve({ data: null, error: { message: 'Email not confirmed', status: 400 } }); }); await go('salem@gmail.com', 'x'); assert.equal(await page.evaluate(() => window.__refused[1].p_why), 'unconfirmed');
    await page.evaluate(() => { sb.auth.signInWithPassword = () => Promise.resolve({ data: null, error: { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 } }); }); await go('salem@gmail.com', 'x'); assert.equal(await page.evaluate(() => window.__refused.length), 2);
  });
  await ctx.close();
});
await run('alerte', async () => {
  const { ctx, page, logs } = await open({ admin: true });
  await ok('alerte grave dans les notifications : en clair, dans la langue ; la toucher ouvre l’onglet « Sentinelles »', async () => {
    await page.evaluate(() => { Runtime.notifications.unshift({ id: 'n-1', type: 'SECURITY_ALERT', title: 'Sentinel', message: 'LOGIN_ATTACK · amira@gmail.com · 203.0.113.24', data: { kind: 'LOGIN_ATTACK', event: 94, email: 'amira@gmail.com', ip: '203.0.113.24', n: 9, admin: true }, read: false, createdAt: new Date().toISOString(), created_at: new Date().toISOString() }); R.go('notifications', { force: true }); });
    await page.waitForSelector('#notifications [data-aw-open="sec"]'); const t = await txt(page, '#notifications [data-aw-open="sec"]'); assert.match(t, /Mots de passe faux répétés/); assert.doesNotMatch(t, /LOGIN_ATTACK|Sentinel\b/);
    await wait(400); await page.click('#notifications [data-aw-open="sec"]'); await page.waitForSelector('#dy-control.active #aw-sec .aw-state', { timeout: 9000 }); assert.equal(await page.evaluate(() => AdminDY.state.tab), 'sec');
  });
  clean(logs); await ctx.close();
});
await run('ordinaire', async () => {
  const { ctx, page } = await openApp(b, url, { lang: 'fr', width: 390 });
  await ok('personne ordinaire : ni console, ni moteur de graphiques chargé, ni appel aux sentinelles', async () => {
    await page.evaluate(() => { try { AdminDY.open('sec'); } catch (e) {} }); await wait(900);
    const r = await page.evaluate(() => ({ dash: !!document.querySelector('#dy-control.active #aw-dash, #aw-sec'), engine: performance.getEntriesByType('resource').some(x => /tartaros\/draw\.js/.test(x.name)), calls: (window.__sentCalls || []).length + (window.__chartCalls || []).length })); assert.deepEqual(r, { dash: false, engine: false, calls: 0 });
  });
  await ctx.close();
});
await b.close(); srv.close();
console.log(bad ? '\n' + bad + ' échec(s)' : '\ntout passe'); process.exit(bad ? 1 : 0);
