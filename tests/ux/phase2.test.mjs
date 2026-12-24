/* Amvora 20.1.1.37 — PHASE 2 de la refonte OMPay (demande du propriétaire du 16/12/2026 : « god des effets visuels, des placements
   publicitaires, des objectifs, des actions, des détails, des informations, des finances »).
   Ce que la personne voit et touche, mesuré dans la vraie application (faux Supabase) :
   - (20.1.1.41 : ces trois fonctions d'accueil sont mesurées sur l'accueil d'une personne ordinaire ; l'accueil de l'administrateur est
     celui de la maquette, sans elles, voir admin-home.test.mjs)
   - « À la une » sur l'accueil : chaque carte ouvre un écran qui existe (rien de décoratif), les points suivent le défilement,
     le défilement automatique avance seul, mais jamais en mouvement réduit ;
   - la barre compacte (solde + cloche) n'apparaît qu'une fois le solde sorti de l'écran, la cloche n'est atteignable qu'à ce moment ;
   - le solde qui se dévoile joue une seule apparition ;
   - Activité : le bilan du mois (envoyé, reçu, nombre d'opérations) est la somme des vraies opérations confirmées en OMR du mois,
     les puces de mois changent de période ;
   - Recharger : logos officiels des opérateurs, puces de montant reliées au champ, plus aucun texte d'explication ; Services : idem ;
   - arabe : les chiffres du bilan sont arabes-indiens, les champs de saisie restent en chiffres latins ;
   - aucun emoji. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch('--window-size=500,1100') /* sinon la fenêtre fait 600 px de haut et les gestes du doigt plus bas sont perdus */;
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (page, fn, arg, ms = 4000) => { const t0 = Date.now(); for (;;) { if (await page.evaluate(fn, arg)) return true; if (Date.now() - t0 > ms) return false; await wait(80); } };
const EMOJI = /\p{Extended_Pictographic}/u;
/* « 465,750 OMR », « 1 284,500 OMR », « ٤٦٥٫٧٥٠ » -> nombre */
const num = s => {
  const a = String(s).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, ',').replace(/٬/g, '');
  const m = a.replace(/[^\d,.-]/g, ''); return Number(m.includes(',') ? m.replace(/\./g, '').replace(',', '.') : m);
};

async function home(opts){
  const o = await openApp(browser, url, Object.assign({ lang: 'fr', settle: 900, width: 390, height: 844, theme: 'light' }, opts));
  await o.page.waitForSelector('#home .om-prs .om-pr');
  return o;
}
const showStrip = page => page.evaluate(() => document.querySelector('#home .om-prs').scrollIntoView({ block: 'center' }));

await ok('À la une : chaque carte ouvre un vrai écran (personne ordinaire) ; l\'accueil de l\'administrateur (maquette) n\'en a pas', async () => {
  { /* 20.1.1.41 : l'accueil de l'administrateur est celui de la maquette : ni « À la une », ni barre compacte */
    const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, width: 390, height: 844, theme: 'light', admin: true });
    await page.waitForSelector('#home .ah-bal');
    assert.equal(await page.$$eval('#home .om-prs, #home .om-pr, #home .om-mini', l => l.length), 0, 'accueil administrateur : pas de cartes « À la une »');
    await ctx.close(); }
  for (const admin of [false]){
    const { ctx, page } = await home({ admin });
    const gos = await page.$$eval('#home .om-pr[data-om-go]', l => l.map(b => b.getAttribute('data-om-go')));
    assert.ok(gos.length >= 4, 'au moins 4 cartes, vu ' + gos.length);
    assert.equal(new Set(gos).size, gos.length, 'deux cartes vers le même écran : ' + gos.join(', '));
    for (const go of gos){
      await page.evaluate(() => R.go('home', { force: true })); await page.waitForSelector('#home .om-pr[data-om-go]');
      await page.evaluate(g => document.querySelector('#home .om-pr[data-om-go="' + g + '"]').click(), go);
      const want = go.split('#')[0];
      assert.ok(await until(page, w => R.current() === w, want), go + ' : écran ouvert = ' + await page.evaluate(() => R.current()));
      if (go === 'settings#sec'){
        assert.ok(await until(page, () => { const a = document.getElementById('set-a-sec'); if (!a) return false; const r = a.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight * 0.5; }),
          'Sécurité : la section n\'est pas amenée à l\'écran');
      }
    }
    if (admin) assert.ok(gos.includes('admin-bills') && gos.includes('topup'), 'admin : factures + recharge, vu ' + gos.join(', '));
    else assert.ok(!gos.includes('admin-bills') && !gos.includes('topup') && gos.includes('svc'), 'personne ordinaire : ni factures ni recharge admin, vu ' + gos.join(', '));
    await ctx.close();
  }
});

await ok('À la une : les points suivent la carte affichée', async () => {
  const { ctx, page } = await home({ admin: false });
  await showStrip(page); await wait(300);
  const st = () => page.$$eval('#home .om-pc i', l => l.findIndex(i => i.classList.contains('on')));
  assert.equal(await st(), 0, 'au départ, le premier point');
  await page.evaluate(() => { const s = document.querySelector('#home .om-prs'); const c = s.querySelectorAll('.om-pr')[2]; s.scrollTo({ left: c.offsetLeft - 16, behavior: 'instant' }); });
  assert.ok(await until(page, () => [...document.querySelectorAll('#home .om-pc i')].findIndex(i => i.classList.contains('on')) === 2), 'point allumé : ' + await st());
  assert.equal(await page.$$eval('#home .om-pc i.on', l => l.length), 1, 'un seul point allumé');
  await ctx.close();
});

await ok('À la une : défilement automatique, mais jamais en mouvement réduit', async () => {
  for (const reduced of [false, true]){
    const { ctx, page } = await home({ admin: false, reduced });
    await showStrip(page); await wait(400);
    const x0 = await page.$eval('#home .om-prs', s => s.scrollLeft);
    /* 8 s de calme après le dernier toucher (le démarrage en fait), puis un tour de 5,2 s : 14 s au plus */
    const moved = await until(page, x => Math.abs(document.querySelector('#home .om-prs').scrollLeft - x) > 40, x0, 14000);
    assert.equal(moved, !reduced, reduced ? 'a bougé tout seul en mouvement réduit' : 'n\'a pas avancé tout seul en 14 s');
    await ctx.close();
  }
});

await ok('À la une : un toucher ailleurs met en pause ; faire défiler les cartes soi-même arrête le défilement automatique', async () => {
  const cdp0 = async page => page.context().newCDPSession(page);
  /* toucher ailleurs (la cloche de l'en-tête) : pas d'avance pendant 7,6 s */
  { const { ctx, page } = await home({ admin: false, touch: true });
    await showStrip(page); await wait(400);
    const x0 = await page.$eval('#home .om-prs', s => s.scrollLeft);
    const cdp = await cdp0(page);
    const p = await page.evaluate(() => { const r = document.querySelector('#home .om-sh h2').getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height / 2 }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const moved = await until(page, x => Math.abs(document.querySelector('#home .om-prs').scrollLeft - x) > 40, x0, 7000);
    assert.equal(moved, false, 'les cartes ont bougé moins de 8 s après un toucher');
    await ctx.close(); }
  /* faire défiler les cartes au doigt : plus jamais d'avance seule, même 8 s plus tard */
  { const { ctx, page } = await home({ admin: false, touch: true });
    await showStrip(page); await wait(400);
    const cdp = await cdp0(page);
    const r = await page.evaluate(() => { const b = document.querySelector('#home .om-prs').getBoundingClientRect(); return { y: b.top + b.height / 2 }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: r.y, id: 1 }] });
    for (let k = 1; k <= 8; k++){ await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - k * 25, y: r.y, id: 1 }] }); await wait(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(900);
    assert.equal(await page.evaluate(() => R.current()), 'home', 'le glissement sur les cartes a changé d\'onglet');
    const x1 = await page.$eval('#home .om-prs', s => s.scrollLeft);
    assert.ok(x1 > 40, 'les cartes n\'ont pas défilé au doigt (' + x1 + ')');
    await wait(8200);
    const moved = await until(page, x => Math.abs(document.querySelector('#home .om-prs').scrollLeft - x) > 40, x1, 6000);
    assert.equal(moved, false, 'reparti tout seul après un défilement au doigt');
    await ctx.close(); }
});

await ok('barre compacte : seulement quand le solde est sorti de l\'écran ; cloche atteignable à ce moment-là', async () => {
  const { ctx, page } = await home({ admin: false });
  const st = () => page.evaluate(() => { const m = document.querySelector('#home .om-mini'); const b = m && m.querySelector('.om-mini-bell'); return { on: !!m && m.classList.contains('on'), tab: b ? b.tabIndex : null, vis: m ? getComputedStyle(m.querySelector('.om-mini-bar')).visibility : '' }; });
  let s = await st(); assert.equal(s.on, false, 'visible alors que le solde est à l\'écran'); assert.equal(s.tab, -1); assert.equal(s.vis, 'hidden');
  await page.evaluate(() => { document.getElementById('home').scrollTop = 400; });
  assert.ok(await until(page, () => document.querySelector('#home .om-mini.on')), 'pas apparue après défilement');
  await wait(450); s = await st(); assert.equal(s.tab, 0, 'cloche hors du clavier'); assert.equal(s.vis, 'visible');
  /* la barre montre exactement ce que montre le solde principal : points s'il est masqué, même montant sinon */
  const same = async () => {
    const [m, v] = await page.evaluate(() => [document.querySelector('#home .om-mini-v').innerText, document.querySelector('#home .om-bal-v').innerText].map(x => x.replace(/\s+/g, '')));
    if (/\d/.test(v)) assert.equal(num(m), num(v), 'barre ' + m + ' / solde ' + v); else assert.equal(m, v, 'barre ' + m + ' / solde ' + v);
    return /\d/.test(v);
  };
  const shown0 = await same();
  await page.evaluate(() => { document.getElementById('home').scrollTop = 0; });
  assert.ok(await until(page, () => !document.querySelector('#home .om-mini.on')), 'toujours là en haut de l\'écran');
  await page.evaluate(() => document.querySelector('#home [data-action="toggle-balance"]').click()); await wait(800);
  await page.evaluate(() => { document.getElementById('home').scrollTop = 400; });
  assert.ok(await until(page, () => document.querySelector('#home .om-mini.on')), 'pas réapparue après le changement du solde');
  assert.notEqual(await same(), shown0, 'le solde n\'a pas changé d\'état');
  await ctx.close();
});

await ok('solde affiché ou masqué : une seule apparition, pas à chaque rendu', async () => {
  const { ctx, page } = await home({ admin: false });
  assert.equal(await page.$$eval('#home .om-bal-v.om-rv', l => l.length), 0, 'animation sans raison au premier rendu');
  await page.evaluate(() => document.querySelector('#home [data-action="toggle-balance"]').click());
  await wait(700);
  await page.evaluate(() => document.querySelector('#home [data-action="toggle-balance"]').click());
  assert.ok(await until(page, () => document.querySelector('#home .om-bal-v.om-rv')), 'pas d\'apparition au changement');
  await wait(1000); await page.evaluate(() => R.go('home', { force: true })); await wait(300);
  assert.equal(await page.$$eval('#home .om-bal-v.om-rv', l => l.length), 0, 'apparition rejouée à un rendu ordinaire');
  await ctx.close();
});

await ok('Activité : bilan du mois = somme des opérations confirmées en OMR ; puces de mois', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, theme: 'light' });
  await page.evaluate(() => R.go('history', { force: true })); await page.waitForSelector('#hx-sum');
  /* attendu calculé ici, à partir des opérations brutes (pas de la fonction de l'écran) */
  const want = await page.evaluate(() => {
    const out = [];
    for (const off of [0, 1]){
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(1); d.setMonth(d.getMonth() - off); const e = new Date(d); e.setMonth(e.getMonth() + 1);
      const l = (Runtime.transactions || []).filter(x => !x.asset && !/^CRYPTO/.test(String(x.type || '')) && String(x.currency).toUpperCase() === 'OMR' && x.status === 'SUCCESS' && x.createdAt >= d.getTime() && x.createdAt < e.getTime());
      const o = l.filter(x => x.direction === 'OUT'), i = l.filter(x => x.direction === 'IN');
      out.push({ sent: o.reduce((a, x) => a + Number(x.total || x.amount || 0), 0), nOut: o.length, recv: i.reduce((a, x) => a + Number(x.amount || 0), 0), nIn: i.length });
    }
    return out;
  });
  assert.ok(want[0].sent > 0 && want[0].recv > 0, 'jeu d\'essai vide : ' + JSON.stringify(want[0]));
  const shown = () => page.evaluate(() => { const q = s => document.querySelector('#hx-sum ' + s); return { out: q('.hx-io-c.out b')?.innerText || '', outN: q('.hx-io-c.out em')?.innerText || '', inn: q('.hx-io-c.in b')?.innerText || '', inN: q('.hx-io-c.in em')?.innerText || '', on: q('.hx-m.on')?.getAttribute('data-hx-m') }; });
  let s = await shown();
  assert.equal(num(s.out), Math.round(want[0].sent * 1000) / 1000, 'envoyé affiché ' + s.out);
  assert.equal(num(s.inn), Math.round(want[0].recv * 1000) / 1000, 'reçu affiché ' + s.inn);
  assert.equal(num(s.outN), want[0].nOut, 'opérations envoyées ' + s.outN); assert.equal(num(s.inN), want[0].nIn, 'opérations reçues ' + s.inN);
  assert.equal(s.on, '0');
  const pct = await page.$$eval('#hx-sum .hx-leg li small', l => l.map(e => e.innerText));
  assert.ok(pct.length >= 1, 'pas de légende des catégories');
  await page.evaluate(() => document.querySelector('#hx-sum [data-hx-m="1"]').click());
  assert.ok(await until(page, () => document.querySelector('#hx-sum .hx-m.on')?.getAttribute('data-hx-m') === '1'), 'la puce du mois précédent ne s\'allume pas');
  s = await shown();
  if (want[1].sent || want[1].recv){ assert.equal(num(s.out), Math.round(want[1].sent * 1000) / 1000); }
  else assert.ok(await page.$('#hx-sum .hx-none') || num(s.out) === 0, 'mois sans opération : ni état vide ni zéro');
  assert.equal(await page.$$eval('#hx-sum .hx-m[aria-pressed="true"]', l => l.length), 1);
  await ctx.close();
});

await ok('Recharger : logos officiels, puces de montant reliées au champ, aucun texte d\'explication ; Services sans paragraphe d\'en-tête', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, theme: 'light' });
  await page.evaluate(() => R.go('topup', { force: true })); await page.waitForSelector('#topup .tp-op');
  assert.ok(await until(page, () => { const l = [...document.querySelectorAll('#topup .tp-lg img')]; return l.length === 3 && l.every(i => i.complete && i.naturalWidth > 0); }), 'logos des opérateurs non chargés');
  assert.deepEqual(await page.$$eval('#topup .tp-lg img', l => l.map(i => i.getAttribute('src').replace(/\.(svg|png)$/, ''))), ['assets/logos/svc/ooredoo', 'assets/logos/svc/omantel', 'assets/logos/svc/vodafone']);
  assert.equal(await page.$$eval('#topup .omx-lead, #topup .omx-info', l => l.length), 0, 'texte d\'explication encore là');
  await page.evaluate(() => document.querySelector('#topup [data-tp-amt="2"]').click());
  assert.equal(await page.$eval('#tp-amt', i => i.value), '2');
  assert.deepEqual(await page.$$eval('#topup .tp-chip[aria-pressed="true"]', l => l.map(b => b.dataset.tpAmt)), ['2']);
  await page.fill('#tp-amt', '10');
  assert.deepEqual(await page.$$eval('#topup .tp-chip.on', l => l.map(b => b.dataset.tpAmt)), ['10'], 'la puce ne suit pas la saisie');
  await page.fill('#tp-amt', '3.5');
  assert.equal(await page.$$eval('#topup .tp-chip.on', l => l.length), 0, 'puce allumée pour un montant libre');
  await page.evaluate(() => R.go('svc', { force: true })); await page.waitForSelector('#svc .sv-page');
  assert.equal(await page.$$eval('#svc .sv-intro', l => l.length), 0, 'paragraphe d\'en-tête encore là');
  await ctx.close();
});

await ok('arabe : chiffres arabes-indiens dans le bilan, chiffres latins dans les champs ; aucun emoji', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', settle: 900, admin: true, theme: 'dark' });
  for (const id of ['home', 'history', 'topup']){
    await page.evaluate(i => R.go(i, { force: true }), id); await wait(600);
    const txt = await page.evaluate(() => document.querySelector('.screen.active, .screen:not([hidden])')?.innerText || document.body.innerText);
    assert.ok(!EMOJI.test(txt), id + ' : emoji ' + (txt.match(EMOJI) || [''])[0]);
    if (id === 'history'){
      const ff = await page.$eval('#hx-sum .hx-io-c em', e => getComputedStyle(e).fontFamily);
      assert.match(ff, /^"?Amvora AR Digits/, 'police des chiffres du bilan : ' + ff);
    }
    if (id === 'topup'){
      const ff = await page.$eval('#tp-amt', e => getComputedStyle(e).fontFamily);
      assert.doesNotMatch(ff, /^"?Amvora AR Digits/, 'le champ du montant passe en chiffres arabes : ' + ff);
    }
  }
  await ctx.close();
});

/* 20.1.1.40 — l'onglet courant de l'Activité (« Tout ») était blanc sur la page claire : invisible. Il doit se lire dans les deux thèmes. */
const lum = c => { const v = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
await ok('Activité : l\'onglet courant se lit en clair comme en sombre (contraste ≥ 4,5:1 sur le fond de la page)', async () => {
  for (const theme of ['light', 'dark']){
    const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, theme });
    await page.evaluate(() => R.go('history', { force: true })); await page.waitForSelector('#history .hx-tabs .chip[aria-pressed="true"]');
    const r = await page.evaluate(() => {
      const b = document.querySelector('#history .hx-tabs .chip[aria-pressed="true"]');
      let el = b, bg = 'rgba(0, 0, 0, 0)';
      while (el && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)){ bg = getComputedStyle(el).backgroundColor; el = el.parentElement; }
      if (/rgba\(0, 0, 0, 0\)/.test(bg)) bg = getComputedStyle(document.body).backgroundColor;
      return { fg: getComputedStyle(b).color, bg };
    });
    const c = ratio(r.fg, r.bg);
    assert.ok(c >= 4.5, theme + ' : texte ' + r.fg + ' sur ' + r.bg + ' = ' + c.toFixed(2) + ':1');
    await ctx.close();
  }
});

await browser.close(); srv.close();
if (failed){ console.log(failed + ' échec(s)'); process.exit(1); }
console.log('phase2 : tout est vert');
