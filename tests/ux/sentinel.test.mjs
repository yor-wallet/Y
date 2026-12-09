/* Amvora 20.1.1.24 — SENTINELLE (demande du propriétaire du 09/12/2026 : « tout compte qui n'est pas Gmail / iCloud … protège des faux comptes
   ou des hackeurs … les bloque … tu vérifies aussi »).
   Le contrôle réel est côté serveur (crochet Supabase Auth hook_signup_guard + tâche sentinel-sweep, essayés sur la vraie base) ; ici :
   - le formulaire refuse tout de suite une adresse qui n'est ni Gmail ni iCloud (aucune requête), et accepte Gmail / iCloud / me.com ;
   - le refus du SERVEUR (email_domain_not_allowed, signup_blocked) s'affiche dans la langue de la personne ;
   - le piège à robots : champ invisible rempli = 15 s d'attente pour rien, puis « trop d'essais », aucune requête ;
   - la console : onglet « Sentinelle » (état, chiffres, règles, quarantaine, alertes) ; « Libérer » appelle le serveur une fois. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function signup(lang){
  const o = await openApp(browser, url, { lang, signedOut: true, settle: 900 });
  await o.page.evaluate(() => R.go('signup')); await o.page.waitForSelector('#su-email');
  return o;
}
async function fill(page, email, hp){
  await page.fill('#su-first', 'Amira'); await page.fill('#su-last', 'Test'); await page.fill('#su-email', email); await page.fill('#su-pass', 'motdepasse1!');
  await page.evaluate(v => { const c = document.getElementById('su-terms'); if (c) c.checked = true; if (v) document.getElementById('su-hp').value = v; }, hp || '');
  await page.locator('#su-submit').evaluate(b => { b.scrollIntoView({ block: 'center' }); b.click(); });
}
const calls = page => page.evaluate(() => (window.__authLog || []).filter(x => x.fn === 'signUp').length);
const errTxt = page => page.locator('#signup-err').innerText();

await ok('formulaire : Hotmail / Yahoo / jetable refusés sans requête ; Gmail, iCloud, me.com acceptés', async () => {
  const { ctx, page } = await signup('fr');
  assert.match(await page.locator('#su-hint').innerText(), /Gmail ou iCloud uniquement/);
  for (const e of ['amira@hotmail.com', 'amira@yahoo.fr', 'bmprobe1@euploading.com', 'amira@gmail.com.evil.io']){
    await fill(page, e); await wait(400);
    assert.match(await errTxt(page), /Seules les adresses Gmail ou iCloud/, e);
  }
  assert.equal(await calls(page), 0, 'aucune inscription envoyée');
  assert.deepEqual(await page.evaluate(() => ['a@gmail.com', 'A@ICLOUD.COM', 'a@me.com', 'a@mac.com', 'a@googlemail.com', 'a@outlook.com', 'gmail.com', ''].map(SENTINEL.allowed)), [true, true, true, true, true, false, false, false]);
  await wait(1100); await fill(page, 'amira@icloud.com'); await wait(900);
  assert.equal(await calls(page), 1, 'iCloud : une inscription envoyée');
  await ctx.close();
});

await ok('refus du serveur affiché dans la langue (arabe) : domaine, quarantaine', async () => {
  const { ctx, page } = await signup('ar');
  await page.evaluate(() => { sb.auth.signUp = () => Promise.resolve({ data: null, error: { message: 'email_domain_not_allowed', status: 403 } }); });
  await fill(page, 'amira@gmail.com'); await wait(900);
  assert.match(await errTxt(page), /Gmail أو iCloud فقط/);
  await page.evaluate(() => { sb.auth.signUp = () => Promise.resolve({ data: null, error: { message: 'signup_blocked', status: 429 } }); });
  await wait(1100); await fill(page, 'amira@gmail.com'); await wait(900);
  assert.equal(await errTxt(page), await page.evaluate(() => t('auth.err.tooMany')));
  await ctx.close();
});

await ok('piège à robots : champ invisible rempli = 15 s d’attente, « trop d’essais », aucune requête', async () => {
  const { ctx, page } = await signup('en');
  const box = await page.evaluate(() => { const h = document.getElementById('su-hp'), r = h.getBoundingClientRect(); return { tab: h.tabIndex, hidden: h.parentElement.getAttribute('aria-hidden'), left: r.right }; });
  assert.equal(box.tab, -1); assert.equal(box.hidden, 'true'); assert.ok(box.left < 0, 'hors de l’écran');
  const t0 = Date.now(); await fill(page, 'bot@gmail.com', 'http://spam.example');
  await page.waitForFunction(() => document.getElementById('signup-err').textContent.length > 0, null, { timeout: 25000 });
  assert.ok(Date.now() - t0 >= 14000, 'le robot attend ' + (Date.now() - t0) + ' ms');
  assert.equal(await errTxt(page), await page.evaluate(() => t('auth.err.tooMany')));
  assert.equal(await calls(page), 0);
  await ctx.close();
});

await ok('console : onglet « Sentinelle » — état, chiffres, règles, quarantaine, alertes ; « Libérer » une fois', async () => {
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', admin: true });
  await page.evaluate(() => R.go('dy-control', { force: true })); await wait(800);
  await page.click('[data-adm="sec"]'); await page.waitForSelector('[data-sec-ip]', { timeout: 8000 });
  const tx = await page.locator('#adm-main').innerText();
  assert.match(tx, /Active — chaque inscription est contrôlée par le serveur/);
  assert.match(tx, /11\s*Refusées \(24 h\)/i); assert.match(tx, /4\s*Comptes bloqués/i);
  assert.match(tx, /Gmail ou iCloud/); assert.match(tx, /198\.51\.100\.7/); assert.match(tx, /Inscriptions répétées avec un autre e-mail/);
  assert.match(tx, /Compte bloqué par la sentinelle/); assert.match(tx, /bot@euploading\.com/);
  await page.click('[data-sec-ip="198.51.100.7"]'); await wait(900);
  assert.deepEqual(await page.evaluate(() => window.__unblock), ['198.51.100.7']);
  assert.match(await page.locator('#adm-main').innerText(), /Aucune adresse en quarantaine/);
  await page.click('#adm-main [data-au="YOR-A1B2C3"]'); await page.waitForSelector('#admin-user.active', { timeout: 8000 });
  assert.equal(logs.filter(l => /pageerror|Uncaught/i.test(l)).length, 0, logs.join('\n'));
  await ctx.close();
});

await browser.close(); srv.close();
console.log(failed ? failed + ' FAILED' : 'all passed'); process.exit(failed ? 1 : 0);
