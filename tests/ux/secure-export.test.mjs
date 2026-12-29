/* Export chiffré des retraits externes + outil Windows hors ligne : aller-retour réel dans Chromium. */
import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { serve, launch, openApp } from './harness.mjs';
const srv = await serve(), browser = await launch();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amv-')), f = n => path.join(dir, n);
let failed = 0; const ok = async (n, fn) => { try { await fn(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', e.message); } };
const { page } = await openApp(browser, srv.url);
await ok('outil hors ligne : clés créées, export de l’application déchiffré, mauvais mot de passe refusé, clé privée refusée comme clé publique', async () => {
  fs.writeFileSync(f('outil.html'), await page.evaluate(() => SecureExport.toolHtml()));
  const ctx = await browser.newContext({ acceptDownloads: true, locale: 'fr-FR' }), t = await ctx.newPage(), errs = [], net = [];
  t.on('pageerror', e => errs.push(e.message)); t.on('request', r => { if (/^https?:/.test(r.url())) net.push(r.url()); });
  await t.goto('file://' + f('outil.html'));
  const files = []; t.on('download', d => files.push(d));
  await t.fill('#p1', 'motdepasse-tres-long'); await t.fill('#p2', 'motdepasse-tres-long'); await t.click('#mkb');
  for (let i = 0; i < 300 && files.length < 2; i++) await t.waitForTimeout(100);
  assert.equal(files.length, 2);
  for (const d of files) await d.saveAs(f(d.suggestedFilename()));
  const pubText = fs.readFileSync(f('amvora-cle-publique.json'), 'utf8'), privText = fs.readFileSync(f('amvora-cle-privee.json'), 'utf8');
  const out = await page.evaluate(async ([pt, st]) => ({ file: await SecureExport.encrypt([{ type: 'crypto', asset: 'USDT', amount: 12.5, address: 'TEXEMPLEADRESSE123' }], SecureExport.readPublic(pt)), priv: SecureExport.readPublic(st) }), [pubText, privText]);
  assert.equal(out.priv, null); assert.doesNotMatch(out.file, /TEXEMPLE|USDT/);
  fs.writeFileSync(f('x.amvx'), out.file);
  await t.setInputFiles('#f1', f('amvora-cle-privee.json')); await t.setInputFiles('#f2', f('x.amvx'));
  await t.fill('#p3', 'faux-mot-de-passe'); await t.click('#dc button'); await t.waitForFunction(() => document.getElementById('m2').textContent);
  assert.equal(await t.locator('#out dl').count(), 0);
  await t.fill('#p3', 'motdepasse-tres-long'); await t.click('#dc button'); await t.waitForSelector('#out dl');
  assert.match(await t.locator('#out').innerText(), /TEXEMPLEADRESSE123/);
  assert.deepEqual(errs, []); assert.deepEqual(net, [], 'aucune requête réseau');
  await ctx.close();
});
await ok('le fichier de la clé USB contient l’outil et son mode d’emploi', async () => {
  const r = await page.evaluate(() => { const h = UsbKeys.fileHtml({ v: 1, app: 'amvora', label: 'x', created: '2026-12-29', pub: 'a'.repeat(64), kdf: {}, cipher: {} }, { lang: 'fr', dir: 'ltr', title: 't', intro: 'i', offline: 'o', pass: 'p', show: 's', bad: 'b' });
    const b = h.match(/base64,([A-Za-z0-9+/=]+)"/)[1], tool = new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))); return { same: tool === SecureExport.toolHtml(), how: /Installation : aucune/.test(h), read: !!h.match(/id="amvora-key"/) }; });
  assert.deepEqual(r, { same: true, how: true, read: true });
});
await browser.close(); srv.close && srv.close();
console.log(failed ? failed + ' FAILED' : 'all passed'); process.exit(failed ? 1 : 0);
