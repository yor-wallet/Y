/* Crédit téléphonique (service Edge credit-topup) — règles pures : message exact du propriétaire, lecture de la réponse du fournisseur,
   nom d'expéditeur, erreurs, adresse Infobip. Aucune réponse inconnue ne doit jamais valoir « réussi ». */
import assert from 'node:assert/strict';
import { bankReference, buildBillSmsText, buildRecipientSmsText, buildSmsText, buildTransferNoticeText, buildTransferSmsText, formatAmount, infobipResult, infobipUrl, mapDbError, normalizeOperator, parseProvider, senderName } from '../../supabase/functions/credit-topup/lib.ts';
let failed = 0;
const ok = (n, f) => { try { f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };

ok('confirmation : un seul SMS de 70 caractères au plus (un SMS en deux morceaux n\'arrive pas sur les numéros en 7, mesuré le 18/12/2026)', () => {
  assert.equal(buildSmsText(1, '96892888435', '872499275195989578'), 'تم تحويل 1 ر.ع إلى 92888435 (TID: 872499275195989578)');
  assert.equal(buildSmsText('2.5', '96871234567', 'AB-1234'), 'تم تحويل 2.5 ر.ع إلى 71234567 (TID: AB-1234)');
});
ok('tous les SMS tiennent en un seul morceau, même avec les plus longues valeurs', () => {
  const tid = '123456789012345678901234', ref = 'OMT123456789012345678901';
  const all = [
    buildSmsText(99999.999, '96892888435', tid), buildSmsText(1, '96892888435', '872499275195989578'),
    buildRecipientSmsText(99999.999, '96872636044', tid), buildRecipientSmsText(5, '96872636044', '872499275195989578'),
    buildTransferSmsText({ amount: 99999.999, recipient: '96892888435', reference: ref }),
    buildBillSmsText({ operator: 'VODAFONE', amount: 99999.999, target: { account: '400000030384400000030384' }, reference: ref, date: '01/12/2026', sender: '96872636044' }),
  ];
  for (const s of all) assert.ok(s.length <= 70, s.length + ' : ' + s);
  for (const [n, s] of [[56, all[1]], [56, all[3]], [62, buildTransferNoticeText({ amount: 100, recipient: '96892888435', sender: '96872636044', bankRef: '872499275195989578' })], [50, buildTransferSmsText({ amount: 100, recipient: '96892888435', reference: 'OMT06196005' })]]) assert.ok(s.length <= n, 'court : ' + s.length + ' : ' + s);
  assert.ok(buildSmsText(99999.999, '96892888435', tid).includes(tid), 'le TID reste entier');
});
ok('le SMS du destinataire et du transfert gardent l\'essentiel', () => {
  assert.equal(buildRecipientSmsText(5, '96872636044', '872499275195989578'), 'تم استقبال 5 ر.ع من 72636044 (TID: 872499275195989578)');
  assert.equal(buildRecipientSmsText(5, null, 'AB-1234'), 'تم استقبال 5 ر.ع (TID: AB-1234)');
  assert.equal(buildTransferSmsText({ amount: 5, recipient: '96892888435', reference: 'OMT06196005' }), 'تم تحويل 5 ر.ع إلى 92888435. المرجع OMT06196005');
  for (const [n, x] of [[0.5, '0.5'], [10, '10'], [100, '100'], [1250.05, '1250.05'], [99.999, '99.999']]) assert.ok(buildSmsText(n, '96892888435', 'AB-1234').startsWith('تم تحويل ' + x + ' ر.ع '), 'montant exact : ' + n);
});
ok('transfert par numéro : « Nous tenons à vous informer… », les deux numéros et le délai de la banque, seulement avec la référence du paiement', () => {
  const n = (o = {}) => buildTransferNoticeText({ amount: 100, recipient: '96892888435', sender: '96872636044', bankRef: '872499275195989578', ...o });
  assert.equal(n(), 'نود إعلامكم: 100 ر.ع من 72636044 إلى 92888435، قد يتأخر البنك');
  assert.equal(n({ amount: 99.5 }), 'نود إعلامكم: 99.5 ر.ع من 72636044 إلى 92888435، قد يتأخر البنك');
  assert.equal(n({ sender: null }), 'نود إعلامكم: 100 ر.ع إلى 92888435، قد يتأخر البنك');
  for (const amount of [0.5, 1, 20, 45.25, 99.5, 125.75, 999, 1250.5, 3000, 1250.555, 99999.999]) for (const sender of ['96872636044', null]) {
    const x = n({ amount, sender }), nb = x.match(/إعلامكم: ([0-9.]+) /)[1];
    assert.ok(x.length <= 70 && x.startsWith('نود إعلامكم') && x.includes('البنك'), x.length + ' : ' + x); assert.equal(Number(nb), amount, 'montant exact');
    if (sender) assert.ok(x.includes('72636044'), x); assert.ok(x.includes('92888435'), 'numéro du destinataire : ' + x);
  }
  for (const bankRef of [null, '', '1234', '0000000', '111222', 'abcdefgh', 'AB 12', 'x'.repeat(33)]) assert.equal(n({ bankRef }), null, String(bankRef));
  assert.equal(bankReference(' FT2636 4AB 7781 '), 'FT26364AB7781'); assert.throws(() => n({ amount: 0 })); assert.throws(() => n({ recipient: '22376123456' }));
});
ok('pas de message sur un numéro ou un TID invalide', () => {
  assert.throws(() => buildSmsText(1, '12345', '872499275195989578'));
  assert.throws(() => buildSmsText(1, '96892888435', ''));
  assert.throws(() => buildSmsText(0, '96892888435', '872499275195989578'));
  assert.throws(() => formatAmount('abc'));
});
ok('réponse « réussi » du fournisseur : TID réel exigé', () => {
  assert.deepEqual(parseProvider(200, { status: 'SUCCESS', tid: '872499275195989578' }), { kind: 'success', tid: '872499275195989578', ref: '' });
  assert.equal(parseProvider(200, { status: 'completed', transactionId: 'TX-99881' }).kind, 'success');
  assert.equal(parseProvider(201, { status: 'OK', transaction_id: 123456789 }).kind, 'success');
  assert.equal(parseProvider(200, { status: 'SUCCESS' }).kind, 'unknown');                      // réussi SANS TID : jamais confirmé
  assert.equal(parseProvider(200, { status: 'SUCCESS', tid: 'x' }).kind, 'unknown');             // TID inutilisable
  assert.equal(parseProvider(200, { status: 'SUCCESS', tid: 'a b c d' }).kind, 'unknown');
});
ok('refus net seulement quand le fournisseur refuse vraiment', () => {
  assert.equal(parseProvider(200, { status: 'FAILED' }).kind, 'failed');
  assert.equal(parseProvider(200, { status: 'rejected' }).kind, 'failed');
  assert.equal(parseProvider(400, {}).kind, 'failed');
  assert.equal(parseProvider(422, null).kind, 'failed');
});
ok('tout le reste est « incertain » : jamais confirmé, jamais rendu à l\'aveugle', () => {
  for (const [h, b] of [[500, {}], [502, null], [503, { status: 'SUCCESS', tid: '872499275195989578' }], [408, {}], [429, {}], [200, {}], [200, null], [200, { status: 'PENDING' }], [301, {}]])
    assert.equal(parseProvider(h, b).kind, 'unknown', `${h} ${JSON.stringify(b)}`);
});
ok('opérateurs : seulement Omantel, Ooredoo, Vodafone', () => {
  assert.equal(normalizeOperator('ooredoo'), 'OOREDOO'); assert.equal(normalizeOperator(' Omantel '), 'OMANTEL'); assert.equal(normalizeOperator('vodafone'), 'VODAFONE');
  assert.equal(normalizeOperator('zain'), null); assert.equal(normalizeOperator(''), null); assert.equal(normalizeOperator(undefined), null);
});
ok('nom d\'expéditeur : jamais « OM Wallet », ni un opérateur, ni une banque', () => {
  assert.equal(senderName(undefined), 'TBAUTH'); assert.equal(senderName('Omanbaking'), 'Omanbaking'); assert.equal(senderName('OMPAY'), 'OMPAY'); assert.equal(senderName('MonNom'), 'MonNom');
  for (const bad of ['OMWallet', 'omwallet', 'Ooredoo', 'OMANTEL', 'Vodafone', 'BankMuscat', 'OM Wallet', 'TropLongNomExp', 'a-b', '']) assert.equal(senderName(bad), null, bad);
});
ok('erreurs de la base : codes connus seulement, jamais le message brut', () => {
  assert.equal(mapDbError('ERROR: insufficient_balance'), 'insufficient_balance'); assert.equal(mapDbError('limit_daily'), 'limit_daily'); assert.equal(mapDbError('pin_required'), 'pin_required');
  assert.equal(mapDbError('relation "x" does not exist'), 'server_error'); assert.equal(mapDbError(null), 'server_error');
});
ok('SMS d\'une facture (20.1.0) : montant, destination, date, référence, délai de 8 h et la note du propriétaire, en arabe, sans « تحويل »', () => {
  const t = buildBillSmsText({ operator: 'AWASR', amount: 152, target: { account: '400000030384' }, reference: 'OMT03203203', date: '01/12/2026', sender: '96872629411' });
  for (const w of ['فاتورة أواصر 152 ر.ع', 'حساب 400000030384', 'OMT03203203', '8 ساعات']) assert.ok(t.includes(w), w + ' : ' + t);
  assert.equal(buildBillSmsText({ operator: 'AWASR', amount: 21.735, target: { account: '400000030384' }, reference: 'OMT84120657', date: '', sender: null }), 'فاتورة أواصر 21.735 ر.ع حساب 400000030384 (OMT84120657) خلال 8 ساعات');
  assert.ok(!/تحويل/.test(t), 'une facture n\'est pas un transfert');
  const n = buildBillSmsText({ operator: 'OMANTEL', amount: '12.5', target: { phone: '96891234567' }, reference: 'OMT0188700', date: '01/12/2026', sender: null });
  assert.ok(n.includes('91234567') && n.includes('عُمانتل 12.5 ر.ع') && n.includes('8 ساعات'), n);
  assert.throws(() => buildBillSmsText({ operator: 'AWASR', amount: 1, target: { account: 'x' }, reference: 'OMT1234', date: 'd', sender: null }));
});
ok('Infobip : seulement https://<compte>.api.infobip.com', () => {
  assert.equal(infobipUrl('abc12.api.infobip.com'), 'https://abc12.api.infobip.com/sms/2/text/advanced');
  for (const bad of ['http://abc.api.infobip.com', 'https://evil.example.com', 'https://abc.api.infobip.com.evil.com', 'https://abc.api.infobip.com/x', 'https://u:p@abc.api.infobip.com', '', null]) assert.equal(infobipUrl(bad), null, String(bad));
});
ok('SMS : « accepté » seulement si Infobip l\'a vraiment accepté', () => {
  assert.deepEqual(infobipResult(true, { messages: [{ messageId: 'm1', status: { groupName: 'PENDING' } }] }), { status: 'accepted', id: 'm1' });
  assert.equal(infobipResult(true, { messages: [{ messageId: 'm1', status: { groupName: 'REJECTED' } }] }).status, 'failed');
  assert.equal(infobipResult(false, null).status, 'failed');
  assert.equal(infobipResult(true, {}).status, 'processing');
});
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
