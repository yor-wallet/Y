/* DYT 20.0.0 — Factures Omantel / Ooredoo / Vodafone (administrateur seul), testées sur un grand téléphone (430 × 932).
   Logos officiels (jamais de faux logo), numéro contrôlé, facture payée à la saisie, délai affiché, aucun défilement horizontal ;
   un utilisateur ordinaire n'a pas l'écran ; l'animation de changement de thème existe et respecte « réduire les animations ». */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const cur = page => page.evaluate(() => R.current());
const slide = async (page, sel) => { await page.locator(sel).scrollIntoViewIfNeeded(); await wait(150); const t = await page.locator(sel + ' .sc-thumb').boundingBox(), w = await page.locator(sel).boundingBox(); const rtl = await page.evaluate(() => document.documentElement.dir === 'rtl');
  const x0 = t.x + t.width / 2, y = t.y + t.height / 2, x1 = rtl ? w.x + 12 : w.x + w.width - 12; await page.mouse.move(x0, y); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + (x1 - x0) * i / 10, y); await page.mouse.up(); };
const calls = page => page.evaluate(() => window.__billCalls || []);
const open = async page => { await page.evaluate(() => { R.go('admin-bills', { force: true }); }); await page.waitForSelector('#admin-bills.active .xp-tile', { state: 'attached', timeout: 8000 }); await wait(1000); };

{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, width: 430, height: 932 });
  console.log('\n[administrateur — grand téléphone 430 × 932, français]');
  await ok('l’écran montre Omantel, Ooredoo, Vodafone (logo officiel SVG) et Awasr (icône fournie par le propriétaire) avec la note de délai de 8 h', async () => {
    await open(page);
    assert.equal(await cur(page), 'admin-bills');
    const tiles = await page.$$eval('#admin-bills .xp-tile', a => a.map(b => b.getAttribute('data-bl-op') + ':' + (b.querySelector('img') || {}).getAttribute?.('src')));
    assert.deepEqual(tiles, ['OMANTEL:assets/logos/om-omantel.svg', 'OOREDOO:assets/logos/om-ooredoo.svg', 'VODAFONE:assets/logos/om-vodafone.svg', 'AWASR:assets/logos/om-awasr.png']);   /* Awasr : l'icône fournie par le propriétaire (PNG) */
    assert.match(await page.locator('#bl-delay').innerText(), /8 h/);
    assert.match(await page.locator('#bl-delay').innerText(), /paiement est déjà effectué, il suffit d'attendre sa confirmation/);   /* 20.1.1.43 : texte de la maquette du propriétaire */
    assert.match(await page.locator('#admin-bills.active').innerText(), /Payer une facture/, 'titre de la maquette');
    assert.ok(fs.existsSync('assets/logos/om-awasr.png'), 'om-awasr png');
    for (const f of ['om-omantel', 'om-ooredoo', 'om-vodafone']) { assert.ok(fs.existsSync('assets/logos/' + f + '.svg') && fs.existsSync('assets/logos/' + f + '.png'), f + ' svg + png'); }
  });
  await ok('aucun défilement horizontal sur un grand téléphone ; capture enregistrée', async () => {
    const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert.ok(w.sw <= w.iw, 'défilement horizontal : ' + JSON.stringify(w));
    await page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/bills-430.png' : '/tmp/bills-430.png' });
  });
  await ok('champs vides : messages clairs, rien n’est envoyé', async () => {
    await page.click('#bl-look'); await wait(300);
    assert.match(await page.locator('#bl-e-op').innerText(), /opérateur/);
    assert.ok((await page.locator('#bl-e-target').innerText()).length > 3, 'message sur le numéro ou la référence');
    assert.equal((await calls(page)).length, 0);
    await wait(1200);
  });
  await ok('Ooredoo + numéro +968 avec espaces + montant : la facture est enregistrée payée tout de suite', async () => {
    await page.click('#admin-bills [data-bl-op="OOREDOO"]'); await wait(1300);
    await page.fill('#bl-target', '+968 9123 4567'); await page.click('#bl-look'); await page.waitForSelector('#bl-add', { timeout: 8000 });   // pas de fournisseur : saisie manuelle du montant
    await page.fill('#bl-phone', '+968 9123 4567'); await page.fill('#bl-amt', '12,5');
    await slide(page, '#bl-add'); await page.waitForSelector('#admin-bills .bl-ok', { timeout: 9000 });   /* 20.1.1.43 : glisser pour payer, puis l'écran « Facture payée » */
    const c = (await calls(page))[0];
    assert.equal(c.p_operator, 'OOREDOO'); assert.equal(c.p_phone, '96891234567'); assert.equal(c.p_amount, 12.5); assert.ok(c.p_idempotency_key && c.p_idempotency_key.length >= 8);
    const ok = await page.locator('#admin-bills .bl-ok').innerText();
    assert.match(ok, /Facture payée/); assert.match(ok, /12,500/); assert.match(ok, /Ooredoo/); assert.match(ok, /\+968 9123 4567/); assert.match(ok, /Référence/);
    assert.ok(await page.locator('#admin-bills .bl-smsbox').count(), 'section des SMS réels');
    await page.click('#admin-bills [data-bl-act="done"]'); await page.waitForSelector('#bl-list .bl-row', { state: 'attached', timeout: 8000 });
    const row = await page.locator('#bl-list .bl-row').first().innerText();
    assert.match(row, /Ooredoo/); assert.match(row, /Payée/); assert.match(row, /12[,.]500/);
    assert.equal(await page.locator('#bl-list .bl-row button').count(), 0, 'plus de bouton de confirmation');
  });
  await ok('numéro invalide : refusé avant l’envoi', async () => {
    await page.click('#admin-bills [data-bl-op="OMANTEL"]'); await wait(1300);
    await page.fill('#bl-phone', '12345'); await page.fill('#bl-amt', '5');
    await slide(page, '#bl-add'); await wait(600);
    assert.match(await page.locator('#bl-e-phone').innerText(), /numéro omanais/);
    assert.equal((await calls(page)).length, 1);
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', settle: 900, admin: true, width: 430, height: 932 });
  console.log('\n[administrateur — arabe]');
  await ok('arabe : écran en RTL, note de délai en arabe, logos présents, aucun défilement horizontal', async () => {
    await open(page);
    const d = await page.evaluate(() => ({ dir: document.documentElement.dir, delay: document.getElementById('bl-delay').textContent, imgs: document.querySelectorAll('#admin-bills .xp-tile img').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert.equal(d.dir, 'rtl'); assert.match(d.delay, /8 ساعات/); assert.equal(d.imgs, 4); assert.ok(d.sw <= d.iw, 'défilement horizontal');
  });
  await ok('arabe : le texte du délai de la maquette (8 ساعات, تم الدفع بالفعل) est affiché', async () => {
    const n = await page.evaluate(() => document.getElementById('bl-delay').textContent);
    assert.match(n, /تم الدفع بالفعل/); assert.match(n, /يكفي انتظار تأكيده/);
  });
  await ok('le reçu d’une facture (référence de compte) dit « dépôt de facture payée », pas « transfert » : type, opérateur, numéro', async () => {
    await page.evaluate(async () => {
      const base = window.__txs().find(t => t.kind === 'FIAT_EXTERNAL') || window.__txs()[0], t = JSON.parse(JSON.stringify(base));
      Object.assign(t, { id: 'tx-awasr', reference: 'OMT03203203', kind: 'FIAT_EXTERNAL', direction: 'OUT', status: 'CONFIRMED', asset: 'OMR', amount: 152, total: 152, fee: 0, counterparty_name: null, counterparty_yor_id: null, created_at: new Date().toISOString(),
        meta: { confirm: 'DIRECT', flow: 'ADMIN_BILL', operator: 'AWASR', recipientName: 'AWASR Internet', accountRef: '400000030384' } });
      window.__txs().unshift(t); await AuthEngine.hydrateRuntime(); ReceiptView.openRef('OMT03203203');
    });
    await wait(3500);
    const txt = await page.evaluate(() => { const h = document.querySelector('#rcx'); return h && h.shadowRoot ? h.shadowRoot.textContent : ''; });
    assert.match(txt, /تم دفع الفاتورة/); assert.match(txt, /دفع فاتورة/); assert.match(txt, /Awasr/); assert.match(txt, /400000030384/); assert.doesNotMatch(txt, /تحويل/);
    assert.doesNotMatch(txt, /المناطق الزمنية/, 'la note de délai n\'est pas sur le reçu du kit (rien qui ne vienne du serveur)');
  });
  await ok('la page Transferts dit « دفع فاتورة » pour une facture (pas « تحويل أموال »), pour les deux façons de l\'enregistrer', async () => {
    await page.evaluate(async () => {
      const base = window.__txs().find(t => t.kind === 'FIAT_EXTERNAL') || window.__txs()[0], t = JSON.parse(JSON.stringify(base));
      Object.assign(t, { id: 'tx-om', reference: 'OMT0188700', kind: 'FIAT_EXTERNAL', direction: 'OUT', status: 'CONFIRMED', asset: 'OMR', amount: 20, total: 20, fee: 0, counterparty_name: null, counterparty_yor_id: null, created_at: new Date().toISOString(),
        meta: { confirm: 'DIRECT', flow: 'ADMIN_DIRECT', channel: 'NUMBER', operator: 'OMANTEL', phone: '96891234567', billReference: 'OMT0188', recipientName: 'Facture OMANTEL', bankName: 'OMANTEL' } });
      window.__txs().unshift(t); await AuthEngine.hydrateRuntime(); R.go('transfers', { force: true });
    });
    await wait(2000);
    const rows = await page.$$eval('#transfers.active .tx-row', a => a.map(r => r.textContent.replace(/\s+/g, ' ')));
    const bills = rows.filter(r => /OMANTEL|AWASR/.test(r));
    assert.equal(bills.length, 2, JSON.stringify(rows.slice(0, 4)));
    for (const r of bills) { assert.ok(r.includes('دفع فاتورة'), r); assert.ok(!r.includes('تحويل أموال'), r); }
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, width: 430, height: 932 });
  console.log('\n[utilisateur ordinaire]');
  await ok('un utilisateur ordinaire n’a pas l’écran des factures (renvoyé à l’accueil)', async () => {
    await page.evaluate(() => { R.go('admin-bills', { force: true }); }); await wait(1500);
    assert.equal(await page.locator('#admin-bills .xp-tile').count(), 0);
  });
  await ctx.close();
}
{
  console.log('\n[animation de changement de thème]');
  await ok('la feuille de style définit le dévoilement circulaire et respecte « réduire les animations »', async () => {
    const css = fs.readFileSync('css/dyt-theme-fx.css', 'utf8');
    assert.match(css, /dyt-theme-reveal/); assert.match(css, /prefers-reduced-motion: reduce/); assert.match(css, /clip-path: circle/);
    const built = fs.readFileSync('css/app.css', 'utf8'); assert.match(built, /dyt-theme-reveal/);
    const js = fs.readFileSync('js/features/kit-settings.js', 'utf8'); assert.match(js, /prefers-reduced-motion: reduce/); assert.match(js, /data-theme-fx/);
  });
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
