/* 20.1.1.20 — retour au toucher (js/ui/press.js + css/amvora-touch.css), demande du propriétaire : « perfectionne les effets visuels et le toucher ».
   Avec un VRAI toucher (événements tactiles CDP, pas des clics simulés) : chaque commande visible de 8 écrans change d'apparence sous le doigt ;
   le relâcher la remet en place (retour élastique) ; un doigt qui glisse (défilement) annule l'appui ; une ligne pleine largeur prend une teinte,
   un petit bouton-icône s'enfonce davantage ; un bouton désactivé ne bouge pas ; mouvement réduit : aucune échelle, seulement une opacité ; aucune ombre. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const SEL = '.screen.active :is(button,a[href],[role=button],[data-nav],[data-action],[data-go],.mq-link,.am-link,.mq-asset)';
/* what the eye sees of a control and its first descendants; a property under a running (endless) animation is left out: it moves by itself */
const look = (page, h) => page.evaluate(([SEL, i]) => { const el = document.querySelectorAll(SEL)[i]; const s = x => { const c = getComputedStyle(x), anim = x.getAnimations().some(a => a.playState === 'running');
    return [anim ? '~' : c.transform, c.scale, anim ? '~' : c.opacity, c.backgroundColor, c.backgroundImage.slice(0, 80), c.filter, c.borderColor, c.color].join('|'); };
  return [el, ...[...el.querySelectorAll('*')].slice(0, 8)].map(s).join('#'); }, [SEL, h]);
async function targets(page){
  return page.evaluate(SEL => [...document.querySelectorAll(SEL)].map((e, i) => { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const t = document.elementFromPoint(x, y); return { i, x, y, ok: r.width > 8 && r.height > 8 && r.top > 0 && r.bottom < innerHeight - 80 && getComputedStyle(e).visibility !== 'hidden' && !!t && (t === e || e.contains(t)), name: e.tagName + '.' + String(e.className).split(' ')[0] + ' «' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 16) + '»' }; }).filter(p => p.ok), SEL);
}
for (const theme of ['dark', 'light']){
  console.log('\n[' + theme + ']');
  const { page, logs } = await openApp(browser, url, { lang: 'fr', theme, admin: true, settle: 900 });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchCancel' || type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const screens = theme === 'dark' ? ['home', 'markets', 'exchange', 'wallet', 'account', 'svc', 'spot', 'networks'] : ['home', 'account', 'svc'];
  await ok('chaque commande visible change d’apparence sous le doigt, puis revient en place (' + screens.join(', ') + ')', async () => {
    const dead = [], stuck = []; let n = 0;
    for (const id of screens){
      await page.evaluate(i => R.go(i, { force: true }), id); await wait(900);
      for (const p of await targets(page)){
        const a = await look(page, p.i);
        await touch('touchStart', p.x, p.y); await wait(170);
        const b = await look(page, p.i);
        await touch('touchCancel'); await wait(600);
        const c = await page.evaluate(([SEL, i]) => { const e = document.querySelectorAll(SEL)[i], st = getComputedStyle(e); return /\bn-down\b/.test(e.className) || !(st.scale === 'none' || st.scale === '1') || /n-press|rgba\(63, 104, 245, 0\.16\)|rgba\(45, 79, 232, 0\.1\)/.test(st.backgroundImage); }, [SEL, p.i]); n++;
        if (a === b) dead.push(id + ': ' + p.name);
        if (c) stuck.push(id + ': ' + p.name);
        if (await page.evaluate(i => R.current() !== i, id)){ await page.evaluate(i => R.go(i, { force: true }), id); await wait(700); }
      }
    }
    assert.ok(n >= (theme === 'dark' ? 50 : 20), 'trop peu de commandes vues : ' + n);
    assert.deepEqual(dead, [], 'sans retour au toucher'); assert.deepEqual(stuck, [], 'restées enfoncées : ' + stuck.slice(0, 6).join(' ; '));
  });
  await ok('genres d’appui : surface enfoncée (échelle < 1), ligne pleine largeur teintée, petit bouton-icône plus enfoncé ; au plus une ombre douce (20.1.1.71)', async () => {
    const probe = async (id, sel) => {
      await page.evaluate(i => R.go(i, { force: true }), id); await wait(800);
      const p = await page.evaluate(s => { const r = document.querySelector('.screen.active ' + s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
      await touch('touchStart', p.x, p.y); await wait(200);
      const r = await page.evaluate(s => { const e = document.querySelector('.screen.active ' + s), c = getComputedStyle(e); return { cls: e.className, scale: c.scale, bg: c.backgroundImage, sh: c.boxShadow }; }, sel);
      await touch('touchCancel'); await wait(500); return r;
    };
    const chip = await probe('topup', '[data-tp-op]'), row = await probe('account', 'button.kr'), ico = await probe('crypto', '.am-bell');   /* 20.1.1.36 : la cloche ronde est sur l'accueil de la zone crypto */
    assert.ok(parseFloat(chip.scale) < .99 && parseFloat(chip.scale) > .9, 'surface : ' + chip.scale);
    assert.match(row.cls, /n-row/); assert.match(row.bg, /gradient/, 'ligne : teinte'); assert.ok(parseFloat(row.scale) >= .98, 'ligne : à peine enfoncée ' + row.scale);
    assert.match(ico.cls, /n-ico/); assert.ok(parseFloat(ico.scale) < parseFloat(chip.scale), 'icône plus enfoncée que la surface : ' + ico.scale);
    assert.equal(row.sh, 'none'); assert.match(ico.sh, /^(none|rgba?\([^)]*\) 0px [0-2]px 0px 0px)$/, 'icône : au plus sa tranche (20.1.1.75) ' + ico.sh);
    assert.ok((v => v === 'none' || (!/inset/.test(v) && [...v.replace(/rgba?\([^)]*\) 0px [0-4]px 0px 0px,?/g, '').matchAll(/rgba\([^)]*,\s*([\d.]+)\)/g)].every(m => +m[1] <= 0.22)))(chip.sh), 'ombre lourde : ' + chip.sh);
  });
  if (theme === 'dark'){
    await ok('un doigt qui glisse (défilement) annule l’appui ; un bouton désactivé ne s’enfonce pas', async () => {
      await page.evaluate(() => R.go('account', { force: true })); await wait(800);
      const p = await page.evaluate(() => { const r = document.querySelector('.screen.active button.kr').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await touch('touchStart', p.x, p.y); await wait(120);
      assert.equal(await page.evaluate(() => !!document.querySelector('.n-down')), true);
      await touch('touchMove', p.x, p.y - 30); await wait(120);
      assert.equal(await page.evaluate(() => !!document.querySelector('.n-down')), false, 'l’appui reste pendant le défilement');
      await touch('touchCancel'); await wait(500);
      const d = await page.evaluate(() => { const b = document.createElement('button'); b.disabled = true; b.textContent = 'x'; b.id = 'tdis'; b.style.cssText = 'position:fixed;left:150px;top:300px;width:90px;height:50px;z-index:99999'; document.body.appendChild(b); return true; });
      await touch('touchStart', 195, 325); await wait(150);
      assert.equal(await page.evaluate(() => document.getElementById('tdis').classList.contains('n-down')), false);
      await touch('touchCancel'); await page.evaluate(() => document.getElementById('tdis').remove()); await wait(300);
    });
  }
  assert.deepEqual(logs.filter(l => /PAGEERROR/.test(l)), []);
  await page.context().close();
}
{
  console.log('\n[mouvement réduit]');
  const { page } = await openApp(browser, url, { lang: 'ar', theme: 'dark', admin: true, settle: 900, reduced: true });
  const cdp = await page.context().newCDPSession(page);
  await ok('mouvement réduit (arabe) : aucune échelle, l’appui se voit par l’opacité', async () => {
    await page.evaluate(() => R.go('home', { force: true })); await wait(800);
    const p = await page.evaluate(() => { const r = document.querySelector('.ah-ib').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] }); await wait(150);
    const r = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.ah-ib')); return { scale: c.scale, op: c.opacity }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    assert.ok(r.scale === 'none' || r.scale === '1', 'échelle : ' + r.scale); assert.ok(parseFloat(r.op) < .9, 'opacité : ' + r.op);
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
