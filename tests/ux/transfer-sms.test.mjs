/* 20.1.1.107 — SMS d'un transfert par numéro : la vraie fonction `credit-topup` (index.ts) tourne ici avec une fausse base et un faux Infobip.
   Rien à saisir : le destinataire reçoit un message normal au format du propriétaire puis l'explication du délai ; l'administrateur sa copie avec la référence. */
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
let failed = 0; const ok = (n, f) => Promise.resolve().then(f).then(() => console.log('  ok  ', n), e => { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const dir = path.resolve('supabase/functions/credit-topup'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sms-')), SECRET = 'secret-d-essai', ID = '11111111-2222-4333-8444-555555555555';
let sent = [], log = new Map(), patches = [], tx, handler, phone = '72636044';
const table = name => { const q = { eq: (k, v) => { q[k] = v; return q; }, select: () => q,
  insert: async r => log.has(r.event_id) ? { error: { code: '23505' } } : (log.set(r.event_id, { ...r }), { error: null }), update: v => { q.up = v; return q; },
  maybeSingle: async () => ({ data: name === 'transactions' ? tx : name === 'profiles' ? { phone } : log.get(q.event_id) || null }), then: (res, rej) => { if (q.up && log.has(q.event_id)) Object.assign(log.get(q.event_id), q.up); return Promise.resolve({ error: null }).then(res, rej); } }; return q; };
globalThis.__createClient = () => ({ from: table, rpc: async (n, a) => n === 'get_webhook_secret' ? { data: SECRET } : (n === '_transfer_sms_done' && patches.push(a.p_patch), { data: null }) });
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'https://essai.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'x', INFOBIP_API_KEY: 'cle-d-essai', INFOBIP_BASE_URL: 'https://essai.api.infobip.com' })[k] }, serve: h => { handler = h; } };
globalThis.fetch = async (u, o) => { const m = JSON.parse(o.body).messages[0]; sent.push({ url: String(u), to: m.destinations[0].to, text: m.text }); return new Response(JSON.stringify({ messages: [{ messageId: m.destinations[0].messageId, status: { groupName: 'PENDING', name: 'PENDING_ACCEPTED' } }] }), { status: 200 }); };
const src = fs.readFileSync(path.join(dir, 'index.ts'), 'utf8').replace('import { createClient } from "npm:@supabase/supabase-js@2";', 'const createClient = (globalThis as any).__createClient;').replace('"./lib.ts"', JSON.stringify(pathToFileURL(path.join(dir, 'lib.ts')).href));
assert.ok(!src.includes('npm:'), 'import remplacé'); fs.writeFileSync(path.join(tmp, 'index.ts'), src); await import(pathToFileURL(path.join(tmp, 'index.ts')).href);
const call = async (meta, over = {}, secret = SECRET) => { sent = []; log = new Map(); patches = [];
  tx = { id: ID, kind: 'FIAT_EXTERNAL', status: 'CONFIRMED', amount: 100, sender_id: 'a', reference: 'OMT06196005', confirmed_at: '2026-12-30T12:31:00Z', meta: { flow: 'ADMIN_DIRECT', channel: 'NUMBER', country: 'OM', phone: '96892888435', confirmedAt: '2026-12-30T12:31:00Z', ...meta }, ...over };
  const r = await handler(new Request('https://essai/credit-topup', { method: 'POST', headers: { 'x-webhook-secret': secret }, body: JSON.stringify({ tx_id: ID, kind: 'transfer' }) })); return { http: r.status, ...(await r.json()) }; };

const ONE = 'تم تحويل 100.000 ر.ع إلى 96892888435. المرجع OMT06196005', TWO = 'قد يتأخر وصول المبلغ بسبب البنك، شكراً لصبركم\nBank delay, thank you.';
const got = () => sent.filter(s => s.to === '96892888435').map(s => s.text);
await ok('rien à saisir : deux messages au destinataire, dans l’ordre, et la copie de l’administrateur avec la référence', async () => {
  for (const tid of [undefined, null, '', 'FT26364AB7781']) { const r = await call({ tid }); assert.equal(r.ok, true, String(tid)); assert.equal(sent.length, 3); assert.deepEqual(got(), [tid ? ONE.replace('OMT06196005', tid) : ONE, TWO]); }
  assert.ok(sent.find(s => s.to === '96872636044').text.includes('OMT06196005'));
  for (const s of sent) assert.ok(s.text.length <= 70, s.text);
  assert.ok(sent.every(s => s.url.startsWith('https://essai.api.infobip.com/')));
  sent = []; await handler(new Request('https://essai/credit-topup', { method: 'POST', headers: { 'x-webhook-secret': SECRET }, body: JSON.stringify({ tx_id: ID, kind: 'transfer' }) })); assert.equal(sent.length, 0, 'jamais deux fois');
});
await ok('administrateur sans numéro : le destinataire reçoit les mêmes deux messages', async () => {
  phone = null; await call({}); phone = '72636044';
  assert.deepEqual(sent.map(s => s.text), [ONE, TWO]);
});
await ok('référence de la banque trop longue pour un seul SMS : celle de l’application est écrite', async () => {
  await call({ tid: '12345678901234567890123456789012' }); assert.deepEqual(got(), [ONE, TWO]);
});
await ok('non confirmé, vers une banque, numéro étranger ou mauvais secret : aucun SMS', async () => {
  const tid = '872499275195989578';
  for (const [m, o] of [[{ tid }, { status: 'PENDING' }], [{ tid, channel: 'BANK' }, {}], [{ tid, phone: '22376123456' }, {}]]) { const r = await call(m, o); assert.equal(r.ok, false); assert.equal(sent.length, 0); }
  assert.equal((await call({ tid }, {}, 'faux')).http, 401); assert.equal(sent.length, 0);
});
await ok('une facture garde son propre SMS, sans référence de banque', async () => {
  await call({ flow: 'ADMIN_BILL', operator: 'OMANTEL', billReference: 'B1' }); assert.equal(sent.length, 2); assert.ok(sent.every(s => /فاتورة/.test(s.text)));
});
fs.rmSync(tmp, { recursive: true, force: true }); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
