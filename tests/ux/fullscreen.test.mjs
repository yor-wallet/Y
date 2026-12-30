/* 20.1.1.77 — plein écran sur les téléphones d'aujourd'hui (iPhone Pro Max 440 × 956 et Pro 402 × 874, encoche 62 px, barre d'accueil 34 px).
   Chaque écran : la page va jusqu'au bord du bas, aucun bouton ni titre sous l'encoche, et au bout du défilement rien n'est caché par la barre d'onglets. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch(); let failed = 0; const wait = ms => new Promise(r => setTimeout(r, ms));
/* tous les écrans enregistrés (R.register), trouvés tout seuls ; laissés : connexion, passages automatiques et écrans remplacés par l'accueil */
const ids = new Set();
for (const d of ['js/screens', 'js/features', 'js']) for (const f of fs.readdirSync(d)) { if (!f.endsWith('.js') || f === 'app.js') continue; const t = fs.readFileSync(d + '/' + f, 'utf8'); for (const m of t.matchAll(/R\.register\(\{([\s\S]*?)\}\)/g)) for (const k of m[1].matchAll(/(?:^|[,\s{])'?([a-z][\w-]*)'?\s*:/g)) ids.add(k[1]); }
const ALL = [...ids].filter(i => !['login', 'signup', 'reset', 'processing'].includes(i)); assert.ok(ALL.length > 60, 'écrans trouvés : ' + ALL.length);
const part = (n, k) => ALL.filter((_, i) => i % k === n);
async function run(name, list, o) {
  const { ctx, page, logs } = await openApp(browser, url, Object.assign({ settle: 900 }, o));
  await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } });
  const bad = [], away = [];
  for (const id of list) {
    await page.evaluate(i => { document.querySelectorAll('.screen').forEach(e => { e.scrollTop = 0; }); R.go(i, { force: true }); }, id); await wait(750);
    const r = await page.evaluate(async () => {
      const s = document.querySelector('.screen.active'), H = innerHeight, vis = e => { const b = e.getBoundingClientRect(), c = getComputedStyle(e); return b.width > 4 && b.height > 4 && c.visibility !== 'hidden' && +c.opacity > .05; };
      const top = [...s.querySelectorAll('button,h1,h2,input,a')].filter(vis).filter(e => e.getBoundingClientRect().bottom > 0).map(e => [Math.round(e.getBoundingClientRect().top), (e.className || e.tagName).toString().slice(0, 30)]).sort((a, b) => a[0] - b[0])[0];
      for (const e of [s, ...s.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6;
      for (let y = -1, k = 0; k < 12; k++) { await new Promise(f => setTimeout(f, 120)); if (s.scrollTop === y) break; y = s.scrollTop; s.scrollTop = 1e6; }
      const nav = document.querySelector('#bottom-nav .nav-dock'), main = document.getElementById('main'), limit = nav && !main.classList.contains('no-nav') && vis(nav) ? nav.getBoundingClientRect().top : H - 34;
      const low = [...s.querySelectorAll('button,input,a,p,b,small,dd')].filter(vis).filter(e => { for (let x = e; x && x !== s; x = x.parentElement) if (/fixed|sticky/.test(getComputedStyle(x).position)) return false; return true; }).map(e => [Math.round(e.getBoundingClientRect().bottom), (e.className || e.tagName).toString().slice(0, 30)]).sort((a, b) => b[0] - a[0])[0];
      return { id: s.id, H, bottom: Math.round(s.getBoundingClientRect().bottom), top, low, limit: Math.round(limit) };
    });
    if (r.id !== id) { away.push(id); continue; }   /* l'écran renvoie ailleurs (rien à montrer, ou réservé) : l'autre écran a son propre contrôle */
    if (r.bottom < r.H - 1) bad.push(id + ' s’arrête à ' + r.bottom + ' / ' + r.H);
    if (r.top && r.top[0] < 62) bad.push(id + ' sous l’encoche : ' + r.top);
    if (r.low && r.low[0] > r.limit + 1) bad.push(id + ' caché en bas : ' + r.low + ' > ' + r.limit);
  }
  try { assert.deepEqual(bad, []); assert.deepEqual(logs, []); console.log('  ok  ', name, list.length - away.length, 'écrans jugés' + (away.length ? ', renvoyés ailleurs : ' + away.join(', ') : '')); } catch (e) { failed++; console.log('  FAIL', name, '\n      ', bad.concat(logs).join('\n       ')); }
  await ctx.close();
}
/* transfert : clavier ouvert (iPhone : 336 px sur l'écran, la page ne change pas de taille), le montant et la barre à glisser restent visibles ;
   puis l'écran « Transfert confirmé » tient en entier au-dessus de la barre d'accueil, liens compris */
async function pay(lang, width, height) {
  const { ctx, page, logs } = await openApp(browser, url, { settle: 900, admin: true, lang, width, height }); const name = 'transfert ' + lang + ' ' + width + ' × ' + height;
  try {
    await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } });
    await page.evaluate(() => { const n = 'RIYA' + '#'.repeat(32) + 'ARDI'; ContactsEngine.add({ number: '96879340117', name: n, fullName: n, country: 'OM' }); const s = AdminTransfer.state; s.f = { country: 'OM', svc: 'om-number', phone: '79340117', name: n }; s.step = 'amt'; R.go('admin-transfer', { force: true }); }); await wait(900);
    const box = () => page.evaluate(() => { const q = x => { const r = document.querySelector(x).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }; return { amt: q('#at-amt'), go: q('#at-go'), ref: q('.at-bref-in'), name: q('#admin-transfer .at-hname'), nav: q('#bottom-nav .nav-dock') }; });
    const free = await box(); assert.ok(free.go[1] <= free.nav[0] - 8 && free.nav[0] - free.go[1] < 90, 'barre à glisser juste au-dessus des onglets ' + JSON.stringify(free));
    const ink = await page.evaluate(() => { const e = document.querySelector('#at-go .sc-txt'), c = getComputedStyle(e); return e.getBoundingClientRect().height / parseFloat(c.fontSize); }); assert.ok(ink >= 1.7, 'texte de la barre à glisser coupé en bas : ' + ink.toFixed(2));
    await page.evaluate(() => document.body.classList.add('kb-open')); await wait(300);
    const kb = await box(); assert.ok(kb.amt[0] > 62 && kb.go[1] <= height - 336 - 4 && kb.ref[1] > kb.ref[0] && kb.ref[1] <= kb.go[0] && kb.name[1] > kb.name[0], 'clavier ouvert ' + JSON.stringify(kb));
    await page.evaluate(() => document.body.classList.remove('kb-open')); await wait(300); await page.fill('#at-amt', '25.5'); await page.fill('#at-tid', '872499275195989578');
    const t = await page.locator('#at-go .sc-thumb').boundingBox(), g = await page.locator('#at-go').boundingBox();
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await page.mouse.down(); await page.mouse.move(lang === 'ar' ? g.x + 8 : g.x + g.width - 8, t.y + t.height / 2, { steps: 10 }); await page.mouse.up();
    await page.waitForSelector('#admin-transfer-done.active .at-om-rows', { timeout: 9000 }); await wait(1500);
    const end = await page.evaluate(() => { const s = document.querySelector('.screen.active'); return { low: Math.max(...[...s.querySelectorAll('.at-om-links button')].map(b => Math.round(b.getBoundingClientRect().bottom))), scroll: s.scrollHeight - s.clientHeight }; });
    assert.ok(end.low <= height - 34 && end.scroll <= 1, 'fin ' + JSON.stringify(end)); assert.deepEqual(logs, []); console.log('  ok  ', name);
  } catch (e) { failed++; console.log('  FAIL', name, e.message.split('\n')[0]); }
  await ctx.close();
}
await Promise.all([pay('fr', 402, 874), pay('ar', 402, 874), pay('fr', 440, 956)]);
await Promise.all([0, 1].flatMap(n => [run('administrateur, Pro Max ' + (n + 1), part(n, 2), { lang: 'fr', admin: true, width: 440, height: 956, theme: 'light' }), run('personne ordinaire, Pro ' + (n + 1), part(n, 2), { lang: 'ar', width: 402, height: 874, theme: 'dark' })]));
await browser.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
