/* 20.1.1.79 — réseau Amvora (registre privé du propriétaire) et « Mes règles ».
   Le réseau : hauteur du serveur, jamais en arrière ; un membre ne voit ni les nombres ni les opérations des autres ; rien d'inventé sans réponse.
   L'envoi entre membres : une crypto = un solde, réseau « Amvora », bloc du sceau. Les règles : le propriétaire seul, un code, seulement ce qui change. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch('--window-size=500,1100');
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const go = async (p, id, w = 700) => { await p.evaluate(i => R.go(i, { force: true }), id); await wait(w); };
const pin = async p => { await p.waitForSelector('.ps #ps-dots', { timeout: 8000 }); await wait(300); for (const k of '482913') await p.keyboard.press(k); };
const calls = (p, n) => p.evaluate(x => (window.__rpcLog || []).filter(c => c.name === x), n);
const closeAll = async p => { await p.evaluate(() => { while (R.overlay.isOpen()) R.overlay.close(); }); await wait(450); };
const base = { theme: 'light', width: 390, height: 844, lang: 'fr' };

const member = async () => {
  const { ctx, page, logs } = await openApp(b, url, { ...base, start: 'crypto' }); page.setDefaultTimeout(8000); await page.waitForSelector('#crypto [data-an-h]');
  await ok('accueil crypto : la carte du réseau, avec la hauteur du serveur et cinq blocs', async () => { assert.equal(await page.innerText('#crypto [data-an-h]'), '29'); assert.equal(await page.locator('#crypto .an-b').count(), 5); assert.match(await page.innerText('#crypto [data-an-age]'), /il y a 7 min/); });
  await ok('la carte ouvre le réseau ; un membre ne voit ni les nombres, ni la vérification, ni les règles', async () => {
    await page.locator('#crypto [data-an-card]').click(); await page.waitForSelector('#amvora-net .an-sc'); await wait(500); const x = await page.innerText('#amvora-net'); assert.doesNotMatch(x, /op\.|Vérifier|Mes règles|Opérations/); assert.match(x, /Registre privé/); assert.equal(await page.locator('#amvora-net [data-an="verify"]').count(), 0); });
  await ok('« Mes opérations » : les miennes, avec leur bloc', async () => { const l = await page.locator('#an-mine .an-op').allInnerTexts(); assert.ok(l.length > 1, String(l.length)); assert.ok(l.every(x => /Bloc \d+/.test(x)), l[0]); });
  await ok('un bloc ouvert : empreinte de 64 caractères et bloc précédent, sans les opérations des autres', async () => {
    await page.locator('#an-hero [data-an-block="29"]').click(); await page.waitForSelector('#an-sheet .an-fp'); const f = (await page.locator('#an-sheet [data-an-copy]').getAttribute('data-an-copy')); assert.match(f, /^[0-9a-f]{64}$/); assert.equal(await page.locator('#an-sheet .an-it').count(), 0);
    await page.locator('#an-sheet [data-an-block="28"]').click(); await page.waitForFunction(() => /28/.test(document.querySelector('#an-sheet h2').textContent)); await closeAll(page); });
  await ok('un bloc de plus : la hauteur avance ; une réponse en retard ne la fait pas reculer', async () => {
    await page.evaluate(() => __net.push()); await page.evaluate(() => { AmvoraNet.state.busy = false; }); await page.waitForFunction(() => document.querySelector('#amvora-net [data-an-h]').textContent === '30', null, { timeout: 24000 });
    await page.evaluate(async () => { const o = sb.rpc; sb.rpc = (n, a) => n === 'amvora_chain' ? Promise.resolve({ data: { height: 12, hash: 'x', at: Date.now(), now: Date.now() }, error: null }) : o.call(sb, n, a); }); await wait(20500); assert.equal(await page.innerText('#amvora-net [data-an-h]'), '30'); });
  await ok('hors de l’écran, plus aucune lecture', async () => { await go(page, 'markets', 400); const n = (await calls(page, 'amvora_chain')).length; await wait(2500); assert.equal((await calls(page, 'amvora_chain')).length, n); });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs.filter(l => /PAGEERROR|CSP/.test(l)), []));
  await ctx.close();
};
const send = async () => {
  const { ctx, page, logs } = await openApp(b, url, { ...base, lang: 'ar', theme: 'dark', fx: { twoNets: true } }); page.setDefaultTimeout(9000);
  await ok('envoi : une crypto = un seul solde, quels que soient ses réseaux', async () => { await page.evaluate(() => OMXSend.start()); await page.waitForSelector('[data-si-src]'); assert.equal(await page.locator('[data-si-src="USDT"]').count(), 1); await page.fill('#si-to', 'ZZ1122'); await wait(900); await page.click('[data-si-src="USDT"]'); await wait(700); await page.click('[data-si="max"]'); assert.equal(await page.inputValue('#si-amt'), '290'); });
  await ok('la vérification dit « Amvora » et un identifiant en chiffres latins', async () => { await page.fill('#si-amt', '270'); await page.click('#si-next'); await page.waitForSelector('#si-go'); await wait(700); const x = await page.innerText('#send-internal-review .wd-sum'); assert.match(x, /شبكة Amvora/); assert.doesNotMatch(x, /TRON|TRC|Ethereum/); assert.match(await page.$eval('#send-internal-review [data-latin]', e => getComputedStyle(e).fontFamily), /^(?!.*Amvora AR Digits)/); });
  await ok('l’envoi passe par « Amvora », une seule fois, avec le code', async () => { await wait(900); await page.click('#si-go'); await pin(page); await page.waitForSelector('[data-an-seal]:not([hidden])', { timeout: 9000 }); const c = await calls(page, 'transfer_crypto'); assert.equal(c.length, 1); assert.equal(c[0].args.p_network, 'Amvora'); assert.equal(c[0].args.p_amount, 270); assert.equal(c[0].args.p_pin_grant, 'grant-1'); });
  await ok('l’écran final montre le bloc qui l’a scellé', async () => { const h = await page.evaluate(() => __net.height()); assert.equal(await page.$eval('[data-an-seal] .an-b.now b', e => e.textContent), String(h)); });
  await ok('un portefeuille ajouté : la notification est dans la langue de l’application', async () => { assert.deepEqual(await page.evaluate(() => notifView({ type: 'EXTERNAL_WALLET', title: 'External wallet added', message: 'Ledger · TR7NHq…Lj6t', data: { network: 'tron' } })), { title: 'تمت إضافة محفظة خارجية', message: 'Ledger · TR7NHq…Lj6t · TRON' }); });
  await ok('le détail : réseau Amvora, bloc et empreinte', async () => { await page.evaluate(() => TxDetail.open('tx-si1')); await page.waitForSelector('#tx-detail [data-an-copy]'); assert.match(await page.innerText('#tx-detail .ap-kv'), /شبكة Amvora[\s\S]*الكتلة[\s\S]*البصمة/); });
  await ok('aucune erreur de page (arabe)', async () => assert.deepEqual(logs.filter(l => /PAGEERROR|CSP/.test(l)), []));
  await ctx.close();
};
const owner = async () => {
  const { ctx, page, logs } = await openApp(b, url, { ...base, admin: true, fx: { altered: '' } }); page.setDefaultTimeout(8000);
  await ok('propriétaire : nombres, vérification, et une modification est signalée avec sa référence', async () => {
    await go(page, 'amvora-net', 900); assert.match(await page.innerText('#an-own'), /Blocs\s*30\s*Opérations\s*34/); await page.click('[data-an="verify"]'); await page.waitForSelector('.an-res.ok'); assert.match(await page.innerText('.an-res'), /Réseau intact/);
    await page.evaluate(() => { __net.fx.altered = 'OMTX3'; }); await wait(500); await page.click('[data-an="verify"]'); await page.waitForSelector('.an-res.ko'); assert.match(await page.innerText('.an-res'), /OMTX3/); });
  await ok('« Mes règles » est dans son menu', async () => { await go(page, 'account', 900); await page.waitForSelector('#account [data-nav="owner-rules"]'); await page.click('#account [data-nav="owner-rules"]'); await page.waitForSelector('#or-save'); assert.ok(await page.locator('#or-save').isDisabled()); });
  await ok('réponse tardive : la ligne prend sa place sans redessiner le menu ni déplacer la page', async () => {
    const r = await page.evaluate(async () => { OwnerRules.state.vault = null; OwnerRules.state.asked = Date.now(); R.go('settings', { force: true }); const s = document.querySelector('#settings'); await new Promise(x => setTimeout(x, 900)); s.scrollTop = 200; const mark = s.querySelector('.screen-body') || s.firstElementChild; mark.__same = 1;
      const none = document.querySelectorAll('#settings [data-nav="owner-rules"]').length; await OwnerRules.vault(true); await new Promise(x => setTimeout(x, 300)); return [none, document.querySelectorAll('#settings [data-nav="owner-rules"]').length, !!(s.querySelector('.screen-body') || s.firstElementChild).__same, s.scrollTop > 150, document.querySelectorAll('[data-or-slot]').length]; });
    assert.deepEqual(r, [0, 1, true, true, 0]); await go(page, 'owner-rules', 900); });
  await ok('changer, revenir en arrière : « Enregistrer » suit', async () => { await page.click('[data-or-sw="ext_wallet_required"]'); assert.ok(!(await page.locator('#or-save').isDisabled())); await wait(700); await page.click('[data-or-sw="ext_wallet_required"]'); assert.ok(await page.locator('#or-save').isDisabled()); });
  await ok('frais et maximum : une saisie fausse est refusée, une bonne est gardée', async () => {
    await page.click('[data-or-x="5"]'); await page.waitForSelector('#or-ok'); await wait(400); await page.fill('#or-fee', 'abc'); await page.fill('#or-max', '0'); await page.click('#or-ok'); assert.ok(await page.innerText('#or-fee-e')); assert.ok(await page.innerText('#or-max-e')); await wait(1200);
    await page.fill('#or-fee', '3,5'); await page.fill('#or-max', '500'); await page.click('#or-ok'); await wait(900); assert.match(await page.innerText('[data-or-x="5"]'), /3\.5 USDT\s*max\. 500 USDT/); });
  await ok('un seul code, et seulement ce qui a changé', async () => { await page.click('[data-or-seg="ext_wallet_wait_hours:48"]'); await wait(700); await page.click('#or-save'); await pin(page); await page.waitForFunction(() => document.querySelector('#or-save') && document.querySelector('#or-save').disabled); const c = await calls(page, 'owner_rules_set'); assert.equal(c.length, 1); assert.ok(c[0].args.p_pin_grant); assert.deepEqual(c[0].args.p_rules, { ext_wallet_wait_hours: 48, exits: [{ asset: 'USDT', network: 'tron', fee: 3.5, max: 500 }] }); });
  await ok('déconnexion : opérations, preuves, règles et retraits de la personne sont effacés ; une réponse en retard est ignorée', async () => {
    await go(page, 'amvora-net', 700); const st = await page.evaluate(async () => { await AmvoraNet.proof('tx-1'); await OMXWithdraw.load(true); const seen = [!!AmvoraNet.state.mine, Object.keys(AmvoraNet.state.proof).length, !!OwnerRules.state.r, OwnerRules.isOwner(), !!OMXWithdraw.state.bank];
      const late = OwnerRules.vault(true), late2 = AmvoraNet.proof('tx-2'); resetRuntime(); await late; await late2; return [seen, [AmvoraNet.state.mine, Object.keys(AmvoraNet.state.proof).length, OwnerRules.state.r, OwnerRules.isOwner(), OMXWithdraw.state.bank, AmvoraNet.state.blocks.length]]; });
    assert.deepEqual(st, [[true, 1, true, true, true], [null, 0, null, false, null, 0]]); });
  await ok('aucune erreur de page (propriétaire)', async () => assert.deepEqual(logs.filter(l => /PAGEERROR|CSP/.test(l)), []));
  await ctx.close();
};
const others = async () => {
  const { ctx, page } = await openApp(b, url, { ...base, admin: true, fx: { notOwner: true } });
  await ok('un autre administrateur n’a ni l’entrée, ni les règles, ni la vérification', async () => { await go(page, 'account', 1500); assert.equal(await page.locator('[data-nav="owner-rules"]').count(), 0); await go(page, 'owner-rules', 900); assert.equal(await page.locator('#or-save').count(), 0); assert.equal(await page.evaluate(() => R.current()), 'account'); await go(page, 'amvora-net', 900); assert.equal(await page.locator('[data-an="verify"]').count(), 0); });
  await ctx.close();
  const { ctx: c2, page: p2 } = await openApp(b, url, { ...base, fx: { netOff: true } });
  await ok('réseau injoignable : c’est dit, aucun bloc inventé, « Réessayer » relit', async () => { await go(p2, 'amvora-net', 900); assert.match(await p2.innerText('#an-hero'), /injoignable/); assert.equal(await p2.locator('.an-b').count(), 0); await p2.evaluate(() => { __net.fx.netOff = false; }); await p2.click('#an-hero [data-an="retry"]'); await p2.waitForSelector('#an-hero [data-an-h]', { timeout: 6000 }); });
  await c2.close();
};
await Promise.all([member(), send(), owner(), others()]);
await Promise.all([['fr', 'light'], ['ar', 'dark'], ['en', 'dark']].map(([lang, theme]) => ok('320 px ' + lang + ' : rien ne déborde ni n’est coupé, touches de 44 px', async () => {
  const { ctx, page } = await openApp(b, url, { ...base, lang, theme, admin: true, width: 320, height: 700 }); const out = [];
  for (const s of ['crypto', 'amvora-net', 'owner-rules']) { await go(page, s, 1100);
    out.push(...await page.evaluate(id => { const q = x => [...document.querySelectorAll('#' + id + ' ' + x)], n = e => id + ' ' + (e.className || e.tagName) + ' ' + e.textContent.slice(0, 20);
      return q(':is(.an-card,.an,.or) *').filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.an-sc') && (r.left < -1 || r.right > innerWidth + 1); }).map(e => 'déborde ' + n(e)).concat(
        q(':is(.or-seg button,.or-row b,.or-v b,.an-tt b,.an-res b)').filter(e => e.scrollWidth > e.clientWidth + 1).map(e => 'coupé ' + n(e)), q(':is(.or-seg button,.an-bt,.an-lk,.or-x)').filter(e => e.getBoundingClientRect().height < 44).map(e => 'petit ' + n(e))); }, s)); }
  await ctx.close(); assert.deepEqual(out, []);
})));
await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
