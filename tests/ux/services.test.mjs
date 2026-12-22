/* Amvora 20.1.1.19 — SERVICES : Ooredoo, Omantel, Awasr (factures), Orange Money, Wave (mobile money), Likecard (cartes cadeaux).
   Demande du propriétaire (09/12/2026) : des boutons à logos sur le site ET dans l'application ; seul l'administrateur confirme.
   Ce que la suite garantit :
   - l'accueil montre six boutons de même taille, les cinq logos officiels chargés et contenus dans leur plaque (jamais rognés), et
     Likecard en pastille au nom (aucun logo inventé) ; l'écran Services montre quinze tuiles, légendes entières ;
   - chaque formulaire contrôle ses champs AVANT l'envoi (numéro omanais, référence Awasr, pays + longueur du numéro, nom de carte, montant,
     solde) et n'envoie rien tant qu'un champ est faux ;
   - l'envoi dit « En cours » (jamais « administrateur »), met le montant de côté, garde la même clé si la réponse se perd (une seule demande),
     l'annulation demande deux touchers et rend le montant ;
   - l'administrateur confirme ou refuse (motif exigé) ; la personne voit « Confirmé » / « Refusé » + le message, le reçu est une facture /
     un transfert / une carte, jamais autre chose ;
   - arabe : sens inversé, flèche de la tuile du bon côté ; mouvement réduit : aucune animation ; aucune ombre (2D à plat) ;
   - petit écran (360 × 740) : aucun défilement horizontal. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const cur = page => page.evaluate(() => R.current());
const calls = page => page.evaluate(() => window.__svcCalls || []);
const bal = page => page.evaluate(async () => { await AuthEngine.hydrateRuntime(); const a = mainAccount(); return { av: a.availableBalance, rs: a.reservedBalance, tot: a.balance }; });
const go = async (page, id, sel) => { await page.evaluate(i => R.go(i, { force: true }), id); if (sel) await page.waitForSelector(sel, { state: 'attached', timeout: 8000 }); await wait(700); };
const openSvc = async (page, id) => { await page.evaluate(i => SvcHub.open(i), id); await page.waitForSelector('#svc-form.active #sv-amt', { state: 'attached', timeout: 8000 }); await wait(500); };
const fill = async (page, o) => { for (const [k, v] of Object.entries(o)) await page.fill(k, v); };
const errOf = (page, k) => page.locator('#sv-e-' + k).innerText();
const next = async page => { await page.click('#sv-next'); await wait(1000); };
const noHScroll = async page => { const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })); assert.ok(w.sw <= w.iw, 'défilement horizontal : ' + JSON.stringify(w)); };
const tr = (page, k) => page.evaluate(x => TR[LANG][x], k);
const rpcLater = (page, args) => page.evaluate(a => sb.rpc('service_request_create', a), args);

/* ======================================================================================================================== */
{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, width: 390, height: 844 });
  console.log('\n[personne ordinaire — français, 390 × 844]');

  await ok('l’accueil montre quinze boutons de même taille : quatorze logos SVG chargés sur la couleur de la marque, Likecard en pastille au nom (aucun logo inventé)', async () => {
    await go(page, 'home', '.sv-strip .sv-chip');
    await page.evaluate(() => { document.querySelector('.sv-strip').scrollLeft = 9999; }); await wait(500);
    const chips = await page.$$eval('.sv-strip .sv-chip', a => a.map(b => { const im = b.querySelector('img'); return { id: b.getAttribute('data-svc-open'), name: b.querySelector('span:last-child').textContent.trim(), src: im ? im.getAttribute('src') : null,
      nm: !!b.querySelector('.sv-nm'), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), loaded: im ? (im.complete && im.naturalWidth > 0) : null }; }));
    assert.deepEqual(chips.map(c => c.id), ['OOREDOO', 'OMANTEL', 'AWASR', 'ORANGE_MONEY', 'WAVE', 'LIKECARD', 'OPAY', 'PALMPAY', 'PAGA', 'MONIEPOINT', 'KUDA', 'MTN_MOMO', 'AIRTEL_MONEY', 'ZELLE', 'MONEYGRAM']);
    assert.deepEqual(chips.map(c => c.name), ['Ooredoo', 'Omantel', 'Awasr', 'Orange Money', 'Wave', 'Likecard', 'OPay', 'PalmPay', 'Paga', 'Moniepoint', 'Kuda', 'MTN MoMo', 'Airtel Money', 'Zelle', 'MoneyGram']);
    const F = { OOREDOO: 'ooredoo', OMANTEL: 'omantel', AWASR: 'awasr', ORANGE_MONEY: 'orange', WAVE: 'wave', OPAY: 'opay', PALMPAY: 'palmpay', PAGA: 'paga', MONIEPOINT: 'moniepoint', KUDA: 'kuda', MTN_MOMO: 'mtn-momo', AIRTEL_MONEY: 'airtel', ZELLE: 'zelle', MONEYGRAM: 'moneygram' };
    for (const c of chips) if (c.id === 'LIKECARD') { assert.equal(c.src, null, 'Likecard : aucun fichier de logo'); assert.equal(c.nm, true, 'Likecard : pastille au nom'); }
      else { assert.equal(c.src, 'assets/logos/svc/' + F[c.id] + '.svg'); assert.equal(c.loaded, true, c.id + ' : logo chargé'); assert.equal(c.nm, false); }
    const plates = await page.$$eval('.sv-strip .sv-logo.bm', a => a.map(e => getComputedStyle(e).backgroundColor)); assert.equal(plates.length, 14); plates.forEach(c => assert.ok(!/^rgb\(255, 255, 255\)$|^rgba\(.*, 0\)$/.test(c), 'plaque blanche ou transparente : ' + c));
    assert.equal(new Set(chips.map(c => c.w)).size, 1, 'largeurs inégales : ' + chips.map(c => c.w)); assert.equal(new Set(chips.map(c => c.h)).size, 1, 'hauteurs inégales : ' + chips.map(c => c.h));
  });
  await ok('chaque logo est posé DANS sa plaque, en « contain » (le logo carré d’Awasr et de Wave n’est plus rogné) ; accueil sans défilement horizontal', async () => {
    const rows = await page.$$eval('.sv-strip .sv-logo img', a => a.map(im => { const r = im.getBoundingClientRect(), p = im.parentElement.getBoundingClientRect(); return { fit: getComputedStyle(im).objectFit,
      inside: r.left >= p.left - .5 && r.right <= p.right + .5 && r.top >= p.top - .5 && r.bottom <= p.bottom + .5 }; }));
    assert.equal(rows.length, 14); rows.forEach(r => { assert.equal(r.fit, 'contain'); assert.equal(r.inside, true); });
    await noHScroll(page);
  });
  await ok('« Voir tout » ouvre l’écran Services : quinze tuiles, légendes entières, liste vide, rien sur un administrateur', async () => {
    await page.click('#home .om-sh [data-nav="svc"]');   /* 20.1.1.36 : « Tout voir » des Nouveautés (accueil OMPay) */ await page.waitForSelector('#svc.active .sv-tile', { state: 'attached', timeout: 8000 }); await wait(900);
    assert.equal(await cur(page), 'svc');
    const tiles = await page.$$eval('#svc .sv-tile > b', a => a.map(b => ({ n: b.textContent.trim(), nh: Math.round(b.getBoundingClientRect().height), cut: b.scrollWidth > b.closest('.sv-tile').clientWidth })));   /* 20.1.1.65 : rangées par famille, le type est dans le titre */
    assert.deepEqual(tiles.map(x => x.n), ['Ooredoo', 'Omantel', 'Awasr', 'Orange Money', 'Wave', 'OPay', 'PalmPay', 'Paga', 'Moniepoint', 'Kuda', 'MTN MoMo', 'Airtel Money', 'Zelle', 'MoneyGram', 'Likecard']);
    tiles.forEach(x => { assert.ok(x.nh <= 22, x.n + ' : nom sur plusieurs lignes'); assert.equal(x.cut, false, x.n + ' : nom coupé'); });
    assert.match(await page.locator('#sv-list').innerText(), /Aucune demande/);
    assert.doesNotMatch(await page.locator('#svc').innerText(), /admin/i, 'une personne ordinaire ne voit jamais le mot administrateur');
    await noHScroll(page);
  });
  await ok('tuiles à plat, au plus une ombre douce sur les cartes d’accueil (20.1.1.71) ; la cascade d’apparition est active hors « réduire les animations »', async () => {
    const r = await page.evaluate(() => [...document.querySelectorAll('#svc .sv-tile, #svc .sv-logo')].map(e => { const c = getComputedStyle(e); return c.boxShadow + '|' + c.filter + '|' + c.textShadow; }));
    r.forEach(x => assert.equal(x, 'none|none|none', x));
    await go(page, 'home', '.sv-strip .sv-chip');
    const sh = await page.evaluate(() => [...document.querySelectorAll('.sv-chip')].map(e => getComputedStyle(e).boxShadow));
    sh.forEach(x => assert.ok((v => v === 'none' || (!/inset/.test(v) && [...v.matchAll(/rgba\([^)]*,\s*([\d.]+)\)/g)].every(m => +m[1] <= 0.22)))(x), 'ombre lourde : ' + x));
  });

  await ok('Ooredoo : champs vides → deux messages, rien n’est envoyé ; numéro faux, montant faux, solde dépassé : refusés avant l’envoi', async () => {
    await go(page, 'svc', '#svc.active .sv-tile'); await page.click('#svc [data-svc-open="OOREDOO"]'); await page.waitForSelector('#svc-form.active #sv-amt', { state: 'attached' }); await wait(500);
    assert.match(await page.locator('#svc-form .sv-head').innerText(), /Ooredoo/);
    await next(page);
    assert.equal(await errOf(page, 'target'), await tr(page, 'sv.e.invalid_phone')); assert.equal(await errOf(page, 'amount'), await tr(page, 'sv.e.invalid_amount'));
    await fill(page, { '#sv-target': '12345', '#sv-amt': '5' }); await next(page);
    assert.equal(await errOf(page, 'target'), await tr(page, 'sv.e.invalid_phone'));
    await fill(page, { '#sv-target': '8123 4567' }); await next(page);                                  /* un numéro omanais commence par 7 ou 9 */
    assert.equal(await errOf(page, 'target'), await tr(page, 'sv.e.invalid_phone'));
    await fill(page, { '#sv-target': '9123 4567', '#sv-amt': 'abc' }); await next(page);
    assert.equal(await errOf(page, 'amount'), await tr(page, 'sv.e.invalid_amount'));
    await fill(page, { '#sv-amt': '0,0001' }); await next(page);
    assert.equal(await errOf(page, 'amount'), await tr(page, 'sv.e.invalid_amount'));
    await fill(page, { '#sv-amt': '999999' }); await next(page);
    assert.equal(await errOf(page, 'amount'), await tr(page, 'sv.e.insufficient_balance'));
    assert.equal((await calls(page)).length, 0, 'aucun appel serveur tant qu’un champ est faux');
    assert.equal(await cur(page), 'svc-form');
  });
  await ok('le numéro omanais est lu comme le serveur : 8 chiffres en 7 / 9, avec ou sans 968, +968, 00968', async () => {
    const r = await page.evaluate(() => ['9123 4567', '+968 9123 4567', '0096891234567', '96891234567', '71234567', '81234567', '1234567', '9123456', '968812345678', ''].map(x => SvcHub.phoneOf(x)));
    assert.deepEqual(r, ['96891234567', '96891234567', '96891234567', '96891234567', '96871234567', '', '', '', '', '']);
  });
  await ok('Ooredoo : vérification (service, numéro, montant, mise de côté) → Modifier garde la saisie → Envoyer : UN appel, la bonne charge, « En cours »', async () => {
    await fill(page, { '#sv-amt': '12,5' }); await next(page);
    assert.equal(await page.locator('#svc-form [role="alert"]:not(:empty)').count(), 0);
    const rev = await page.locator('#svc-form .wd-sum').innerText();
    assert.match(rev, /Ooredoo/); assert.match(rev, /\+968 9123 4567/); assert.match(rev, /12[,.]500/);
    assert.match(await page.locator('#svc-form .sv-note').innerText(), /mis de côté/);
    await page.click('[data-svc-edit]'); await wait(700);
    assert.equal(await page.inputValue('#sv-target'), '9123 4567'); assert.equal(await page.inputValue('#sv-amt'), '12,5');   /* « Modifier » ne perd rien */
    await next(page); await page.click('#sv-send'); await page.waitForSelector('#svc-form .sv-hero', { state: 'attached', timeout: 8000 }); await wait(900);
    const c = await calls(page); assert.equal(c.length, 1);
    assert.equal(c[0].p_service, 'OOREDOO'); assert.equal(c[0].p_target, '96891234567'); assert.equal(c[0].p_amount, 12.5); assert.equal(c[0].p_country, null); assert.equal(c[0].p_recipient, null); assert.equal(c[0].p_detail, null);
    assert.ok(c[0].p_key && c[0].p_key.length >= 8, 'clé d’idempotence');
    const done = await page.locator('#svc-form').innerText();
    assert.match(done, /Demande en cours/); assert.match(done, /SV-TEST1001/); assert.match(done, /12[,.]500/); assert.match(done, /En cours/);
    assert.doesNotMatch(done, /admin/i);
    const b = await bal(page); assert.equal(b.av, 1272); assert.equal(b.rs, 12.5); assert.equal(b.tot, 1284.5);
    await noHScroll(page);
  });
  await ok('Mes demandes : « En cours » avec le logo, la référence et le montant ; annuler demande deux touchers puis rend le montant', async () => {
    await page.click('[data-svc-mine]'); await page.waitForSelector('#sv-list .sv-row', { state: 'attached', timeout: 8000 }); await wait(900);
    const row = await page.locator('#sv-list .sv-row').first().innerText();
    assert.match(row, /Ooredoo/); assert.match(row, /En cours/); assert.match(row, /12[,.]500/); assert.match(row, /SV-TEST1001/);
    assert.equal(await page.locator('#sv-list .sv-row img').first().getAttribute('src'), 'assets/logos/svc/ooredoo.svg');
    await page.click('[data-svc-cancel]'); await wait(500);
    assert.match(await page.locator('[data-svc-cancel]').innerText(), /Touchez encore/);
    assert.match(await page.locator('#sv-list .sv-row').first().innerText(), /En cours/, 'un seul toucher n’annule rien');
    await page.click('[data-svc-cancel]'); await wait(1400);
    assert.match(await page.locator('#sv-list .sv-row').first().innerText(), /Annulé/);
    assert.equal(await page.locator('[data-svc-cancel]').count(), 0);
    const b = await bal(page); assert.equal(b.av, 1284.5); assert.equal(b.rs, 0);
  });

  await ok('réponse perdue après l’envoi : la même clé est rejouée, UNE seule demande existe, le montant n’est mis de côté qu’une fois', async () => {
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'OMANTEL');
    await fill(page, { '#sv-target': '+968 7123 4567', '#sv-amt': '3' }); await next(page);
    await page.evaluate(() => { const o = sb.rpc.bind(sb); let n = 0; sb.rpc = (name, a) => { const p = o(name, a); if (name === 'service_request_create' && n++ === 0) return p.then(() => { throw new TypeError('Failed to fetch'); }); return p; }; });
    await page.click('#sv-send'); await wait(1300);
    assert.match(await page.locator('#svc-form .wd-err').innerText(), /Pas de réponse du serveur/);
    assert.equal(await page.locator('#svc-form .sv-hero').count(), 0, 'pas de faux « envoyé »');
    await page.click('#sv-send'); await page.waitForSelector('#svc-form .sv-hero', { state: 'attached', timeout: 8000 }); await wait(700);
    const c = await calls(page); assert.equal(c.length, 3); assert.equal(c[1].p_key, c[2].p_key, 'même clé rejouée');
    const rows = await page.evaluate(() => window.__svc.filter(r => r.status === 'PENDING')); assert.equal(rows.length, 1);
    const b = await bal(page); assert.equal(b.av, 1281.5); assert.equal(b.rs, 3);
    await page.evaluate(() => { SvcHub.state.f = null; });
  });
  await ok('Awasr : numéro de mobile OU référence de compte (12 chiffres) acceptés, texte trop court refusé', async () => {
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'AWASR');
    await fill(page, { '#sv-target': 'ab', '#sv-amt': '2' }); await next(page);
    assert.equal(await errOf(page, 'target'), await tr(page, 'sv.e.invalid_phone'));
    await fill(page, { '#sv-target': '400000030384' }); await next(page);
    assert.equal(await page.locator('#svc-form [role="alert"]:not(:empty)').count(), 0);
    assert.match(await page.locator('#svc-form .wd-sum').innerText(), /400000030384/);
    await page.evaluate(() => { SvcHub.state.f = null; });
  });
  await ok('Orange Money / Wave : le pays change le préfixe, la longueur du numéro est contrôlée (CI 10, SN 9, ML 8)', async () => {
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'ORANGE_MONEY');
    assert.equal(await page.locator('#sv-dial').innerText(), '+225');
    await page.click('[data-svc-country="SN"]'); await wait(300);
    assert.equal(await page.locator('#sv-dial').innerText(), '+221'); assert.equal(await page.getAttribute('[data-svc-country="SN"]', 'aria-pressed'), 'true');
    await fill(page, { '#sv-target': '77 123 45 6', '#sv-amt': '7,25' }); await next(page);                 /* 8 chiffres : trop court pour le Sénégal */
    assert.equal(await errOf(page, 'target'), await tr(page, 'sv.e.invalid_phone'));
    await page.click('[data-svc-country="ML"]'); await wait(300); assert.equal(await page.locator('#sv-dial').innerText(), '+223');
    await fill(page, { '#sv-target': '77 123 45 67' }); await next(page);                                      /* 9 chiffres : trop long pour le Mali */
    assert.equal(await errOf(page, 'target'), await tr(page, 'sv.e.invalid_phone'));
    await page.click('[data-svc-country="CI"]'); await wait(300); assert.equal(await page.locator('#sv-dial').innerText(), '+225');
    await fill(page, { '#sv-target': '07 12 34 56 78' }); await next(page);                                    /* 10 chiffres : valable pour la Côte d’Ivoire */
    assert.equal(await page.locator('#svc-form [role="alert"]:not(:empty)').count(), 0);
    await page.click('[data-svc-edit]'); await wait(700);
    await page.click('[data-svc-country="SN"]'); await wait(300);
    await fill(page, { '#sv-target': '+221 77 123 45 67', '#sv-rec': 'Moussa Diop' }); await next(page);       /* le préfixe saisi est reconnu */
    const rev = await page.locator('#svc-form .wd-sum').innerText();
    assert.match(rev, /Orange Money/); assert.match(rev, /Sénégal/); assert.match(rev, /\+221 771234567/); assert.match(rev, /Moussa Diop/); assert.match(rev, /7[,.]250/);
    const n0 = (await calls(page)).length;
    await page.click('#sv-send'); await page.waitForSelector('#svc-form .sv-hero', { state: 'attached', timeout: 8000 }); await wait(600);
    const c = (await calls(page)).slice(n0); assert.equal(c.length, 1);
    assert.equal(c[0].p_service, 'ORANGE_MONEY'); assert.equal(c[0].p_target, '221771234567'); assert.equal(c[0].p_country, 'SN'); assert.equal(c[0].p_recipient, 'Moussa Diop'); assert.equal(c[0].p_amount, 7.25); assert.equal(c[0].p_detail, null);
    await page.evaluate(() => { SvcHub.state.f = null; });
  });
  await ok('Nigeria et États-Unis : OPay n’offre que le Nigeria (0803… devient 803…, +234), Zelle que les États-Unis (+1), MoneyGram cinq pays ; chacun a son logo', async () => {
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'OPAY');
    assert.equal(await page.locator('#svc-form .sv-head img').getAttribute('src'), 'assets/logos/svc/opay.svg');
    assert.deepEqual(await page.$$eval('#svc-form [data-svc-country]', a => a.map(b => b.getAttribute('data-svc-country'))), ['NG']);
    assert.equal(await page.locator('#sv-dial').innerText(), '+234');
    assert.equal(await page.locator('#svc-form [data-svc-country] img').first().getAttribute('src'), 'assets/flags/ng.png');
    await fill(page, { '#sv-target': '0803 123 4567', '#sv-amt': '5' }); await next(page);
    assert.match(await page.locator('#svc-form .wd-sum').innerText(), /OPay/); assert.match(await page.locator('#svc-form .wd-sum').innerText(), /\+234 8031234567/);
    const n0 = (await calls(page)).length;
    await page.click('#sv-send'); await page.waitForSelector('#svc-form .sv-hero', { state: 'attached', timeout: 8000 }); await wait(600);
    const c = (await calls(page)).slice(n0); assert.equal(c.length, 1);
    assert.equal(c[0].p_service, 'OPAY'); assert.equal(c[0].p_target, '2348031234567'); assert.equal(c[0].p_country, 'NG'); assert.equal(c[0].p_amount, 5);
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'ZELLE');
    assert.deepEqual(await page.$$eval('#svc-form [data-svc-country]', a => a.map(b => b.getAttribute('data-svc-country'))), ['US']);
    assert.equal(await page.locator('#svc-form .sv-head img').count(), 1, 'Zelle : logo officiel'); assert.equal(await page.locator('#sv-dial').innerText(), '+1');
    await fill(page, { '#sv-target': '212 555 0100', '#sv-amt': '3' }); await next(page);
    assert.match(await page.locator('#svc-form .wd-sum').innerText(), /\+1 2125550100/);
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'MONEYGRAM');
    assert.deepEqual(await page.$$eval('#svc-form [data-svc-country]', a => a.map(b => b.getAttribute('data-svc-country'))), ['US', 'NG', 'CI', 'SN', 'ML']);
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'AIRTEL_MONEY');
    assert.equal(await page.locator('#svc-form .sv-head img').count(), 1, 'Airtel Money : logo fourni');
  });
  await ok('Likecard : nom de carte exigé (3 caractères), charge sans numéro ni pays', async () => {
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'LIKECARD');
    assert.equal(await page.locator('#svc-form .sv-head .sv-nm').count(), 1, 'pastille au nom, jamais un logo inventé');
    await fill(page, { '#sv-card': 'PS', '#sv-amt': '20' }); await next(page);
    assert.equal(await errOf(page, 'card'), await tr(page, 'sv.e.invalid_card'));
    await fill(page, { '#sv-card': 'PlayStation 25 USD' }); await next(page);
    assert.match(await page.locator('#svc-form .wd-sum').innerText(), /PlayStation 25 USD/);
    const n0 = (await calls(page)).length;
    await page.click('#sv-send'); await page.waitForSelector('#svc-form .sv-hero', { state: 'attached', timeout: 8000 }); await wait(600);
    const c = (await calls(page)).slice(n0); assert.equal(c.length, 1);
    assert.equal(c[0].p_service, 'LIKECARD'); assert.equal(c[0].p_target, null); assert.equal(c[0].p_country, null); assert.equal(c[0].p_detail, 'PlayStation 25 USD'); assert.equal(c[0].p_amount, 20);
    await page.evaluate(() => { SvcHub.state.f = null; });
  });
  await ok('limites du serveur : montant hors limites (501) et plus de 5 demandes en cours → message clair, la clé est renouvelée, rien de mis de côté', async () => {
    const before = await bal(page);
    await go(page, 'svc', '#svc.active .sv-tile'); await openSvc(page, 'OOREDOO');
    await fill(page, { '#sv-target': '9123 4567', '#sv-amt': '501' }); await next(page);
    const k1 = await page.evaluate(() => SvcHub.state.f.idem);
    await page.click('#sv-send'); await wait(1300);
    assert.equal(await page.locator('#svc-form .wd-err').innerText(), await tr(page, 'sv.e.amount_out_of_range'));
    assert.notEqual(await page.evaluate(() => SvcHub.state.f.idem), k1, 'après un refus définitif, une nouvelle clé');
    assert.deepEqual(await bal(page), before);
    /* trois demandes ouvertes déjà (Omantel, Orange Money, Likecard) : deux de plus, puis la sixième est refusée */
    for (const k of ['a', 'b']) await rpcLater(page, { p_service: 'OOREDOO', p_target: '96891234567', p_amount: 1, p_country: null, p_recipient: null, p_detail: null, p_key: 'test-fill-' + k });
    await page.click('[data-svc-edit]'); await wait(600); await fill(page, { '#sv-amt': '1' }); await next(page);
    await page.click('#sv-send'); await wait(1300);
    assert.equal(await page.locator('#svc-form .wd-err').innerText(), await tr(page, 'sv.e.too_many_open'));
    await page.evaluate(() => { SvcHub.state.f = null; });
  });
  await ok('services coupés côté serveur : message clair, aucune fausse confirmation', async () => {
    const { ctx: c2, page: p2 } = await openApp(browser, url, { lang: 'fr', settle: 700, width: 390, height: 844, svcDisabled: true });
    await p2.evaluate(() => SvcHub.open('WAVE')); await p2.waitForSelector('#svc-form.active #sv-amt', { state: 'attached' }); await wait(500);
    await fill(p2, { '#sv-target': '0712345678', '#sv-amt': '2' }); await next(p2);
    await p2.click('#sv-send'); await wait(1300);
    assert.equal(await p2.locator('#svc-form .wd-err').innerText(), await tr(p2, 'sv.e.services_disabled'));
    assert.equal(await p2.locator('#svc-form .sv-hero').count(), 0);
    await c2.close();
  });
  await ctx.close();
}

/* ======================================================================================================================== */
{
  const { ctx, page } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true, width: 430, height: 932 });
  console.log('\n[administrateur — français, 430 × 932]');
  const create = (svc, o) => rpcLater(page, Object.assign({ p_service: svc, p_target: null, p_amount: 1, p_country: null, p_recipient: null, p_detail: null, p_key: 'adm-' + svc + '-' + Math.random() }, o));
  await ok('deux demandes en cours arrivent dans l’onglet Services : logo, nom, montant, numéro, deux boutons (Confirmer / Refuser)', async () => {
    await create('OOREDOO', { p_target: '96891234567', p_amount: 20 });
    await create('LIKECARD', { p_detail: 'Netflix 15 USD', p_amount: 6.5 });
    await go(page, 'dy-control', '#dy-control .adm-tabs [data-adm="svc"]');
    await page.click('#dy-control .adm-tabs [data-adm="svc"]'); await page.waitForSelector('[data-svc-item]', { state: 'attached', timeout: 8000 }); await wait(700);
    const items = await page.$$eval('[data-svc-item]', a => a.map(x => ({ t: x.innerText, img: !!x.querySelector('.sv-logo img'), pill: !!x.querySelector('.sv-nm'), btns: [...x.querySelectorAll('[data-ad]')].map(b => b.getAttribute('data-ad')) })));
    assert.equal(items.length, 2);
    const oo = items.find(i => /Ooredoo/.test(i.t)), lk = items.find(i => /Likecard/.test(i.t));
    assert.ok(oo && lk); assert.match(oo.t, /\+968 9123 4567/); assert.match(oo.t, /20[,.]000/); assert.equal(oo.img, true); assert.deepEqual(oo.btns, ['s-confirm', 's-refuse']);
    assert.match(lk.t, /Netflix 15 USD/); assert.equal(lk.pill, true); assert.equal(lk.img, false);
    assert.match(oo.t, /En attente/, 'état affiché en clair, pas le code PENDING'); assert.doesNotMatch(oo.t, /PENDING/);
  });
  await ok('Confirmer : une référence du prestataire (facultative) est demandée ; le solde est débité, le reçu écrit, la demande quitte la liste « En cours »', async () => {
    await page.click('[data-svc-item="svc-1"] [data-ad="s-confirm"]'); await page.waitForSelector('#ad-in', { state: 'attached' }); await wait(500);
    await page.fill('#ad-in', 'EXT-77'); await page.click('#ad-go'); await wait(1600);
    const d = await page.evaluate(() => window.__svcDecides); assert.equal(d.length, 1);
    assert.deepEqual(d[0], { p_id: 'svc-1', p_confirm: true, p_note: null, p_ext_ref: 'EXT-77' });
    assert.equal(await page.locator('[data-svc-item="svc-1"]').count(), 0);
    const b = await bal(page); assert.equal(b.tot, 1264.5); assert.equal(b.rs, 6.5);
    await page.click('#dy-control [data-flt="CONFIRMED"], #dy-control .chips [data-v="CONFIRMED"]').catch(() => {});
  });
  await ok('Refuser : le motif est exigé (3 caractères) ; le montant revient sur le solde', async () => {
    await page.click('[data-svc-item="svc-2"] [data-ad="s-refuse"]'); await page.waitForSelector('#ad-in', { state: 'attached' }); await wait(500);
    await page.fill('#ad-in', 'ab'); await page.click('#ad-go'); await wait(500);
    assert.ok((await page.locator('#ad-err').innerText()).length > 0, 'motif trop court refusé');
    assert.equal((await page.evaluate(() => window.__svcDecides)).length, 1, 'rien n’est envoyé sans motif');
    await page.fill('#ad-in', 'Carte indisponible'); await page.click('#ad-go'); await wait(1600);
    const d = await page.evaluate(() => window.__svcDecides); assert.equal(d.length, 2);
    assert.deepEqual(d[1], { p_id: 'svc-2', p_confirm: false, p_note: 'Carte indisponible', p_ext_ref: null });
    const b = await bal(page); assert.equal(b.tot, 1264.5); assert.equal(b.rs, 0); assert.equal(b.av, 1264.5);
  });
  await ok('la personne voit « Confirmé » et « Refusé » (avec le message), jamais « administrateur » ; le reçu est une facture, la liste dit « Paiement de facture »', async () => {
    await go(page, 'svc', '#svc.active .sv-tile'); await page.waitForSelector('#sv-list .sv-row', { state: 'attached', timeout: 8000 }); await wait(1200);
    const rows = await page.$$eval('#sv-list .sv-row', a => a.map(x => x.innerText));
    const oo = rows.find(r => /Ooredoo/.test(r)), lk = rows.find(r => /Likecard/.test(r));
    assert.match(oo, /Confirmé/); assert.match(lk, /Refusé/); assert.match(lk, /Carte indisponible/);
    assert.doesNotMatch(rows.join(' '), /admin/i);
    const r = await page.evaluate(() => { const t = Runtime.transactions.find(x => /^OMT02337/.test(x.reference || '')); return t ? { type: rcOperation(t, t).type, label: opLabel(t) } : null; });
    assert.ok(r, 'l’opération confirmée est dans l’historique'); assert.equal(r.type, 'bill'); assert.equal(r.label, 'Paiement de facture');
  });
  await ok('notifications : « Demande confirmée » / « Demande refusée » + motif ; l’administrateur est averti d’une demande ; aucun mot « administrateur » côté personne', async () => {
    const v = await page.evaluate(() => [
      notifView({ type: 'SERVICE_DECISION', data: { status: 'CONFIRMED', service: 'OOREDOO', amount: 20, currency: 'OMR' } }),
      notifView({ type: 'SERVICE_DECISION', data: { status: 'REFUSED', service: 'LIKECARD', amount: 6.5, currency: 'OMR', reason: 'Carte indisponible' } }),
      notifView({ type: 'SERVICE_REQUEST', data: { service: 'WAVE', amount: 5, currency: 'OMR', from: 'Amira' } })]);
    assert.equal(v[0].title, 'Demande confirmée'); assert.match(v[0].message, /Ooredoo/); assert.match(v[0].message, /confirmée/);
    assert.equal(v[1].title, 'Demande refusée'); assert.match(v[1].message, /Likecard/); assert.match(v[1].message, /Carte indisponible/);
    assert.match(v[2].message, /Amira/); assert.match(v[2].message, /Wave/);
    assert.doesNotMatch(v[0].message + v[1].message, /admin/i);
  });
  await ok('reçus : mobile money = transfert vers un numéro, carte cadeau = carte (le type du reçu suit le service)', async () => {
    const r = await page.evaluate(() => {
      const base = { kind: 'FIAT_EXTERNAL', flow: 'SERVICE', asset: 'OMR', amount: 7.25, status: 'CONFIRMED', direction: 'OUT', reference: 'OMT02337999', createdAt: Date.now() };
      return { mm: rcOperation(Object.assign({}, base, { serviceKind: 'MOBILE_MONEY', serviceName: 'Orange Money', recipientName: 'Moussa Diop', phone: '221771234567' })).type,
        gift: rcOperation(Object.assign({}, base, { serviceKind: 'GIFT_CARD', serviceName: 'Likecard', detail: 'PlayStation 25 USD' })).type,
        bill: rcOperation(Object.assign({}, base, { serviceKind: 'BILL', serviceName: 'Awasr', accountRef: '400000030384' })).type };
    });
    assert.deepEqual(r, { mm: 'transfer', gift: 'gift', bill: 'bill' });
  });
  await ctx.close();
}

/* ======================================================================================================================== */
{
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', settle: 900, width: 390, height: 844 });
  console.log('\n[arabe — sens inversé, 390 × 844]');
  await ok('écran Services en arabe : familles en arabe, première tuile à droite, aucun défilement horizontal', async () => {
    await go(page, 'svc', '#svc.active .sv-tile');
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    assert.deepEqual(await page.$$eval('#svc .sv-fam h2', a => a.map(x => x.textContent)), ['الفواتير', 'غرب أفريقيا', 'نيجيريا', 'دولي', 'بطاقات الهدايا']);
    assert.equal(await page.evaluate(() => { const [a, b] = document.querySelectorAll('#svc .sv-tile'); return a.getBoundingClientRect().left > b.getBoundingClientRect().left; }), true);
    await noHScroll(page);
  });
  await ok('formulaire en arabe : numéro et montant restent de gauche à droite, le prochain champ est atteignable', async () => {
    await openSvc(page, 'ORANGE_MONEY');
    assert.equal(await page.getAttribute('#sv-target', 'dir'), 'ltr');
    assert.match(await page.locator('#svc-form .sv-head').innerText(), /Orange Money/);
    await noHScroll(page);
  });
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { lang: 'en', settle: 900, width: 360, height: 740, reduced: true });
  console.log('\n[anglais — petit écran 360 × 740, « réduire les animations »]');
  await ok('accueil et écran Services tiennent sur 360 px : aucun défilement horizontal, noms et légendes entiers, aucune animation', async () => {
    await go(page, 'home', '.sv-strip .sv-chip'); await noHScroll(page);
    assert.deepEqual(await page.$$eval('.sv-chip span:last-child', a => a.map(x => x.textContent.trim())), ['Ooredoo', 'Omantel', 'Awasr', 'Orange Money', 'Wave', 'Likecard', 'OPay', 'PalmPay', 'Paga', 'Moniepoint', 'Kuda', 'MTN MoMo', 'Airtel Money', 'Zelle', 'MoneyGram']);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.sv-chip')).animationName), 'none');
    await go(page, 'svc', '#svc.active .sv-tile'); await noHScroll(page);
    const t = await page.$$eval('#svc .sv-tile > b', a => a.map(b => ({ n: b.textContent.trim(), nh: Math.round(b.getBoundingClientRect().height), cut: b.scrollWidth > b.closest('.sv-tile').clientWidth, an: getComputedStyle(b.closest('.sv-tile')).animationName })));
    assert.equal(t.length, 15); t.forEach(x => { assert.ok(x.nh <= 22, x.n + ' sur une ligne'); assert.equal(x.cut, false, x.n + ' coupé'); assert.equal(x.an, 'none'); });
  });
  await ok('formulaire Orange Money sur 360 px : rien ne dépasse, le bouton Continuer est atteignable en défilant', async () => {
    await openSvc(page, 'ORANGE_MONEY'); await noHScroll(page);
    await page.evaluate(() => { document.getElementById('sv-next').scrollIntoView({ block: 'center' }); }); await wait(500);
    const r = await page.evaluate(() => { const b = document.getElementById('sv-next').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, ih: window.innerHeight }; });
    assert.ok(r.top >= 0 && r.bottom <= r.ih, JSON.stringify(r));
  });
  await ctx.close();
}

await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' échec(s)' : '\nservices : tout est passé');
process.exit(failed ? 1 : 0);
