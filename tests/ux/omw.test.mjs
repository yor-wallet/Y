/* DYT 14.4.0 — the redesigned screens keep every action wired to the existing function:
   - opening presentation: three screens, real buttons, « Skip » → sign-in, last button → sign-up, language switch
   - sign-in: forgotten password → reset, create account → sign-up
   - home: avatar → account, bell → notifications, four actions, three banners → deposit / send / markets
   - My assets: details → asset page, search → markets, actions → deposit / send / withdraw / exchange
   - settings: every category row opens its page or scrolls to its section; log out signs out
   - messages: the new capsule is used by every toast() call */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const cur = page => page.evaluate(() => R.current());

{
  console.log('\n[ouverture et connexion]');
  /* 17.4.0 (owner): a new visitor sees the showcase site first; its buttons come back to the app's sign-up / sign-in */
  {
    const fr = await openApp(browser, url, { lang: 'ar', signedOut: true, firstRun: true, settle: 700 });
    await fr.page.waitForURL(/\/welcome$/, { timeout: 15000 }).catch(() => {});
    await ok('première ouverture : le site de présentation s’affiche (et non un écran de l’application)', async () => {
      assert.match(fr.page.url(), /\/welcome$/);
      assert.ok(await fr.page.locator('a[href="/#/signup"]').count() >= 1, 'un bouton « créer mon compte » vers l’application');
    });
    await ok('« Créer mon compte » du site ouvre l’inscription ; la visite suivante va à la connexion', async () => {
      await fr.page.evaluate(() => { location.href = '/#/signup'; }); await fr.page.waitForFunction(() => typeof R !== 'undefined' && R.current() === 'signup', null, { timeout: 15000 });
      await fr.page.evaluate(() => { location.href = '/'; }); await fr.page.waitForFunction(() => typeof R !== 'undefined' && R.current() === 'login', null, { timeout: 15000 });
    });
    await fr.ctx.close();
  }
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'ar', signedOut: true, settle: 700 });
  await wait(900);
  await ok('visiteur déjà venu : l’application ouvre la connexion', async () => { assert.equal(await cur(page), 'login'); assert.equal(await page.locator('.wp').count(), 0); });
  await ok('connexion : icône, titre, carte, mot de passe oublié → réinitialisation, créer un compte → inscription', async () => {
    assert.equal(await page.locator('#login .mq-topnav .mq-logo:visible').count(), 1);   /* 20.1.0: two files (letters white / black), one shown per theme */      /* 19.1.0 maquette 02 : logo, titre, champs, bouton */
    assert.equal(await page.locator('#login .mq-field #au-email').count(), 1);
    await page.click('#au-to-reset'); await wait(700); assert.equal(await cur(page), 'reset');
    await page.evaluate(() => R.go('login', { force: true })); await wait(600);
    await page.click('#au-to-signup'); await wait(700); assert.equal(await cur(page), 'signup');
  });
  await ok('pas d’erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[accueil, actifs, paramètres]');
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900 });
  const back = async () => { await page.evaluate(() => R.go('home', { force: true })); await wait(500); };
  await ok('accueil (20.9.11, maquette Liquid Glass) : cloche → notifications ; le compte reste à un toucher (onglet Profil)', async () => {
    await page.click('#home .gl-top [data-action="notifications"]'); await wait(700); assert.equal(await cur(page), 'notifications');
    await back(); await page.click('#bottom-nav [data-nav="account"]'); await wait(700); assert.equal(await cur(page), 'account');
  });
  await ok('accueil (14.7.0, image du propriétaire) : les quatre actions ouvrent dépôt, échange, retrait, envoi ; une ligne de la liste des cryptos ouvre l’actif', async () => {
    for (const [i, to] of [[0, 'deposit'], [1, 'withdraw'], [2, 'send-internal'], [3, 'exchange']]){
      await back();
      await page.evaluate(k => document.querySelectorAll('#home .gl-acts > [role="button"]')[k].click(), i); await wait(700);
      assert.equal(await cur(page), to);
    }
    await back(); await wait(600);
    const sym = await page.evaluate(() => { const c = document.querySelector('#home .gl-op-head[data-omx-asset]'); c.click(); return c.getAttribute('data-omx-asset'); }); await wait(800);
    assert.equal(await cur(page), 'asset');
    assert.ok(sym);
  });
  await ok('Portefeuille (14.7.0) : une ligne de « Mes actifs » ouvre l’actif, le menu ouvre le compte', async () => {
    await page.evaluate(() => R.go('wallet', { force: true })); await wait(700);
    await page.click('#wallet .omx-row[data-omx-asset="BTC"]'); await wait(800);
    assert.equal(await cur(page), 'asset');
    assert.match(await page.locator('#asset .omx-ah b').innerText(), /Bitcoin/);
    await page.evaluate(() => R.go('wallet', { force: true })); await wait(700);
    await page.click('#wallet .w-title [data-nav="account"]'); await wait(700); assert.equal(await cur(page), 'account');
  });
  await ok('Portefeuille (14.7.0) : Envoyer et Recevoir ouvrent l’envoi et les adresses de dépôt ; « + » ouvre le dépôt', async () => {
    await page.evaluate(() => R.go('wallet', { force: true })); await wait(700);
    assert.deepEqual(await page.$$eval('#wallet .lt-two .btn', b => b.map(x => x.getAttribute('data-nav'))), ['send-internal', 'deposit']);
    assert.equal(await page.locator('#wallet .lt-plus[data-nav="deposit"]').count(), 1);
  });
  await ok('paramètres (17.6.0, kit) : fiche profil, cinq groupes dans l’ordre, liens, feuilles Apparence / Langue, déconnexion confirmée dans son propre groupe', async () => {
    await page.evaluate(() => R.go('settings', { force: true })); await wait(800);
    const order = await page.$$eval('#settings .kit-set > .kg-h', h => h.map(x => x.textContent.trim()));
    assert.equal(order.length, 5, 'cinq groupes : ' + order.join(' | '));
    assert.equal(await page.locator('#settings .k-me').count(), 1, 'la fiche profil');
    assert.equal(await page.locator('#settings .kr-i').count() >= 15, true, 'carrés d’icônes colorés du kit');
    for (const [sel, to] of [['#settings .k-me-go', 'profile'], ['#settings [data-nav="help"]', 'help'], ['#settings [data-nav="devices"]', 'devices'], ['#settings [data-nav="about"]', 'about']]){
      await page.evaluate(() => R.go('settings', { force: true })); await wait(600);
      await page.locator(sel).first().scrollIntoViewIfNeeded(); await page.click(sel); await wait(700);
      assert.equal(await cur(page), to, sel);
    }
    await page.evaluate(() => R.go('settings', { force: true })); await wait(600);
    await page.click('#settings [data-k="look"]'); await wait(700);
    assert.equal(await page.locator('#ov-root .ks-th').count(), 3, 'trois vignettes : Automatique, Clair, Sombre');
    await page.evaluate(() => { const c = document.querySelector('#ov-root .ov-backdrop, #ov-root .ov-bd'); c && c.click(); }); await wait(600);
    await page.click('#settings [data-k="lang"]'); await wait(700);
    assert.deepEqual(await page.$$eval('#ov-root [data-l]', b => b.map(x => x.getAttribute('data-l'))), ['en', 'ar', 'fr'], 'English · العربية · Français');
  });
  await ok('messages : toast() affiche la nouvelle capsule (icône, barre de temps)', async () => {
    await page.evaluate(() => toast('Copié', 'success')); await wait(200);
    assert.equal(await page.locator('#toasts .w-toast.success .w-ti svg').count(), 1);
    assert.equal(await page.locator('#toasts .w-toast .w-tb').count(), 1);
  });
  await ok('reçu (19.3.0, kit) : ticket (badge, titre, montant, perforation, détails, QR ; pas de frise « Suivi »), « Partager » et « Télécharger » du kit, sans pastille d’état ni ligne « Référence », retour à l’accueil', async () => {
    await page.evaluate(() => { Runtime.receipts.push({ id:'r9', transactionId:null, reference:'OMW-TX900001', status:'COMPLETED', createdAt: Date.now(), amount: 5, currency:'USDT', fee:0, vat:0, total:5, direction:'OUT', kind:'CRYPTO_TRANSFER', asset:'USDT', beneficiary:{ name:'Sara K.', yorId:'DYT-0081' } }); R.go('receipt', { force:true }); });
    await page.waitForSelector('#rcx .rc-ticket', { timeout: 8000 }); await wait(2300);
    const q = sel => page.locator('#rcx ' + sel);                                  /* the receipt lives in a shadow root: Playwright's CSS reaches inside */
    assert.equal(await q('.rc-badge').count(), 1); assert.equal(await q('.rc-perf').count(), 2); assert.equal(await q('.rc-track').count(), 0); assert.equal(await q('.rc-section').count(), 1);
    assert.ok(await q('.rc-row').count() >= 4);                                    /* Type · Date · Destinataire · Frais … (plus de ligne « Référence » depuis 19.3.2) */
    assert.match(await q('.rc-amount').innerText(), /5,00\s*USDT|5\.00\s*USDT/);
    assert.deepEqual(await page.$$eval('#rcx .rc-actions [data-act]', b => b.map(x => x.getAttribute('data-act'))), ['share', 'png']);
    assert.equal(await q('.rc-row .rc-copy[data-copy="OMW-TX900001"]').count(), 0, 'no « Référence » row'); assert.equal(await q('.rc-chip').count() + await q('.rc-legal').count(), 0, 'no state pill, no note under the ticket');
    await q('.rc-top .rc-icon-btn').first().click(); await wait(800);
    assert.equal(await cur(page), 'home');
  });
  await ok('paramètres : « Se déconnecter » déconnecte', async () => {
    await page.evaluate(() => R.go('settings', { force: true })); await wait(600);
    await page.click('#settings [data-k="logout"]'); await wait(700);              /* the confirmation sheet */
    await page.click('#ov-root [data-lo="1"]'); await wait(3200);                  /* sign-out waits up to 2 s for the phone alerts to be released */
    assert.equal(await cur(page), 'login');
  });
  await ok('pas d’erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
