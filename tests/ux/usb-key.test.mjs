/* 20.1.1.83 — clé USB : les 24 mots, la clé privée et le mot de passe restent sur l'appareil ; le serveur ne reçoit que la clé publique
   et des demandes signées. Créer (propriétaire), relire le fichier depuis la clé, charger, envoyer, restaurer. La fonction Edge
   (verify.ts) accepte exactement ce que l'application signe. */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, createHmac, createPrivateKey, createPublicKey, pbkdf2Sync } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { serve, launch, openApp } from './harness.mjs';
import { parseRequest, message, fresh, verifySignature } from '../../supabase/functions/usb-key/verify.ts';

const { srv, url } = await serve(); const b = await launch('--window-size=500,1100');
const tmp = await mkdtemp(join(tmpdir(), 'usb-'));
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const go = async (p, id, w = 700) => { await p.evaluate(i => R.go(i, { force: true }), id); await wait(w); };
const tap = async (p, sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await wait(250); await p.locator(sel).first().click(); };
const pin = async p => { await p.waitForSelector('.ps #ps-dots', { timeout: 8000 }); await wait(300); for (const k of '482913') await p.keyboard.press(k); };
const calls = (p, n) => p.evaluate(x => (window.__rpcLog || []).filter(c => c.name === x), n);
const text = (p, sel) => p.locator(sel).first().innerText();
const slide = async (p, sel) => { await p.locator(sel).scrollIntoViewIfNeeded(); await wait(200); const t = await p.locator(sel + ' .sc-thumb').boundingBox(), w = await p.locator(sel).boundingBox(); const rtl = await p.evaluate(() => document.documentElement.dir === 'rtl');
  const x0 = t.x + t.width / 2, y = t.y + t.height / 2, x1 = rtl ? w.x + 12 : w.x + w.width - 12; await p.mouse.move(x0, y); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(x0 + (x1 - x0) * i / 10, y); await p.mouse.up(); };
const words24 = readFile(new URL('../../js/data/bip39-english.js', import.meta.url), 'utf8').then(s => new Function(s + '; return BIP39_EN;')());
/* calcul indépendant (Node) : BIP39 -> SLIP-0010 (clé maître) -> clé publique Ed25519 */
const nodePub = words => {
  const seed = pbkdf2Sync(words.join(' '), 'mnemonic', 2048, 64, 'sha512'), sk = createHmac('sha512', 'ed25519 seed').update(seed).digest().subarray(0, 32);
  const priv = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), sk]), format: 'der', type: 'pkcs8' });
  return createPublicKey(priv).export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
};
const UID = '00000000-0000-4000-8000-000000000001';

const { page, logs } = await openApp(b, url, { admin: true, lang: 'fr', theme: 'light', width: 390 });
page.setDefaultTimeout(9000);
let words = [], file = '', pub = '';

await ok('entrées : la ligne du menu et la carte du réseau ouvrent « Clé USB »', async () => {
  await go(page, 'account'); await tap(page, '#account [data-nav="usb"]'); await wait(700); assert.equal(await page.evaluate(() => R.current()), 'usb');
  await go(page, 'amvora-net', 900); await tap(page, '#amvora-net .an-key'); await wait(700); assert.equal(await page.evaluate(() => R.current()), 'usb');
  assert.match(await text(page, '#usb'), /Sans le serveur Amvora, la clé seule ne déplace rien/); assert.ok(await page.locator('#usb [data-uk="new"]').isVisible());
});

await ok('créer : mots de passe différents refusés, puis 24 mots BIP39 à somme de contrôle juste', async () => {
  await tap(page, '#usb [data-uk="new"]'); await wait(700);
  await page.fill('#ukn-label', 'Coffre'); await page.fill('#ukn-pw', 'motdepasse1'); await page.fill('#ukn-pw2', 'autre-mot-de-passe'); await tap(page, '#usb-new [data-uk="make"]'); await wait(400);
  assert.match(await text(page, '#ukn-e'), /différents/); await wait(1200);
  await page.fill('#ukn-pw2', 'motdepasse1'); await tap(page, '#usb-new [data-uk="make"]'); await page.waitForSelector('.uk-words li');
  words = await page.locator('.uk-words li span').allTextContents();
  const list = await words24; assert.equal(words.length, 24); assert.equal(list.length, 2048);
  const bits = words.map(w => list.indexOf(w).toString(2).padStart(11, '0')).join(''), ent = Buffer.from(bits.slice(0, 256).match(/.{8}/g).map(x => parseInt(x, 2)));
  assert.equal(createHash('sha256').update(ent).digest()[0].toString(2).padStart(8, '0'), bits.slice(256));
  assert.equal(await page.evaluate(() => document.querySelector('.uk-words').getBoundingClientRect().right <= innerWidth), true);
});

await ok('vérification : un mauvais mot est refusé ; « retour » recule d’une étape', async () => {
  await tap(page, '#usb-new [data-uk="noted"]'); await wait(600);
  const ids = await page.locator('[data-uk-w]').evaluateAll(a => a.map(x => Number(x.getAttribute('data-uk-w')))); assert.equal(ids.length, 3);
  await tap(page, '#usb-new [data-action="back"]'); await wait(500); assert.equal(await page.locator('.uk-words li').count(), 24);
  await tap(page, '#usb-new [data-uk="noted"]'); await wait(600);
  const ask = await page.locator('[data-uk-w]').evaluateAll(a => a.map(x => Number(x.getAttribute('data-uk-w'))));
  for (const i of ask) await page.fill('#ukn-w' + i, words[i]); await page.fill('#ukn-w' + ask[0], words[ask[0]] === 'zoo' ? 'abandon' : 'zoo');
  await tap(page, '#usb-new [data-uk="check"]'); await wait(300); assert.match(await text(page, '#ukn-e'), /pas le bon mot/); await wait(1200);
  await page.fill('#ukn-w' + ask[0], words[ask[0]]); await tap(page, '#usb-new [data-uk="check"]'); await page.waitForSelector('#usb-new [data-uk="register"]');
});

await ok('enregistrer : le code est demandé, le serveur ne reçoit que la clé publique (la même qu’un calcul indépendant)', async () => {
  await tap(page, '#usb-new [data-uk="register"]'); await pin(page); await page.waitForSelector('#usb-new [data-uk="download"]', { timeout: 20000 });
  const c = await calls(page, 'usb_key_create'); assert.equal(c.length, 1); assert.equal(c[0].args.p_pin_grant, 'grant-1'); assert.equal(c[0].args.p_label, 'Coffre');
  pub = c[0].args.p_public_key; assert.equal(pub, nodePub(words));
  const sent = await page.evaluate(() => JSON.stringify(window.__rpcLog) + JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
  assert.ok(!sent.includes(words.slice(0, 3).join(' ')) && !sent.includes('motdepasse1'), 'les mots ou le mot de passe ont quitté la mémoire');
});

await ok('le fichier de la clé : mots chiffrés (jamais en clair), aucune adresse extérieure', async () => {
  const [d] = await Promise.all([page.waitForEvent('download'), tap(page, '#usb-new [data-uk="download"]')]);
  assert.match(d.suggestedFilename(), /^amvora-cle-coffre-\d{4}-\d{2}-\d{2}\.html$/); file = join(tmp, d.suggestedFilename()); await d.saveAs(file);
  const s = await readFile(file, 'utf8'); assert.match(s, /id="amvora-key"/); assert.match(s, /Content-Security-Policy/); assert.ok(!s.includes(words.slice(0, 2).join(' '))); assert.ok(!/https?:\/\//.test(s));
  const data = JSON.parse(s.match(/id="amvora-key">([\s\S]*?)<\/script>/)[1]); assert.equal(data.pub, pub); assert.equal(data.kdf.iterations, 600000); assert.ok(!('words' in data));
});

await ok('hors ligne : la page du fichier refuse un mauvais mot de passe et montre les 24 mots avec le bon', async () => {
  const c = await b.newContext({ offline: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(pathToFileURL(file).href); await p.fill('#p', 'mauvais-mot-de-passe'); await p.click('button'); await p.waitForFunction(() => document.getElementById('x').textContent, null, { timeout: 30000 });
  assert.equal(await text(p, '#x'), 'Mot de passe incorrect.'); await p.fill('#p', 'motdepasse1'); await p.click('button'); await p.waitForSelector('#w li', { timeout: 30000 });
  assert.deepEqual(await p.locator('#w li').allTextContents(), words); assert.deepEqual(errs, []); await c.close();
});

await ok('relire : mauvais mot de passe refusé ; puis la clé signe et le serveur la marque prête', async () => {
  await page.setInputFiles('#ukn-file', file); await page.fill('#ukn-vpw', 'mauvais-mot-de-passe'); await tap(page, '#usb-new [data-uk="verify"]');
  await page.waitForFunction(() => /incorrect/.test(document.getElementById('ukn-e').textContent), null, { timeout: 30000 }); await wait(1200);
  await page.fill('#ukn-vpw', 'motdepasse1'); await tap(page, '#usb-new [data-uk="verify"]'); await page.waitForSelector('#usb-new [data-uk="loadNew"]', { timeout: 30000 });
  const r = await page.evaluate(() => window.__usbLog.at(-1)); assert.equal(r.op, 'info');
  const q = parseRequest(r); assert.ok(q, 'la fonction Edge refuse la demande'); assert.ok(fresh(q.exp, Math.floor(Date.now() / 1000)));
  assert.equal(await verifySignature(pub, message(q, UID), q.signature), true); assert.equal(await verifySignature(pub, message(q, 'autre-compte'), q.signature), false);
});

await ok('charger : trop refusé ; « 100,50 » USDT avec le code ; la clé les garde et l’activité le dit', async () => {
  await tap(page, '#usb-new [data-uk="loadNew"]'); await page.waitForSelector('#ukl-amt'); await tap(page, '#usb-load [data-uk-asset="USDT"]'); await wait(500);
  await page.fill('#ukl-amt', '9999'); await tap(page, '#usb-load [data-uk="load"]'); await wait(300); assert.match(await text(page, '#ukl-e'), /dépasse/); assert.equal((await calls(page, 'usb_key_load')).length, 0); await wait(1200);
  await page.fill('#ukl-amt', '100,50'); await tap(page, '#usb-load [data-uk="load"]'); await pin(page); await page.waitForSelector('#usb-load .uk-done', { timeout: 8000 });
  assert.match(await text(page, '#usb-load .uk-done'), /100\.5 USDT/);
  const c = (await calls(page, 'usb_key_load'))[0].args; assert.equal(c.p_amount, '100.5'); assert.equal(c.p_asset, 'USDT'); assert.ok(c.p_idempotency_key); assert.equal(c.p_pin_grant, 'grant-1');
  await tap(page, '#usb-load [data-uk="hub"]'); await wait(900); assert.match(await text(page, '#usb .uk-key'), /Coffre[\s\S]*Prête[\s\S]*100\.5 USDT/);
});

await ok('activité, détail et reçu : « Chargement clé USB », le nom de la clé, rien d’inventé', async () => {
  await go(page, 'history', 900); assert.match(await text(page, '#history'), /Coffre|Chargement clé USB/);
  await page.evaluate(() => TxDetail.open('usb-tx-1')); await wait(800); const td = await text(page, '#tx-detail'); assert.match(td, /Coffre/); assert.match(td, /Chargement clé USB/);
  await page.evaluate(() => openTxReceipt('usb-tx-1')); await wait(2500);
  const rc = await page.evaluate(() => { const h = [...document.querySelectorAll('#receipt *')].find(e => e.shadowRoot); return h ? h.shadowRoot.textContent : document.querySelector('#receipt').innerText; });
  assert.match(rc, /Clé USB · Coffre/); assert.match(rc, /100[.,]5/);
});

await ok('ouvrir avec le fichier : soldes et historique ; destinataire masqué ; envoyer 40 USDT en glissant', async () => {
  await go(page, 'usb', 900); await tap(page, '#usb [data-uk-open]'); await page.waitForSelector('#uku-file');
  await page.setInputFiles('#uku-file', file); await page.fill('#uku-pass', 'motdepasse1'); await tap(page, '#usb-use [data-uk="open"]'); await page.waitForSelector('#usb-use [data-uk="send"]', { timeout: 30000 });
  assert.match(await text(page, '#usb-use'), /100\.5 USDT[\s\S]*Historique[\s\S]*Chargement/);
  await tap(page, '#usb-use [data-uk="send"]'); await page.waitForSelector('#uku-to'); await page.fill('#uku-to', 'frd-zz1122'); await page.waitForSelector('#uku-who .si-who');
  const masked = await page.evaluate(() => maskName('Salim Al Harthy')); assert.notEqual(masked, 'Salim Al Harthy'); assert.ok((await text(page, '#uku-who')).includes(masked));
  await page.fill('#uku-amt', '40'); await tap(page, '#usb-use [data-uk="next"]'); await page.waitForSelector('#uku-slide');
  const review = await text(page, '#usb-use'); assert.match(review, /40 USDT/); assert.ok(review.includes(masked)); assert.match(review, /FRD-ZZ1122/);
  await slide(page, '#uku-slide'); await page.waitForSelector('#usb-use .uk-done', { timeout: 15000 });
  assert.match(await text(page, '#usb-use .uk-done'), /Envoyé depuis la clé[\s\S]*40 USDT/);
  const r = await page.evaluate(() => window.__usbLog.at(-1)); assert.equal(r.op, 'spend'); assert.equal(r.to, 'YOR-ZZ1122'); assert.equal(r.amount, '40');
  const q = parseRequest(r); assert.ok(q); assert.equal(await verifySignature(pub, message(q, UID), q.signature), true);
  await tap(page, '#usb-use [data-uk="back-home"]'); await wait(900); assert.match(await text(page, '#usb-use'), /60\.5 USDT/);
});

await ok('restaurer le reste sur mon compte : tout le solde proposé, la clé est vide, le solde remonte', async () => {
  const before = await page.evaluate(() => (Runtime.wallets.find(w => w.asset === 'USDT') || {}).availableBalance);
  await tap(page, '#usb-use [data-uk="restore"]'); await page.waitForSelector('#uku-amt'); assert.equal(await page.inputValue('#uku-amt'), '60.5');
  await tap(page, '#usb-use [data-uk="next"]'); await page.waitForSelector('#uku-slide'); await slide(page, '#uku-slide'); await page.waitForSelector('#usb-use .uk-done', { timeout: 15000 });
  assert.match(await text(page, '#usb-use .uk-done'), /Restauré sur votre compte[\s\S]*60\.5 USDT/); await wait(900);
  assert.equal(await page.evaluate(() => (Runtime.wallets.find(w => w.asset === 'USDT') || {}).availableBalance), before + 60.5);
  await tap(page, '#usb-use [data-uk="back-home"]'); await wait(900); assert.match(await text(page, '#usb-use'), /Vide/);
  await go(page, 'history', 900); const h = await text(page, '#history'); assert.match(h, /Restauration clé USB|Coffre/); assert.match(h, /Envoi depuis la clé USB|SAL/);
});

await ok('quitter l’écran oublie la clé : il faut la rouvrir', async () => {
  await go(page, 'home'); await go(page, 'usb-use'); assert.ok(await page.locator('#uku-file').count(), 'la clé est restée ouverte');
});

await ok('les 24 mots ouvrent aussi la clé ; des mots faux sont refusés', async () => {
  await tap(page, '#usb-use [data-uk="mode"]'); await page.waitForSelector('#uku-words'); await page.fill('#uku-words', words.slice(0, 23).join(' ')); await tap(page, '#usb-use [data-uk="open"]'); await wait(300);
  assert.match(await text(page, '#uku-e'), /24 mots/); await wait(1200);
  await page.fill('#uku-words', words.map((w, i) => (i + 1) + '. ' + w.toUpperCase()).join('\n')); await tap(page, '#usb-use [data-uk="open"]'); await page.waitForSelector('#usb-use [data-uk="close"]', { timeout: 15000 });
  await tap(page, '#usb-use [data-uk="close"]'); await wait(700); assert.equal(await page.evaluate(() => R.current()), 'usb');
});

await ok('aucune erreur dans la page, aucun identifiant en double entre les écrans de la clé', async () => {
  assert.deepEqual(logs.filter(l => !/Failed to load resource/.test(l)), []);
  assert.deepEqual(await page.evaluate(() => { const a = [...document.querySelectorAll('[id^="uk"]')].map(x => x.id); return a.filter((x, i) => a.indexOf(x) !== i); }), []);
});
await page.context().close();

/* coupure réseau après une dépense : la même demande signée est rejouée, un seul débit */
await ok('réponse perdue : rejouer la même demande ne débite qu’une fois', async () => {
  const { page: p, ctx } = await openApp(b, url, { admin: true, lang: 'fr', theme: 'light', width: 390, fx: { usbDrop: true } }); p.setDefaultTimeout(9000);
  const seeded = await p.evaluate(async () => { const w = await UsbKeys.newWords(), k = await UsbKeys.keyFromWords(w); window.__usb.keys.push({ id: 'usb-s', label: 'Secours', public_key: k.pub, status: 'ACTIVE', proven: true, bal: { USDT: 30 }, ops: [], last_nonce: 0, created_at: new Date().toISOString() }); return w.join(' '); });
  await go(p, 'usb-use'); await tap(p, '#usb-use [data-uk="mode"]'); await p.fill('#uku-words', seeded); await tap(p, '#usb-use [data-uk="open"]'); await p.waitForSelector('#usb-use [data-uk="restore"]', { timeout: 15000 });
  await tap(p, '#usb-use [data-uk="restore"]'); await p.waitForSelector('#uku-amt'); await p.fill('#uku-amt', '10'); await tap(p, '#usb-use [data-uk="next"]'); await p.waitForSelector('#uku-slide');
  await slide(p, '#uku-slide'); await p.waitForFunction(() => /Pas de réponse/.test(document.getElementById('uku-e').textContent), null, { timeout: 15000 }); await wait(900);
  await slide(p, '#uku-slide'); await p.waitForSelector('#usb-use .uk-done', { timeout: 15000 });
  const [log, left] = await p.evaluate(() => [window.__usbLog.filter(x => x.op === 'restore'), window.__usb.keys[0].bal.USDT]);
  assert.equal(log.length, 2); assert.equal(log[0].signature, log[1].signature); assert.equal(left, 20); await ctx.close();
});

/* « mettre ça aussi dans d'autres plateformes » : la clé rend les fonds au compte, puis le retrait vers une adresse externe s'ouvre */
await ok('retirer vers une autre plateforme : la clé rend les fonds, puis le retrait externe s’ouvre sur la même crypto', async () => {
  const { page: p, ctx, logs } = await openApp(b, url, { admin: true, lang: 'fr', theme: 'light', width: 390 }); p.setDefaultTimeout(9000);
  const words = await p.evaluate(async () => { const w = await UsbKeys.newWords(), k = await UsbKeys.keyFromWords(w); window.__usb.keys.push({ id: 'usb-s', label: 'Secours', public_key: k.pub, status: 'ACTIVE', proven: true, bal: { USDT: 30 }, ops: [], last_nonce: 0, created_at: new Date().toISOString() }); return w.join(' '); });
  await go(p, 'usb-use'); await tap(p, '#usb-use [data-uk="mode"]'); await p.fill('#uku-words', words); await tap(p, '#usb-use [data-uk="open"]'); await p.waitForSelector('#usb-use [data-uk="out"]', { timeout: 15000 });
  await tap(p, '#usb-use [data-uk="out"]'); await p.waitForSelector('#uku-amt'); await p.fill('#uku-amt', '10'); await tap(p, '#usb-use [data-uk="next"]'); await p.waitForSelector('#uku-slide');
  await slide(p, '#uku-slide'); await p.waitForFunction(() => R.current() === 'withdraw-crypto', null, { timeout: 20000 }); await wait(700);
  assert.match(await text(p, '#withdraw-crypto [data-wd-asset].on'), /USDT/);
  assert.equal(await p.evaluate(() => window.__usbLog.filter(x => x.op === 'restore').length), 1);
  assert.equal((await calls(p, 'crypto_withdraw_request')).length, 0, 'rien ne part sans que la personne donne l’adresse et son code');
  assert.deepEqual(logs.filter(l => !/Failed to load resource/.test(l)), []); await ctx.close();
});

/* une réponse perdue ne doit jamais mener à un second débit, quel que soit le détour */
async function lostRestore(fx){
  const { page: p, ctx } = await openApp(b, url, { admin: true, lang: 'fr', theme: 'light', width: 390, fx }); p.setDefaultTimeout(9000);
  const words = await p.evaluate(async () => { const w = await UsbKeys.newWords(), k = await UsbKeys.keyFromWords(w); window.__usb.keys.push({ id: 'usb-s', label: 'Secours', public_key: k.pub, status: 'ACTIVE', proven: true, bal: { USDT: 30 }, ops: [], last_nonce: 0, created_at: new Date().toISOString() }); return w.join(' '); });
  await go(p, 'usb-use'); await tap(p, '#usb-use [data-uk="mode"]'); await p.fill('#uku-words', words); await tap(p, '#usb-use [data-uk="open"]'); await p.waitForSelector('#usb-use [data-uk="restore"]', { timeout: 15000 });
  await tap(p, '#usb-use [data-uk="restore"]'); await p.waitForSelector('#uku-amt'); await p.fill('#uku-amt', '10'); await tap(p, '#usb-use [data-uk="next"]'); await p.waitForSelector('#uku-slide');
  await slide(p, '#uku-slide'); await p.waitForFunction(() => /Pas de réponse/.test(document.getElementById('uku-e').textContent), null, { timeout: 15000 }); await wait(900);
  return { p, ctx };
}
const again = async p => { await tap(p, '#usb-use [data-action="back"]'); await p.waitForSelector('#usb-use [data-uk="next"]'); await wait(600); await tap(p, '#usb-use [data-uk="next"]'); await p.waitForSelector('#uku-slide'); await wait(600); await slide(p, '#uku-slide'); };
const state = p => p.evaluate(() => ({ log: window.__usbLog.filter(x => x.op === 'restore'), left: window.__usb.keys[0].bal.USDT }));

await ok('réponse perdue puis retour au formulaire : la clé est relue, pas de seconde restauration', async () => {
  const { p, ctx } = await lostRestore({ usbDrop: true });
  await again(p); await p.waitForSelector('#usb-use [data-uk="restore"]', { timeout: 15000 });
  assert.match(await p.evaluate(() => document.body.innerText), /La clé a changé depuis votre demande précédente/);
  const s = await state(p); assert.equal(s.log.length, 1, 'une seconde demande est partie'); assert.equal(s.left, 20); await ctx.close();
});

await ok('réponse perdue, demande expirée sur le même écran : la clé est relue, pas de seconde restauration', async () => {
  const { p, ctx } = await lostRestore({ usbDrop: true });
  await p.evaluate(() => { UsbScreens.state.u.req.exp = 0; });
  await slide(p, '#uku-slide'); await p.waitForSelector('#usb-use [data-uk="restore"]', { timeout: 15000 });
  const s = await state(p); assert.equal(s.log.length, 1); assert.equal(s.left, 20); await ctx.close();
});

await ok('demande jamais arrivée : le nouvel essai reprend le même numéro et débite une seule fois', async () => {
  const { p, ctx } = await lostRestore({ usbLost: true });
  await again(p); await p.waitForSelector('#usb-use .uk-done', { timeout: 15000 });
  const s = await state(p); assert.equal(s.log.length, 2); assert.equal(s.log[0].nonce, s.log[1].nonce); assert.equal(s.left, 20); await ctx.close();
});

/* un membre : pas de « Créer », mais il peut utiliser une clé qu'il détient ; arabe de droite à gauche, sombre */
await ok('membre (arabe, sombre) : pas de création, « utiliser une clé » seulement ; montants de gauche à droite', async () => {
  const { page: p, ctx, logs: l } = await openApp(b, url, { lang: 'ar', theme: 'dark', width: 360 }); p.setDefaultTimeout(9000);
  await go(p, 'usb', 900); assert.equal(await p.locator('#usb [data-uk="new"]').count(), 0); assert.equal(await p.locator('#usb .uk-key').count(), 0); assert.equal(await p.locator('#usb [data-uk="use"]').count(), 1);
  assert.equal(await p.evaluate(() => document.documentElement.dir), 'rtl'); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await go(p, 'usb-new'); assert.equal(await p.evaluate(() => R.current()), 'usb');
  assert.deepEqual(l.filter(x => !/Failed to load resource/.test(x)), []); await ctx.close();
});

await rm(tmp, { recursive: true, force: true });
await b.close(); srv.close();
console.log(bad ? '\n' + bad + ' essai(s) en échec' : '\nclé USB : tout passe'); process.exit(bad ? 1 : 0);
