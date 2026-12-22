/* 20.1.1.68 — e-mails d'envoi et de réception manquants (demande du propriétaire du 22/12/2026).
   La fonction Edge send-email est compilée avec un FAUX client Supabase (aucun réseau, aucune base) :
   - le transfert de crédit fait par l'administrateur (confirm DIRECT, sans mouvement au grand livre) envoie sa confirmation ;
   - une demande de retrait (banque ou crypto) donne un e-mail « En cours » ; le délai de 24 à 48 h n'est annoncé qu'à un compte ordinaire ;
   - un refus donne un e-mail avec le motif ;
   - jamais à une autre personne, jamais le mot « administrateur ».
   usage : node tests/ux/tx-email.test.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const esbuild = createRequire(path.join(root, 'tools') + '/')('esbuild');
let failed = 0;
const ok = async (name, fn) => { try { await fn(); console.log('  ok  ', name); } catch (e) { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); } };

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'send-email-tx-')), 'fn.mjs');
await esbuild.build({
  entryPoints: [path.join(root, 'supabase/functions/send-email/index.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent',
  plugins: [{ name: 'stub', setup(b) {
    b.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, () => ({ path: 'supabase-stub', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const createClient = () => globalThis.__sb;', loader: 'js' }));
  } }],
  banner: { js: 'globalThis.Deno = { env: { get: (k) => (k === "SUPABASE_URL" ? "http://localhost" : k === "SUPABASE_SERVICE_ROLE_KEY" ? "x" : undefined) }, serve: () => {} };' },
  footer: { js: 'globalThis.__fn = { build };' },
});
const DB = {};
const chain = (table) => { let rows = DB[table] || []; const q = { select: () => q, order: () => q, eq: (k, v) => { rows = rows.filter(r => r[k] === v); return q; }, maybeSingle: async () => ({ data: rows[0] ?? null }), then: (res) => res({ data: rows }) }; return q; };
globalThis.__sb = { from: chain, rpc: async () => ({ data: null, error: null }) };
await import(pathToFileURL(out).href);
const { build } = globalThis.__fn;

const U = 'user-1', ADMIN = 'admin-1';
const plainOf = (b) => b.html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/[\u2066\u2069]/g, '').replace(/\s+/g, ' ');
const reset = (more = {}) => Object.assign(DB, {
  profiles: [{ id: U, role: 'user' }, { id: ADMIN, role: 'admin' }],
  oman_banks: [{ code: 'BKM', name_en: 'Bank Muscat', name_fr: 'Bank Muscat', name_ar: 'بنك مسقط' }],
  transactions: [], ledger_entries: [], withdrawal_requests: [], crypto_withdrawals: [],
}, more);
const log = (email_type, user_id, payload = {}, transaction_id = null) => ({ id: 'l', email_type, user_id, transaction_id, recipient_email: 'a@example.invalid', created_at: '2026-12-22T10:00:00Z', attempts: 0, payload });
const NEVER = /administrat|\badmin\b|automati|المسؤول|المشرف|الإدارة|تلقائي/i;
const clean = (b, what) => { assert.ok(!('skip' in b), what + ' : ' + JSON.stringify(b)); assert.doesNotMatch(b.subject + ' ' + plainOf(b) + ' ' + b.text, NEVER, what + ' : mot interdit'); };

console.log('\n[transfert de crédit de l’administrateur]');
const topup = (confirm) => ({ id: 't1', reference: 'OMT01031008', kind: 'CREDIT_TOPUP', amount: 1, asset: 'OMR', status: 'CONFIRMED', confirmed_at: '2026-12-22T10:00:00Z', sender_id: ADMIN,
  meta: { confirm, topup: { operator: 'OOREDOO', phone: '96892888435', tid: '872499275195989578' } } });
await ok('envoyé sans mouvement au grand livre quand l’opération est directe', async () => {
  reset({ transactions: [topup('DIRECT')] });
  const b = await build(log('CREDIT_TOPUP_CONFIRMED', ADMIN, {}, 't1'), 'fr');
  assert.ok(!('skip' in b), JSON.stringify(b));
  assert.ok(plainOf(b).includes('OMT01031008') && plainOf(b).includes('872499275195989578'), plainOf(b).slice(0, 400));
});
await ok('toujours retenu sans débit quand l’opération n’est pas directe', async () => {
  reset({ transactions: [topup('ADMIN')] });
  const b = await build(log('CREDIT_TOPUP_CONFIRMED', ADMIN, {}, 't1'), 'fr');
  assert.equal(b.skip, 'ledger_missing');
});

console.log('\n[retrait vers la banque]');
const wr = (over = {}) => ({ id: 'w1', user_id: U, reference: 'WD-00000012', amount: 25, currency: 'OMR', bank_code: 'BKM', bank_name: 'Bank Muscat', account_number: '0123456789012', status: 'PENDING', admin_note: null, created_at: '2026-12-22T10:00:00Z', ...over });
const DELAY = { fr: /24 à 48 heures/, en: /24 to 48 hours/, ar: /24 إلى 48 ساعة/ };
const PROGRESS = { fr: 'En cours', en: 'In progress', ar: 'قيد المعالجة' };
for (const lang of ['ar', 'fr', 'en']) {
  await ok(lang + ' : demande reçue — référence, montant, banque, « En cours », délai de 24 à 48 h', async () => {
    reset({ withdrawal_requests: [wr()] });
    const b = await build(log('WITHDRAWAL_REQUESTED', U, { reference: 'WD-00000012' }), lang);
    clean(b, lang);
    const plain = plainOf(b);
    for (const v of ['WD-00000012', '25', PROGRESS[lang], lang === 'ar' ? 'بنك مسقط' : 'Bank Muscat']) assert.ok(plain.includes(v), v + ' manquant : ' + plain.slice(0, 600));
    assert.match(plain, DELAY[lang]);
    assert.match(b.text, DELAY[lang], 'la partie texte aussi');
    assert.ok(!plain.includes('0123456789012'), 'jamais le numéro de compte en entier');
    assert.match(b.html, lang === 'ar' ? /dir="rtl"/ : /dir="ltr"/);
  });
  await ok(lang + ' : demande refusée — motif et montant de nouveau disponible', async () => {
    reset({ withdrawal_requests: [wr({ status: 'REJECTED', admin_note: 'IBAN incorrect' })] });
    const b = await build(log('WITHDRAWAL_REFUSED', U, { reference: 'WD-00000012' }), lang);
    clean(b, lang);
    const plain = plainOf(b);
    assert.ok(plain.includes('WD-00000012') && plain.includes('IBAN incorrect'), plain.slice(0, 600));
    assert.doesNotMatch(plain, DELAY[lang]);
  });
}
await ok('aucun délai annoncé pour le retrait du compte administrateur', async () => {
  reset({ withdrawal_requests: [wr({ user_id: ADMIN })] });
  const b = await build(log('WITHDRAWAL_REQUESTED', ADMIN, { reference: 'WD-00000012' }), 'fr');
  clean(b, 'admin');
  assert.doesNotMatch(plainOf(b), DELAY.fr);
});
await ok('jamais pour une autre personne, jamais un refus qui n’a pas eu lieu', async () => {
  reset({ withdrawal_requests: [wr()] });
  assert.ok('skip' in await build(log('WITHDRAWAL_REQUESTED', 'autre', { reference: 'WD-00000012' }), 'fr'));
  assert.ok('skip' in await build(log('WITHDRAWAL_REFUSED', U, { reference: 'WD-00000012' }), 'fr'));
  assert.ok('skip' in await build(log('WITHDRAWAL_REQUESTED', U, { reference: 'WD-99999999' }), 'fr'));
});

console.log('\n[retrait crypto (Binance ou autre adresse)]');
const cw = (over = {}) => ({ id: 'c1', user_id: U, reference: 'OMT05550001', amount: 12.5, fee: 1, asset: 'USDT', network: 'TRC20', address: 'TXyzabcdefghijklmnopqrstuvwxyz12345', status: 'PENDING', admin_note: null, created_at: '2026-12-22T10:00:00Z', ...over });
for (const lang of ['ar', 'fr', 'en']) {
  await ok(lang + ' : demande reçue — « En cours », réseau et adresse', async () => {
    reset({ crypto_withdrawals: [cw()] });
    const b = await build(log('CRYPTO_WITHDRAWAL_REQUESTED', U, { reference: 'OMT05550001' }), lang);
    clean(b, lang);
    const plain = plainOf(b);
    for (const v of ['OMT05550001', 'USDT', PROGRESS[lang], 'TXyzabcdefghijklmnopqrstuvwxyz12345']) assert.ok(plain.includes(v), v + ' manquant : ' + plain.slice(0, 600));
    assert.doesNotMatch(plain, DELAY[lang], 'le délai de 24 à 48 h ne concerne que la banque');
  });
  await ok(lang + ' : demande refusée — motif', async () => {
    reset({ crypto_withdrawals: [cw({ status: 'REJECTED', admin_note: 'Adresse non valide' })] });
    const b = await build(log('CRYPTO_WITHDRAWAL_REFUSED', U, { reference: 'OMT05550001' }), lang);
    clean(b, lang);
    assert.ok(plainOf(b).includes('Adresse non valide'), plainOf(b).slice(0, 600));
  });
}
await ok('jamais pour une autre personne, jamais un refus qui n’a pas eu lieu (crypto)', async () => {
  reset({ crypto_withdrawals: [cw()] });
  assert.ok('skip' in await build(log('CRYPTO_WITHDRAWAL_REQUESTED', 'autre', { reference: 'OMT05550001' }), 'fr'));
  assert.ok('skip' in await build(log('CRYPTO_WITHDRAWAL_REFUSED', U, { reference: 'OMT05550001' }), 'fr'));
});

if (failed) { console.log('\n' + failed + ' échec(s)'); process.exit(1); }
console.log('\ntout est bon');
