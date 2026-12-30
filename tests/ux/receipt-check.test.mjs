/* 20.1.1.106 — vérifier un reçu en ligne (demande du propriétaire du 30/12/2026 : « ultra HD, animé en temps réel », « vérification de la transaction en ligne ») :
   la page /exchange/receipt/#<code>, ouverte par le code du reçu PDF, sans compte, sur toute machine. Elle ne montre que ce que le serveur donne (déjà masqué), redemande toutes les
   20 secondes, et dit ce qu'Amvora a enregistré, jamais que l'argent est arrivé dans une banque. Faux serveur, vrai navigateur. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { launch } from './harness.mjs';
import { serve, openSite } from './exchange-bench.mjs';
const { srv, url } = await serve(), browser = await launch(), wait = ms => new Promise(r => setTimeout(r, ms)), ONLY = process.env.ONLY || ''; let failed = 0;
const at = Date.UTC(2026, 11, 30, 10, 5), HASH = '5a1e9c7b3f0d2e8a4c6b1f9e7d3a5c2b8e0f4a6d1c3b5e7f9a2d4c6e8b0a1f3e';
const BANK = 'a1b2c3d4e5f60718', TRON = 'b1b2c3d4e5f60718', SWAP = 'c1b2c3d4e5f60718', BILL = 'e1b2c3d4e5f60718';
const world = () => ({
  [BANK]: { confirmed: true, ref: 'OMT84120657', type: 'transfer', amount: 100, asset: 'OMR', fee: 0, at, done: at + 95000, from: ['+968 70•• ••01'], to: ['ESS###AIRE', '+968 90•• ••02'], service: 'Bank Muscat', proof: '199275195989578', proof_kind: 'bank' },
  [TRON]: { confirmed: true, ref: 'YOR-77120044', type: 'withdraw_crypto', amount: 1250.5, asset: 'USDT', fee: 1, at, done: at + 640000, from: ['YOR-A•••11'], address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', network: 'tron', hash: HASH, block: 104 },
  [SWAP]: { confirmed: true, ref: 'YOR-51120999', type: 'swap', amount: 0.04218, asset: 'ETH', fee: 0, at, done: at, from: ['YOR-A•••11'], paid: { amount: 150, asset: 'USDT' }, block: 98 },
  [BILL]: { confirmed: true, ref: 'OMT00001007', type: 'bill', amount: 21.735, asset: 'OMR', fee: 0, at, done: at, from: ['+968 70•• ••01'], to: ['••••0384'], service: 'AWASR', proof: 'OMB00000012', proof_kind: 'bill' } });
const T = async (name, o, code, fn) => { if (ONLY && !name.includes(ONLY)) return; const receipts = world(); let s;
  try { s = await openSite(browser, url, '/exchange/receipt/' + (code ? '#' + code : ''), Object.assign({ receipts, motion: true, lang: 'fr', w: 390, h: 844, touch: true }, o)); await fn(s.page, Object.assign(s, { receipts })); assert.deepEqual(s.errors, [], 'journal'); console.log('  ok  ', name); }
  catch (e) { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); } if (s) await s.close(); };
const ready = p => p.waitForSelector('.rcv[data-st="ok"] .rcv-o li', { timeout: 8000 }), text = (p, q) => p.innerText(q || '.rcv').then(t => t.replace(/\s+/g, ' ')), st = p => p.evaluate(() => window.__rcv.state);
const never = /administrat|licence|agréé|officiel|garanti|undefined|NaN|null|blockchain publique/i;
await Promise.all([
  T('un transfert, sans compte : le serveur est la seule source, la banque seule confirme l\'arrivée', { w: 1280, h: 800, touch: false }, BANK, async (p, s) => {
    await ready(p); await wait(500); const t = await text(p);
    for (const w of ['+968 70•• ••01', 'ESS###AIRE', '+968 90•• ••02', '100.000', 'OMR', 'Transfert d’argent', 'OMT84120657', '30/12/2026 14:05 GMT+4', '30/12/2026 14:06', 'Bank Muscat', 'Enregistrée chez Amvora', 'Seule la banque peut la confirmer', '199275195989578']) assert.ok(t.includes(w), w + ' : ' + t.slice(0, 600));
    assert.doesNotMatch(t, never); assert.ok(!t.includes('registre'), 'pas de bloc : pas de ligne du registre'); assert.equal(await p.evaluate(() => typeof window.supabase), 'undefined', 'bibliothèque du compte non chargée');
    assert.equal(s.mk.asked, 1); await p.click('.rcv-g'); await wait(1500); assert.equal(s.mk.asked, 2, 'le bouton redemande'); assert.match(await text(p, '.rcv-l'), /Vérifié à \d\d:\d\d:\d\d/);
    await p.click('.rcv-c'); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '199275195989578');
    assert.equal(await p.getAttribute('meta[name=robots]', 'content'), 'noindex', 'jamais dans un moteur de recherche');
  }),
  T('un retrait crypto : sa blockchain publique, son empreinte entière, le registre d\'Amvora, la valeur du moment', {}, TRON, async p => {
    await ready(p); await p.waitForFunction(() => /≈/.test((document.querySelector('#rcvu') || {}).textContent || ''), null, { timeout: 8000 }); const t = await text(p);
    for (const w of ['FRD-A•••11', 'TQn9Y2kh…KcbLSE', 'TRON', '1,250.50', 'USDT', '1.00 USDT', 'FRD-77120044', 'Inscrite au registre d’Amvora', 'Bloc 104', 'Sur la blockchain publique', HASH]) assert.ok(t.includes(w), w);
    const a = await p.$eval('.rcv-o a', x => [x.href, x.target, x.rel]); assert.deepEqual(a, ['https://tronscan.org/#/transaction/' + HASH, '_blank', 'noopener noreferrer']); assert.ok(!t.includes('YOR-'), 'numéro de compte sous sa forme affichée');
  }),
  T('un échange et une facture : ce qui a été payé, ce qui a été reçu, l\'opérateur', { lang: 'en' }, SWAP, async p => {
    await ready(p); let t = await text(p); for (const w of ['Amount paid', '150.00 USDT', 'Amount received', '0.04218 ETH', 'FRD-A•••11', 'Block 98']) assert.ok(t.includes(w), w);
    await p.evaluate(c => { location.hash = c; }, BILL); await p.waitForFunction(() => /Awasr/.test(document.querySelector('.rcv').innerText), null, { timeout: 8000 }); t = await text(p); for (const w of ['Awasr', '21.735', 'Bill payment', 'Bill reference', 'OMB00000012']) assert.ok(t.includes(w), w); assert.ok(!/bank/i.test(t), 'une facture n\'est pas un virement');
  }),
  T('elle change sous les yeux : une transaction qui n\'est plus confirmée perd ses montants', {}, BANK, async (p, s) => {
    await ready(p); s.receipts[BANK] = { confirmed: false, ref: 'OMT84120657' }; await p.click('.rcv-g'); await p.waitForSelector('.rcv[data-st="off"]', { timeout: 6000 }); const t = await text(p);
    assert.match(t, /n’est plus confirmée/); assert.ok(!/100\.000|ESS###|199275195989578/.test(t), t); assert.equal(await p.locator('.rcv-t').count(), 0, 'plus aucune coche');
    s.receipts[BANK] = world()[BANK]; await p.click('.rcv-g'); await ready(p); assert.match(await text(p), /100\.000/);
  }),
  T('elle redemande toute seule toutes les 20 secondes, jamais plus', {}, BANK, async (p, s) => { await ready(p); await wait(16500); assert.equal(s.mk.asked, 1); await wait(6500); assert.equal(s.mk.asked, 2); }),
  T('serveur muet : elle le dit, ne montre aucun reçu, puis reprend seule', {}, BANK, async (p, s) => {
    await ready(p); s.mk.receipt = 'down'; await p.click('.rcv-g'); await p.waitForFunction(() => /Pas de réponse/.test(document.querySelector('#rcvs').textContent), null, { timeout: 6000 }); s.mk.receipt = ''; await p.waitForFunction(() => /Vérifié à/.test(document.querySelector('#rcvs').textContent), null, { timeout: 9000 });
  }),
  T('lien inconnu, lien abîmé, lien collé', {}, 'ffffffffffffffff', async (p, s) => {
    await p.waitForSelector('.rcv-q', { timeout: 8000 }); assert.match(await text(p), /Aucun reçu derrière ce lien/); assert.equal(await p.isVisible('.rcv-k'), false, 'pas de carte vide');
    await p.fill('#rcvi', 'https://exemple.com/abc'); await p.click('.rcv-q .b'); assert.match(await text(p, '.rcv-q .err'), /n’est pas le lien/); assert.equal(s.mk.asked, 1);
    await p.fill('#rcvi', 'https://y.amvora.workers.dev/r/' + BANK.toUpperCase()); await p.click('.rcv-q .b'); await ready(p); assert.match(await text(p), /OMT84120657/);
  }),
  T('sans code : la page demande le lien, sans rien demander au serveur', { lang: 'ar' }, '', async (p, s) => { await p.waitForSelector('.rcv-q'); assert.equal(s.mk.asked, 0); assert.match(await text(p), /امسح الرمز المطبوع/); }),
  T('le dessin vit : trait au plus fin de l\'écran, points qui partent, il suit le doigt, et « Comparer au PDF » l\'arrête', { dpr: 3 }, BANK, async p => {
    await ready(p); await wait(900); const c = await p.$eval('.rcv-w canvas', x => { const g = x.getContext('2d').getImageData(0, 0, x.width, x.height).data; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i]) n++; return [x.width / x.getBoundingClientRect().width, n]; }); assert.ok(c[0] >= 2.95, 'points par point : ' + c[0]); assert.ok(c[1] > 20000, 'dessiné');
    const a = await st(p); assert.ok(a.amp > .9 && a.points > 0, JSON.stringify(a)); const b = await p.locator('.rcv-w canvas').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height * .5); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2, b.y + b.height * .95, { steps: 4 }); await wait(260); const k = (await st(p)).pull; assert.ok(Math.abs(k) > .2, 'tiré : ' + k); await p.mouse.up();
    await p.click('.rcv-p'); await p.waitForFunction(() => window.__rcv.state.rest, null, { timeout: 12000 }); const f = await st(p); assert.ok(f.still && f.points === 0); assert.match(await text(p, '.rcv-p'), /Même dessin que sur le PDF/); const shot = () => p.locator('.rcv-w canvas').screenshot(); const one = await shot(); await wait(500); assert.ok(one.equals(await shot()), 'immobile'); await p.click('.rcv-p'); await wait(700); assert.ok(!one.equals(await shot()), 'il repart');
  }),
  T('mouvement réduit : tout est là, rien ne bouge', { motion: false }, BANK, async p => { await ready(p); await wait(500); assert.equal((await st(p)).points, 0); const shot = () => p.locator('.rcv-w canvas').screenshot(), a = await shot(); await wait(500); assert.ok(a.equals(await shot())); assert.match(await text(p), /100\.000/); }),
  ...['fr', 'en', 'ar'].map(lang => T('petit téléphone (320 points), ' + lang + ' : rien ne dépasse, tout se touche', { w: 320, h: 640, lang }, TRON, async p => {
    await ready(p); await wait(500); const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, out: [...document.querySelectorAll('.rcv *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && !e.closest('.sr') && (b.left < -1 || b.right > innerWidth + 1); }).map(e => e.className || e.tagName), small: [...document.querySelectorAll('.rcv button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 38).map(e => e.className) }));
    assert.ok(r.over <= 0, 'déborde de ' + r.over); assert.deepEqual(r.out, []); assert.deepEqual(r.small, []);
  })),
  (async () => { if (ONLY && !'adresse courte'.includes(ONLY)) return; try {
    const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8')).redirects.find(r => r.source === '/r/:code'); assert.deepEqual(v, { source: '/r/:code', destination: '/exchange/receipt/#:code', permanent: false });
    assert.match(fs.readFileSync('_redirects', 'utf8'), /^\/r\/:code\s+\/exchange\/receipt\/#:code\s+307/m); assert.ok(!fs.readFileSync('sitemap.xml', 'utf8').includes('/receipt/'), 'pas dans le plan du site'); console.log('  ok   adresse courte /r/<code>');
  } catch (e) { failed++; console.log('  FAIL adresse courte', e.message.split('\n')[0]); } })()
]);
await browser.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
