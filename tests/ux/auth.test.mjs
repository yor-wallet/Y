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
  await ok('connexion : le symbole du logo officiel (trois pièces au dégradé), centré, sans la tuile de l’icône', async () => {
    const r = await page.evaluate(() => { const a = document.querySelector('#login .amv-app-hero .amv-sym'); if (!a) return null; const b = a.getBoundingClientRect(), v = document.querySelector('#login .mq-body').getBoundingClientRect();
      const m = [...a.querySelectorAll('i')].map(i => (getComputedStyle(i).webkitMaskImage || getComputedStyle(i).maskImage).replace(/^.*\/(amvora-[a-z-]+)\.webp.*$/, '$1'));
      return { m, h: b.height, mid: Math.abs(b.left + b.width / 2 - v.left - v.width / 2), tile: !!document.querySelector('#login .amv-app, #login img[src*="app-tile"]'), old: !!document.querySelector('#login img[src*="amvora-logo"]') }; });
    assert.ok(r, 'symbole absent'); assert.deepEqual(r.m, ['amvora-sym-body', 'amvora-sym-wl', 'amvora-sym-wr', 'amvora-symbol']);
    assert.ok(Math.abs(r.h - 96) < 0.1, 'hauteur du symbole ' + r.h); assert.ok(r.mid < 2, 'pas centré (' + r.mid + ')'); assert.ok(!r.tile, 'tuile de l’icône sur la connexion'); assert.ok(!r.old, 'ancien logo');
    const loaded = await page.evaluate(() => Promise.all(['body', 'wl', 'wr'].map(k => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(0); im.src = 'assets/brand/amvora-sym-' + k + '.webp'; }))));
    assert.ok(loaded.every(w => w === 556), 'pièces : ' + loaded);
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
  await ok('écran « Vérifiez votre e-mail » : les deux boutons sur toute la largeur, icône aux couleurs de l’application', async () => {
    const r = await page.evaluate(() => { const c = document.querySelector('.ce-card'), cs = getComputedStyle(c);
      return { inner: c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), w: ['ce-resend', 'ce-login'].map(id => Math.round(document.getElementById(id).getBoundingClientRect().width)),
        icon: getComputedStyle(c.querySelector('.ce-ic')).backgroundColor.match(/[0-9.]+/g).map(Number),
        marge: (() => { const k = c.getBoundingClientRect(), i = c.querySelector('.ce-ic').getBoundingClientRect(), a = document.getElementById('ce-resend').getBoundingClientRect(), z = document.getElementById('ce-login').getBoundingClientRect();
          return Math.min(i.top - k.top, a.left - k.left, k.right - a.right, k.bottom - z.bottom); })() }; });
    r.w.forEach(w => assert.ok(w >= r.inner - 2, 'bouton de ' + w + ' px dans une carte de ' + r.inner));
    assert.ok(r.icon[2] > r.icon[0], 'icône jaune : ' + r.icon);
    assert.ok(r.marge >= 14, 'contenu collé au bord de la carte (' + r.marge + ' px)');
  });
  await ok('comme sur les nouveaux iPhone : panneau posé en bas, coins très ronds, verre dépoli, boutons en pilule', async () => {
    await wait(800);
    const r = await page.evaluate(() => { const c = document.querySelector('.ce-card'), k = c.getBoundingClientRect(), cs = getComputedStyle(c), b = document.getElementById('ce-login'), bs = getComputedStyle(b);
      return { bas: innerHeight - k.bottom, rond: parseFloat(cs.borderTopLeftRadius), verre: cs.backdropFilter || cs.webkitBackdropFilter || '', pilule: parseFloat(bs.borderTopLeftRadius) >= b.getBoundingClientRect().height / 2 }; });
    assert.ok(r.bas >= 0 && r.bas <= 40, 'panneau à ' + Math.round(r.bas) + ' px du bas'); assert.ok(r.rond >= 32, 'coins ' + r.rond); assert.match(r.verre, /blur/); assert.ok(r.pilule, 'bouton en pilule');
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
