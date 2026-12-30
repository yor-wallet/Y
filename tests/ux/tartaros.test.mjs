/* Tartaros, l’explorateur du réseau Amvora (/tartaros ; refait en 20.1.1.87 dans la mise en page des grands explorateurs). Vrai navigateur, vraie politique de
   sécurité, faux serveur qui répond comme les fonctions explorer_* (tartaros-fake.mjs). Ce qu'on vérifie : ce que voit chacun (visiteur, membre,
   propriétaire), les montants en dollars et jamais une autre monnaie, les liens (transaction, bloc, compte), la preuve recalculée dans le navigateur, les pages
   des listes, les onglets, les menus, les graphiques, le direct, la connexion, les deux interrupteurs, l'arabe, le téléphone, le contraste.
   Trois essais tournent à la fois. ONLY=<mot> : seulement les essais dont le nom contient ce mot. TIMES=1 : les plus longs. SHOTS=<dossier> : enregistre aussi des images. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './harness.mjs';
import { openTartaros, CSP, world, OWNER, MEMBER } from './tartaros-fake.mjs';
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
const has$ = (page, sel, v) => until(page, ([s, x]) => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').toLowerCase().includes(x), [sel, v.toLowerCase()]);   /* les petites étiquettes sont en capitales */
const h1 = (page, v) => until(page, x => !document.querySelector('#view.busy') && (document.querySelector('#view h1')?.textContent || '').replace(/\s+/g, ' ').trim() === x, v);
/* le point le plus haut d'une courbe, en coordonnées d'écran */
const best = async (page, sel) => { await page.locator(sel).scrollIntoViewIfNeeded(); return page.locator(sel).evaluate(el => { const p = el.querySelector('.line').getAttribute('d').slice(1).split('L').map(s => s.split(' ').map(Number)), t = p.reduce((a, b) => b[1] < a[1] ? b : a), r = el.getBoundingClientRect(); return { x: r.left + t[0], y: r.bottom - 60, n: p.length }; }); };
const noLogs = logs => assert.deepEqual(logs, [], 'erreurs : ' + logs.join(' | '));
const dollars = (n, d = 2) => flat(new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n)) + ' $';
const LOCAL = /\b(OMR|AED|XOF|CFA|SAR|EUR|USDT|USDC)\b|ر\.ع|ريال|درهم|\brials?\b|€/i;                 /* jamais à l'écran : une autre monnaie que le dollar */
const PRIVATE = /DEM-|TXN\d|\d\s?\$/;                                                                /* un compte, une référence, un montant */

const queue = [];
const test = (name, fn) => { if (!ONLY || name.includes(ONLY)) queue.push([name, fn]); };

test('tableau de bord des visites : le propriétaire seul, chiffres, appareils et dernières visites', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/visits' });
  await page.waitForSelector('.x-tiles'); const t = await page.innerText('#view');
  assert.match(t, /Tableau de bord des visites/); assert.match(t, /10\.0\.0\.1/); assert.match(t, /iPhone/); assert.match(t, /Android/);
  assert.equal(await page.locator('#visdays svg').count() > 0, true); assert.equal(await page.locator('#navVis').isVisible() || (await page.locator('#navVis').evaluate(a => a.style.display)) === '', true);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/visites.png', fullPage: true });
  assert.deepEqual(logs, []); await ctx.close();
  const v = await open({ hash: '#/visits' }); assert.equal(await v.page.locator('.x-tiles').count(), 0); assert.equal(await v.page.locator('#navVis').evaluate(a => a.style.display), 'none'); await v.ctx.close();
});

test('visiteur, accueil : la même page que les autres, des lignes vides à la place des vraies ; rien de privé, connexion gardée dans l’onglet', async () => {
  const { page, ctx, logs } = await open();
  const s = await text(page);
  assert.match(s, /^L’explorateur du réseau Amvora.*Une empreinte.*Un bloc.*Une chaîne.*Derniers blocs Connectez-vous pour voir les blocs\. Se connecter Dernières transactions Connectez-vous pour voir vos transactions\. Se connecter$/);
  assert.equal(await page.locator('.x-lock').count(), 2);
  assert.deepEqual(await page.locator('.x-lock ul').evaluateAll(l => l.map(e => [e.getAttribute('aria-hidden'), e.children.length, e.textContent.trim()])), [['true', 6, ''], ['true', 6, '']], 'des formes, aucun faux chiffre');
  assert.equal(await page.locator('#feed, #last, #numA, #numB, #days').count(), 0, 'ni fil, ni blocs, ni compteurs');
  assert.ok(!PRIVATE.test(s), s);
  assert.deepEqual(await page.evaluate(() => window.__calls.map(c => c[0])), ['explorer_status']);
  assert.deepEqual(await page.evaluate(() => window.__clientOpts), { storageKey: 'amvora-explorer', sessionOnly: true });
  assert.equal(await text(page, '#accountText'), 'Se connecter');
  assert.equal(await text(page, '.x-brand .x-name'), 'Tartaros');
  assert.equal(await text(page, '#facts'), '', 'la barre fine ne donne que ce que le serveur a donné');
  assert.match(await page.title(), /^Tartaros, /);
  for (const h of ['#/transactions', '#/blocks', '#/accounts', '#/stats', '#/address/' + OWNER]) {
    await go(page, h);
    assert.match(await text(page), /^Connectez-vous pour voir cette page/, h);
    assert.equal(await page.locator('#login').count(), 1, 'la connexion est sur la page même');
  }
  await go(page, '#/'); await page.click('.x-lock .x-btn >> nth=1'); await page.waitForSelector('#login'); assert.match(await text(page), /^Se connecter /);
  assert.ok(!(await page.evaluate(() => window.__calls.map(c => c[0]))).some(f => f !== 'explorer_status'), 'rien d’autre n’est demandé au serveur');
  noLogs(logs); await ctx.close();
});

test('visiteur : un lien collé montre l’état, le bloc et la preuve, sans bandeau, sans compte, montant ni référence', async () => {
  const { page, ctx, logs } = await open();
  await page.fill('.x-hero input[name=q]', 'https://y.amvora.workers.dev/tartaros/#/tx/' + send.digest.toUpperCase());
  assert.equal(await text(page, '.x-hero .x-kind'), 'Lien');
  await page.click('.x-hero .x-go');
  await page.waitForSelector('#pane-o');
  const s = await text(page);
  assert.equal(await page.locator('.x-alert').count(), 0, 'une transaction normale n’a pas de bandeau');
  assert.ok(!/Authentique|inchangée/.test(s), s);
  assert.match(s, /^Détails de la transaction Aperçu Preuve .*Empreinte de la transaction : [0-9a-f]{64} État : Confirmée Bloc : \d+.*Type : Envoi/);
  assert.ok(!/restent privés|preuve de paiement|blockchain publique/.test(s), s);
  assert.ok(!PRIVATE.test(s), 'rien de privé : ' + s);
  await page.click('#tab-p');
  assert.equal(await page.locator('#pane-o').isVisible(), false); assert.equal(await page.locator('.x-proof li').count(), 4); assert.equal(await page.locator('.x-proof li.no').count(), 0);
  assert.match(await text(page, '.x-proof'), /Recalculée par le serveur : identique\./);
  assert.equal(await page.locator('.x-proof a').first().getAttribute('href'), '#/hash/' + W.blocks[send.block].hash, 'un visiteur ouvre le bloc par son empreinte');
  await page.click('.x-tools [data-act=copy]');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), url + 'tartaros/#/tx/' + send.digest);
  await page.click('[data-act=qr]'); await page.waitForSelector('#qr svg');
  assert.ok((await page.locator('#qr svg path').getAttribute('d')).length > 200, 'un vrai code QR');
  await page.click('[data-act=qr]'); assert.equal(await page.locator('#qr svg').count(), 0, 'il se referme');
  await page.click('.x-proof a'); await h1(page, 'Bloc #' + send.block);
  const b = await text(page);
  assert.match(b, /État : Vérifié Recalculée par le serveur : identique\..*Connectez-vous pour voir vos transactions de ce bloc/);
  assert.ok(!PRIVATE.test(b) && !/Envoi|Facture/.test(b), b);
  assert.equal(await page.locator('[role=tab]').count(), 0, 'pas d’onglet vers une liste qu’il n’a pas');
  noLogs(logs); await ctx.close();
});

test('visiteur : empreinte inconnue « Introuvable » ; une référence ou un compte demande de se connecter ; le filtre de recherche est respecté', async () => {
  const { page, ctx, logs } = await open();
  const ask = async (q, what = '') => { await page.selectOption('.x-hero select[name=what]', what); await page.fill('.x-hero input[name=q]', q); await page.click('.x-hero .x-go'); await until(page, () => document.querySelector('.x-hero .x-note').textContent); return text(page, '.x-hero .x-note'); };
  assert.match(await ask('f'.repeat(64)), /Rien ne correspond dans le registre/);
  assert.match(await ask(send.reference), /connectez-vous avec le compte concerné/);
  assert.match(await ask(OWNER), /connectez-vous avec le compte concerné/);
  assert.deepEqual(await page.locator('.x-hero select[name=what] option').allTextContents(), ['Tous les filtres', 'Transactions', 'Blocs']);
  assert.match(await ask(send.digest, 'block'), /Rien ne correspond/, 'une transaction n’est pas un bloc');
  await page.selectOption('.x-hero select[name=what]', 'tx'); await page.click('.x-hero .x-go'); await page.waitForSelector('#pane-o');
  await go(page, '#/tx/' + 'a'.repeat(64));
  assert.match(await text(page), /^Introuvable Ceci n’est pas dans le registre Amvora.*elle doit commencer par 127\.0\.0\.1/);
  await go(page, '#/tx/%E0%A4%A'); assert.match(await text(page), /^Introuvable/, 'un lien abîmé ne casse rien');
  await go(page, '#/hash/zzz'); assert.match(await text(page), /^Introuvable/);
  await go(page, '#/nimporte'); assert.match(await text(page), /^L’explorateur du réseau/);
  await go(page, '#/verify'); assert.match(await text(page), /^Vérifiez une transaction Amvora.*elle doit commencer par 127\.0\.0\.1/);
  noLogs(logs); await ctx.close();
});

test('propriétaire, accueil : chiffres vrais, derniers blocs, dernières transactions ; transaction, compte et bloc sont des liens', async () => {
  const { page, ctx, logs } = await open({ signed: true });
  await until(page, n => [...document.querySelectorAll('#numB .x-count')].map(e => e.textContent.replace(/\D/g, ''))[0] === n, String(W.txs.length));
  const last = W.blocks.at(-1), wait = W.txs.filter(x => x.state === 'PENDING').length;
  await until(page, n => [...document.querySelectorAll('#numB .x-count')].at(-1).textContent.replace(/\D/g, '') === n, String(W.entries.length));
  assert.match(await text(page, '#numB'), new RegExp(`^Transactions ${W.txs.length} En cours ${wait} Dernier bloc ${last.height} \\(.*\\) Transactions scellées ${W.entries.length}$`, 'i'));
  assert.match(await text(page, '#numA'), /^Volume \(14 jours\) [\d ]+ \$ \([+-]?\d+ %\) Montant moyen [\d ]+(,\d\d)? \$$/i);
  assert.match(await text(page, '#facts'), new RegExp(`^Dernier bloc : ${last.height} En cours : ${wait}$`));
  assert.equal(await page.locator('#days .line').count(), 1); assert.equal(await page.locator('.x-top .x-topfind').isVisible(), false, 'une seule recherche visible sur l’accueil');
  assert.deepEqual(await page.locator('#last li .x-open').evaluateAll(l => l.map(a => a.hash)), [...W.blocks].reverse().slice(0, 6).map(b => '#/block/' + b.height));
  assert.match(await text(page, '#last li'), new RegExp(`^${last.height} .*Empreinte ${last.hash.slice(0, 12)}… ${last.n} transactions .*\\$$`));
  assert.equal(await page.locator('#feed li').count(), 6);
  assert.equal(await text(page, '#accountText'), 'Mon accès');
  const x = [...W.txs].sort((a, b) => b.at - a.at)[0];
  await page.click('#feed .x-open >> nth=0'); await h1(page, 'Détails de la transaction');
  const s = await text(page); assert.ok(s.includes('Valeur : ' + dollars(x.usd)), s); assert.match(s, new RegExp('Référence : ' + x.reference));
  const code = x.from.code || x.to.code;
  await page.click(`#pane-o a[href="#/address/${code}"]`); await h1(page, 'Compte ' + code + (code === W.owner ? ' Vous' : ''));      /* la dernière transaction du monde d'essai peut être celle de la personne connectée */
  await page.waitForSelector('#feed .x-bl');
  const to = await page.locator('#feed .x-bl').first().getAttribute('href');
  await page.click('#feed .x-bl >> nth=0'); await h1(page, 'Bloc #' + to.split('/').pop()); assert.ok(page.url().endsWith(to));
  await go(page, '#/'); await page.click('.x-all >> nth=1'); await h1(page, 'Transactions');
  noLogs(logs); await ctx.close();
});

test('propriétaire, transactions : filtres dans l’adresse, pages, retour à la même page et au même endroit, chaque état', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/transactions' });
  const total = n => until(page, v => (document.querySelector('#total')?.textContent || '').replace(/\D/g, '') === v, String(n)), n = f => W.txs.filter(f).length, keys = () => page.locator('#feed .x-open').evaluateAll(l => l.map(a => a.hash));
  const last = Math.ceil(W.txs.length / 25), at = i => until(page, v => (document.querySelector('#pg1 .x-pager span')?.textContent || '').replace(/\s/g, ' ') === v, `Page ${i} sur ${last}`);
  await total(W.txs.length); await at(1);
  const one = await keys(); assert.equal(one.length, 25);
  assert.deepEqual(await page.locator('#pg1 button').evaluateAll(l => l.map(b => b.disabled)), [true, true, false], 'rien avant la première page');
  await page.click('#pg1 [aria-label="Page suivante"]'); await at(2);
  const two = await keys(); assert.equal(two.length, 25); assert.equal(new Set([...one, ...two]).size, 50, 'aucune ligne en double');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Page suivante', 'le clavier reste sur le bouton');
  const line = page.locator('#feed .x-open').nth(18), to = await line.getAttribute('href');
  await line.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY); assert.ok(y > 300);
  await line.click(); await h1(page, 'Détails de la transaction');
  assert.ok(page.url().endsWith(to)); assert.equal(await page.evaluate(() => scrollY), 0);
  await page.goBack(); await at(2); await until(page, () => scrollY > 0);
  assert.deepEqual(await keys(), two, 'même page au retour'); assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 60, 'même endroit au retour');
  for (let i = 3; i <= last; i++) { await page.click('#pg2 [aria-label="Page suivante"]'); await at(i); }
  assert.equal((await keys()).length, W.txs.length % 25 || 25); assert.equal(await page.locator('#pg2 [aria-label="Page suivante"]').isDisabled(), true, 'rien après la dernière');
  await page.click('#pg2 button >> nth=0'); await at(1); assert.deepEqual(await keys(), one);
  await page.click('[data-f=statePENDING]'); await total(n(x => x.state === 'PENDING')); await h1(page, 'Transactions en cours');
  assert.equal(await page.evaluate(() => location.hash), '#/transactions?state=PENDING');
  assert.match(await text(page, '#feed tbody tr'), /^TXN\d+ En cours/, 'pas encore d’empreinte : la référence et l’état');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.f), 'statePENDING', 'le clavier reste sur le filtre');
  await page.click('[data-f=state]'); await total(W.txs.length);
  await page.selectOption('[data-act=type]', 'swap'); await total(n(x => x.type === 'swap'));
  await go(page, '#/transactions?account=' + MEMBER); await total(n(x => has(x, MEMBER)));
  assert.match(await text(page, '.x-pill'), new RegExp(MEMBER));
  assert.match(await text(page, '#feed'), /Envoyé|Reçu/i);
  await page.click('.x-clear'); await total(W.txs.length);
  await go(page, '#/transactions?type=other&state=REJECTED');
  assert.match(await text(page, '#feed'), /Aucune transaction ne correspond à ces filtres/);
  await go(page, '#/tx/' + waiting.reference);
  assert.match(await text(page), /État : En cours.*Bloc : Pas encore inscrite/);
  assert.equal(await page.locator('.x-proof, [role=tab], .x-tools').count(), 0, 'pas de lien de preuve sans preuve');
  await go(page, '#/tx/' + refused.reference); assert.match(await text(page), /État : Refusée/);
  await go(page, '#/tx/' + refunded.digest); await page.click('#tab-p'); assert.match(await text(page), /Son historique dans le registre Confirmée Bloc \d.*Remboursée Bloc \d/);
  noLogs(logs); await ctx.close();
});

test('propriétaire, blocs : liste, bloc recalculé dans le navigateur, ses transactions, voisins', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/blocks' });
  await page.waitForSelector('#feed tbody tr');
  assert.equal(await page.locator('#feed tbody tr').count(), W.blocks.length);
  assert.equal(await page.locator('#feed .x-st.CONFIRMED').count(), W.blocks.length);
  assert.deepEqual(await page.locator('#feed .c-p a').evaluateAll(l => l.map(a => a.textContent)), [...W.blocks].reverse().filter(b => b.height).map(b => b.prev.slice(0, 12) + '…'), 'chaque bloc renvoie à l’empreinte du précédent');
  const b = W.blocks[3], sum = W.entries.filter(e => e.block === 3).reduce((a, e) => a + (W.txs.find(x => x.id === e.tx).usd || 0), 0);
  await page.click('#feed .c-id a[href="#/block/3"]'); await h1(page, 'Bloc #3');
  const s = await text(page);
  assert.match(s, /État : Vérifié Recalculée dans votre navigateur : identique\./);
  assert.ok(s.includes('Valeur totale : ' + dollars(sum)), 'la somme du bloc');
  assert.match(s, new RegExp(`Transactions : ${b.n} transactions ${b.n} sur 50`)); assert.ok(s.includes('Empreinte du bloc : ' + b.hash) && s.includes('Empreinte du bloc précédent : ' + b.prev));
  await page.click('#pane-o [data-act=tab]'); assert.equal(await page.locator('#tab-t').getAttribute('aria-selected'), 'true', 'le nombre de transactions ouvre leur liste');
  assert.deepEqual(await page.locator('.x-table.ops .x-open').evaluateAll(l => l.map(a => a.hash)), b.digests.map(d => '#/tx/' + d));
  await page.click('#tab-o'); await page.click('.x-steps a[href="#/block/4"]'); await h1(page, 'Bloc #4');
  await page.click('.x-steps a[href="#/block/3"]'); await h1(page, 'Bloc #3');
  await go(page, '#/blocks'); await page.click('#feed .c-n a >> nth=1'); await page.waitForSelector('#tab-t[aria-selected=true]'); assert.equal(await page.locator('.x-table.ops').isVisible(), true, 'le nombre, dans la liste, ouvre les transactions du bloc');
  await go(page, '#/block/' + (W.blocks.length + 5)); assert.match(await text(page), /^Introuvable Ce bloc n’existe pas/);
  await go(page, '#/block/0'); await h1(page, 'Bloc #0'); assert.equal(await page.locator('.x-steps a').count(), 1, 'rien avant le premier bloc');
  noLogs(logs); await ctx.close();
});

test('comptes : avoirs en dollars, tris, page d’un compte dont les sommes se vérifient', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/accounts' });
  await page.waitForSelector('#feed tbody tr');
  assert.equal(await page.locator('#feed tbody tr').count(), W.accounts.length);
  const num = s => Number(s.replace(/[^\d,]/g, '').replace(',', '.')), falling = l => assert.deepEqual(l, [...l].sort((a, b) => b - a));
  falling((await page.locator('#feed td.c-va').allTextContents()).map(num));
  await page.click('[data-act=sort][data-v=n]');
  const n = (await page.locator('#feed .c-n .wide').allTextContents()).map(num); falling(n);
  assert.equal(n[0], Math.max(...W.accounts.map(a => W.txs.filter(x => has(x, a.code)).length)));
  await go(page, '#/address/' + MEMBER.toLowerCase()); await h1(page, 'Compte ' + MEMBER);
  const mine = W.txs.filter(x => has(x, MEMBER)), way = d => mine.filter(x => x[d].code === MEMBER), sum = d => way(d).filter(x => x.state === 'CONFIRMED').reduce((a, x) => a + (x.usd || 0), 0), whole = v => v >= 1000 ? dollars(v, 0) : dollars(v);
  await has$(page, '.x-cols3', `Reçu ${whole(sum('to'))} (${way('to').length} transactions)`); await has$(page, '.x-cols3', `Envoyé ${whole(sum('from'))} (${way('from').length} transactions)`);
  assert.match(await text(page, '.x-cols3'), /Composition (USDC USDT|USDT USDC)/i); assert.equal(await text(page, '#total'), mine.length + ' transactions trouvées');
  /* dans la liste d'un compte, chaque ligne dit le sens, et le compte lui-même n'est pas un lien */
  const ways = await page.locator('#feed tbody tr').evaluateAll((l, me) => l.map(r => [r.querySelector('.x-way').classList.contains('out') ? 'c-fr' : 'c-to', me].concat([...r.querySelectorAll('.own')].map(e => e.closest('td').className))), MEMBER);
  assert.ok(ways.length === 25 && ways.every(w => w[0] === w[2])); assert.equal(await page.locator(`#feed a[href="#/address/${MEMBER}"]`).count(), 0);
  await page.click('#tab-h'); assert.match(await text(page, '#pane-h'), /^Avoirs .*\$/);
  /* un avoir estimé au cours public se marque « ≈ », et le total qui le contient aussi ; la barre vaut la part écrite à côté */
  await go(page, '#/address/' + OWNER); await page.click('#tab-h'); assert.match(await text(page, '#pane-h'), /ETH .*≈ [\d ]+,\d\d \$/); assert.match(await text(page, '.x-cols3'), /^Aperçu Avoirs ≈ [\d ]+(,\d\d)? \$/i, 'le total contient une estimation');
  const bars = await page.locator('#pane-h .x-rank li').evaluateAll(l => l.map(e => [parseInt(e.querySelector('small').textContent), Math.round(e.querySelector('.r-b i').getBoundingClientRect().width / e.querySelector('.r-b').getBoundingClientRect().width * 100), Math.round(e.querySelector('.r-n>span').getBoundingClientRect().left)]));
  assert.ok(bars.length === 2 && bars.every(b => Math.abs(b[0] - b[1]) <= 1), 'barre = part : ' + JSON.stringify(bars)); assert.equal(bars[0][2], bars[1][2], 'les noms sont alignés');
  await go(page, '#/address/' + MEMBER);
  await page.click('#tab-n'); await page.waitForSelector('#acts .line'); assert.match(await text(page, '#pane-n'), /Avec qui il échange/);
  await go(page, '#/address/DEM-PERSONNE'); assert.match(await text(page), /^Compte introuvable/);
  noLogs(logs); await ctx.close();
});

test('protection : politique stricte propre à Tartaros, envoyée par le serveur, et la page marche sous elle', async () => {
  const rule = CSP(), part = name => (rule.split(';').map(x => x.trim()).find(x => x.startsWith(name + ' ')) || '').slice(name.length + 1);
  assert.equal(part('default-src'), "'none'"); assert.match(part('script-src'), /^'self' 'sha256-[A-Za-z0-9+/=]{44}'$/, 'aucun script en ligne libre, aucun site extérieur');
  assert.equal(part('connect-src'), "'self' https://gebjmguoauvutiqvoswl.supabase.co https://data-api.binance.vision");
  assert.equal(part('frame-ancestors'), "'none'"); assert.equal(part('base-uri'), "'none'"); assert.equal(part('object-src'), "'none'");
  const sent = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n\n').filter(b => b.startsWith('/tartaros'));
  assert.ok(sent.length === 1 && sent.every(b => b.includes('! Content-Security-Policy') && b.includes(rule)), 'le Worker remplace la politique générale au lieu de la doubler');
  const { page, ctx, logs } = await open({ signed: true, query: '?lang=fr&theme=dark' });
  assert.equal(await page.getAttribute('html', 'data-theme'), 'dark', 'le petit script du thème a le droit de tourner');
  for (const h of ['#/transactions', '#/tx/' + send.digest, '#/blocks', '#/accounts', '#/stats?days=0', '#/verify']) await go(page, h);
  noLogs(logs); await ctx.close();
});

test('dollars seulement : aucune autre monnaie, sur aucun écran, dans aucune langue ; une crypto sans valeur est chiffrée au cours public', async () => {
  const pages = ['#/', '#/transactions', '#/tx/' + send.digest, '#/tx/' + eth.digest, '#/blocks', '#/block/' + eth.block + '?tab=t', '#/accounts', '#/address/' + OWNER, '#/address/DEM-4P8T1C', '#/stats?days=0', '#/verify', '#/about', '#/account'];
  for (const lang of ['fr', 'en', 'ar']) {
    const { page, ctx, logs, asked } = await open({ signed: true, query: '?lang=' + lang });
    for (const h of pages) {
      await go(page, h);
      await until(page, () => !document.querySelector('[data-px]') && ![...document.querySelectorAll('.x-usd.est')].some(e => e.textContent === '…'));
      /* textContent : le contenu des onglets fermés compte aussi */
      const s = await page.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => n.parentElement.closest('script,style,noscript') ? 2 : 1); let t = ''; while (w.nextNode()) t += w.currentNode.data + ' '; return t; });
      const found = (h.startsWith('#/address/') ? s.replace(/USDT|USDC/g, '') : s).match(LOCAL);     /* le nom d'une crypto détenue reste écrit sur la page du compte */
      assert.ok(!found, `${lang} ${h} : « ${found && found[0]} »`);
      if (/tx\/|stats|accounts|address|block\//.test(h)) assert.match(s, /\$/, 'des dollars : ' + h);
      if (h.endsWith(eth.digest)) assert.match(flat(await page.locator('#pane-o .x-usd').first().innerText()), /^≈ ?(\$ ?150\.00|150,00 \$|150\.00 ?\$)$/, '0,05 ETH à 3 000 $');
    }
    assert.ok(asked.length > 0 && asked.every(u => /^https:\/\/data-api\.binance\.vision\/api\/v3\/(klines\?symbol=[A-Z]+&interval=1m&startTime=\d+&limit=1|ticker\/price\?symbol=[A-Z]+)$/.test(u)), 'seuls le nom de la crypto et l’heure sortent : ' + asked[0]);
    noLogs(logs); await ctx.close();
  }
  const { page, ctx } = await open({ signed: true, noprice: true, hash: '#/tx/' + eth.digest });
  await until(page, () => /Valeur : Sans valeur en dollars/.test(document.querySelector('#pane-o')?.innerText.replace(/\s+/g, ' ')));
  await ctx.close();
});

test('statistiques : totaux exacts, graphiques qui répondent (souris, clavier, tableau), période, clic vers les transactions du jour', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/stats' });
  const noon = v => { const d = new Date(v); d.setHours(12, 0, 0, 0); return d; }, away = x => Math.round((noon(Date.now()) - noon(x.at)) / 864e5), win = W.txs.filter(x => away(x) < 30);
  const vol = win.filter(x => x.state === 'CONFIRMED' && x.type !== 'deposit' && x.type !== 'bonus' && x.usd != null).reduce((a, x) => a + x.usd, 0);
  await has$(page, '.x-tiles', dollars(vol, vol >= 1000 ? 0 : 2)); await has$(page, '.x-tiles', 'Transactions ' + win.length);
  for (const id of ['vol', 'ops', 'cum', 'net', 'hours', 'sizes']) assert.equal(await page.locator(`#${id} svg`).count(), 1, 'graphique ' + id);
  assert.equal(await page.locator('#hours rect').count(), 168);
  assert.equal(await page.locator('#net .node').count(), new Set(win.flatMap(x => [x.from.code || x.from.who, x.to.code || x.to.who])).size, 'un cercle par compte');
  /* le jour le plus fort : la bulle donne sa valeur, le clic ouvre ses transactions */
  const byDay = new Map(); for (const x of win) byDay.set(away(x), (byDay.get(away(x)) || 0) + 1);
  const top = Math.max(...byDay.values()), peak = await best(page, '#ops');
  assert.equal(peak.n, 30, 'un point par jour');
  await page.mouse.move(peak.x, peak.y); await page.waitForSelector('.x-tip.on'); assert.match(await text(page, '.x-tip'), new RegExp('^' + top + ' '));
  await page.mouse.click(peak.x, peak.y); await page.waitForSelector('#total');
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
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await until(page, () => /^Compte /.test(document.querySelector('#view h1')?.textContent || ''));
  noLogs(logs); await ctx.close();
});

test('le direct : une nouvelle transaction et un nouveau bloc arrivent sans recharger, une coupure se dit', async () => {
  const { page, ctx, logs } = await open({ signed: true, clock: true }), beat = () => page.clock.fastForward(10100);
  await until(page, () => document.querySelectorAll('#feed li').length === 6);
  await page.evaluate(() => {
    const W = window.__X.world, last = W.blocks.at(-1), id = 'ffffffff-0000-4000-8000-000000000001', digest = 'c'.repeat(64), height = last.height + 1;
    W.txs.push({ id, type: 'send', state: 'CONFIRMED', usd: 99.5, fee: null, at: Date.now(), reference: 'TXN9999999999', digest, block: height, from: { code: 'DEM-OWNER1' }, to: { code: 'DEM-U3G6ZT' } });
    W.blocks.push({ height, hash: 'd'.repeat(64), prev: last.hash, at: Date.now(), n: 1, digests: [digest], root: 'e'.repeat(64), epoch: '1' });
    W.entries.push({ tx: id, block: height, idx: 1, digest, line: '', state: 'CONFIRMED' });
  });
  await beat(); await page.waitForSelector('#feed li.x-new'); assert.match(await text(page, '#feed li.x-new'), /^c{14}… .*DEM-OWNER1 .*DEM-U3G6ZT 99,50 \$$/); assert.equal(await page.locator('#feed li').count(), 6);
  await until(page, h => document.querySelector('#last .x-open').hash === '#/block/' + h, W.blocks.length);
  await until(page, n => document.querySelector('#numB .x-count').textContent.replace(/\D/g, '') === n, String(W.txs.length + 1));
  await until(page, h => document.querySelector('#facts a').textContent === h, String(W.blocks.length));
  await page.evaluate(() => { window.__X.down = true; }); await beat();
  await until(page, () => /Connexion perdue/.test(document.querySelector('#live').textContent));
  assert.equal(await page.locator('#feed li').count(), 6, 'la dernière lecture reste affichée');
  await page.evaluate(() => { window.__X.down = false; }); await beat();
  await until(page, () => /En direct/.test(document.querySelector('#live').textContent));
  noLogs(logs); await ctx.close();
});

test('le direct dans la liste : la première page se met à jour, les suivantes restent en place', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/transactions', clock: true });
  await page.waitForSelector('#feed tbody tr');
  const push = i => page.evaluate(i => { window.__X.world.txs.push({ id: 'ffffffff-0000-4000-8000-00000000001' + i, type: 'topup', state: 'PENDING', usd: 7.25, fee: null, at: Date.now(), reference: 'TXN999999999' + i, digest: null, block: null, from: { code: 'DEM-OWNER1' }, to: { who: 'outside' } }); }, i);
  await push(1); await page.clock.fastForward(10100); await page.waitForSelector('#feed tr.x-new'); assert.match(await text(page, '#feed tbody tr'), /^TXN9999999991 En cours Recharge .*7,25 \$/); assert.equal(await page.locator('#feed tbody tr').count(), 25);
  await page.click('#pg1 [aria-label="Page suivante"]'); await until(page, () => /Page 2/.test(document.querySelector('#pg1')?.textContent)); assert.equal(await page.locator('#live').isVisible(), false, '« En direct » ne se dit que sur la première page');
  const before = await page.locator('#feed .x-open').evaluateAll(l => l.map(a => a.hash)); await push(2); await page.clock.fastForward(10100); await page.waitForTimeout(400);
  assert.deepEqual(await page.locator('#feed .x-open').evaluateAll(l => l.map(a => a.hash)), before, 'la page lue ne bouge pas');
  noLogs(logs); await ctx.close();
});

test('membre : ses transactions et son compte seulement ; la transaction d’un autre reste une simple preuve', async () => {
  const { page, ctx, logs } = await open({ signed: true, x: { as: 'member' } });
  const mine = W.txs.filter(x => has(x, MEMBER));
  await has$(page, '#numB', 'Vos transactions ' + mine.length);
  const s = await text(page);
  assert.match(s, /Vos dernières transactions/); assert.match(s, /Les vôtres : \d/); assert.ok(!/scellées/i.test(s), 'pas l’activité des autres');
  assert.equal(await page.locator('#nav [data-page=accounts]').getAttribute('href'), '#/address/' + MEMBER);
  assert.equal(flat(await page.locator('#nav [data-page=accounts]').textContent()), 'Mon compte');
  await go(page, '#/tx/' + own.digest); assert.match(await text(page), new RegExp('Référence : ' + own.reference));
  assert.equal(await page.locator(`#pane-o a[href^="#/address/"]:not([href="#/address/${MEMBER}"])`).count(), 0, 'le compte de l’autre n’est pas un lien');
  await go(page, '#/tx/' + send.digest);
  const o = await text(page); assert.match(o, /État : Confirmée/); assert.ok(!PRIVATE.test(o), o);
  await go(page, '#/address/' + OWNER); assert.match(await text(page), /^Compte introuvable/);
  await go(page, '#/accounts'); await h1(page, 'Compte ' + MEMBER + ' Vous'); assert.equal(await page.title(), 'Compte ' + MEMBER + ' | Tartaros');
  await go(page, '#/stats'); assert.match(await text(page), /^Vos statistiques/);
  await go(page, '#/blocks'); assert.equal(await page.locator('#feed .c-fi, #feed .c-va, #perblock').count(), 0, 'ni remplissage ni valeur des blocs');
  await go(page, '#/account'); assert.match(await text(page), /Membre/);
  assert.equal(await page.locator('[role=switch], [data-act=check]').count(), 0, 'aucun réglage du réseau');
  noLogs(logs); await ctx.close();
});

test('anomalie : dite par le serveur ou trouvée par le navigateur, jamais « Authentique » ni « n’a pas été modifiée »', async () => {
  const never = s => assert.ok(!/Authentique|n’a pas été modifiée|inchangée|Vérifié/.test(s), s), first = page => page.locator('.x-proof li').first().getAttribute('class'), all = page => page.locator('#view').evaluate(e => e.textContent.replace(/\s+/g, ' '));
  const a = await open({ x: { tampered: send.digest }, hash: '#/tx/' + send.digest });
  await a.page.waitForSelector('.x-alert.bad');
  let s = await all(a.page); assert.match(s, /Anomalie détectée.*Recalculée par le serveur : différente/); never(s);
  assert.equal(await first(a.page), 'no'); noLogs(a.logs); await a.ctx.close();
  /* le serveur dit « tout va bien », mais la ligne envoyée ne donne pas l'empreinte : le navigateur du propriétaire le voit */
  const b = await open({ signed: true, x: { lied: send.digest }, hash: '#/tx/' + send.digest });
  await b.page.waitForSelector('.x-alert.bad');
  s = await all(b.page); assert.match(s, /Recalculée dans votre navigateur : différente/); never(s);
  assert.equal(await first(b.page), 'no'); noLogs(b.logs); await b.ctx.close();
  const c = await open({ signed: true, x: { broken: 3 }, hash: '#/block/3' });
  await c.page.waitForSelector('.x-alert.bad');
  s = await all(c.page); assert.match(s, /Anomalie sur le bloc 3/); assert.ok(!/Vérifié|Recalculée dans votre navigateur : identique/.test(s), 'pas de coche sous une anomalie');
  await go(c.page, '#/blocks'); await c.page.waitForSelector('#feed tbody tr'); assert.equal(await c.page.locator('#feed .x-st.REJECTED').count(), 2, 'le bloc touché et le suivant');
  noLogs(c.logs); await c.ctx.close();
});

test('la preuve du propriétaire est recalculée dans son navigateur', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/tx/' + send.digest });
  await page.waitForSelector('#pane-o');
  const s = await text(page); assert.match(s, /Place dans le bloc : \d+ sur \d+/); assert.match(s, /Un visiteur qui ouvre ce lien ne voit ni le montant, ni les comptes, ni la référence/);
  await page.click('#tab-p'); assert.equal((await text(page, '.x-proof')).match(/Recalculée dans votre navigateur : identique\./g).length, 2);
  await page.click('.x-proof a >> nth=0'); await h1(page, 'Bloc #' + send.block);
  await page.goBack(); await h1(page, 'Détails de la transaction'); assert.equal(await page.locator('.x-proof').isVisible(), true, 'au retour, l’onglet ouvert est resté ouvert');
  noLogs(logs); await ctx.close();
});

test('menus, onglets, aide et raccourci : souris et clavier', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/tx/' + send.digest });
  const menu = page.locator('#drop1'), btn = page.locator('[aria-controls=drop1]');
  assert.equal(await menu.isVisible(), false); await btn.hover(); assert.equal(await menu.isVisible(), true, 'la souris ouvre le menu');
  assert.equal(await btn.evaluate(e => e.classList.contains('on')), true, 'la rubrique ouverte est marquée');
  await menu.locator('[data-page=blocks]').click(); await h1(page, 'Blocs'); await until(page, () => !document.querySelector('#drop1').offsetWidth);
  await page.mouse.move(4, 600); await btn.focus(); await page.keyboard.press('Enter'); assert.equal(await menu.isVisible(), true); assert.equal(await btn.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape'); assert.equal(await menu.isVisible(), false); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-controls')), 'drop1');
  await go(page, '#/tx/' + send.digest); await page.focus('#tab-o'); await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-p'); assert.equal(await page.locator('.x-proof').isVisible(), true); await page.keyboard.press('Home'); assert.equal(await page.locator('#pane-o').isVisible(), true);
  await page.click('[data-q="i.depth"], [data-q="i.pos"] >> nth=0'); assert.equal(await text(page, '.x-tip.on'), 'Son rang parmi les transactions du bloc.');
  await page.keyboard.press('Escape'); assert.equal(await page.locator('.x-tip.on').count(), 0);
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('/'); assert.equal(await page.evaluate(() => document.activeElement.closest('.x-top') && document.activeElement.name), 'q');
  await page.keyboard.type(send.reference); await page.keyboard.press('Enter'); await until(page, r => location.hash.startsWith('#/tx/') && document.querySelector('#view').innerText.includes(r), send.reference);
  await page.fill('.x-top input[name=q]', 'rien-du-tout'); await page.press('.x-top input[name=q]', 'Enter'); await until(page, () => /Rien ne correspond/.test(document.querySelector('#say').textContent));
  /* le même compte s'éclaire partout */
  await go(page, '#/transactions'); await page.waitForSelector('#feed tbody tr'); const who = page.locator('#feed a.x-who').first(), code = await who.getAttribute('data-who'); await who.hover();
  assert.equal(await page.locator('.x-who.hl').count(), await page.locator(`.x-who[data-who="${code}"]`).count()); assert.ok(await page.locator('.x-who.hl').count() > 1);
  noLogs(logs); await ctx.close();
});

test('connexion : mauvais mot de passe, double vérification, puis déconnexion de cet onglet seulement', async () => {
  const { page, ctx, logs } = await open({ x: { mfa: true }, hash: '#/account' });
  await page.fill('#login [name=email]', 'proprio@example.com'); await page.fill('#login [name=password]', 'wrong'); await page.click('#login button[type=submit]');
  await until(page, () => document.querySelector('#err').textContent); assert.match(await text(page, '#err'), /E-mail ou mot de passe incorrect/);
  assert.deepEqual(await page.evaluate(() => window.__calls.filter(c => c[0] === 'login_failed').map(c => c[1])), [{ p_site: 'tartaros', p_email: 'proprio@example.com', p_why: 'password' }], 'la sentinelle est prévenue d’un refus, une fois, avec son motif');
  await page.fill('#login [name=password]', 'bon-mot-de-passe'); await page.click('#login button[type=submit]'); await page.waitForSelector('#code');
  await page.fill('#code [name=code]', '000000'); await page.click('#code button[type=submit]'); await until(page, () => document.querySelector('#err')?.textContent);
  await go(page, '#/'); assert.match(await text(page), /Saisissez le code à 6 chiffres/); assert.equal(await page.locator('#feed, #last').count(), 0);
  await go(page, '#/transactions'); assert.match(await text(page), /^Code de vérification/); assert.equal(await page.locator('#feed').count(), 0, 'sans le code, rien de plus qu’un visiteur');
  await page.fill('#code [name=code]', '123456'); await page.click('#code button[type=submit]'); await page.waitForSelector('#feed tbody tr');
  await go(page, '#/account'); assert.match(await text(page), /Propriétaire du réseau DEM-OWNER1 proprio@example\.com/);
  await page.click('[data-act=signout]'); await page.waitForSelector('#login');
  assert.deepEqual(await page.evaluate(() => window.__signOut), { scope: 'local' }, 'la session de l’application n’est pas fermée');
  assert.equal(await text(page, '#facts'), '', 'la barre fine oublie aussi');
  await go(page, '#/transactions'); assert.match(await text(page), /^Connectez-vous pour voir cette page/);
  noLogs(logs); await ctx.close();
});

test('propriétaire, réglages : contrôle de la chaîne ; deux interrupteurs éteints, chacun avec sa confirmation', async () => {
  const { page, ctx, logs } = await open({ signed: true, hash: '#/account' });
  await page.click('[data-act=check]'); await until(page, () => /Chaîne intacte/.test(document.querySelector('#checked').textContent));
  assert.match(await text(page, '#checked'), new RegExp(`Blocs vérifiés : ${W.blocks.length}\\. Transactions vérifiées : ${W.entries.length}`));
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
  const all = page => page.locator('#view').evaluate(e => e.innerText.replace(/\s+/g, ' ') + ' ' + e.textContent.replace(/\s+/g, ' '));
  const a = await open({ open: true }); await a.page.waitForSelector('#feed li');
  let s = await all(a.page); assert.match(s, /Transactions \(14 jours\)/i); assert.ok(!PRIVATE.test(s), s); assert.equal(await a.page.locator('.x-lock').count(), 0);
  assert.equal(await a.page.locator('#feed .x-bl').count(), 6, 'le type et le bloc à la place des comptes');
  for (const h of ['#/transactions', '#/blocks', '#/block/3', '#/stats', '#/tx/' + send.digest]) { await go(a.page, h); s = await all(a.page); assert.ok(!PRIVATE.test(s), h + ' : ' + s.slice(0, 400)); }
  await go(a.page, '#/transactions'); await a.page.waitForSelector('#feed tbody tr'); assert.equal(await a.page.locator('[data-f]').count(), 0, 'pas de filtre que le serveur n’a pas pour lui'); assert.equal(await text(a.page, '#total'), 'Dernières transactions : 50');
  await go(a.page, '#/accounts'); assert.match(await text(a.page), /^Connectez-vous/); noLogs(a.logs); await a.ctx.close();
  const b = await open({ pays: true, hash: '#/tx/' + send.digest }); await b.page.waitForSelector('#pane-o');
  s = await all(b.page); assert.ok(s.includes('Valeur : ' + dollars(send.usd)), s); assert.ok(!/DEM-|TXN\d/.test(s), s);
  await go(b.page, '#/transactions'); assert.match(await text(b.page), /^Connectez-vous/, 'montrer les montants n’ouvre pas la liste');
  noLogs(b.logs); await b.ctx.close();
});

test('téléphone : menu, recherche, état visible, premier toucher = bulle, second = ouvrir ; arabe de droite à gauche ; langue et thème gardés', async () => {
  const { page, ctx, logs } = await open({ signed: true, width: 390, height: 844, touch: true, query: '?lang=ar' });
  await page.waitForSelector('#feed li'); assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  assert.equal(await page.locator('#nav').isVisible(), false);
  await page.tap('#burger'); await page.waitForSelector('#menu.open');
  assert.match(await text(page, '#nav'), /الرئيسية.*المعاملات.*الكتل/); assert.equal(await page.locator('#burger').getAttribute('aria-expanded'), 'true');
  await page.tap('#nav [data-page=transactions]'); await page.waitForSelector('#total'); assert.equal(await page.locator('#menu.open').count(), 0, 'le menu se referme');
  await page.tap('#burger'); await page.selectOption('.x-menu .x-lang', 'fr'); await until(page, () => document.documentElement.dir === 'ltr' && !document.querySelector('#view.busy'));
  assert.equal(await page.evaluate(() => localStorage.getItem('amvora-explorer-lang')), 'fr'); assert.deepEqual(await page.locator('.x-lang').evaluateAll(l => l.map(e => e.value)), ['fr', 'fr'], 'les deux choix de langue disent la même chose');
  await page.waitForSelector('#feed tbody tr');
  const row = page.locator('#feed tbody tr', { has: page.locator('.x-st.PENDING') }).first();
  assert.ok(await row.locator('.x-st').isVisible(), 'l’état se voit sur téléphone'); assert.match(flat(await row.innerText()), /\$/); assert.equal(await row.locator('.c-fr').evaluate(e => getComputedStyle(e, '::before').content), '"De"', 'chaque ligne dit de qui à qui');
  await page.tap('#burger'); await page.fill('.x-menu input[name=q]', String(W.blocks.at(-1).height)); await page.tap('.x-menu .x-find-i'); await h1(page, 'Bloc #' + W.blocks.at(-1).height); assert.equal(await page.locator('#menu.open').count(), 0);
  await go(page, '#/stats'); const p = await best(page, '#ops');
  await page.touchscreen.tap(p.x, p.y); await page.waitForSelector('.x-tip.on.pin a'); assert.match(await page.evaluate(() => location.hash), /^#\/stats/, 'le premier toucher ne quitte pas la page');
  await page.touchscreen.tap(p.x, p.y); await until(page, () => /^#\/transactions\?day=/.test(location.hash));
  const theme = await page.evaluate(() => document.documentElement.dataset.theme); await page.tap('.x-phone [data-act=theme]');
  const now = await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('amvora-explorer-theme')]); assert.notEqual(now[0], theme); assert.equal(now[1], now[0]);
  noLogs(logs); await ctx.close();
});

test('mise en page : rien ne dépasse, rien n’est coupé, à neuf largeurs (dont chaque point de bascule), trois langues et neuf écrans', async () => {
  const pages = ['#/', '#/transactions', '#/address/' + MEMBER, '#/tx/' + send.digest, '#/block/3', '#/block/3?tab=t', '#/blocks', '#/accounts', '#/stats'], jobs = [1440, 1101, 1001, 901, 900, 761, 390, 360, 320].flatMap(width => ['fr', 'en', 'ar'].map(lang => [width, lang]));
  await Promise.all([0, 1].map(async () => { while (jobs.length) {
    const [width, lang] = jobs.shift(), { page, ctx, logs } = await open({ signed: true, calm: true, width, height: 800, query: '?lang=' + lang });
    for (const h of pages) {
      await go(page, h);
      const m = await page.evaluate(() => {
        const input = document.querySelector('.x-hero input'), name = e => (e.className.baseVal ?? e.className) + ' ' + e.textContent.trim().slice(0, 30), line = s => { const l = [...document.querySelectorAll(s)].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()); return !l.length || Math.max(...l.map(r => r.top)) < Math.min(...l.map(r => r.bottom)); };
        return {
          row: line('.x-brand, .x-phone, .x-nav > *, .x-account') && line('.x-top .x-facts, .x-top .x-topfind, .x-top .x-lang, .x-top .x-ib'), input: input ? input.getBoundingClientRect().height : 99, hint: (() => { if (!input) return 0; const c = getComputedStyle(input), g = document.createElement('canvas').getContext('2d'); g.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; return Math.round(g.measureText(input.placeholder).width - (input.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight))); })(),
          alone: [...document.querySelectorAll('.x-tiles')].some(e => { const y = [...e.children].map(c => Math.round(c.getBoundingClientRect().top)), last = y.filter(v => v === y.at(-1)).length; return new Set(y).size > 1 && last === 1 && e.lastElementChild.getBoundingClientRect().width < e.getBoundingClientRect().width * .9; }), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, label: document.querySelector('#account').textContent.trim(),
          out: [...document.querySelectorAll('.x-top a, .x-top button, .x-top select, .x-head a, .x-head button, #view a, #view button, #view h1, #view h2, #view td, #view dd, #view p')].filter(e => { if (!e.offsetWidth || e.closest('.x-hash')) return false; const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map(name),
          cut: [...document.querySelectorAll('#view td, #view th, #view dt, #view dd:not(:has(.x-spark)), #view .x-usd, #view h1, #view h2, #view .x-v, #view .x-amt, #view .x-who bdi, #view .x-who span, #view .r-n span, #view button, .x-facts span')].filter(e => e.offsetWidth && !e.closest('.x-vh') && !(e.closest('thead') && e.closest('thead').offsetHeight <= 2) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(name)
        };
      });
      const at = [width, lang, h].join(' ');
      assert.ok(m.row, 'en-tête sur deux lignes : ' + at); assert.ok(m.input >= 44, 'champ écrasé : ' + at); assert.ok(m.hint <= 0, `aide de la recherche coupée de ${m.hint} px : ` + at); assert.ok(!m.alone, 'une tuile seule sur sa ligne : ' + at); assert.ok(m.over <= 1, 'défilement horizontal : ' + at);
      assert.deepEqual(m.out, [], 'hors de l’écran : ' + at); assert.deepEqual(m.cut, [], 'coupé : ' + at); assert.ok(m.label.length > 1, 'le bouton d’accès garde son nom : ' + at);
    }
    noLogs(logs); await ctx.close();
  } }));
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
  const see = async (h, act) => {
    if (h) await go(page, h); if (act) await page.click(act); await page.waitForTimeout(350);
    const r = await page.evaluate(audit), at = [h, act].filter(Boolean).join(' ');
    assert.deepEqual(r.low, [], 'contraste : ' + at); assert.deepEqual(r.nameless, [], 'commande sans nom : ' + at); assert.deepEqual(r.twice, [], 'identifiant en double : ' + at); assert.equal(r.h1, 1, 'un seul titre principal : ' + at);
  };
  for (const h of ['#/', '#/transactions', '#/tx/' + waiting.reference, '#/tx/' + 'a'.repeat(64), '#/block/3', '#/blocks', '#/accounts', '#/stats', '#/verify', '#/about', '#/account']) await see(h);
  /* un clic laisse la souris sur l'onglet choisi : il doit rester lisible */
  await see('#/tx/' + send.digest); await see('', '#tab-p'); await see('#/address/' + MEMBER); await see('', '#tab-h'); await see('', '#tab-n');
  await see('', '[data-act=switch], [aria-controls=drop1]');
  noLogs(logs); await ctx.close();
  const v = await open({ scheme, calm: true }); const r = await v.page.evaluate(audit); assert.deepEqual([r.low, r.nameless, r.twice, r.h1], [[], [], [], 1], 'accueil du visiteur'); await v.ctx.close();
});

test('mouvement réduit : tout est là tout de suite, rien ne bouge', async () => {
  const { page, ctx, logs } = await open({ signed: true, calm: true });
  await page.waitForSelector('#feed li');
  assert.equal((await page.locator('#numB .x-count').first().textContent()).replace(/\D/g, ''), String(W.txs.length));
  const idle = () => page.evaluate(() => document.getAnimations().filter(x => x.playState === 'running').length); assert.equal(await idle(), 0);
  await go(page, '#/stats'); assert.equal(await page.locator('#net .run').count(), 0); assert.equal(await idle(), 0);
  noLogs(logs); await ctx.close();
});

test('serveur muet : l’écran le dit et propose de réessayer', async () => {
  const { page, ctx } = await open({ x: { offline: true } });
  assert.match(await text(page), /^Le serveur ne répond pas.*Réessayer/);
  await page.evaluate(() => { window.__X.offline = false; });
  await page.click('[data-act=retry]'); await page.waitForSelector('.x-hero .x-find'); await ctx.close();
});

test('le service worker de l’application laisse ce site au réseau ; anciens liens redirigés ; aucun emoji, rien d’extérieur, trois langues complètes, aucun texte perdu', async () => {
  const rule = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/if \(\/(\^.*?)\/\.test\(url\.pathname\)\) return;\s*\/\* Tartaros/);
  assert.ok(rule, 'règle du service worker');
  for (const p of ['/tartaros', '/tartaros/', '/tartaros/app.js', '/explorer/']) assert.match(p, new RegExp(rule[1]));
  for (const p of ['/', '/index.html', '/tartarosx']) assert.doesNotMatch(p, new RegExp(rule[1]));
  const red = fs.readFileSync(path.join(ROOT, '_redirects'), 'utf8');
  assert.match(red, /^\/explorer \/tartaros\/ 307$/m); assert.match(red, /^\/explorer\/\* \/tartaros\/:splat 307$/m);
  const src = {};
  for (const f of ['app.js', 'draw.js', 'text.js', 'index.html', 'site.css', 'hero.svg']) {
    const s = src[f] = fs.readFileSync(path.join(ROOT, 'tartaros', f), 'utf8');
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), 'emoji dans ' + f); assert.ok(!/<script[^>]+src="https?:|@import|url\(["']?https?:/.test(s), 'ressource extérieure dans ' + f);
    assert.ok(!/bsc|binance (smart )?chain|etherscan/i.test(s.replace(/data-api\.binance\.vision/g, '')), 'le nom d’une autre marque ou d’une autre chaîne dans ' + f);
  }
  globalThis.window = {}; require(path.join(ROOT, 'tartaros/text.js'));
  const T = globalThis.window.TARTAROS_TEXT, vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [k, v] of Object.entries(T)) assert.ok(v.length === 3 && v.every(Boolean) && new Set(v.map(vars)).size === 1, 'texte dans les trois langues, mêmes variables : ' + k);
  /* chaque texte demandé existe, chaque texte écrit sert (les familles st., ty., f., i., how. … sont construites à la volée) */
  const code = src['app.js'] + src['index.html'], cited = new Set([...code.matchAll(/['"`]([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*)['"`]/g)].map(m => m[1])), asked = [...code.matchAll(/\bt\('([^']+)'[,)]/g), ...code.matchAll(/data-t="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(asked.filter(k => !T[k]), [], 'texte demandé mais absent');
  assert.deepEqual(Object.keys(T).filter(k => !cited.has(k) && !/^(st|ty|f|who|how|about|k|home|lock|pub|amt)\.|^(count|found)\.1$/.test(k)), [], 'texte écrit mais jamais affiché');
});

test('lien de portefeuille : on choisit, on masque, un visiteur voit le solde et les retraits, jamais un nom ni une référence', async () => {
  const { page, ctx, logs } = await open({ signed: true, as: 'member', hash: '#/account' });
  await page.waitForSelector('#wl');
  assert.equal(await page.locator('#wl input').count(), 0, 'aucun choix'); await page.click('#wl button[type=submit]');
  await page.waitForSelector('.x-wlink');
  const href = await page.getAttribute('.x-wlink > a', 'href'); assert.match(href, /^#\/w\/[0-9a-f]{16}$/);
  assert.match(await page.textContent('.x-wlink > a'), /:\d+\/w\/[0-9a-f]{16}$/);
  if (process.env.WL) { await page.setViewportSize({ width: 390, height: 844 }); await page.locator('#wlc').scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.WL + '/creer.png' }); }
  await page.evaluate(() => { window.__shared = null; navigator.share = async d => { window.__shared = d; }; });
  await page.click('.x-wlink [data-act=share]'); await until(page, () => window.__shared);
  const shared = await page.evaluate(() => window.__shared);
  assert.match(shared.url, /:\d+\/w\/[0-9a-f]{16}$/); assert.equal(shared.title, 'Portefeuille · Amvora');
  const hide = page.locator('[data-act=wlhide]').first(), id = await hide.getAttribute('data-v');
  await hide.click(); await page.waitForSelector(`[data-act=wlhide][data-v="${id}"][aria-pressed=true]`);
  await page.evaluate(() => { sessionStorage.removeItem('mock-session'); });
  await go(page, href); await page.waitForSelector('#wallet');
  const s = await text(page);
  assert.match(s, /Solde/i); assert.match(s, /Retraits/i);
  assert.ok(!/TXN\d/.test(s) && !s.includes(OWNER) && !s.includes(MEMBER) && s.includes('###'), s);
  assert.equal(await page.locator('#wallet .x-card h2', { hasText: 'Transactions' }).count(), 1); assert.match(s, /\$/, 'la valeur du portefeuille');
  if (process.env.WL) { await page.waitForTimeout(2000); await page.screenshot({ path: process.env.WL + '/visiteur.png' }); }
  await go(page, '#/w/' + 'f'.repeat(32)); await h1(page, 'Ce lien ne montre rien');
  noLogs(logs); await ctx.close();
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
  await shot('accueil', { signed: true, height: 1100 }); await shot('transaction', { signed: true, hash: '#/tx/' + send.digest, height: 1000 });
  await shot('statistiques', { signed: true, hash: '#/stats', scheme: 'dark' }, true);
  await shot('telephone', { signed: true, width: 390, height: 844, touch: true, scheme: 'dark' }); await shot('visiteur', { width: 390, height: 844, touch: true });
}

await browser.close(); srv.close();
console.log(failed ? failed + ' échec(s)' : 'tout passe');
process.exit(failed ? 1 : 0);
