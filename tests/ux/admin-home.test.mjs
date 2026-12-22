/* Amvora 20.1.1.41 — ACCUEIL DE L'ADMINISTRATEUR à l'identique de la maquette du propriétaire (zip « AMVORA — nouvelle interface »,
   18/12/2026 : fr-02-accueil.png, ar-02-accueil.png), « avec les vraies données ». Ce que l'administrateur voit et touche, mesuré dans
   la vraie application (faux Supabase) :
   - en-tête : pastille aux initiales du VRAI nom, « Bonjour, » + prénom, globe = choix de la langue (fr / ar / en), cloche des notifications ;
   - carte du solde : « Solde du compte » (sans « Administrateur »), solde OMR disponible RÉEL, œil qui masque / montre, filigrane du
     symbole ; ni pastilles « Confirmation automatique » / « SMS automatiques » ni bandeau « Bientôt » (retirés à la demande du
     propriétaire, 18/12/2026, sur sa capture annotée : ne pas les remettre) ; jamais de carte sur l'accueil d'une personne ordinaire ;
   - tuiles Factures (Omantel, Ooredoo, Vodafone, Awasr) et Crédit (Omantel, Ooredoo, Vodafone) : logos officiels chargés, ouvrent les vrais écrans ;
   - Activité récente : les 4 dernières opérations réelles (titre, numéro, montant, statut du serveur), logo de l'opérateur pour une facture
     ou un crédit ; un toucher ouvre le reçu ; « Tout voir » ouvre l'Activité ;
   - arabe : de droite à gauche, chiffres arabes-indiens ; à plat (aucune ombre), lisible en clair comme en sombre ; aucun emoji. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (page, fn, arg, ms = 4000) => { const t0 = Date.now(); for (;;) { if (await page.evaluate(fn, arg)) return true; if (Date.now() - t0 > ms) return false; await wait(80); } };
const EMOJI = /\p{Extended_Pictographic}/u;
const num = s => {
  const a = String(s).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, ',').replace(/٬/g, '').replace(/[\s\u202f\u00a0]/g, '');
  const m = a.replace(/[^\d,.-]/g, ''); return Number(m.includes(',') ? m.replace(/\./g, '').replace(',', '.') : m);
};
const lum = c => { const v = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const cur = page => page.evaluate(() => R.current());
async function home(opts){
  const o = await openApp(browser, url, Object.assign({ lang: 'fr', settle: 900, width: 390, height: 844, theme: 'dark', admin: true }, opts));
  await o.page.waitForSelector('#home .ah-bal', { timeout: 8000 });
  return o;
}

await ok('en-tête : initiales et prénom du vrai profil, globe = langues, cloche = notifications', async () => {
  const { ctx, page } = await home();
  const r = await page.evaluate(() => ({ av: document.querySelector('#home .ah-av').innerText.trim(), hi: document.querySelector('#home .ah-hello-t small').innerText.trim(),
    nm: document.querySelector('#home .ah-hello-t b').innerText.trim(), p: Runtime.profile }));
  assert.equal(r.nm, r.p.firstName, 'prénom : ' + r.nm);
  assert.equal(r.av, (r.p.firstName[0] + r.p.lastName[0]).toUpperCase(), 'initiales : ' + r.av);
  assert.equal(r.hi, 'Bonjour,');
  await page.click('#home [data-ah-lang]');
  await page.waitForSelector('[data-ah-langs] [data-v12-lang="ar"]');
  assert.deepEqual(await page.$$eval('[data-ah-langs] [data-v12-lang]', l => l.map(b => b.getAttribute('data-v12-lang'))), ['fr', 'ar', 'en']);
  await page.click('[data-ah-langs] [data-v12-lang="ar"]');
  assert.ok(await until(page, () => document.documentElement.dir === 'rtl' && !document.querySelector('[data-ah-langs]') && /مرحب/.test((document.querySelector('#home .ah-hello-t small') || {}).innerText || '')), 'la langue ne passe pas en arabe');
  await page.click('#home [data-ah-lang]'); await page.waitForSelector('[data-ah-langs] [data-v12-lang="fr"]');
  await page.click('[data-ah-langs] [data-v12-lang="fr"]');
  assert.ok(await until(page, () => document.documentElement.dir !== 'rtl' && /Bonjour/.test((document.querySelector('#home .ah-hello-t small') || {}).innerText || '')), 'retour au français');
  await page.click('#home .ah-hello [data-action="notifications"]');
  assert.ok(await until(page, () => R.current() === 'notifications'), 'la cloche n\'ouvre pas les notifications');
  await ctx.close();
});

await ok('carte du solde : masqué à l\'ouverture (règle 13.3.1), l\'œil montre le solde OMR réel puis le masque, sans pastilles, filigrane', async () => {
  const { ctx, page } = await home();
  /* chaque session commence solde masqué (js/features/auth.js) : seul l'œil le montre */
  assert.ok(/•/.test(await page.$eval('#home .ah-bal-v', e => e.innerText)), 'le solde doit être masqué à l\'ouverture');
  assert.equal(await page.$eval('#home .ah-eye', b => b.getAttribute('aria-pressed')), 'true');
  await page.click('#home .ah-eye');
  assert.ok(await until(page, () => /\d/.test(document.querySelector('#home .ah-bal-v').innerText)), 'l\'œil ne montre pas le solde');
  const r = await page.evaluate(() => {
    const a = (Runtime.accounts || []).find(x => String(x.currency).toUpperCase() === 'OMR');
    return { lab: document.querySelector('#home .ah-bal-h span').innerText.trim(), v: document.querySelector('#home .ah-bal-v').innerText,
      cur: (document.querySelector('#home .ah-bal-v .ah-omr') || { getAttribute: () => null }).getAttribute('aria-label'), sym: (() => { const e = document.querySelector('#home .ah-bal-v .ah-omr'); if (!e) return ''; const c = getComputedStyle(e); return (c.maskImage || c.webkitMaskImage) + '|' + e.getBoundingClientRect().width; })(), real: Number(a.availableBalance != null ? a.availableBalance : a.balance),
      pills: [...document.querySelectorAll('#home .ah-pill')].map(p => p.innerText.trim()), wm: !!document.querySelector('#home .ah-bal .ah-wm') };
  });
  assert.equal(r.lab, 'Solde du compte');
  assert.equal(num(r.v), r.real, 'solde affiché ' + r.v + ' ≠ ' + r.real);
  assert.equal(r.cur, 'OMR');
  assert.match(r.sym, /omr-symbol\.svg.*\|(1[0-9]|2[0-9]|3[0-9])/, 'symbole du rial à côté du solde : ' + r.sym);   /* 20.1.1.46 */
  assert.deepEqual(r.pills, [], 'les pastilles automatiques doivent être retirées');
  assert.equal(await page.$$eval('#home .ah-bal-f', l => l.length), 0);
  assert.ok(r.wm, 'pas de filigrane');
  assert.equal(await page.$eval('#home .ah-eye', b => b.getAttribute('aria-pressed')), 'false');
  await page.click('#home .ah-eye');
  assert.ok(await until(page, () => /•/.test(document.querySelector('#home .ah-bal-v').innerText) && !/\d/.test(document.querySelector('#home .ah-bal-v').innerText)), 'le solde reste visible');
  assert.equal(await page.$eval('#home .ah-eye', b => b.getAttribute('aria-pressed')), 'true');
  await ctx.close();
});

await ok('tuiles Factures et Crédit : logos officiels chargés, ouvrent les vrais écrans ; pas de bandeau « Bientôt »', async () => {
  const { ctx, page } = await home();
  const r = await page.evaluate(() => [...document.querySelectorAll('#home .ah-act')].map(b => ({ nav: b.getAttribute('data-nav'), t: b.querySelector('b').innerText.trim(), d: b.querySelector('small').innerText.trim(),
    logos: [...b.querySelectorAll('.ah-logos img')].map(i => ({ src: i.getAttribute('src'), w: i.naturalWidth })) })));
  assert.deepEqual(r.map(x => [x.nav, x.t, x.d]), [['admin-bills', 'Factures', 'Omantel, Ooredoo, Vodafone, Awasr'], ['topup', 'Crédit', 'Omantel, Ooredoo, Vodafone']]);
  assert.deepEqual(r[0].logos.map(l => l.src.replace(/^.*\//, '')), ['omantel.svg', 'ooredoo.svg', 'vodafone.svg', 'awasr.svg']);
  assert.deepEqual(r[1].logos.map(l => l.src.replace(/^.*\//, '')), ['omantel.svg', 'ooredoo.svg', 'vodafone.svg']);
  assert.ok(await until(page, () => [...document.querySelectorAll('#home .ah-act .ah-logos img')].every(i => i.complete && i.naturalWidth > 0)), 'un logo ne se charge pas');
  assert.equal(await page.$$eval('#home .ah-soon', l => l.length), 0, 'le bandeau « Bientôt » doit être retiré');
  assert.doesNotMatch(await page.$eval('#home', e => e.innerText), /Bientôt|Wave et Orange Money/);
  await page.click('#home .ah-act[data-nav="admin-bills"]');
  assert.ok(await until(page, () => R.current() === 'admin-bills'), 'Factures ne s\'ouvre pas : ' + await cur(page));
  await page.evaluate(() => R.go('home', { force: true })); await page.waitForSelector('#home .ah-act[data-nav="topup"]');
  await page.click('#home .ah-act[data-nav="topup"]');
  assert.ok(await until(page, () => R.current() === 'topup'), 'Crédit ne s\'ouvre pas : ' + await cur(page));
  await ctx.close();
});

await ok('Activité récente : les 4 dernières opérations réelles, statut du serveur, reçu au toucher, « Tout voir »', async () => {
  const { ctx, page } = await home();
  const r = await page.evaluate(() => {
    const txs = visibleTransactions(Runtime.transactions || []).slice(0, 4);
    const rows = [...document.querySelectorAll('#home .ah-list .ah-row')].map(b => ({ id: b.getAttribute('data-tx'), a: b.querySelector('.ah-row-a b').innerText, st: b.querySelector('.ah-row-a small').innerText.trim() }));
    return { txs: txs.map(x => ({ id: x.id, amount: x.amount, dir: x.direction, st: txState(x.status) })), rows };
  });
  assert.equal(r.rows.length, 4, 'lignes : ' + r.rows.length);
  r.txs.forEach((x, i) => {
    assert.equal(r.rows[i].id, x.id, 'ordre');
    assert.equal(num(r.rows[i].a.replace(/^[−+-]/, '')), x.amount, 'montant ' + r.rows[i].a);
    assert.equal(r.rows[i].a.trim()[0], x.dir === 'IN' ? '+' : '−', 'signe ' + r.rows[i].a);
    assert.equal(r.rows[i].st, { success: 'Confirmé', pending: 'En cours', failed: 'Refusé' }[x.st], 'statut ' + r.rows[i].st);
  });
  await page.click('#home .ah-list .ah-row');
  assert.ok(await until(page, () => R.current() === 'receipt'), 'pas de reçu : ' + await cur(page));
  await page.evaluate(() => R.go('home', { force: true })); await page.waitForSelector('#home .ah-sh [data-nav="history"]');
  await page.click('#home .ah-sh [data-nav="history"]');
  assert.ok(await until(page, () => R.current() === 'history'), '« Tout voir » : ' + await cur(page));
  await ctx.close();
});

await ok('une facture et un crédit réels : logo de l\'opérateur, « Facture Ooredoo », « Crédit Omantel », numéro groupé', async () => {
  const { ctx, page } = await home();
  await page.evaluate(() => {
    const now = Date.now();
    Runtime.transactions.unshift(
      { id: 'tx-bill-x', reference: 'OMT01887001', kind: 'FIAT_EXTERNAL', type: 'TRANSFER', flow: 'ADMIN_BILL', operator: 'OOREDOO', phone: '96895551203', billReference: 'OMT01887001', direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 12.5, total: 12.5, createdAt: now - 60e3 },
      { id: 'tx-top-x', reference: 'OMT01417001', kind: 'CREDIT_TOPUP', type: 'CREDIT_TOPUP', topup: { operator: 'OMANTEL', operatorName: 'Omantel', phone: '96891234567', tid: '8403226021992310001' }, direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 5, total: 5, createdAt: now });
    R.go('home', { force: true });
  });
  await page.waitForSelector('#home .ah-row[data-tx="tx-top-x"]');
  const r = await page.evaluate(() => ['tx-top-x', 'tx-bill-x'].map(id => { const b = document.querySelector('#home .ah-row[data-tx="' + id + '"]');
    return { t: b.querySelector('.ah-row-t b').innerText.trim(), s: b.querySelector('.ah-row-t small').innerText, img: (b.querySelector('.ah-op img') || {}).getAttribute?.('src') || '', a: b.querySelector('.ah-row-a b').innerText }; }));
  assert.equal(r[0].t, 'Crédit Omantel'); assert.match(r[0].s, /\+968 9123 4567/); assert.match(r[0].img, /svc\/omantel\.svg$/); assert.equal(num(r[0].a.replace(/^[−+-]/, '')), 5);
  assert.equal(r[1].t, 'Facture Ooredoo'); assert.match(r[1].s, /\+968 9555 1203/); assert.match(r[1].img, /svc\/ooredoo\.svg$/);
  assert.match(r[0].s, /Aujourd’hui|Aujourd'hui/);
  await ctx.close();
});

await ok('personne ordinaire : l\'accueil habituel, sans carte de l\'administrateur ni pastilles automatiques', async () => {
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, theme: 'dark' });
  await page.waitForSelector('#home .om-hero');
  assert.equal(await page.$$eval('#home .ah-bal, #home .ah-pill', l => l.length), 0);
  assert.doesNotMatch(await page.$eval('#home', e => e.innerText), /Administrateur|Confirmation automatique/);
  await ctx.close();
});

await ok('arabe : de droite à gauche, textes de la maquette, chiffres arabes-indiens du solde', async () => {
  const { ctx, page } = await home({ lang: 'ar' });
  const r = await page.evaluate(() => ({ dir: document.documentElement.dir, lab: document.querySelector('#home .ah-bal-h span').innerText.trim(),
    pills: [...document.querySelectorAll('#home .ah-pill')].map(p => p.innerText.trim()), acts: [...document.querySelectorAll('#home .ah-act b')].map(b => b.innerText.trim()),
    rec: document.querySelector('#home .ah-sh h2').innerText.trim(), ff: getComputedStyle(document.querySelector('#home .ah-bal-v .ah-amt')).fontFamily,
    avX: document.querySelector('#home .ah-av').getBoundingClientRect().left, glX: document.querySelector('#home [data-ah-lang]').getBoundingClientRect().left }));
  assert.equal(r.dir, 'rtl');
  assert.equal(r.lab, 'رصيد الحساب');
  assert.deepEqual(r.pills, []);
  assert.deepEqual(r.acts, ['الفواتير', 'الرصيد']);
  assert.equal(r.rec, 'آخر العمليات');
  assert.match(r.ff, /^"?Amvora AR Digits/, 'police des chiffres : ' + r.ff);
  assert.ok(r.avX > r.glX, 'la pastille doit être à droite et le globe à gauche');
  await ctx.close();
});

await ok('à plat et lisible : aucune ombre, dégradé en diagonale, contraste ≥ 4,5:1 en clair et en sombre ; aucun emoji', async () => {
  for (const theme of ['dark', 'light']){
    const { ctx, page } = await home({ theme });
    const r = await page.evaluate(() => {
      const cs = s => getComputedStyle(document.querySelector(s));
      const bgOf = el => { let e = el, bg = 'rgba(0, 0, 0, 0)'; while (e && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)){ bg = getComputedStyle(e).backgroundColor; e = e.parentElement; } return bg; };
      const pair = s => { const e = document.querySelector(s); return { fg: getComputedStyle(e).color, bg: bgOf(e) }; };
      return { sh: ['#home .ah-bal', '#home .ah-act', '#home .ah-list', '#home .ah-av'].map(s => [s, cs(s).boxShadow]),
        bi: cs('#home .ah-bal').backgroundImage, actB: cs('#home .ah-act').borderTopWidth,
        title: pair('#home .ah-act b'), sub: pair('#home .ah-act small'), row: pair('#home .ah-row-t b'), sh2: pair('#home .ah-sh h2'),
        txt: document.querySelector('#home').innerText };
    });
    r.sh.forEach(([s, v]) => { assert.doesNotMatch(v, /inset/, theme + ' : biseau sur ' + s + ' : ' + v); for (const m of v.matchAll(/rgba\([^)]*,\s*([\d.]+)\)/g)) assert.ok(+m[1] <= 0.22, theme + ' : ombre lourde sur ' + s + ' : ' + v); });
    assert.match(r.bi, /linear-gradient/); assert.doesNotMatch(r.bi, /180deg|to bottom/);
    assert.equal(r.actB, '1px', theme + ' : filet de la tuile');
    for (const k of ['title', 'sub', 'row', 'sh2']){ const c = ratio(r[k].fg, r[k].bg); assert.ok(c >= 4.5, theme + ' ' + k + ' : ' + r[k].fg + ' sur ' + r[k].bg + ' = ' + c.toFixed(2)); }
    assert.ok(!EMOJI.test(r.txt), 'emoji : ' + (r.txt.match(EMOJI) || [''])[0]);
    await ctx.close();
  }
});

await browser.close(); srv.close();
if (failed){ console.log(failed + ' échec(s)'); process.exit(1); }
console.log('admin-home : tout est vert');
