/* Assistant de validation (service Edge validation-notify) — règles pures : le SMS au propriétaire ne contient ni nom, ni montant, ni numéro,
   tient en un seul morceau, et le lien pointe toujours vers l'application. */
import assert from 'node:assert/strict';
import { appUrl, buildValidationSms, infobipStatus, infobipUrl, senderName, smsDigits } from '../../supabase/functions/validation-notify/lib.ts';
let failed = 0;
const ok = (n, f) => { try { f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const code = 'Ab3_-xYz012345678901AB';

ok('le message ne dit rien de privé, tient en un SMS et mène à l’application', () => {
  const t = buildValidationSms('https://y.amvora.workers.dev', code);
  assert.equal(t, 'Amvora: une validation vous attend https://y.amvora.workers.dev/#/v/' + code);
  assert.ok(t.length <= 160);
  assert.match(t, /^[A-Za-z0-9 :\/.#_-]+$/, 'caractères de l’alphabet SMS de base : un seul morceau');
});
ok('un code abîmé n’est jamais envoyé', () => { assert.throws(() => buildValidationSms('', 'court')); assert.throws(() => buildValidationSms('', code + 'x')); });
ok('adresse de l’application : https seulement, sinon l’adresse officielle', () => {
  assert.equal(appUrl('http://faux.example'), 'https://y.amvora.workers.dev');
  assert.equal(appUrl('https://a:b@faux.example'), 'https://y.amvora.workers.dev');
  assert.equal(appUrl(''), 'https://y.amvora.workers.dev');
  assert.equal(appUrl('https://y.amvora.workers.dev/x?y=1'), 'https://y.amvora.workers.dev');
});
ok('numéro : 8 chiffres omanais complétés, indicatif conservé, incomplet refusé', () => {
  assert.equal(smsDigits('72636044'), '96872636044');
  assert.equal(smsDigits('+968 7263 6044'), '96872636044');
  assert.equal(smsDigits('0022376000000'), '22376000000');
  assert.equal(smsDigits('12345'), null);
  assert.equal(smsDigits(null), null);
});
ok('expéditeur et adresse Infobip : mêmes règles que les SMS existants', () => {
  assert.equal(senderName(undefined), 'TBAUTH');
  assert.equal(senderName('Ooredoo'), null);
  assert.equal(infobipUrl('abc.api.infobip.com'), 'https://abc.api.infobip.com/sms/2/text/advanced');
  assert.equal(infobipUrl('https://evil.example'), null);
});
ok('une réponse inconnue ne vaut jamais « envoyé »', () => {
  assert.equal(infobipStatus(true, { messages: [{ messageId: '1', status: { groupName: 'PENDING' } }] }), 'accepted');
  assert.equal(infobipStatus(true, {}), 'processing');
  assert.equal(infobipStatus(false, {}), 'failed');
  assert.equal(infobipStatus(true, { messages: [{ messageId: '1', status: { groupName: 'REJECTED' } }] }), 'failed');
});
process.exit(failed ? 1 : 0);
