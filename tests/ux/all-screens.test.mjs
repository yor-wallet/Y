/* 30.1.1.0 — balayage : chacun des écrans enregistrés s'ouvre sans erreur de page, sans erreur console et jamais vide,
   dans trois combinaisons (langue, thème) dont l'arabe (RTL). Base 20.1.1 : plus de « matière », seul le style DYT de la maquette. Un nouvel écran est trouvé tout seul (R.register). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openApp } from './harness.mjs';
const ids = new Set();
for (const f of fs.readdirSync('js/screens')){ const s = fs.readFileSync('js/screens/' + f, 'utf8'); for (const m of s.matchAll(/R\.register\(\{([\s\S]*?)\}\)/g)) for (const k of m[1].matchAll(/(?:^|[,\s{])'?([a-z][\w-]*)'?\s*:/g)) ids.add(k[1]); }
for (const f of ['js/features', 'js']) for (const g of fs.readdirSync('' + f)){ if (!g.endsWith('.js') || g === 'app.js') continue; const s = fs.readFileSync('' + f + '/' + g, 'utf8'); for (const m of s.matchAll(/R\.register\(\{([\s\S]*?)\}\)/g)) for (const k of m[1].matchAll(/(?:^|[,\s{])'?([a-z][\w-]*)'?\s*:/g)) ids.add(k[1]); }
const skip = new Set(['login','signup','reset','processing']);
const list = [...ids].filter(i => !skip.has(i));
assert.ok(list.length > 60, 'les écrans sont bien trouvés');
const { srv, url } = await serve(); const b = await launch();
const combos = [['fr','dark',''],['ar','light',''],['en','light','']];
const seen = new Map();
for (const [lang, theme, mat] of combos){
  const { ctx, page, logs } = await openApp(b, url, { lang, settle: 800, admin: true, theme, mat });
  const errs = []; page.on('pageerror', e => errs.push(String(e.message).slice(0, 160))); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  for (const id of list){
    errs.length = 0;
    await page.evaluate(i => { try { R.go(i, { force: true }); } catch (e) { console.error('go ' + i + ' ' + e.message); } }, id).catch(() => {});
    await page.waitForTimeout(220);
    const txt = await page.evaluate(() => { const a = document.querySelector('.screen.active'); return a ? a.innerText.trim().length : -1; }).catch(() => -2);
    if (errs.length || txt <= 0){ const k = id + ' | ' + (errs[0] || (txt === -1 ? 'aucun écran actif' : 'écran vide')); if (!seen.has(k)) seen.set(k, [lang + '/' + theme + '/' + mat]); else seen.get(k).push(lang + '/' + theme + '/' + mat); }
  }
  await ctx.close();
}
for (const [k, v] of seen) console.log('  FAIL', k, '←', v.join(' '));
await b.close(); srv.close();
console.log(seen.size ? seen.size + ' FAILED' : 'all passed (' + list.length + ' écrans × ' + combos.length + ' combinaisons)'); process.exit(seen.size ? 1 : 0);
