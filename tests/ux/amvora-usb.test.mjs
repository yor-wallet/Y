/* 20.1.1.82 — « USB » : le propriétaire sauvegarde son réseau dans un fichier qu'il met sur une clé. Le fichier se vérifie seul, hors ligne. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, launch, openApp } from './harness.mjs';
const sha = s => createHash('sha256').update(s, 'utf8').digest('hex');
const blocks = []; let prev = '0'.repeat(64);
for (let h = 0; h < 3; h++) {
  const ops = h ? [1, 2].map(i => { const line = `id${h}${i}|OMTX${h}${i}|CRYPTO_TRANSFER|a|b|USDT|Amvora|${i}0|0|${i}0|1798400000.5|CONFIRMED`; return [sha(line), line, `OMTX${h}${i}`]; }) : [];
  const root = sha(ops.map(o => o[0]).join('')), at = `17984000${h}0.123456`, hash = sha(['AMVORA', h, prev, root, ops.length, at].join('|'));
  blocks.push({ h, prev, hash, root, n: ops.length, at, ops }); prev = hash;
}
const { srv, url } = await serve(); const b = await launch(); const dir = await mkdtemp(join(tmpdir(), 'usb-'));
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join(' | ')); } };
const { ctx, page, logs } = await openApp(b, url, { theme: 'light', width: 390, height: 844, lang: 'fr', admin: true }); page.setDefaultTimeout(8000);
let text = '', name = '';
const open = async (t, f) => { const p = join(dir, f); await writeFile(p, t); const q = await (await b.newContext()).newPage(); await q.goto('file://' + p); await q.waitForSelector('#res[data-ok]', { timeout: 6000 }); return q; };
await ok('propriétaire : un bouton « Sauvegarder sur clé USB » télécharge un fichier', async () => {
  await page.evaluate(x => { const o = sb.rpc; sb.rpc = (n, a) => n === 'amvora_export' ? Promise.resolve({ data: { now: 1798500000000, blocks: x }, error: null }) : o.call(sb, n, a); R.go('amvora-net', { force: true }); }, blocks);
  await page.waitForSelector('[data-an="usb"]'); assert.match(await page.innerText('[data-an="usb"]'), /clé USB/);
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-an="usb"]')]); name = d.suggestedFilename(); text = await readFile(await d.path(), 'utf8'); assert.match(name, /^amvora-registre-\d{4}-\d{2}-\d{2}\.html$/);
});
await ok('le fichier s’ouvre seul et dit que le réseau est intact, avec la dernière empreinte', async () => {
  const q = await open(text, 'a.html'); assert.equal(await q.getAttribute('#res', 'data-ok'), '1'); const x = await q.innerText('body'); assert.match(x, /Réseau intact/); assert.ok(x.includes(blocks[2].hash)); assert.match(x, /OMTX21/); assert.doesNotMatch(text, /<script[^>]+src=|<link/);
});
await ok('un montant changé dans le fichier : la modification est signalée au bon bloc', async () => {
  const q = await open(text.replace('|USDT|Amvora|10|0|10|', '|USDT|Amvora|999|0|999|'), 'b.html'); assert.equal(await q.getAttribute('#res', 'data-ok'), '0'); assert.match(await q.innerText('#res'), /bloc 1/);
});
await ok('aucune erreur de page', async () => assert.deepEqual(logs.filter(l => /PAGEERROR|CSP/.test(l)), []));
await ctx.close(); await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
