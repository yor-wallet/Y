/* Amvora 20.0.4 — e-mail « Facture payée » (BILL_PAID) : le reçu DÉTAILLÉ d'une facture payée par l'administrateur.
   La fonction Edge send-email est compilée avec un FAUX client Supabase (aucun réseau, aucune base), comme tests/ux/topup-email.test.mjs :
   - arabe, français, anglais : référence, opérateur, numéro (ou compte), montant, date en heure d'Oman, statut, délai de 8 h, solde restant, bouton « Voir mon reçu » ;
   - jamais avant la confirmation ET le débit au grand livre, jamais pour une autre personne, jamais pour autre chose qu'une facture ;
   - ce n'est PAS le modèle court des autres confirmations (il cacherait les détails) ; les autres e-mails ne changent pas.
   usage : node tests/ux/bill-email.test.mjs */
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

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'send-email-bill-')), 'fn.mjs');
await esbuild.build({
  entryPoints: [path.join(root, 'supabase/functions/send-email/index.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent',
  plugins: [{ name: 'stub', setup(b) {
    b.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, () => ({ path: 'supabase-stub', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const createClient = () => globalThis.__sb;', loader: 'js' }));
  } }],
  banner: { js: 'globalThis.Deno = { env: { get: (k) => (k === "SUPABASE_URL" ? "http://localhost" : k === "SUPABASE_SERVICE_ROLE_KEY" ? "x" : undefined) }, serve: () => {} };' },
  footer: { js: 'globalThis.__fn = { build };' },
});
const DB = { transactions: [], ledger_entries: [] };
const chain = (table) => { let rows = DB[table] || []; const q = { select: () => q, order: () => q, eq: (k, v) => { rows = rows.filter(r => r[k] === v); return q; }, maybeSingle: async () => ({ data: rows[0] ?? null }), then: (res) => res({ data: rows }) }; return q; };
globalThis.__sb = { from: chain, rpc: async () => ({ data: null, error: null }) };
await import(pathToFileURL(out).href);
const { build } = globalThis.__fn;

const U = 'admin-1', TX = 'tx-bill';
const bill = (over = {}) => ({ id: TX, reference: 'OMT03203203', kind: 'FIAT_EXTERNAL', amount: 152, asset: 'OMR', status: 'CONFIRMED', confirmed_at: '2026-12-01T18:56:02Z', sender_id: U, receiver_id: U,
  meta: { confirm: 'DIRECT', flow: 'ADMIN_BILL', operator: 'AWASR', recipientName: 'AWASR Internet', accountRef: '400000030384' }, ...over });
const numberBill = (over = {}) => bill({ meta: { confirm: 'DIRECT', flow: 'ADMIN_DIRECT', channel: 'NUMBER', operator: 'OMANTEL', phone: '96891234567', billReference: 'OMT0188700', recipientName: 'Facture OMANTEL' }, ...over });
const ledger = () => [{ transaction_id: TX, user_id: U, delta: -152, balance_after: 3744.763 }];
const lg = { id: 'l-bill', email_type: 'BILL_PAID', user_id: U, transaction_id: TX, recipient_email: 'a@example.invalid', created_at: '2026-12-01T18:56:03Z', attempts: 0, payload: {} };
const plainOf = (b) => b.html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/[⁦⁩]/g, '').replace(/\s+/g, ' ');

const W = {
  fr: { subj: /^Amvora — Facture payée \(OMT03203203\)$/, title: 'Facture payée', labels: ['Référence', 'Opérateur', 'Montant', 'Date et heure', 'Statut', 'Délai', 'Solde restant'], delay: 'Jusqu\'à 8 heures après la validation par l\'opérateur local', btn: 'Voir mon reçu', amt: '152,000 OMR', bal: '3 744,763', note: 'Les délais de livraison peuvent varier, à cause des différents fuseaux horaires. Tout dépend aussi du moment où l\'opérateur confirmera la commande. Le paiement est déjà effectué : il suffit d\'attendre la confirmation de l\'opérateur.' },
  en: { subj: /^Amvora — Bill paid \(OMT03203203\)$/, title: 'Bill paid', labels: ['Reference', 'Operator', 'Amount', 'Date and time', 'Status', 'Delivery time', 'Balance after'], delay: 'Up to 8 hours after validation by the local operator', btn: 'View my receipt', amt: '152.000 OMR', bal: '3,744.763', note: 'Delivery times may vary because of the different time zones, and they also depend on when the operator confirms the order. The payment has already been made: please wait for the operator\'s confirmation.' },
  ar: { subj: /^Amvora — تم دفع الفاتورة \(OMT03203203\)$/, title: 'تم دفع الفاتورة', labels: ['المرجع', 'المشغّل', 'المبلغ', 'التاريخ والوقت', 'الحالة', 'مدة التنفيذ', 'الرصيد المتبقي'], delay: 'حتى 8 ساعات بعد اعتماد المشغّل المحلي', btn: 'عرض الإيصال', amt: '152.000 OMR', bal: '3,744.763', note: 'قد تختلف مدة التنفيذ بسبب اختلاف المناطق الزمنية، وتعتمد أيضًا على وقت تأكيد المشغّل للطلب. تم الدفع بالفعل، يُرجى انتظار تأكيد المشغّل.' },
};

console.log('\n[reçu détaillé]');
for (const lang of ['ar', 'fr', 'en']) {
  await ok(lang + ' : facture par référence de compte (Awasr) — tous les détails, rien de « transfert »', async () => {
    DB.transactions = [bill()]; DB.ledger_entries = ledger();
    const b = await build(lg, lang), w = W[lang];
    assert.ok(!('skip' in b), JSON.stringify(b));
    assert.match(b.subject, w.subj);
    const plain = plainOf(b);
    for (const v of [w.title, ...w.labels, 'OMT03203203', 'Awasr', '400000030384', w.amt, w.delay, '22:56', w.btn]) assert.ok(plain.includes(v), v + ' manquant : ' + plain.slice(0, 700));
    assert.ok(plain.includes(w.bal + ' OMR'), 'solde restant ' + w.bal + ' OMR : ' + plain.slice(0, 800));
    assert.ok(!/transf|تحويل/i.test(b.subject + plain), 'ne dit pas « transfert »');
    assert.match(b.html, /href="https:\/\/y\.dy-toure\.workers\.dev\/#\/receipt\/OMT03203203"/);
    assert.match(b.html, lang === 'ar' ? /dir="rtl"/ : /dir="ltr"/);
    assert.ok(b.text.includes('/#/receipt/OMT03203203') && b.text.includes('400000030384') && b.text.includes(w.delay), 'la partie texte a le lien, le compte et le délai');
    assert.ok(!plain.includes('+968'), 'pas de ligne numéro quand il n\'y a qu\'un compte');
    assert.ok(plain.includes(w.note), 'la note du propriétaire sur les délais (' + lang + ') est dans l\'e-mail');
    assert.ok(b.text.includes(w.note), 'et dans la partie texte');
    assert.ok(b.html.indexOf(w.note.slice(0, 20).replace(/'/g, '&#39;')) < b.html.indexOf('/#/receipt/'), 'la note est avant le bouton');
  });
  await ok(lang + ' : facture par numéro (Omantel) — le numéro s\'affiche formaté', async () => {
    DB.transactions = [numberBill()]; DB.ledger_entries = ledger();
    const b = await build(lg, lang);
    assert.ok(!('skip' in b), JSON.stringify(b));
    const plain = plainOf(b);
    assert.ok(plain.includes('Omantel') && plain.includes('+968 9123 4567'), plain.slice(0, 600));
  });
}
await ok('ce n\'est pas le modèle court des autres confirmations : le montant et le délai sont dans l\'e-mail', async () => {
  DB.transactions = [bill()]; DB.ledger_entries = ledger();
  const b = await build(lg, 'fr'); const plain = plainOf(b);
  assert.ok(plain.includes('152,000') && plain.includes('8 heures'), plain.slice(0, 400));
  assert.notEqual(b.subject, 'Votre opération Amvora est confirmée');
});

console.log('\n[gardes]');
await ok('jamais avant la confirmation : en attente = nouvel essai, refusée = ignorée', async () => {
  DB.ledger_entries = [];
  DB.transactions = [bill({ status: 'PENDING', confirmed_at: null })]; let b = await build(lg, 'fr'); assert.equal(b.skip, 'not_confirmed_PENDING'); assert.equal(b.retry, true);
  DB.transactions = [bill({ status: 'REJECTED', confirmed_at: null })]; b = await build(lg, 'fr'); assert.equal(b.skip, 'not_confirmed_REJECTED'); assert.ok(!b.retry);
});
await ok('jamais avant que le débit soit au grand livre', async () => {
  DB.transactions = [bill()]; DB.ledger_entries = [];
  let b = await build(lg, 'fr'); assert.equal(b.skip, 'ledger_missing'); assert.equal(b.retry, true);
  DB.ledger_entries = [{ transaction_id: TX, user_id: U, delta: 152, balance_after: 3896.763 }];
  b = await build(lg, 'fr'); assert.equal(b.skip, 'ledger_missing', 'un crédit n\'est pas un débit');
});
await ok('seulement pour la personne qui a payé, seulement pour une facture, opération connue', async () => {
  DB.ledger_entries = ledger();
  DB.transactions = [bill()]; let b = await build({ ...lg, user_id: 'quelqu-un-d-autre' }, 'fr'); assert.equal(b.skip, 'not_the_owner');
  DB.transactions = [bill({ kind: 'CREDIT_TOPUP' })]; b = await build(lg, 'fr'); assert.equal(b.skip, 'not_a_bill');
  DB.transactions = [bill({ meta: { confirm: 'DIRECT', flow: 'ADMIN_DIRECT', channel: 'NUMBER', phone: '96891234567' } })]; b = await build(lg, 'fr'); assert.equal(b.skip, 'not_a_bill', 'un transfert ordinaire n\'est pas une facture');
  DB.transactions = []; b = await build(lg, 'fr'); assert.equal(b.skip, 'transaction_not_found');
});
await ok('sans solde enregistré, la ligne « solde restant » n\'apparaît pas (rien d\'inventé)', async () => {
  DB.transactions = [bill()]; DB.ledger_entries = [{ transaction_id: TX, user_id: U, delta: -152, balance_after: null }];
  const b = await build(lg, 'fr'); assert.ok(!('skip' in b)); assert.ok(!plainOf(b).includes('Solde restant'));
});

console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED'); process.exit(failed ? 1 : 0);
