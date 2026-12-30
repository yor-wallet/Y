/* 20.1.1.100 — « E-mails d'Amvora » dans « Mes règles » (propriétaire, 30/12/2026 : « Désactive Doom, renvoie tous les emails vers Amvora »).
   Le propriétaire colle le mot de passe d'application de la boîte d'Amvora ; le serveur l'essaie pour de vrai avant de le garder.
   L'écran ne garde jamais la clé, ne dit « En service » que sur la réponse du serveur, et n'existe que pour le propriétaire.
   20.1.1.103 : ou la clé d'un compte Brevo d'Amvora, nue ou emballée comme Brevo la donne. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch('--window-size=500,1100');
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const go = async (p, id, w = 700) => { await p.evaluate(i => R.go(i, { force: true }), id); await wait(w); };
const base = { theme: 'light', width: 390, height: 844, lang: 'fr', admin: true };
const XK = 'xkeysib-' + 'b7'.repeat(32) + '-Zz9_x', WRAP = o => Buffer.from(JSON.stringify(o)).toString('base64');
const GOOD = 'abcd efgh ijkl mnop', sent = p => p.evaluate(() => (window.__mailLog || []).length);
/* l'application ignore une deuxième touche trop proche de la première (garde des doubles touches) : une personne met plus de temps que l'essai */
const type = async (p, v) => { await wait(900); await p.fill('#ml-key', v); await p.click('#ml-go'); };
const says = (p, re) => p.waitForFunction(s => new RegExp(s).test(document.querySelector('#ml-e').textContent), re.source, { timeout: 5000 });

const main = async () => {
  const { ctx, page, logs } = await openApp(b, url, { ...base, fx: { mailWait: 3 } }); page.setDefaultTimeout(7000); await go(page, 'owner-rules', 900);
  await ok('la carte dit la vérité : l’adresse d’Amvora, « À activer », 3 e-mails en attente', async () => { await page.waitForSelector('#owner-rules [data-ml="open"] .ml-st'); const x = await page.innerText('#owner-rules [data-ml="open"]'); assert.match(x, /E-mails d’Amvora/); assert.match(x, /yordigitalefinance@gmail\.com/); assert.match(x, /À activer/); assert.match(x, /3 e-mails en attente/); assert.doesNotMatch(x, /DOoM|Brevo/i); });
  await ok('la feuille : où créer la clé (Brevo, Google), un champ masqué, un bouton', async () => { await page.click('[data-ml="open"]'); await page.waitForSelector('#ml-key'); await wait(450);
    assert.deepEqual(await page.$$eval('.ml-sheet a', l => l.map(a => [a.innerText.trim(), a.href, a.target, /noopener/.test(a.rel)])), [['Brevo', 'https://app.brevo.com/settings/keys/api', '_blank', true], ['Google', 'https://myaccount.google.com/apppasswords', '_blank', true]]); assert.equal(await page.getAttribute('#ml-key', 'type'), 'password'); assert.equal(await page.getAttribute('#ml-key', 'dir'), 'ltr'); assert.equal((await page.innerText('#ml-go')).trim(), 'Activer'); });
  await ok('vide ou mal copié : c’est dit sous le champ, rien ne part', async () => { await page.click('#ml-go'); await says(page, /16 lettres/); for (const v of ['abcd efgh', 'xsmtpsib-' + 'c'.repeat(64) + '-Zz9', WRAP({ api_key: 'autre' }), WRAP({ x: 1 })]){ await type(page, v); await says(page, /xkeysib.*16 lettres/); } assert.equal(await sent(page), 0); });
  await ok('l’adresse tient sur une ligne, le texte du champ respire, l’erreur est en rouge', async () => { const x = await page.evaluate(() => { const a = document.querySelector('[data-ml="open"] .ml-ad'), k = document.getElementById('ml-key'), c = getComputedStyle(document.getElementById('ml-e')).color.match(/[\d.]+/g).map(Number); return { lignes: a.getClientRects().length && Math.round(a.getBoundingClientRect().height / parseFloat(getComputedStyle(a).lineHeight)), marge: parseFloat(getComputedStyle(k).paddingInlineStart), rouge: c[0] > c[1] + 60 && c[0] > c[2] + 40 }; }); assert.equal(x.lignes, 1); assert.ok(x.marge >= 14, String(x.marge)); assert.equal(x.rouge, true); });
  await ok('refusé par Google : dit, la carte reste « À activer »', async () => { await type(page, 'zzzz zzzz zzzz zzzz'); await says(page, /Google refuse/); assert.equal(await sent(page), 1); assert.match(await page.innerText('#owner-rules .ml-st'), /À activer/); });
  await ok('la clé d’un compte dont l’envoi est coupé : dit aussi', async () => { await type(page, 'xkeysib-' + 'a'.repeat(64)); await says(page, /coupé/); });
  await ok('refusée par Brevo : c’est Brevo qui est nommé, pas Google', async () => { await type(page, 'xkeysib-' + '0'.repeat(64)); await says(page, /^Brevo refuse cette clé/); });
  await ok('réseau coupé : « Réessayez », et ce qui est collé reste là', async () => { await page.evaluate(() => { window.__FX.mailDown = true; }); await type(page, GOOD); await says(page, /Réessayez/); assert.equal(await page.inputValue('#ml-key'), GOOD); });
  await ok('acceptée : deux touches ne font qu’une demande, la feuille se ferme, « En service »', async () => { const n = await sent(page); await wait(900); await page.evaluate(() => { const g = document.getElementById('ml-go'); g.click(); g.click(); }); await page.waitForFunction(() => /En service/.test((document.querySelector('#owner-rules .ml-st') || {}).textContent || ''), null, { timeout: 6000 }); assert.equal(await sent(page), n + 1);
    assert.deepEqual(await page.evaluate(() => window.__mailLog[window.__mailLog.length - 1]), { route: { key: GOOD } }); await wait(600); assert.equal(await page.locator('#ml-key').count(), 0); assert.doesNotMatch(await page.innerText('#owner-rules [data-ml="open"]'), /en attente/); });
  await ok('la clé n’est gardée nulle part sur le téléphone', async () => { const x = await page.evaluate(g => { const bits = [JSON.stringify(OwnerMail.state), document.documentElement.innerHTML, ...Object.values(localStorage), ...Object.values(sessionStorage)]; return bits.some(s => String(s).includes(g) || String(s).includes(g.replace(/ /g, ''))); }, GOOD); assert.equal(x, false); });
  await ok('déconnexion : l’état est effacé, une réponse en retard est ignorée', async () => { const x = await page.evaluate(async () => { const late = OwnerMail.load(); resetRuntime(); await late; return OwnerMail.state.r; }); assert.equal(x, null); });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs.filter(l => /PAGEERROR|CSP/.test(l)), []));
  await ctx.close();
};
const rest = async () => {
  const { ctx, page } = await openApp(b, url, { ...base, fx: { mailOn: true } }); page.setDefaultTimeout(7000);
  await ok('boîte ouverte : « En service », et la feuille permet de changer la clé', async () => { await go(page, 'owner-rules', 900); assert.match(await page.innerText('#owner-rules .ml-st'), /En service/); await page.click('[data-ml="open"]'); await page.waitForSelector('#ml-key'); });
  await ctx.close();
  const k = await openApp(b, url, { ...base, fx: { mailWait: 1 } }); k.page.setDefaultTimeout(7000);
  await ok('la clé Brevo telle que Brevo la donne (emballée) : la vraie clé part, et la carte montre l’adresse du compte', async () => { await go(k.page, 'owner-rules', 900); await k.page.click('[data-ml="open"]'); await k.page.waitForSelector('#ml-key'); await type(k.page, ' ' + WRAP({ api_key: XK }) + ' ');
    await k.page.waitForFunction(() => /En service/.test((document.querySelector('#owner-rules .ml-st') || {}).textContent || ''), null, { timeout: 6000 }); assert.deepEqual(await k.page.evaluate(() => window.__mailLog), [{ route: { key: XK } }]); assert.match(await k.page.innerText('#owner-rules [data-ml="open"]'), /service@example\.invalid/);
    assert.equal(await k.page.evaluate(x => [document.documentElement.innerHTML, ...Object.values(localStorage), ...Object.values(sessionStorage)].some(s => String(s).includes(x)), XK), false); });
  await k.ctx.close();
  const o = await openApp(b, url, { ...base, fx: { notOwner: true } });
  await ok('un autre administrateur ne voit rien de tout cela', async () => { await go(o.page, 'owner-rules', 900); assert.equal(await o.page.locator('[data-ml]').count(), 0); assert.equal(await o.page.evaluate(() => window.__rpcLog.filter(c => c.name === 'mail_route_get').length), 0); });
  await o.ctx.close();
};
await Promise.all([main(), rest()]);
await Promise.all([['fr', 'light', /À activer/], ['ar', 'dark', /للتفعيل/], ['en', 'dark', /To activate/]].map(([lang, theme, st]) => ok('320 px ' + lang + ' : rien ne déborde ni n’est coupé, touches de 44 px', async () => {
  const { ctx, page } = await openApp(b, url, { ...base, lang, theme, width: 320, height: 700, fx: { mailWait: 12 } }); page.setDefaultTimeout(7000); await go(page, 'owner-rules', 900); assert.match(await page.innerText('#owner-rules .ml-st'), st);
  await page.click('[data-ml="open"]'); await page.waitForSelector('#ml-key'); await wait(500); await page.click('#ml-go'); await wait(150);
  const out = await page.evaluate(() => [...document.querySelectorAll('[data-ml="open"],[data-ml="open"] *,.ml-sheet *')]/* .w-light : le reflet du bouton, rogné par lui */.filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.classList.contains('w-light') && (r.left < -1 || r.right > innerWidth + 1); }).map(e => 'déborde ' + (e.className || e.tagName)).concat(
    [...document.querySelectorAll('[data-ml="open"] b,[data-ml="open"] small,.ml-st,.ml-sheet .btn span')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => 'coupé ' + e.textContent), [...document.querySelectorAll('[data-ml="open"],.ml-sheet a,#ml-go,#ml-key')].filter(e => e.getBoundingClientRect().height < 44).map(e => 'petit ' + (e.id || e.className))));
  assert.deepEqual(out, []); await ctx.close();
})));
await b.close(); srv.close(); console.log(bad ? '\n' + bad + ' échec(s)' : '\ntout est bon'); process.exit(bad ? 1 : 0);
