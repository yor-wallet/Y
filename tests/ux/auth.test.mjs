/* 16.2.0 — sign-up as asked by the owner (26/11): first name, last name, e-mail, password — no phone number;
   e-mail confirmation screen with a real « send the link again » (Supabase resend); fr / en / ar. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = async (name, fn) => { try { await fn(); console.log('  ok  ', name); } catch (e) { failed++; console.log('  FAIL', name, '\n      ', e.message.split('\n').slice(0, 3).join(' | ')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const lang of ['fr', 'en', 'ar']){
  const { ctx, page, logs } = await openApp(browser, url, { lang, signedOut: true, settle: 900 });
  console.log('\n[connexion — ' + lang + ']');
  await page.evaluate(() => R.go('login')); await wait(1200);
  await ok('connexion : l’icône officielle (tuile + symbole) chargée, centrée, symbole au milieu de la tuile', async () => {
    const r = await page.evaluate(() => { const a = document.querySelector('#login .amv-app'); if (!a) return null; const t = a.querySelector('.amv-app-tile'), g = a.querySelector('.amv-app-glyph'), b = a.getBoundingClientRect(), gb = g.getBoundingClientRect(), v = document.querySelector('#login .mq-body').getBoundingClientRect();
      return { src: t.getAttribute('src'), gsrc: g.getAttribute('src'), loaded: t.naturalWidth > 0 && g.naturalWidth > 0, w: b.width, dx: Math.abs(gb.left + gb.width / 2 - b.left - b.width / 2), dy: Math.abs(gb.top + gb.height / 2 - b.top - b.height / 2), mid: Math.abs(b.left + b.width / 2 - v.left - v.width / 2), old: !!document.querySelector('#login .amv-logo') }; });
    assert.ok(r, 'icône absente'); assert.equal(r.src, 'assets/brand/amvora-app-tile.webp'); assert.equal(r.gsrc, 'assets/brand/amvora-glyph.webp'); assert.ok(r.loaded, 'images non chargées');
    assert.equal(r.w, 84); assert.ok(r.dx < 1.5 && r.dy < 1.5, 'symbole décentré ' + r.dx + ',' + r.dy); assert.ok(r.mid < 2, 'icône pas centrée (' + r.mid + ')'); assert.ok(!r.old, 'ancien logo encore présent');
  });
  console.log('\n[inscription — ' + lang + ']');
  await page.evaluate(() => R.go('signup')); await wait(600);
  await ok('4 champs seulement : prénom, nom, e-mail, mot de passe — aucun téléphone', async () => {
    const ids = await page.evaluate(() => [...document.querySelectorAll('#signup input')].filter(i => !i.closest('[aria-hidden="true"]')).map(i => i.id));
    assert.deepEqual(ids, ['su-first', 'su-last', 'su-email', 'su-pass', 'su-terms']);      /* 17.7.0 maquette : case des conditions */
    assert.equal(await page.locator('#signup input[type="tel"], #su-dial').count(), 0);
  });
  await ok('prénom manquant : message clair, aucun appel au serveur', async () => {
    await page.fill('#su-last', 'Test'); await page.fill('#su-email', 'a@gmail.com'); await page.fill('#su-pass', 'motdepasse1!');
    await page.evaluate(() => { const c = document.getElementById('su-terms'); if (c) c.checked = true; }); await page.locator('#su-submit').evaluate(b => { b.scrollIntoView({ block: 'center' }); b.click(); }); await wait(300);
    assert.ok((await page.locator('#signup-err').innerText()).length > 10);
    assert.equal(await page.evaluate(() => (window.__authLog || []).length), 0);
  });
  await ok('inscription : Supabase reçoit prénom et nom, téléphone vide, langue, lien de retour ; écran « Vérifiez votre e-mail »', async () => {
    await page.fill('#su-first', 'Amira'); await wait(1300); await page.evaluate(() => { const c = document.getElementById('su-terms'); if (c) c.checked = true; }); await page.locator('#su-submit').evaluate(b => { b.scrollIntoView({ block: 'center' }); b.click(); }); await wait(800);
    const a = await page.evaluate(() => window.__authLog[0].args);
    assert.equal(a.email, 'a@gmail.com'); assert.equal(a.options.data.first_name, 'Amira'); assert.equal(a.options.data.last_name, 'Test');
    assert.equal(a.options.data.phone, ''); assert.equal(a.options.data.language, lang); assert.match(a.options.emailRedirectTo, /^http/);
    assert.equal(await page.locator('.ce-card').count(), 1);
    assert.match(await page.locator('.ce-card').innerText(), /a@gmail\.com/);
  });
  await ok('renvoyer le lien : vrai appel resend (type signup), confirmation affichée, bouton bloqué 60 s', async () => {
    await page.locator('#ce-resend').evaluate(b => { b.scrollIntoView({ block: 'center' }); b.click(); }); await wait(500);
    const r = await page.evaluate(() => window.__authLog.find(x => x.fn === 'resend').args);
    assert.equal(r.type, 'signup'); assert.equal(r.email, 'a@gmail.com');
    assert.ok(await page.locator('#ce-msg.ok').count() === 1);
    assert.equal(await page.locator('#ce-resend').isDisabled(), true);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED'); process.exit(failed ? 1 : 0);
