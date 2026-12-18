/* Ouverture de l'application par le MOT DE PASSE (20.1.1.49, demande du propriétaire du 18/12/2026 : « je ne veux pas que ça demande
   le code à 6 chiffres, je veux le mot de passe ; un “welcome back” ; le nom du propriétaire du compte affiché »).
   - session existante : l'écran d'ouverture dit « Bon retour », affiche le nom complet du compte et l'e-mail masqué, demande le mot de passe
     (vérifié par Supabase : signInWithPassword), sans pavé à 6 chiffres ;
   - mauvais mot de passe : message, l'application reste fermée ; bon mot de passe : l'accueil s'ouvre ;
   - le gestionnaire de mots de passe de l'appareil peut le remplir (identifiant + autocomplete="current-password") ;
   - « Changer de compte » déconnecte ; arabe : RTL, « مرحباً بعودتك » ; verre façon iOS 26 (flou d'arrière-plan). */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const open = (o = {}) => openApp(browser, url, Object.assign({ lang: 'fr', settle: 600, width: 390, height: 844, theme: 'dark', unlock: false }, o));

await ok('« Bon retour », le nom du compte, le mot de passe (pas de pavé à 6 chiffres)', async () => {
  const { ctx, page } = await open();
  await page.waitForSelector('.yl #yl-pw', { timeout: 15000 }); await wait(700);
  const r = await page.evaluate(async () => {
    const sess = (await sb.auth.getSession()).data.session;
    const o = document.querySelector('.yl'), pw = o.querySelector('#yl-pw'), us = o.querySelector('input[autocomplete="username"]');
    const card = o.querySelector('.yl-glass'), cs = card && getComputedStyle(card);
    return { hi: o.querySelector('.yl-hi').textContent.trim(), name: o.querySelector('.yl-name').textContent.trim(), mail: o.querySelector('.yl-mail').textContent.trim(),
      type: pw.type, ac: pw.autocomplete, user: us && us.value, dots: o.querySelectorAll('.yl-dot, .kp-key, [data-k]').length,
      blur: cs && (cs.backdropFilter || cs.webkitBackdropFilter), btn: o.querySelector('#yl-go').textContent.trim(), focus: document.activeElement === pw,
      prof: Runtime.profile && ((Runtime.profile.firstName || '') + ' ' + (Runtime.profile.lastName || '')).trim(), email: sess.user.email };
  });
  assert.equal(r.hi, 'Bon retour');
  assert.ok(r.prof && r.name.toLowerCase() === r.prof.toLowerCase(), 'nom du compte : ' + r.name + ' / ' + r.prof);
  assert.ok(r.mail.includes('@') && r.mail.includes('•') && r.mail !== r.email, 'e-mail masqué : ' + r.mail);
  assert.equal(r.type, 'password'); assert.equal(r.ac, 'current-password'); assert.equal(r.user, r.email, 'identifiant pour le trousseau');
  assert.equal(r.dots, 0, 'aucun pavé à 6 chiffres');
  assert.ok(r.blur && /blur/.test(r.blur), 'verre (flou) : ' + r.blur);
  assert.equal(r.btn, 'Déverrouiller');
  await ctx.close();
});

await ok('mauvais mot de passe : refusé ; bon mot de passe : l\'accueil s\'ouvre', async () => {
  const { ctx, page } = await open();
  await page.waitForSelector('.yl #yl-pw', { timeout: 15000 }); await wait(500);
  await page.fill('#yl-pw', 'wrong'); await page.click('#yl-go'); await wait(900);
  assert.ok(await page.$('.yl'), 'toujours fermée');
  assert.ok((await page.$eval('#yl-err', e => e.textContent.trim())).length > 3, 'message d\'erreur');
  assert.equal(await page.evaluate(() => (window.__pwTries || []).slice(-1)[0]), 'wrong', 'vérifié par le serveur');
  await page.fill('#yl-pw', 'Bon-Mot-2026'); await page.keyboard.press('Enter');
  await page.waitForSelector('#home.active', { timeout: 15000 }); await wait(600);
  assert.equal(await page.$('.yl'), null, 'ouverte');
  await ctx.close();
});

await ok('« Changer de compte » déconnecte ; arabe : RTL et « مرحباً بعودتك »', async () => {
  let { ctx, page } = await open({ lang: 'ar' });
  await page.waitForSelector('.yl #yl-pw', { timeout: 15000 }); await wait(500);
  const r = await page.evaluate(() => ({ dir: getComputedStyle(document.querySelector('.yl')).direction, hi: document.querySelector('.yl-hi').textContent.trim() }));
  assert.equal(r.dir, 'rtl'); assert.equal(r.hi, 'مرحباً بعودتك');
  await page.click('#yl-out');
  await page.waitForFunction(() => R.current() === 'login', null, { timeout: 15000 });
  await ctx.close();
});

await browser.close(); srv.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED'); process.exit(failed ? 1 : 0);
