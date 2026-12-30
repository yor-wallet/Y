/* 20.1.1.100 — tous les e-mails partent d'Amvora (propriétaire, 30/12/2026 : « Désactive Doom. Et puis renvoie tous les emails vers Amvora »).
   DOoM = l'ancien compte Brevo, dont Brevo a coupé les envois le 13/12 : il acceptait les messages, les perdait, et la file les notait « envoyés ».
   La fonction Edge send-email est compilée avec un FAUX client Supabase, un FAUX Brevo et une FAUSSE boîte SMTP (aucun réseau, aucune base) :
   - DOoM éteint : plus aucune demande chez Brevo, les e-mails attendent sans perdre de tentative ; un compte bloqué ne compte jamais comme « envoyé » ;
   - la boîte d'Amvora envoie ; sa clé n'entre que par le propriétaire, après un vrai essai, et n'est jamais montrée ;
   - les e-mails de compte (inscription, mot de passe) passent par la même porte, dans la langue de la personne.
   usage : node tests/ux/mail-route.test.mjs */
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

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mail-route-')), 'fn.mjs');
await esbuild.build({
  entryPoints: [path.join(root, 'supabase/functions/send-email/index.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent',
  plugins: [{ name: 'stub', setup(b) {
    b.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, () => ({ path: 'supabase-stub', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const createClient = () => globalThis.__sb;', loader: 'js' }));
  } }],
});

const BOX = 'yordigitalefinance@gmail.com', OWNER = 'owner-1', KEY = 'abcdefghijklmnop', HOOK = 'secret-de-la-base';
const u8 = s => new TextEncoder().encode(s), str = b => new TextDecoder().decode(b);

/* une boîte SMTP : répond comme Google, garde ce qu'elle a reçu */
function box(o = {}){
  const S = { opened: [], creds: [], mails: [] };
  S.connectTls = async a => {
    S.opened.push(a.hostname + ':' + a.port);
    if (o.down) throw new Error('connection refused');
    if (o.flaky && S.opened.length <= o.flaky) throw new Error('connection reset');
    const q = []; let wake = null, data = false, cur = null;
    const push = s => { q.push(u8(s + '\r\n')); if (wake){ const w = wake; wake = null; w(); } };
    push('220 smtp.gmail.com ESMTP');
    return {
      async write(b){
        const s = str(b);
        if (data){ cur.raw += s; if (/\r\n\.\r\n$/.test(cur.raw)){ data = false; S.mails.push(cur); push('250 2.0.0 OK 1798632000 a1-20020a - gsmtp'); } return b.length; }
        const l = s.trim();
        if (/^EHLO/.test(l)) push('250-smtp.gmail.com at your service\r\n250 AUTH LOGIN PLAIN');
        else if (/^AUTH PLAIN /.test(l)){ S.creds.push(Buffer.from(l.slice(11), 'base64').toString()); push(o.refused ? '535-5.7.8 Username and Password not accepted.\r\n535 5.7.8 gsmtp' : '235 2.7.0 Accepted'); }
        else if (/^MAIL FROM:/.test(l)){ cur = { from: l.slice(11, -1), raw: '' }; push('250 2.1.0 OK'); }
        else if (/^RCPT TO:/.test(l)){ cur.to = l.slice(9, -1); push('250 2.1.5 OK'); }
        else if (l === 'DATA'){ data = true; push('354 Go ahead'); }
        else if (l === 'QUIT') push('221 2.0.0 closing');
        else push('502 5.5.1 Unrecognized command');
        return b.length;
      },
      async read(buf){ while (!q.length) await new Promise(r => { wake = r; }); const c = q.shift(); buf.set(c); return c.length; },
      close(){},
    };
  };
  return S;
}
const dec64 = s => Buffer.from(s.replace(/\s+/g, ''), 'base64').toString('utf8');
const head = (m, k) => { const v = (m.raw.match(new RegExp('^' + k + ': (.*)$', 'mi')) || [])[1] || ''; return v.replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (_, b) => dec64(b)).trim(); };
const part = (m, type) => dec64(m.raw.split('Content-Type: ' + type)[1].split('\r\n\r\n')[1].split('\r\n--')[0]);

/* le serveur : coffre, réglages, file d'attente, comptes ; et Brevo */
let n = 0;
async function start(o = {}){
  const W = { vault: { ...(o.vault || {}) }, settings: { mail_off: ['brevo'], ...(o.settings || {}) }, queue: (o.queue || []).map(x => ({ attempts: 0, user_id: 'u-1', recipient_email: 'sara@example.invalid', created_at: '2026-12-30T10:00:00Z', ...x })),
    updates: [], stored: [], resent: [], brevo: [], released: 0, smtp: box(o.box), logs: [] };
  const table = name => {
    const c = { eq: [], patch: null }, rows = () => {
      if (name === 'app_settings') return o.settingsDown ? null : Object.entries(W.settings).map(([key, value]) => ({ key, value }));
      if (name === 'user_docs') return [{ user_id: 'u-1', doc_name: 'preferences', data: { language: 'fr' } }, { user_id: OWNER, doc_name: 'preferences', data: { language: 'fr' } }];
      if (name === 'profiles') return [{ id: 'u-1', country: 'OM' }];
      return [];
    };
    const run = () => {
      if (c.patch){ W.updates.push({ table: name, where: c.eq, ...c.patch }); if (name === 'email_logs' && c.patch.next_attempt_at && !c.patch.status) W.released++; return { data: null, error: null }; }
      const r = rows(); return r ? { data: r.filter(x => c.eq.every(([k, v]) => x[k] === undefined || x[k] === v)), error: null } : { data: null, error: { message: 'timeout' } };
    };
    const q = { select: () => q, order: () => q, limit: () => q, is: () => q, lt: () => q, gt: () => q, in: () => q, update: p => { c.patch = p; return q; }, insert: p => { W.updates.push({ table: name, insert: p }); return q; },
      eq: (k, v) => { c.eq.push([k, v]); return q; }, maybeSingle: async () => { const r = run(); return { data: r.data ? r.data[0] || null : null, error: r.error }; }, then: (a, b) => Promise.resolve(run()).then(a, b) };
    return q;
  };
  globalThis.__sb = {
    from: table,
    rpc: async (fn, p = {}) => {
      if (fn === 'get_webhook_secret') return { data: HOOK, error: null };
      if (fn === 'get_email_provider_secret') return { data: W.vault[p.p_name] || null, error: null };
      if (fn === 'claim_email_logs'){ const r = W.queue.splice(0, p.p_limit || 20); return { data: r, error: null }; }
      if (fn === '_is_owner') return { data: p.p_user === OWNER, error: null };
      if (fn === '_mail_route_store'){ W.stored.push(p); W.vault[p.p_name] = p.p_secret; return { data: null, error: null }; }
      if (fn === '_mail_unconfirmed') return { data: o.waiting || [], error: null };
      return { data: null, error: { message: 'unknown ' + fn } };
    },
    auth: { getUser: async t => ({ data: { user: { 'jwt-owner': { id: OWNER, email: 'patron@example.invalid' }, 'jwt-admin': { id: 'admin-2', email: 'a@example.invalid' }, 'jwt-user': { id: 'u-1', email: 'sara@example.invalid' } }[t] || null }, error: null }),
      resend: async p => { W.resent.push(p); return { data: {}, error: null }; } },
  };
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url), key = (init.headers || {})['api-key'] || ''; W.brevo.push((init.method || 'GET') + ' ' + new URL(u).pathname);
    const acc = (o.brevo || {})[key]; const j = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
    if (!acc) return j({ code: 'unauthorized', message: 'Key not found' }, 401);
    if (/\/account$/.test(u)) return j({ companyName: acc.name, relay: { enabled: acc.open } });
    if (/\/senders$/.test(u)) return acc.senders === null ? j({}, 500) : j({ senders: acc.senders || [{ email: BOX, name: 'amvora', active: true }] });
    if (/\/smtp\/email$/.test(u)){ W.posted = JSON.parse(init.body); (W.from = W.from || []).push(W.posted.sender.email); return acc.refuse ? j({ code: 'invalid_parameter', message: 'sender is not valid' }, 400) : j({ messageId: '<1@smtp-relay>' }, 201); }
    return j({}, 404);
  };
  const say = k => (...a) => W.logs.push(k + ' ' + a.map(x => (typeof x === 'string' ? x : x && x.message || JSON.stringify(x))).join(' '));
  globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'https://base.example', SUPABASE_SERVICE_ROLE_KEY: 'x' })[k] }, serve: h => { W.handler = h; }, connectTls: a => W.smtp.connectTls(a) };
  const real = { error: console.error, warn: console.warn }; console.error = say('error'); console.warn = say('warn');
  await import(pathToFileURL(out).href + '?' + (++n));
  W.end = () => Object.assign(console, real);
  const call = async (body, headers) => { const r = await W.handler(new Request('https://fn.example/send-email', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })); const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {} return { status: r.status, text, json, headers: r.headers }; };
  W.work = body => call(body || {}, { 'x-webhook-secret': HOOK });
  W.owner = (key, t = 'jwt-owner') => call({ route: { key } }, t ? { authorization: 'Bearer ' + t } : {});
  W.call = call;
  W.state = id => W.updates.filter(x => x.table === 'email_logs' && x.where && x.where.some(([k, v]) => k === 'id' && v === id)).pop() || {};
  return W;
}
const MAIL = { id: 'm-1', email_type: 'ADMIN_MESSAGE', payload: { subject: 'Bonjour', title: 'Bonjour', body: 'Un mot d’Amvora.' } };
const DOOM = { doom: { name: 'DOoM', open: false } };
const run = async (o, fn) => { const W = await start(o); try { await fn(W); } finally { W.end(); } };

console.log('\n[DOoM est éteint]');
await ok('aucune demande chez Brevo : l’e-mail attend, sans perdre de tentative', () => run({ vault: { brevo_api_key: 'doom' }, brevo: { doom: { name: 'DOoM', open: true } }, queue: [MAIL] }, async W => {
  await W.work(); assert.deepEqual(W.brevo, []); const s = W.state('m-1'); assert.equal(s.status, 'PENDING'); assert.equal(s.attempts, undefined); assert.ok(Date.parse(s.next_attempt_at) > Date.now());
}));
await ok('réglage illisible : DOoM reste éteint', () => run({ settingsDown: true, vault: { brevo_api_key: 'doom' }, brevo: { doom: { name: 'DOoM', open: true } }, queue: [MAIL] }, async W => {
  await W.work(); assert.deepEqual(W.brevo, []); assert.equal(W.state('m-1').status, 'PENDING');
}));
await ok('rallumé mais bloqué par Brevo : jamais noté « envoyé »', () => run({ settings: { mail_off: [] }, vault: { brevo_api_key: 'doom' }, brevo: DOOM, queue: [MAIL] }, async W => {
  await W.work(); assert.ok(!W.brevo.includes('POST /v3/smtp/email'), W.brevo.join()); assert.equal(W.state('m-1').status, 'PENDING'); assert.match(W.state('m-1').error_message, /disabled/);
}));
await ok('rallumé et ouvert : envoyé', () => run({ settings: { mail_off: [] }, vault: { brevo_api_key: 'doom' }, brevo: { doom: { name: 'DOoM', open: true } }, queue: [MAIL] }, async W => {
  await W.work(); assert.equal(W.state('m-1').status, 'SENT'); assert.match(W.state('m-1').brevo_message_id, /^brevo:/); assert.equal(W.posted.sender.name, 'Amvora');
}));

console.log('\n[la boîte d’Amvora]');
await ok('envoie au nom et depuis l’adresse d’Amvora, sans passer par Brevo', () => run({ vault: { brevo_api_key: 'doom', smtp_pass: KEY }, brevo: DOOM, queue: [MAIL] }, async W => {
  await W.work(); assert.equal(W.state('m-1').status, 'SENT', JSON.stringify(W.state('m-1'))); assert.match(W.state('m-1').brevo_message_id, /^smtp:/); assert.deepEqual(W.brevo, []);
  assert.deepEqual(W.smtp.opened, ['smtp.gmail.com:465']); assert.deepEqual(W.smtp.creds, ['\u0000' + BOX + '\u0000' + KEY]);
  const m = W.smtp.mails[0]; assert.equal(m.from, BOX); assert.equal(m.to, 'sara@example.invalid'); assert.equal(head(m, 'From'), 'Amvora <' + BOX + '>'); assert.equal(head(m, 'Subject'), 'Bonjour'); assert.match(part(m, 'text/html'), /Un mot d’Amvora/);
}));
await ok('mot de passe refusé : l’e-mail attend, sans perdre de tentative', () => run({ vault: { smtp_pass: KEY }, box: { refused: true }, queue: [MAIL] }, async W => {
  await W.work(); assert.equal(W.state('m-1').status, 'PENDING'); assert.equal(W.state('m-1').attempts, undefined);
}));

console.log('\n[la case du propriétaire]');
for (const [who, t, code] of [['personne sans session', '', 401], ['membre', 'jwt-user', 403], ['autre administrateur', 'jwt-admin', 403]])
  await ok(who + ' : refusé, rien n’est essayé ni gardé', () => run({}, async W => { const r = await W.owner(KEY, t); assert.equal(r.status, code); assert.deepEqual(W.stored, []); assert.deepEqual(W.smtp.opened, []); }));
await ok('le navigateur peut l’appeler (CORS)', () => run({}, async W => { const r = await W.handler(new Request('https://fn.example/send-email', { method: 'OPTIONS' })); assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), '*'); assert.match(r.headers.get('access-control-allow-headers'), /authorization/); }));
for (const bad of ['', 'bonjour', 'abcd efgh ijkl', 'abcdefghijklmno1', 'xkeysib-court'])
  await ok('« ' + bad + ' » : format refusé, rien n’est essayé', () => run({}, async W => { const r = await W.owner(bad); assert.equal(r.status, 400); assert.equal(r.json.error, 'key_format'); assert.deepEqual(W.stored, []); assert.deepEqual(W.smtp.opened, []); }));
await ok('bon mot de passe (avec les espaces de Google) : essayé pour de vrai, gardé, file et confirmations reparties', () => run({ queue: [MAIL], waiting: [{ email: 'new1@example.invalid' }, { email: 'new2@example.invalid' }] }, async W => {
  const r = await W.owner(' abcd efgh\u00a0ijkl mnop '); assert.equal(r.status, 200, r.text); assert.equal(r.json.ok, true); assert.equal(r.json.provider, 'smtp');
  assert.deepEqual(W.stored, [{ p_name: 'smtp_pass', p_secret: KEY, p_owner: OWNER, p_from: BOX }]);
  assert.equal(W.smtp.mails[0].to, 'patron@example.invalid', 'le message d’essai va au propriétaire'); assert.match(head(W.smtp.mails[0], 'Subject'), /Amvora/);
  assert.equal(W.released, 1); assert.equal(W.state('m-1').status, 'SENT');
  assert.deepEqual(W.resent.map(x => [x.type, x.email]), [['signup', 'new1@example.invalid'], ['signup', 'new2@example.invalid']]); assert.ok(W.resent.every(x => x.options.emailRedirectTo === 'https://y.amvora.workers.dev/'));
}));
await ok('refusé par Google : dit, et jamais gardé', () => run({ box: { refused: true }, queue: [MAIL] }, async W => { const r = await W.owner(KEY); assert.equal(r.status, 422); assert.equal(r.json.error, 'key_refused'); assert.deepEqual(W.stored, []); assert.equal(W.queue.length, 1); }));
await ok('Google injoignable : dit, et jamais gardé', () => run({ box: { down: true } }, async W => { const r = await W.owner(KEY); assert.equal(r.status, 503); assert.equal(r.json.error, 'network'); assert.deepEqual(W.stored, []); }));
const XK = 'xkeysib-' + 'a1'.repeat(32) + '-Zz9';
await ok('clé d’un compte Brevo bloqué (DOoM) : refusée', () => run({ brevo: { [XK]: { name: 'DOoM', open: false } } }, async W => { const r = await W.owner(XK); assert.equal(r.status, 422); assert.equal(r.json.error, 'provider_blocked'); assert.deepEqual(W.stored, []); }));
await ok('clé d’un compte Brevo inconnue : refusée', () => run({}, async W => { const r = await W.owner(XK); assert.equal(r.status, 422); assert.equal(r.json.error, 'key_refused'); assert.deepEqual(W.stored, []); }));
await ok('clé d’un compte Brevo ouvert : gardée à part, DOoM reste éteint', () => run({ vault: { brevo_api_key: 'doom' }, brevo: { ...DOOM, [XK]: { name: 'Amvora', open: true } }, queue: [MAIL] }, async W => {
  const r = await W.owner(XK); assert.equal(r.status, 200, r.text); assert.equal(r.json.provider, 'brevo'); assert.deepEqual(W.stored.map(x => x.p_name), ['amvora_brevo_key']); assert.equal(W.state('m-1').status, 'SENT');
}));
const NEW = 'service@example.invalid', own = (more = {}) => ({ [XK]: { name: 'Amvora', open: true, senders: [{ email: 'attente@example.invalid', active: false }, { email: NEW, name: 'Amvora', active: true }], ...more } });
await ok('nouveau compte Brevo : chaque message part de SON expéditeur validé, dès le premier, et l’adresse gardée est la vraie', () => run({ brevo: own(), queue: [MAIL], waiting: [] }, async W => {
  const r = await W.owner(XK); assert.equal(r.status, 200, r.text); assert.deepEqual([...new Set(W.from)], [NEW]); assert.equal(W.from.length, 2, 'l’essai puis l’e-mail qui attendait, une fois chacun'); assert.equal(W.posted.sender.name, 'Amvora'); assert.equal(W.posted.replyTo.email, BOX);
  assert.equal(W.stored[0].p_from, NEW); assert.equal(W.brevo.filter(x => /senders/.test(x)).length, 1, 'l’expéditeur est lu une fois');
}));
await ok('l’adresse d’Amvora est préférée quand le compte l’a validée', () => run({ brevo: own({ senders: [{ email: NEW, active: true }, { email: BOX, active: true }] }), vault: { amvora_brevo_key: XK }, queue: [MAIL] }, async W => { await W.work(); assert.deepEqual(W.from, [BOX]); }));
await ok('expéditeur retiré du compte : l’e-mail attend, et l’expéditeur est redemandé au message suivant', () => run({ brevo: own({ refuse: true }), vault: { amvora_brevo_key: XK }, queue: [MAIL] }, async W => {
  await W.work(); assert.equal(W.state('m-1').status, 'PENDING'); assert.equal(W.state('m-1').attempts, undefined); W.queue.push({ ...MAIL, id: 'm-2', attempts: 0, user_id: 'u-1', recipient_email: 'sara@example.invalid', created_at: '2026-12-30T10:00:00Z' });
  await W.work(); assert.equal(W.brevo.filter(x => /senders/.test(x)).length, 2);
}));
await ok('liste des expéditeurs illisible : rien ne casse, l’adresse d’Amvora est essayée', () => run({ brevo: own({ senders: null }), vault: { amvora_brevo_key: XK }, queue: [MAIL] }, async W => { await W.work(); assert.deepEqual(W.from, [BOX]); assert.equal(W.state('m-1').status, 'SENT'); }));
await ok('la clé n’est jamais renvoyée ni écrite dans les journaux', () => run({ box: { refused: true } }, async W => { const r = await W.owner(KEY); assert.ok(!r.text.includes(KEY)); assert.ok(!W.logs.join('\n').includes(KEY)); assert.ok(!JSON.stringify(W.updates).includes(KEY)); }));

console.log('\n[les e-mails de compte passent par la même porte]');
const ev = (type, more = {}, lang = 'fr') => ({ auth: { user: { id: 'u-9', email: 'lina@example.invalid', new_email: more.new_email, user_metadata: { language: lang } },
  email_data: { token: '48291375', token_hash: 'hash-1', token_new: '', token_hash_new: '', redirect_to: 'https://y.amvora.workers.dev/', site_url: 'https://y.amvora.workers.dev/', email_action_type: type, ...more.data } } });
const LINK = (h, t) => 'https://base.example/auth/v1/verify?token=' + h + '&amp;type=' + t + '&amp;redirect_to=https%3A%2F%2Fy.amvora.workers.dev%2F';
const amv = { vault: { smtp_pass: KEY } };
for (const [l, subject, dir] of [['fr', /Confirmez votre adresse e-mail/, 'ltr'], ['en', /Confirm your e-mail address/, 'ltr'], ['ar', /أكّد بريدك الإلكتروني/, 'rtl']])
  await ok('inscription (' + l + ') : dans la langue de la personne, avec son lien', () => run(amv, async W => {
    const r = await W.work(ev('signup', {}, l)); assert.equal(r.status, 200); assert.equal(W.smtp.mails.length, 1); const m = W.smtp.mails[0], h = part(m, 'text/html');
    assert.equal(m.to, 'lina@example.invalid'); assert.match(head(m, 'Subject'), subject); assert.ok(h.includes('href="' + LINK('hash-1', 'signup') + '"'), h.slice(0, 200)); assert.ok(h.includes('dir="' + dir + '"')); assert.ok(!r.text.includes('hash-1') && !r.text.includes('48291375'));
  }));
await ok('mot de passe oublié', () => run(amv, async W => { await W.work(ev('recovery')); const m = W.smtp.mails[0]; assert.match(head(m, 'Subject'), /mot de passe/i); assert.ok(part(m, 'text/html').includes(LINK('hash-1', 'recovery'))); }));
await ok('changement d’adresse : un message à chaque adresse, chacun avec son lien', () => run(amv, async W => {
  await W.work(ev('email_change', { new_email: 'lina2@example.invalid', data: { token_hash_new: 'hash-2', token_new: '11112222' } }));
  assert.deepEqual(W.smtp.mails.map(m => m.to).sort(), ['lina2@example.invalid', 'lina@example.invalid']);
  const to = a => part(W.smtp.mails.find(m => m.to === a), 'text/html'); assert.ok(to('lina@example.invalid').includes('token=hash-2')); assert.ok(to('lina2@example.invalid').includes('token=hash-1'));
}));
await ok('code de vérification : le code est lisible, sans lien', () => run(amv, async W => { await W.work(ev('reauthentication')); const h = part(W.smtp.mails[0], 'text/html'); assert.ok(h.includes('48291375')); assert.ok(!h.includes('/auth/v1/verify')); }));
await ok('coupure passagère : essayé de nouveau', () => run({ ...amv, box: { flaky: 1 } }, async W => { await W.work(ev('signup')); assert.equal(W.smtp.mails.length, 1); assert.equal(W.smtp.opened.length, 2); }));
await ok('aucune boîte encore : le compte se crée quand même, rien n’est envoyé, rien ne casse', () => run({ vault: { brevo_api_key: 'doom' }, brevo: DOOM }, async W => { const r = await W.work(ev('signup')); assert.equal(r.status, 200); assert.deepEqual(W.brevo, []); assert.deepEqual(W.smtp.opened, []); assert.ok(!W.logs.join().includes('hash-1')); }));
await ok('sans le secret de la base : refusé', () => run(amv, async W => { const r = await W.call(ev('signup'), { 'x-webhook-secret': 'autre' }); assert.equal(r.status, 401); assert.equal(W.smtp.mails.length, 0); }));

console.log(failed ? '\n' + failed + ' échec(s)' : '\ntout est bon');
process.exit(failed ? 1 : 0);
