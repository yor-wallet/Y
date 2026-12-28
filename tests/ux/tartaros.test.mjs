/* Tartaros, l’explorateur du réseau Amvora (/tartaros ; refait en 20.1.1.86 sur le modèle des grands explorateurs). Vrai navigateur, vraie politique de
   sécurité, faux serveur qui répond comme les fonctions explorer_* (tartaros-fake.mjs). Ce qu'on vérifie : ce que voit chacun (visiteur, membre,
   propriétaire), les montants en dollars et jamais une autre monnaie, les liens (opération, bloc, compte), la preuve recalculée dans le navigateur, la chaîne,
   les graphiques, le direct, la connexion, les deux interrupteurs, l'arabe, le téléphone, le contraste.
   Trois essais tournent à la fois. ONLY=<mot> : seulement les essais dont le nom contient ce mot. TIMES=1 : les plus longs. SHOTS=<dossier> : enregistre aussi des images. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './harness.mjs';
import { openTartaros, world, OWNER, MEMBER } from './tartaros-fake.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = process.env.SHOTS || '', ONLY = process.env.ONLY || '';

const { srv, url } = await serve(0);
const browser = await chromium.launch();
const W = world();
const open = o => openTartaros(browser, url, Object.assign({ world: W }, o));
const has = (x, c) => x.from.code === c || x.to.code === c;
const sealed = W.txs.filter(x => x.digest && x.state === 'CONFIRMED' && x.usd != null);
const send = sealed.filter(x => x.type === 'send' && !has(x, MEMBER)).at(-2), own = sealed.filter(x => x.type === 'send' && has(x, MEMBER)).at(-1), eth = W.txs.find(x => x.asset === 'ETH' && x.digest);
const waiting = W.txs.filter(x => x.state === 'PENDING').at(-1), refused = W.txs.filter(x => x.state === 'REJECTED').at(-1), refunded = W.txs.filter(x => x.state === 'REFUNDED').at(-1);

const flat = s => s.replace(/\s+/g, ' ').trim();
const text = async (page, sel = '#view') => flat(await page.locator(sel).first().innerText());
const go = async (page, hash, wait = '#view:not(.busy) h1') => { await page.evaluate(h => { document.querySelector('#view').classList.add('busy'); location.hash = h; }, hash); await page.waitForSelector(wait); };
const until = (page, fn, arg, timeout = 14000) => page.waitForFunction(fn, arg, { timeout });
const has$ = (page, sel, v) => until(page, ([s, x]) => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').includes(x), [sel, v]);
const noLogs = logs => assert.deepEqual(logs, [], 'erreurs : ' + logs.join(' | '));
const dollars = (n, d = 2) => flat(new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n)) + ' $';
const LOCAL = /\b(OMR|AED|XOF|CFA|SAR|EUR|USDT|USDC)\b|ر\.ع|ريال|درهم|\brials?\b|€/i;                 /* jamais à l'écran : une autre monnaie que le dollar */
const PRIVATE = /DEM-|TXN\d|\d\s?\$/;                                                                /* un compte, une référence, un montant */

const queue = [];
const test = (name, fn) => { if (!ONLY || name.includes(ONLY)) queue.push([name, fn]); };

test('visiteur : recherche, démonstration et connexion ; aucune activité, rien de privé, connexion gardée dans l’onglet', async () => {
  const { page, ctx, logs } = await open();
  await page.waitForSelector('#demoSay.ok');
  const s = await text(page);
  assert.match(s, /Vérifiez une transaction Amvora.*Essayez de tricher Démonstration.*Se connecter.*Une empreinte.*Un bloc.*Une chaîne/);
  assert.equal(await page.locator('#feed, #last, #nums, #chain li').count(), 0, 'ni fil, ni blocs, ni compteurs');
  assert.ok(!/DEM-|TXN\d|Bloc [45]\b/.test(s), s);
  assert.deepEqual(await page.evaluate(() => window.__calls.map(c => c[0])), ['explorer_status']);
  assert.deepEqual(await page.evaluate(() => window.__clientOpts), { storageKey: 'amvora-explorer', sessionOnly: true });
  assert.equal(await text(page, '#accountText'), 'Se connecter');
  assert.equal(await text(page, '.x-name'), 'TARTAROS');
  assert.match(await page.title(), /^Tartaros, /);
  for (const h of ['#/transactions', '#/blocks', '#/accounts', '#/stats', '#/address/' + OWNER]) {
    await go(page, h);
    assert.match(await text(page), /^Connectez-vous pour voir cette page/, h);
    assert.equal(await page.locator('#login').count(), 1, 'la connexion est sur la page même');
  }
  assert.ok(!(await page.evaluate(() => window.__calls.map(c => c[0]))).some(f => f !== 'explorer_status'), 'rien d’autre n’est demandé au serveur');
  noLogs(logs); await ctx.close();
});

test('visiteur : un lien collé montre « Authentique » et la preuve, sans compte, montant ni référence', async () => {
  const { page, ctx, logs } = await open();
  await page.fill('.x-hero .x-find input', 'https://y.amvora.workers.dev/tartaros/#/tx/' + send.digest.toUpperCase());
  assert.equal(await text(page, '.x-hero .x-kind'), 'Lien');
  await page.click('.x-hero .x-find button');
  await page.waitForSelector('.x-verdict.ok');
  const s = await text(page);
  assert.match(s, /^Authentique Inscrite au registre Amvora et inchangée depuis\./);
  assert.match(s, /Opération Envoi.*État Confirmée/);
  assert.match(s, /Les montants et les comptes restent privés/);
  assert.ok(!PRIVATE.test(s), 'rien de privé : ' + s);
  assert.equal(await page.locator('.x-seal.ok .s-ticks path').count(), 64, 'le sceau : un trait par caractère de l’empreinte');
  assert.equal(await page.locator('.x-proof li').count(), 4);
  assert.equal(await page.locator('.x-proof li.no').count(), 0);
  assert.match(await text(page, '.x-proof'), /Recalculée par le serveur : identique\./);
  assert.equal(await page.locator('.x-proof a').first().getAttribute('href'), '#/hash/' + W.blocks[send.block].hash, 'un visiteur ouvre le bloc par son empreinte');
  await page.click('.x-verdict [data-act=copy]');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), url + 'tartaros/#/tx/' + send.digest);
  await page.click('[data-act=qr]'); await page.waitForSelector('#qr svg');
  assert.ok((await page.locator('#qr svg path').getAttribute('d')).length > 200, 'un vrai code QR');
  await page.click('.x-proof a');
  await until(page, () => /vérifié/.test(document.querySelector('.x-verdict h1')?.textContent || ''));
  const b = await text(page);
  assert.match(b, /Bloc \d vérifié.*Connectez-vous pour voir vos opérations de ce bloc/);
  assert.ok(!PRIVATE.test(b) && !/Envoi|Facture/.test(b), b);
  noLogs(logs); await ctx.close();
});

test('visiteur : empreinte inconnue « Introuvable » ; une référence ou un compte demande de se connecter', async () => {
  const { page, ctx, logs } = await open();
  const ask = async q => { await page.fill('.x-hero input[name=q]', q); await page.click('.x-hero .x-find button'); await until(page, () => document.querySelector('.x-hero .x-note').textContent); return text(page, '.x-hero .x-note'); };
  assert.match(await ask('f'.repeat(64)), /Rien ne correspond dans le registre/);
  assert.match(await ask(send.reference), /connectez-vous avec le compte concerné/);
  assert.match(await ask(OWNER), /connectez-vous avec le compte concerné/);
  await go(page, '#/tx/' + 'a'.repeat(64));
  assert.match(await text(page), /^Introuvable Ceci n’est pas dans le registre Amvora.*elle doit commencer par 127\.0\.0\.1/);
  await go(page, '#/tx/%E0%A4%A'); assert.match(await text(page), /^Introuvable/, 'un lien abîmé ne casse rien');
  await go(page, '#/hash/zzz'); assert.match(await text(page), /^Introuvable/);
  await go(page, '#/nimporte'); assert.match(await text(page), /^Vérifiez une transaction/);
  noLogs(logs); await ctx.close();
});

test('propriétaire, accueil : compteurs vrais, chaque lien de la chaîne porte l’empreinte du bloc précédent, montants et comptes cliquables', async () => {
  const { page, ctx, logs } = await open({ signed: true });
  await until(page, n => [...document.querySelectorAll('#nums .x-count')].map(e => e.textContent.replace(/\D/g, ''))[1] === n, String(W.txs.length));
  const last = W.blocks.at(-1);
  assert.match(await text(page, '#nums'), new RegExp(`Dernier bloc ${last.height} .*Opérations ${W.txs.length} Scellées : ${W.entries.length}.*En cours ${W.txs.filter(x => x.state === 'PENDING').length}.*Volume en 14 jours [\\d ]+ \\$`));
  const chain = await page.evaluate(() => [...document.querySelectorAll('#chain li')].map(e => ({ link: e.querySelector('.x-lk')?.textContent || '', tone: e.querySelector('.x-lk')?.className || '', href: e.querySelector('a')?.getAttribute('href') })));
  assert.equal(chain.length, 6, 'cinq blocs et le prochain');
  assert.equal(chain[0].link, '');
  chain.slice(1).forEach((c, i) => assert.equal(c.link, W.blocks[i + 1].hash.slice(0, 8), 'le lien reprend l’empreinte du bloc d’avant'));
  assert.notEqual(chain[1].tone, chain[2].tone, 'deux liens voisins n’ont pas la même couleur');
  assert.equal(chain[5].href, '#/transactions?state=PENDING');
  assert.ok(await page.evaluate(() => { const c = document.querySelector('#chain canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 400) if (d[i]) n++; return n > 200; }), 'les blocs sont dessinés');
  assert.equal(await page.locator('#feed tbody tr').count(), 6);
  assert.equal(await page.locator('#last li').count(), 6);
  assert.ok(await page.locator('#days .bar').count() > 5);
  assert.equal(await text(page, '#accountText'), 'Mon accès');
  /* une opération, puis un compte, puis un bloc : tout est lien */
  const x = [...W.txs].sort((a, b) => b.at - a.at)[0];
  await page.click('#feed .x-open >> nth=0'); await page.waitForSelector('.x-verdict .x-big');
  assert.equal(await text(page, '.x-big'), dollars(x.usd));
  assert.match(await text(page), new RegExp('Référence ' + x.reference));
  const code = x.from.code || x.to.code;
  await page.click(`.x-path a[href="#/address/${code}"]`); await page.waitForSelector('.x-id-head');
  assert.equal(await text(page, '.x-id-head h1'), code);
  await page.waitForSelector('#feed .x-bl');
  const to = await page.locator('#feed .x-bl').first().getAttribute('href');
  await page.click('#feed .x-bl >> nth=0'); await page.waitForSelector('#cube canvas');
  assert.ok(page.url().endsWith(to));
  assert.match(await text(page), /^Bloc \d vérifié/);
  noLogs(logs); await ctx.close();
});

test('propriétaire, transactions : filtres dans l’adresse, « Voir plus », retour à la même place, chaque état', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/transactions' });
  const total = n => until(page, v => (document.querySelector('#total')?.textContent || '').replace(/\D/g, '') === v, String(n)), n = f => W.txs.filter(f).length;
  await total(W.txs.length);
  assert.equal(await page.locator('#feed tbody tr').count(), 20);
  await page.click('[data-act=more]'); await until(page, () => document.querySelectorAll('#feed tbody tr').length === 40);
  assert.equal(new Set(await page.locator('#feed .x-open').evaluateAll(l => l.map(a => a.hash))).size, 40, 'aucune ligne en double');
  const line = page.locator('#feed .x-open').nth(30), to = await line.getAttribute('href');
  await line.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY); assert.ok(y > 300);
  await line.click(); await page.waitForSelector('.x-verdict');
  assert.ok(page.url().endsWith(to)); assert.equal(await page.evaluate(() => scrollY), 0);
  await page.goBack(); await until(page, () => document.querySelectorAll('#feed tbody tr').length === 40 && scrollY > 0);
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 60, 'même endroit au retour');
  await page.click('[data-f=statePENDING]'); await total(n(x => x.state === 'PENDING'));
  assert.equal(await page.evaluate(() => location.hash), '#/transactions?state=PENDING');
  assert.match(await text(page, '#feed tbody tr'), /Pas encore inscrite.*En cours|En cours.*Pas encore inscrite/);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.f), 'statePENDING', 'le clavier reste sur le filtre');
  await page.click('[data-f=state]'); await total(W.txs.length);
  await page.selectOption('[data-act=type]', 'bill'); await total(n(x => x.type === 'bill'));
  await go(page, '#/transactions?account=' + MEMBER); await total(n(x => has(x, MEMBER)));
  assert.match(await text(page, '.x-pill'), new RegExp(MEMBER));
  assert.match(await text(page, '#feed'), /Envoyé|Reçu/);
  await page.click('.x-clear'); await total(W.txs.length);
  await go(page, '#/transactions?type=bonus&state=REJECTED');
  assert.match(await text(page, '#feed'), /Aucune opération ne correspond à ces filtres/);
  await go(page, '#/tx/' + waiting.reference);
  assert.match(await text(page), /^En cours Elle sera inscrite au registre dès sa confirmation/);
  assert.equal(await page.locator('.x-proof, .x-verdict [data-act=copy]').count(), 0, 'pas de lien de preuve sans preuve');
  await go(page, '#/tx/' + refused.reference); assert.match(await text(page), /^Refusée Cette opération a été refusée/);
  await go(page, '#/tx/' + refunded.digest); assert.match(await text(page), /a ensuite été remboursée.*Son historique dans le registre Confirmée Bloc \d.*Remboursée Bloc \d/);
  noLogs(logs); await ctx.close();
});

test('propriétaire, blocs : liste, bloc recalculé dans le navigateur, une case par opération, voisins', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/blocks' });
  await page.waitForSelector('#blocks tbody tr');
  assert.equal(await page.locator('#blocks tbody tr').count(), W.blocks.length);
  assert.equal(await page.locator('#blocks .x-st.CONFIRMED').count(), W.blocks.length);
  const b = W.blocks[3], sum = W.entries.filter(e => e.block === 3).reduce((a, e) => a + (W.txs.find(x => x.id === e.tx).usd || 0), 0);
  await page.click('#blocks a[href="#/block/3"]'); await page.waitForSelector('.x-verdict.deep');
  const s = await text(page);
  assert.match(s, /^Bloc 3 vérifié.*Recalculée dans votre navigateur : identique\./);
  assert.ok(s.includes('Valeur ' + dollars(sum)), 'la somme du bloc');
  assert.match(s, new RegExp(`Opérations ${b.n} sur 50`));
  assert.equal(await page.locator('.x-map a').count(), b.n);
  assert.equal(await page.locator('.x-map i').count(), 50 - b.n);
  assert.equal(await page.locator('.x-table.ops tbody tr').count(), b.n);
  assert.equal(await page.locator('.x-map a').nth(4).getAttribute('href'), '#/tx/' + b.digests[4]);
  await page.hover('.x-map a >> nth=4');
  assert.ok(await page.locator('.x-table.ops tbody tr').nth(4).evaluate(e => e.classList.contains('hot')), 'la case montre sa ligne');
  const title = n => until(page, v => document.querySelector('.x-verdict h1')?.textContent.replace(/\s/g, ' ').startsWith(v), 'Bloc ' + n);
  await page.click('.x-verdict a[href="#/block/4"]'); await title(4);
  await page.click('.x-verdict a[href="#/block/3"]'); await title(3);
  await go(page, '#/block/' + (W.blocks.length + 5)); assert.match(await text(page), /^Introuvable Ce bloc n’existe pas/);
  await go(page, '#/block/0'); assert.match(await text(page), /^Bloc 0 vérifié/); assert.equal(await page.locator('.x-verdict a').count(), 1, 'rien avant le premier bloc');
  noLogs(logs); await ctx.close();
});

test('comptes : avoirs en dollars, tris, page d’un compte dont les sommes se vérifient', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/accounts' });
  await page.waitForSelector('#accounts tbody tr');
  assert.equal(await page.locator('#accounts tbody tr').count(), W.accounts.length);
  const num = s => Number(s.replace(/[^\d,]/g, '').replace(',', '.')), falling = l => assert.deepEqual(l, [...l].sort((a, b) => b - a));
  falling((await page.locator('#accounts .c-va span:first-child').allTextContents()).map(num));
  await page.click('[data-act=sort][data-v=n]');
  const n = (await page.locator('#accounts .c-n .wide').allTextContents()).map(num); falling(n);
  assert.equal(n[0], Math.max(...W.accounts.map(a => W.txs.filter(x => has(x, a.code)).length)));
  await go(page, '#/address/' + MEMBER.toLowerCase()); await page.waitForSelector('.x-id-head');
  const mine = W.txs.filter(x => has(x, MEMBER)), sum = d => mine.filter(x => x.state === 'CONFIRMED' && x[d].code === MEMBER).reduce((a, x) => a + (x.usd || 0), 0), whole = v => v >= 1000 ? dollars(v, 0) : dollars(v);
  await has$(page, '.x-tiles', 'Reçu ' + whole(sum('to'))); await has$(page, '.x-tiles', 'Envoyé ' + whole(sum('from')));
  const s = await text(page);
  assert.match(s, new RegExp(`Opérations ${mine.length} `)); assert.match(s, /Solde en compte/); assert.match(s, /Avec qui il échange/);
  assert.ok(await page.locator('#acts .bar').count() > 3);
  assert.ok(await page.locator('#feed .x-usd.in').count() > 0, 'ce qui entre est marqué');
  await go(page, '#/address/DEM-PERSONNE'); assert.match(await text(page), /^Compte introuvable/);
  noLogs(logs); await ctx.close();
});

test('dollars seulement : aucune autre monnaie, sur aucun écran, dans aucune langue ; une crypto sans valeur est chiffrée au cours public', async () => {
  const pages = ['#/', '#/transactions', '#/tx/' + send.digest, '#/tx/' + eth.digest, '#/blocks', '#/block/' + eth.block, '#/accounts', '#/address/' + OWNER, '#/address/DEM-4P8T1C', '#/stats?days=0', '#/verify', '#/about', '#/account'];
  for (const lang of ['fr', 'en', 'ar']) {
    const { page, ctx, logs, asked } = await open({ signed: true, query: '?lang=' + lang });
    for (const h of pages) {
      await go(page, h);
      await until(page, () => !document.querySelector('[data-px]') && ![...document.querySelectorAll('.x-usd.est')].some(e => e.textContent === '…'));
      const s = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('svg text')].map(e => e.textContent).join(' '));
      const found = (h.startsWith('#/address/') ? s.replace(/USDT|USDC/g, '') : s).match(LOCAL);     /* le nom d'une crypto détenue reste écrit sur la page du compte */
      assert.ok(!found, `${lang} ${h} : « ${found && found[0]} »`);
      if (/tx\/|stats|accounts|address/.test(h)) assert.match(s, /\$/, 'des dollars : ' + h);
      if (h.endsWith(eth.digest)) assert.match(await text(page, '.x-big'), /^≈ ?(\$ ?150\.00|150,00 \$|150\.00 ?\$)$/, '0,05 ETH à 3 000 $');
    }
    assert.ok(asked.length > 0 && asked.every(u => /^https:\/\/data-api\.binance\.vision\/api\/v3\/(klines\?symbol=[A-Z]+&interval=1m&startTime=\d+&limit=1|ticker\/price\?symbol=[A-Z]+)$/.test(u)), 'seuls le nom de la crypto et l’heure sortent : ' + asked[0]);
    noLogs(logs); await ctx.close();
  }
  const { page, ctx } = await open({ signed: true, noprice: true, hash: '#/tx/' + eth.digest });
  await until(page, () => /Sans valeur en dollars/.test(document.querySelector('.x-big')?.textContent.replace(/\s/g, ' ')));
  await ctx.close();
});

test('statistiques : totaux exacts, graphiques qui répondent (souris, clavier, tableau), période, clic vers les opérations du jour', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/stats' });
  const noon = v => { const d = new Date(v); d.setHours(12, 0, 0, 0); return d; }, away = x => Math.round((noon(Date.now()) - noon(x.at)) / 864e5), win = W.txs.filter(x => away(x) < 30);
  const vol = win.filter(x => x.state === 'CONFIRMED' && x.type !== 'deposit' && x.type !== 'bonus' && x.usd != null).reduce((a, x) => a + x.usd, 0);
  await has$(page, '.x-tiles', dollars(vol, vol >= 1000 ? 0 : 2)); await has$(page, '.x-tiles', 'Opérations ' + win.length);
  for (const id of ['vol', 'ops', 'cum', 'net', 'hours', 'sizes']) assert.equal(await page.locator(`#${id} svg`).count(), 1, 'graphique ' + id);
  assert.equal(await page.locator('#hours rect').count(), 168);
  assert.equal(await page.locator('#net .node').count(), new Set(win.flatMap(x => [x.from.code || x.from.who, x.to.code || x.to.who])).size, 'un cercle par compte');
  /* le jour le plus fort : la bulle donne sa valeur, le clic ouvre ses opérations */
  const byDay = new Map(); for (const x of win) byDay.set(away(x), (byDay.get(away(x)) || 0) + 1);
  const top = Math.max(...byDay.values());
  await page.locator('#ops').scrollIntoViewIfNeeded();
  const box = await page.locator('#ops').boundingBox(), label = await page.locator('#ops .val').boundingBox(), x = label.x + label.width / 2, y = box.y + box.height - 60;
  assert.equal((await page.locator('#ops .val').textContent()).trim(), String(top));
  await page.mouse.move(x, y); await page.waitForSelector('.x-tip.on'); assert.match(await text(page, '.x-tip'), new RegExp('^' + top + ' '));
  await page.mouse.click(x, y); await page.waitForSelector('#total');
  assert.match(await page.evaluate(() => location.hash), /^#\/transactions\?day=\d{4}-\d\d-\d\d$/);
  await until(page, v => document.querySelector('#total').textContent.replace(/\D/g, '') === v, String(top));
  await page.goBack(); await page.waitForSelector('#ops svg');
  await page.focus('#ops'); await page.keyboard.press('End'); await page.waitForSelector('.x-tip.on');
  assert.match(await text(page, '.x-tip'), new RegExp('^' + (byDay.get(0) || 0) + ' '), 'clavier : le dernier jour');
  await page.keyboard.press('Escape'); assert.equal(await page.locator('.x-tip.on').count(), 0);
  await page.click('[data-act=twin][data-v=ops]'); assert.equal(await page.locator('#ops').isVisible(), false);
  const cells = await page.locator('#ops-t tbody td:last-child').allTextContents();
  assert.equal(cells.reduce((a, c) => a + Number(c.replace(/\D/g, '')), 0), win.length, 'le tableau dit la même chose');
  await page.click('[data-act=twin][data-v=ops]'); assert.equal(await page.locator('#ops').isVisible(), true);
  await page.click('[data-act=range][data-v="0"]');
  await until(page, v => document.querySelector('.x-tiles .x-count')?.textContent.replace(/\D/g, '') === v, String(W.txs.length));
  assert.equal(await page.evaluate(() => location.hash), '#/stats?days=0');
  await page.locator('#net').scrollIntoViewIfNeeded();
  const c = await page.locator('#net .node.acc').first().boundingBox();
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await page.waitForSelector('.x-id-head');
  noLogs(logs); await ctx.close();
});

test('le direct : une nouvelle opération arrive sans recharger, un nouveau bloc avance la chaîne, une coupure se dit', async () => {
  const { page, ctx, logs } = await open({ signed: true });
  await until(page, () => document.querySelectorAll('#feed tbody tr').length === 6);
  const old = await page.locator('#chain li a').first().getAttribute('href');
  await page.evaluate(() => {
    const W = window.__X.world, last = W.blocks.at(-1), id = 'ffffffff-0000-4000-8000-000000000001', digest = 'c'.repeat(64), height = last.height + 1;
    W.txs.push({ id, type: 'send', state: 'CONFIRMED', usd: 99.5, fee: null, at: Date.now(), reference: 'TXN9999999999', digest, block: height, from: { code: 'DEM-OWNER1' }, to: { code: 'DEM-U3G6ZT' } });
    W.blocks.push({ height, hash: 'd'.repeat(64), prev: last.hash, at: Date.now(), n: 1, digests: [digest], root: 'e'.repeat(64), epoch: '1' });
    W.entries.push({ tx: id, block: height, idx: 1, digest, line: '', state: 'CONFIRMED' });
  });
  await page.waitForSelector('#feed tr.x-new'); assert.match(await text(page, '#feed tr.x-new'), /^Envoi .*99,50 \$/);
  await until(page, h => document.querySelector('#chain li a').getAttribute('href') !== h, old);
  assert.equal(flat(await page.locator('#chain li').nth(4).locator('b').textContent()), 'Bloc ' + W.blocks.length);
  await until(page, n => [...document.querySelectorAll('#nums .x-count')][1].textContent.replace(/\D/g, '') === n, String(W.txs.length + 1));
  await page.evaluate(() => { window.__X.down = true; });
  await until(page, () => /Connexion perdue/.test(document.querySelector('#live').textContent));
  assert.equal(await page.locator('#feed tbody tr').count(), 6, 'la dernière lecture reste affichée');
  await page.evaluate(() => { window.__X.down = false; });
  await until(page, () => /En direct/.test(document.querySelector('#live').textContent));
  noLogs(logs); await ctx.close();
});

test('membre : ses opérations et son compte seulement ; l’opération d’un autre reste une simple preuve', async () => {
  const { page, ctx, logs } = await open({ signed: true, x: { as: 'member' } });
  const mine = W.txs.filter(x => has(x, MEMBER));
  await has$(page, '#nums', 'Vos opérations ' + mine.length);
  const s = await text(page);
  assert.match(s, /Vos dernières opérations/); assert.match(s, /Les vôtres/); assert.ok(!/sur 50|Scellées/.test(s), 'pas l’activité des autres');
  assert.equal(await page.locator('#nav [data-page=accounts]').getAttribute('href'), '#/address/' + MEMBER);
  assert.equal(await text(page, '#nav [data-page=accounts]'), 'Mon compte');
  await go(page, '#/tx/' + own.digest); assert.match(await text(page), new RegExp('Référence ' + own.reference));
  assert.equal(await page.locator(`.x-path a:not([href="#/address/${MEMBER}"])`).count(), 0, 'le compte de l’autre n’est pas un lien');
  await go(page, '#/tx/' + send.digest);
  const o = await text(page); assert.match(o, /^Authentique.*Les montants et les comptes restent privés/); assert.ok(!PRIVATE.test(o), o);
  await go(page, '#/address/' + OWNER); assert.match(await text(page), /^Compte introuvable/);
  await go(page, '#/accounts'); await page.waitForSelector('.x-id-head'); assert.equal(await text(page, '.x-id-head h1'), MEMBER);
  await go(page, '#/stats'); assert.match(await text(page), /^Vos statistiques/);
  await go(page, '#/account'); assert.match(await text(page), /Membre/);
  assert.equal(await page.locator('[role=switch], [data-act=check]').count(), 0, 'aucun réglage du réseau');
  noLogs(logs); await ctx.close();
});

test('anomalie : dite par le serveur ou trouvée par le navigateur, jamais « Authentique » ni « n’a pas été modifiée »', async () => {
  const never = s => assert.ok(!/Authentique|n’a pas été modifiée|inchangée|chaque transaction a le sien/.test(s), s), first = page => page.locator('.x-proof li').first().getAttribute('class');
  const a = await open({ x: { tampered: send.digest }, hash: '#/tx/' + send.digest });
  await a.page.waitForSelector('.x-verdict.bad');
  let s = await text(a.page); assert.match(s, /^Anomalie détectée.*Recalculée par le serveur : différente/); never(s);
  assert.equal(await first(a.page), 'no'); noLogs(a.logs); await a.ctx.close();
  /* le serveur dit « tout va bien », mais la ligne envoyée ne donne pas l'empreinte : le navigateur du propriétaire le voit */
  const b = await open({ signed: true, x: { lied: send.digest }, hash: '#/tx/' + send.digest });
  await b.page.waitForSelector('.x-verdict.bad');
  s = await text(b.page); assert.match(s, /Recalculée dans votre navigateur : différente/); never(s);
  assert.equal(await first(b.page), 'no'); noLogs(b.logs); await b.ctx.close();
  const c = await open({ signed: true, x: { broken: 3 }, hash: '#/block/3' });
  await c.page.waitForSelector('.x-verdict.bad');
  s = await text(c.page); assert.match(s, /^Anomalie sur le bloc 3/); assert.ok(!/Recalculée dans votre navigateur : identique/.test(s), 'pas de coche sous une anomalie');
  await go(c.page, '#/blocks', '#blocks tbody tr'); assert.equal(await c.page.locator('#blocks .x-st.REJECTED').count(), 2, 'le bloc touché et le suivant');
  noLogs(c.logs); await c.ctx.close();
});

test('la preuve du propriétaire est recalculée dans son navigateur', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/tx/' + send.digest });
  await page.waitForSelector('.x-verdict.ok');
  assert.equal((await text(page, '.x-proof')).match(/Recalculée dans votre navigateur : identique\./g).length, 2);
  assert.match(await text(page), /Place dans le bloc \d+ sur \d+/);
  assert.match(await text(page), /Un visiteur qui ouvre ce lien ne voit ni le montant, ni les comptes, ni la référence/);
  noLogs(logs); await ctx.close();
});

test('connexion : mauvais mot de passe, double vérification, puis déconnexion de cet onglet seulement', async () => {
  const { page, ctx, logs } = await open({ x: { mfa: true }, hash: '#/account' });
  await page.fill('#login [name=email]', 'proprio@example.com'); await page.fill('#login [name=password]', 'wrong'); await page.click('#login button[type=submit]');
  await until(page, () => document.querySelector('#err').textContent); assert.match(await text(page, '#err'), /E-mail ou mot de passe incorrect/);
  await page.fill('#login [name=password]', 'bon-mot-de-passe'); await page.click('#login button[type=submit]'); await page.waitForSelector('#code');
  await page.fill('#code [name=code]', '000000'); await page.click('#code button[type=submit]'); await until(page, () => document.querySelector('#err')?.textContent);
  await go(page, '#/transactions'); assert.match(await text(page), /^Code de vérification/); assert.equal(await page.locator('#feed').count(), 0, 'sans le code, rien de plus qu’un visiteur');
  await page.fill('#code [name=code]', '123456'); await page.click('#code button[type=submit]'); await page.waitForSelector('#feed tbody tr');
  await go(page, '#/account'); assert.match(await text(page), /Propriétaire du réseau DEM-OWNER1 proprio@example\.com/);
  await page.click('[data-act=signout]'); await page.waitForSelector('#login');
  assert.deepEqual(await page.evaluate(() => window.__signOut), { scope: 'local' }, 'la session de l’application n’est pas fermée');
  await go(page, '#/transactions'); assert.match(await text(page), /^Connectez-vous pour voir cette page/);
  noLogs(logs); await ctx.close();
});

test('propriétaire, réglages : contrôle de la chaîne ; deux interrupteurs éteints, chacun avec sa confirmation', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/account' });
  await page.click('[data-act=check]'); await until(page, () => /Chaîne intacte/.test(document.querySelector('#checked').textContent));
  assert.match(await text(page, '#checked'), new RegExp(`Blocs vérifiés : ${W.blocks.length}\\. Opérations vérifiées : ${W.entries.length}`));
  const calls = () => page.evaluate(() => window.__calls.filter(c => c[0] === 'explorer_public_set').map(c => c[1])), sw = id => `[data-act=switch][data-v=${id}]`;
  const on = id => page.locator(sw(id)).getAttribute('aria-checked'), wait = (id, v) => until(page, ([q, w]) => document.querySelector(q)?.getAttribute('aria-checked') === w, [sw(id), v]);
  assert.equal(await on('pub'), 'false'); assert.equal(await on('amt'), 'false');
  await page.click(sw('amt')); assert.match(await text(page, '#amtsure'), /Toute personne qui a un lien verra le montant/); assert.deepEqual(await calls(), [], 'rien avant la confirmation');
  await page.click('#amtsure [data-act=no]'); assert.equal(await page.locator('#amtsure .x-sure').count(), 0); assert.deepEqual(await calls(), []);
  await page.click(sw('amt')); await page.click('#amtsure [data-act=yes]'); await wait('amt', 'true');
  assert.deepEqual(await calls(), [{ p_amounts: true }]); assert.equal(await on('pub'), 'false', 'l’autre ne bouge pas');
  await page.click(sw('pub')); await page.click('#pubsure [data-act=yes]'); await wait('pub', 'true');
  await page.click(sw('amt')); await wait('amt', 'false');
  assert.deepEqual(await calls(), [{ p_amounts: true }, { p_on: true }, { p_amounts: false }], 'éteindre se fait tout de suite');
  noLogs(logs); await ctx.close();
});

test('ce que voit un visiteur quand le propriétaire ouvre la liste, puis les montants : jamais un compte ni une référence', async () => {
  const a = await open({ open: true }); await a.page.waitForSelector('#feed tbody tr');
  let s = await text(a.page); assert.match(s, /Opérations en 14 jours/); assert.ok(!PRIVATE.test(s), s);
  assert.equal(await a.page.locator('#feed .x-bl').count(), 6, 'le bloc à la place du montant');
  for (const h of ['#/transactions', '#/blocks', '#/block/3', '#/stats', '#/tx/' + send.digest]) { await go(a.page, h); s = await text(a.page); assert.ok(!PRIVATE.test(s), h + ' : ' + s.slice(0, 400)); }
  await go(a.page, '#/transactions'); assert.equal(await a.page.locator('.x-filters').count(), 0);
  await go(a.page, '#/accounts'); assert.match(await text(a.page), /^Connectez-vous/); noLogs(a.logs); await a.ctx.close();
  const b = await open({ pays: true, hash: '#/tx/' + send.digest }); await b.page.waitForSelector('.x-big');
  s = await text(b.page); assert.equal(await text(b.page, '.x-big'), dollars(send.usd)); assert.ok(!/DEM-|TXN\d/.test(s), s); assert.match(s, /Les comptes restent privés/);
  await go(b.page, '#/transactions'); assert.match(await text(b.page), /^Connectez-vous/, 'montrer les montants n’ouvre pas la liste');
  noLogs(b.logs); await b.ctx.close();
});

test('démonstration : changer un montant casse la chaîne pour de vrai, puis elle se répare', async () => {
  const { page, ctx, logs } = await open({ hash: '#/verify' });
  await page.waitForSelector('#demoSay.ok');
  const now = () => page.locator('#demo li').nth(1).locator('[data-k=now]').textContent(), before = await now();
  await page.locator('#demo input').nth(1).fill('B envoie 10 000 $ à C'); await page.waitForSelector('#demoSay.bad');
  assert.match(await text(page, '#demoSay'), /^Le bloc 2 ne correspond plus à son scellé/); assert.notEqual(await now(), before);
  assert.deepEqual(await page.locator('#demo li').evaluateAll(l => l.map(e => e.classList.contains('bad'))), [false, true, false]);
  await page.click('[data-act=demo]'); await page.waitForSelector('#demoSay.ok'); assert.equal(await now(), before);
  noLogs(logs); await ctx.close();
});

test('téléphone : menu, état visible, premier toucher = bulle, second = ouvrir ; arabe de droite à gauche ; langue et thème gardés', async () => {
  const { page, ctx, logs } = await open({ signed: true, width: 390, height: 844, touch: true, query: '?lang=ar' });
  await page.waitForSelector('#feed tbody tr'); assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  assert.equal(await page.locator('#nav').isVisible(), false);
  await page.tap('#burger'); await page.waitForSelector('#menu.open');
  assert.match(await text(page, '#nav'), /الرئيسية.*المعاملات.*الكتل/); assert.equal(await page.locator('#burger').getAttribute('aria-expanded'), 'true');
  await page.tap('#nav [data-page=transactions]'); await page.waitForSelector('#total'); assert.equal(await page.locator('#menu.open').count(), 0, 'le menu se referme');
  await page.selectOption('#lang', 'fr'); await until(page, () => document.documentElement.dir === 'ltr' && !document.querySelector('#view.busy'));
  assert.equal(await page.evaluate(() => localStorage.getItem('amvora-explorer-lang')), 'fr');
  await page.waitForSelector('#feed tbody tr');
  const row = page.locator('#feed tbody tr', { has: page.locator('.x-nm .x-st.PENDING') }).first();
  assert.ok(await row.locator('.x-nm .x-st').isVisible(), 'l’état se voit sur téléphone'); assert.match(flat(await row.innerText()), /\$/);
  await go(page, '#/stats'); await page.locator('#ops').scrollIntoViewIfNeeded();
  const b = await page.locator('#ops').boundingBox(), l = await page.locator('#ops .val').boundingBox(), x = l.x + l.width / 2, y = b.y + b.height - 50;
  await page.touchscreen.tap(x, y); await page.waitForSelector('.x-tip.on.pin a'); assert.match(await page.evaluate(() => location.hash), /^#\/stats/, 'le premier toucher ne quitte pas la page');
  await page.touchscreen.tap(x, y); await until(page, () => /^#\/transactions\?day=/.test(location.hash));
  const theme = await page.evaluate(() => document.documentElement.dataset.theme); await page.tap('#theme');
  const now = await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('amvora-explorer-theme')]); assert.notEqual(now[0], theme); assert.equal(now[1], now[0]);
  noLogs(logs); await ctx.close();
});

test('mise en page : rien ne dépasse, rien n’est coupé, à six largeurs, trois langues et cinq écrans', async () => {
  for (const width of [1280, 1100, 900, 390, 360, 320]) for (const lang of ['fr', 'en', 'ar']) {
    const { page, ctx, logs } = await open({ signed: true, calm: true, width, height: 800, query: '?lang=' + lang });
    for (const h of ['#/', '#/transactions', '#/address/' + MEMBER, '#/tx/' + send.digest, '#/block/3']) {
      await go(page, h);
      const m = await page.evaluate(() => {
        const box = s => document.querySelector(s).getBoundingClientRect(), b = box('.x-brand'), tl = box('.x-tools'), input = document.querySelector('.x-hero input'), name = e => (e.className.baseVal ?? e.className) + ' ' + e.textContent.trim().slice(0, 30);
        return {
          row: tl.top < b.bottom && b.top < tl.bottom, input: input ? input.getBoundingClientRect().height : 99, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, label: document.querySelector('#account').textContent.trim(),
          out: [...document.querySelectorAll('.x-top a, .x-top button, .x-top select, #view a, #view button, #view h1, #view h2, #view td, #view dd, #view p')].filter(e => { if (!e.offsetWidth || e.closest('.x-hash,#chain')) return false; const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map(name),
          cut: [...document.querySelectorAll('#view td, #view dd, #view .x-usd, #view h1, .x-nums b, .x-tiles b')].filter(e => e.offsetWidth && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map(name)
        };
      });
      const at = [width, lang, h].join(' ');
      assert.ok(m.row, 'outils passés à la ligne : ' + at); assert.ok(m.input >= 44, 'champ écrasé : ' + at); assert.ok(m.over <= 1, 'défilement horizontal : ' + at);
      assert.deepEqual(m.out, [], 'hors de l’écran : ' + at); assert.deepEqual(m.cut, [], 'coupé : ' + at); assert.ok(m.label.length > 1, 'le bouton d’accès garde son nom : ' + at);
    }
    noLogs(logs); await ctx.close();
  }
});

/* dans la page : le contraste de chaque texte avec son vrai fond, les commandes sans nom, les identifiants en double */
function audit() {
  const rgb = s => { const m = s.match(/[\d.]+/g).map(Number), k = s.startsWith('color(') ? 255 : 1; return [m[0] * k, m[1] * k, m[2] * k, m[3] ?? 1]; }, over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]));
  const lum = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const ground = e => { const l = []; for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c[3]) { l.push(c); if (c[3] === 1) break; } } let b = [255, 255, 255]; for (const c of l.reverse()) b = over(c, b); return b; };
  const low = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, e = n.parentElement;
    if (!n.data.trim() || !e || e.closest('script,style,noscript,option,[aria-hidden=true],.x-skip') || !e.getClientRects().length) continue;
    const s = getComputedStyle(e); if (s.visibility === 'hidden' || Number(s.opacity) === 0) continue;
    const bg = ground(e), a = lum(over(rgb(s.color), bg)), b = lum(bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), px = parseFloat(s.fontSize), need = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    if (k < need - .02) low.add(e.className + ' « ' + n.data.trim().slice(0, 24) + ' » ' + k.toFixed(2));
  }
  const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
  return { low: [...low], nameless: [...document.querySelectorAll('button,a,input,select')].filter(e => e.offsetWidth && !(e.getAttribute('aria-label') || document.getElementById(e.getAttribute('aria-labelledby')) || e.textContent.trim() || (e.labels && e.labels.length) || e.title)).map(e => e.outerHTML.slice(0, 80)), twice: ids.filter((x, i) => ids.indexOf(x) !== i), h1: document.querySelectorAll('h1').length };
}
for (const scheme of ['light', 'dark']) test('lisibilité, thème ' + (scheme === 'light' ? 'clair' : 'sombre') + ' : contraste de chaque texte, chaque commande a un nom, un seul titre principal', async () => {
  const { page, ctx, logs } = await open({ signed: true, scheme, calm: true });
  for (const h of ['#/', '#/transactions', '#/tx/' + send.digest, '#/tx/' + waiting.reference, '#/tx/' + 'a'.repeat(64), '#/block/3', '#/accounts', '#/address/' + MEMBER, '#/stats', '#/verify', '#/account']) {
    await go(page, h); await page.waitForTimeout(350);
    const r = await page.evaluate(audit);
    assert.deepEqual(r.low, [], 'contraste : ' + h); assert.deepEqual(r.nameless, [], 'commande sans nom : ' + h); assert.deepEqual(r.twice, [], 'identifiant en double : ' + h); assert.equal(r.h1, 1, 'un seul titre principal : ' + h);
  }
  noLogs(logs); await ctx.close();
});

test('mouvement réduit : tout est là tout de suite, rien ne bouge', async () => {
  const { page, ctx, logs } = await open({ signed: true, calm: true });
  await page.waitForSelector('#feed tbody tr');
  assert.equal((await page.locator('#nums .x-count').nth(1).textContent()).replace(/\D/g, ''), String(W.txs.length));
  await page.waitForTimeout(400);
  const shot = () => page.evaluate(() => document.querySelector('#chain canvas').toDataURL()), a = await shot(); await page.waitForTimeout(500);
  assert.ok(await shot() === a, 'la chaîne est immobile');
  await go(page, '#/stats'); assert.equal(await page.locator('#net .run').count(), 0);
  assert.equal(await page.evaluate(() => document.getAnimations().filter(x => x.playState === 'running' && x.effect.getTiming().iterations === Infinity).length), 0);
  noLogs(logs); await ctx.close();
});

test('serveur muet : l’écran le dit et propose de réessayer', async () => {
  const { page, ctx } = await open({ x: { offline: true } });
  assert.match(await text(page), /^Le serveur ne répond pas.*Réessayer/);
  await page.evaluate(() => { window.__X.offline = false; });
  await page.click('[data-act=retry]'); await page.waitForSelector('.x-hero .x-find'); await ctx.close();
});

test('le service worker de l’application laisse ce site au réseau ; anciens liens redirigés ; aucun emoji, rien d’extérieur, trois langues complètes', async () => {
  const rule = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/if \(\/(\^.*?)\/\.test\(url\.pathname\)\) return;\s*\/\* Tartaros/);
  assert.ok(rule, 'règle du service worker');
  for (const p of ['/tartaros', '/tartaros/', '/tartaros/app.js', '/explorer/']) assert.match(p, new RegExp(rule[1]));
  for (const p of ['/', '/index.html', '/tartarosx']) assert.doesNotMatch(p, new RegExp(rule[1]));
  const red = fs.readFileSync(path.join(ROOT, '_redirects'), 'utf8');
  assert.match(red, /^\/explorer \/tartaros\/ 307$/m); assert.match(red, /^\/explorer\/\* \/tartaros\/:splat 307$/m);
  for (const f of ['app.js', 'draw.js', 'text.js', 'index.html', 'site.css', 'depth.svg']) {
    const s = fs.readFileSync(path.join(ROOT, 'tartaros', f), 'utf8');
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), 'emoji dans ' + f); assert.ok(!/<script[^>]+src="https?:|@import|url\(["']?https?:/.test(s), 'ressource extérieure dans ' + f);
  }
  globalThis.window = {}; require(path.join(ROOT, 'tartaros/text.js'));
  const vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k, v] of Object.entries(globalThis.window.TARTAROS_TEXT)) assert.ok(v.length === 3 && v.every(Boolean) && new Set(v.map(vars)).size === 1, 'texte dans les trois langues, mêmes variables : ' + k);
});

const out = [], times = []; let failed = 0, next = 0, printed = 0;
await Promise.all([0, 1, 2].map(async () => {
  while (next < queue.length) {
    const i = next++, [name, fn] = queue[i], t0 = Date.now();
    try { await fn(); out[i] = '  ok   ' + name; }
    catch (e) { failed++; out[i] = '  FAIL ' + name + '\n       ' + String(e.message).split('\n').slice(0, 7).join(' | ').slice(0, 1100) + '\n       ' + ((e.stack || '').match(/tartaros\.test\.mjs:\d+/) || [''])[0]; }
    times.push([Date.now() - t0, name]);
    while (out[printed]) console.log(out[printed++]);
  }
}));
if (process.env.TIMES) console.log(times.sort((a, b) => b[0] - a[0]).slice(0, 6).map(([ms, n]) => (ms / 1000).toFixed(1) + ' s  ' + n.slice(0, 60)).join('\n'));

if (SHOTS) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async (name, o, full) => { const { page, ctx } = await open(Object.assign({ scale: 2 }, o)); await page.waitForTimeout(2300); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full }); await ctx.close(); };
  await shot('accueil', { signed: true, height: 1000 }); await shot('preuve', { signed: true, hash: '#/tx/' + send.digest, height: 1000 });
  await shot('statistiques', { signed: true, hash: '#/stats', scheme: 'dark' }, true);
  await shot('telephone', { signed: true, width: 390, height: 844, touch: true, scheme: 'dark' }); await shot('visiteur', { width: 390, height: 844, touch: true });
}

await browser.close(); srv.close();
console.log(failed ? failed + ' échec(s)' : 'tout passe');
process.exit(failed ? 1 : 0);
