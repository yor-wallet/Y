/* Notifications du téléphone (fonction Edge push-send) — règles pures, sans réseau ni base :
   - alerte d'une sentinelle (20.1.1.95) : les dix alertes graves ont leur texte dans les trois langues, les mêmes mots que la console,
     et jamais l'adresse IP ni l'e-mail entier sur l'écran verrouillé ;
   - les notifications d'argent gardent leur texte, leur numéro masqué et leur adresse ;
   - le contenu chiffré se déchiffre avec les clés de l'appareil, et la signature du serveur est valable. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PUSH_TYPES, b64uDecode, b64uEncode, buildPushMessage, buildTestMessage, encryptPayload, generateVapidKeys, maskMail, sendPush, validateSubscription, vapidAuthorization } from '../../supabase/functions/push-send/lib.ts';
let failed = 0;
const ok = async (n, f) => { try { await f(); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); } };
const LANGS = ['en', 'fr', 'ar'];
const GRAVE = ['LOGIN_NEW_DEVICE', 'LOGIN_ATTACK', 'PIN_LOCKED', 'WD_NEW_DEVICE', 'CHAIN_BROKEN', 'BALANCE_ODD', 'LEDGER_GAP', 'ADMIN_ADDED', 'ADMIN_REMOVED', 'ADMIN_SECRET'];
const alert = (kind, more) => ({ id: '11111111-2222-4333-8444-555555555555', type: 'SECURITY_ALERT', title: 'Sentinel', message: kind + ' · adam.toure@gmail.com · 203.0.113.24', data: { kind, event: 41, email: 'adam.toure@gmail.com', ip: '203.0.113.24', yor_id: 'YOR-A1B2C3', ...more } });

await ok('alerte grave : dix alertes, trois langues, un texte court et différent pour chacune', () => {
  for (const lang of LANGS) {
    const seen = new Set();
    for (const k of GRAVE) {
      const m = buildPushMessage(alert(k), lang, 3); assert.ok(m, k); seen.add(m.body);
      assert.equal(m.title, { en: 'Security alert', fr: 'Alerte de sécurité', ar: 'تنبيه أمني' }[lang]);
      assert.ok(m.body.length > 20 && m.body.length <= 110, k + ' ' + lang + ' : ' + m.body); assert.equal(m.dir, lang === 'ar' ? 'rtl' : 'ltr');
      assert.equal(m.url, '#/notifications'); assert.equal(m.badge, 3); assert.equal(m.kind, 'SECURITY_ALERT');
    }
    assert.equal(seen.size, GRAVE.length, lang);
  }
});
await ok('écran verrouillé : ni adresse IP, ni e-mail entier, ni code du compte, même si la base les envoie', () => {
  for (const lang of LANGS) for (const k of [...GRAVE, 'INCONNU']) {
    const m = buildPushMessage(alert(k), lang), t = JSON.stringify(m);
    assert.ok(!/203\.0\.113|adam\.toure|YOR-A1B2C3/.test(t), t); assert.match(m.body, /ad\*\*\*@gmail\.com/); assert.ok(!m.body.includes(k), 'nom technique affiché : ' + m.body);
  }
  assert.equal(maskMail('a@b.co'), 'a***@b.co'); assert.equal(maskMail('pas un e-mail'), ''); assert.equal(maskMail(null), '');
  assert.equal(buildPushMessage(alert('CHAIN_BROKEN', { email: null }), 'fr').body, 'Le registre ne correspond plus');
});
await ok('les mots sont ceux de la console (js/screens/sentinel.js)', () => {
  const src = fs.readFileSync('js/screens/sentinel.js', 'utf8').replace(/\\'/g, '’');
  for (const lang of LANGS) for (const k of GRAVE) { const w = buildPushMessage(alert(k, { email: '' }), lang).body; assert.ok(src.includes(w), k + ' ' + lang + ' : « ' + w + ' » absent de la console'); }
});
await ok('un type qui n’est pas dans la liste ne part jamais', () => {
  assert.ok(PUSH_TYPES.includes('SECURITY_ALERT')); assert.equal(buildPushMessage({ id: 'x', type: 'CRYPTO_SWAP', message: 'x', data: {} }, 'fr'), null);
});
await ok('l’argent garde son texte : nom caché, numéro masqué, référence', () => {
  assert.equal(buildPushMessage({ id: 'a', type: 'TRANSFER_RECEIVED', message: '', data: { amount: 12.5, currency: 'OMR', from: 'ADAM TOURE', reference: 'YOR-123' } }, 'fr').body, '12.500 OMR reçus de ADA###OURE · Réf. SP-123');
  const c = buildPushMessage({ id: 'a', type: 'TOPUP_CONFIRMED', message: '', data: { amount: 1, currency: 'OMR', phone: '+968 92888435', tid: '8724' } }, 'fr'); assert.equal(c.body, '1.000 OMR de crédit envoyés au +968 ••••8435 · TID 8724');
  assert.equal(buildPushMessage({ id: 'a', type: 'ANNOUNCEMENT', title: '', message: 'Bonjour', data: {} }, 'fr').title, 'Amvora');
  LANGS.forEach(l => assert.ok(buildTestMessage(l).title && buildTestMessage(l).body));
});
await ok('le contenu chiffré se déchiffre avec les clés de l’appareil (RFC 8291) et la signature du serveur est valable', async () => {
  const S = crypto.subtle, enc = new TextEncoder(), cat = (...p) => new Uint8Array(p.flatMap(x => [...x]));
  const ua = await S.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), uaPub = new Uint8Array(await S.exportKey('raw', ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const keys = await generateVapidKeys(), msg = buildPushMessage(alert('LOGIN_ATTACK'), 'ar'); let sent = null;
  const r = await sendPush({ endpoint: 'https://web.push.apple.com/abc', p256dh: b64uEncode(uaPub), auth: b64uEncode(auth) }, msg, keys, 'https://y.amvora.workers.dev', { fetchFn: async (u, o) => { sent = { u, ...o }; return new Response(null, { status: 201 }); } });
  assert.deepEqual([r.ok, r.status, sent.u], [true, 201, 'https://web.push.apple.com/abc']);
  const b = sent.body, salt = b.slice(0, 16), n = b[20], asPub = b.slice(21, 21 + n), box = b.slice(21 + n);
  const hk = async (s, i, info, l) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await S.importKey('raw', i, 'HKDF', false, ['deriveBits']), l * 8));
  const dh = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, ua.privateKey, 256));
  const ikm = await hk(auth, dh, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32), cek = await hk(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hk(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const plain = new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv }, await S.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), box));
  assert.equal(plain[plain.length - 1], 2); assert.deepEqual(JSON.parse(new TextDecoder().decode(plain.slice(0, -1))), JSON.parse(JSON.stringify(msg)));
  const [, jwt] = /^vapid t=([^,]+), k=/.exec(await vapidAuthorization('https://web.push.apple.com/abc', keys, 'https://y.amvora.workers.dev')), [h, c, s] = jwt.split('.');
  assert.ok(await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('raw', b64uDecode(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), b64uDecode(s), enc.encode(h + '.' + c)));
  const claims = JSON.parse(new TextDecoder().decode(b64uDecode(c))); assert.equal(claims.aud, 'https://web.push.apple.com'); assert.ok(claims.exp - Date.now() / 1000 <= 12 * 3600 + 5);
  await assert.rejects(() => encryptPayload(enc.encode('x'), new Uint8Array(10), auth), /bad_p256dh/);
});
await ok('un appareil ne peut être inscrit que chez un vrai service de notifications', () => {
  const k = { p256dh: b64uEncode(new Uint8Array([4, ...new Uint8Array(64)])), auth: b64uEncode(new Uint8Array(16)) };
  assert.equal(validateSubscription({ endpoint: 'https://web.push.apple.com/x', keys: k }).endpoint, 'https://web.push.apple.com/x');
  for (const e of ['http://web.push.apple.com/x', 'https://exemple.com/x', 'https://push.apple.com.exemple.com/x', 'https://a:b@web.push.apple.com/x', 'pas une adresse']) assert.throws(() => validateSubscription({ endpoint: e, keys: k }), /invalid_endpoint/, e);
});
console.log(failed ? '\n' + failed + ' échec(s)' : '\ntout passe'); process.exit(failed ? 1 : 0);
