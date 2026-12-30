/* Faux client Supabase pour le banc d'essai (tests/ux). Il remplace le script du CDN dans le navigateur de test UNIQUEMENT.
   Il ne contacte aucun serveur : toutes les données ci-dessous sont fictives. */
(function(){
  var FX = window.__FX || {};
  var NOW = Date.now(), H = 3600e3, D = 24 * H;
  var uid = '00000000-0000-4000-8000-000000000001';
  var profile = { id: uid, user_id: 'USR-TEST0001', yor_id: 'YOR-A1B2C3', email: 'amira.test@example.com', role: 'user', first_name: 'Amira', last_name: 'Al Said',
    phone: '+96891234567', country: 'OM', photo: null, kyc: { status: 'VERIFIED', level: 1, verifiedAt: NOW - 30 * D }, created_at: new Date(NOW - 90 * D).toISOString() };
  if (FX.admin) profile.role = 'admin';
  var payouts = [
    { id: '11111111-1111-4111-8111-111111111111', reference: 'YOR-PAYOUT1', status: 'PROCESSING', created_at: new Date(NOW - 2 * H).toISOString(), user_id: uid, yor_id: 'YOR-A1B2C3', full_name: 'Amira Al Said', phone: '+96891234567', amount: 25, dest_amount: 37300, dest_currency: 'XOF', rate: 1492, beneficiary_name: 'Aminata Traoré', beneficiary_phone: '+22376123456', provider: 'Orange Money', paid_ref: null, paid_at: null, reject_reason: null, notice_status: null, notice_error: null },
    { id: '22222222-2222-4222-8222-222222222222', reference: 'YOR-PAYOUT2', status: 'COMPLETED', created_at: new Date(NOW - 30 * H).toISOString(), user_id: uid, yor_id: 'YOR-A1B2C3', full_name: 'Amira Al Said', phone: '+96891234567', amount: 10, dest_amount: 14920, dest_currency: 'XOF', rate: 1492, beneficiary_name: 'Moussa Diallo', beneficiary_phone: '+22370112233', provider: 'Orange Money', paid_ref: 'MP221118.1205.C12345', paid_at: new Date(NOW - 29 * H).toISOString(), reject_reason: null, notice_status: 'FAILED', notice_error: 'sms_credits_missing: insufficient credit' }
  ];
  var quotes = {}, qn = 0;
  var tx = function(i, o){ return Object.assign({ id: 'tx-' + i, reference: 'YOR-TX' + (100000 + i), kind: 'FIAT_TRANSFER', direction: 'OUT', status: 'CONFIRMED', asset: 'OMR', amount: 10, fee: 0, total: 10,
    network: null, note: null, created_at: new Date(NOW - i * 7 * H).toISOString(), counterparty_name: 'Salim Al Harthy', counterparty_yor_id: 'YOR-ZZ1122', meta: {} }, o || {}); };
  var txs = FX.emptyTx ? [] : [
    tx(1, { direction: 'OUT', amount: 25.5, total: 25.5, counterparty_name: 'Salim Al Harthy' }),
    tx(2, { direction: 'IN', kind: 'ADMIN_DEPOSIT', amount: 300, total: 300, counterparty_name: 'Friendly Pay' }),
    tx(3, { direction: 'OUT', amount: 8.2, total: 8.2, counterparty_name: 'Maryam Al Balushi', status: 'PENDING' }),
    tx(4, { direction: 'IN', amount: 120, total: 120, counterparty_name: 'Khalid Al Rawahi' }),
    tx(5, { direction: 'OUT', amount: 64, total: 64, counterparty_name: 'Noor Al Lawati', status: 'FAILED' }),
    tx(6, { direction: 'OUT', amount: 15, total: 15, counterparty_name: 'Hamad Al Siyabi' }),
    tx(7, { direction: 'IN', amount: 45.75, total: 45.75, counterparty_name: 'Fatma Al Kindi' })
  ];
  var tables = {
    profiles: [profile],
    accounts: [{ id: 'acc-1', type: 'MAIN', name: 'Main OMR', currency: 'OMR', balance: FX.emptyTx ? 0 : 1284.5, available_balance: FX.emptyTx ? 0 : 1284.5, reserved_balance: 0, status: 'ACTIVE', country: 'OM', created_at: new Date(NOW - 90 * D).toISOString() },
      /* the retired CFA wallet: still in the database, never shown */
      { id: 'acc-xof', type: 'WEST_AFRICA', name: 'West Africa XOF', currency: 'XOF', balance: 850000, available_balance: 850000, reserved_balance: 0, status: 'ACTIVE', country: 'ML', created_at: new Date(NOW - 90 * D).toISOString() }],
    crypto_wallets: FX.emptyTx ? [] : [
      { id: 'w-btc', user_id: uid, asset: 'BTC', network: 'bitcoin', address: 'bc1qinternaltestaddress0000000000000000', balance: 0.01, available_balance: 0.01, locked_balance: 0 },
      { id: 'w-usdt', user_id: uid, asset: 'USDT', network: 'tron', address: 'TInternalTestAddress00000000000000', balance: FX.usdtBal || 250, available_balance: FX.usdtBal || 250, locked_balance: 0 }
    ].concat(FX.twoNets ? [{ id: 'w-usdt2', user_id: uid, asset: 'USDT', network: 'ethereum', address: null, balance: 40, available_balance: 40, locked_balance: 0 }] : []),
    notifications: FX.emptyTx ? [] : [
      { id: 'n-1', type: 'TRANSFER_RECEIVED', title: 'Money received', message: 'You received OMR 120.000 from Khalid Al Rawahi', read: false, transaction_id: 'tx-4', data: { amount: 120, currency: 'OMR', from: 'Khalid Al Rawahi' }, created_at: new Date(NOW - 2 * H).toISOString() },
      { id: 'n-2', type: 'TRANSFER_SENT', title: 'Transfer sent', message: 'OMR 25.500 sent to Salim Al Harthy', read: true, transaction_id: 'tx-1', data: { amount: 25.5, currency: 'OMR', to: 'Salim Al Harthy' }, created_at: new Date(NOW - 9 * H).toISOString() }
    ],
    user_docs: [
      { user_id: uid, doc_name: 'preferences', data: { language: FX.lang || 'en', theme: FX.theme === 'none' ? undefined : (FX.theme || 'light'), notifications: true, hideBalances: false, vibration: true } },
      { user_id: uid, doc_name: 'security', data: {} }
    ],
    user_items: FX.emptyTx ? [] : [
      { user_id: uid, collection: 'cards', item_id: 'c1', data: { label: 'Everyday', number: '4242424242424242', holder: 'AMIRA AL SAID', expiry: '08/29', cvv: '123', theme: 'midnight', frozen: false } },
      { user_id: uid, collection: 'cards', item_id: 'c2', data: { label: 'Travel', number: '5555555555554444', holder: 'AMIRA AL SAID', expiry: '03/28', cvv: '456', theme: 'violet', frozen: true } },
      { user_id: uid, collection: 'contacts', item_id: 'ct1', data: { fullName: 'Salim Al Harthy', number: '+96899112233', digits: '99112233' } },
      { user_id: uid, collection: 'contacts', item_id: 'ct2', data: { fullName: 'Maryam Al Balushi', number: '+96898445566', digits: '98445566' } }
    ]
  };
  /* 20.1.1.42 — second portefeuille USDT (Ethereum) sur option, pour la conversion en OMR de plusieurs réseaux */
  if (FX.usdtEth && !FX.emptyTx) tables.crypto_wallets.push({ id: 'w-usdt-eth', user_id: uid, asset: 'USDT', network: 'ethereum', address: '0xInternalTestAddress000000000000000000', balance: FX.usdtEth, available_balance: FX.usdtEth, locked_balance: 0 });
  function Q(table){
    var rows = (tables[table] || []).slice(), single = false, mode = 'select';
    var api = {
      select: function(){ return api; },
      eq: function(k, v){ rows = rows.filter(function(r){ return r[k] === v || (k === 'collection' && r.collection === v) || k === 'id' && r.id === v || k === 'user_id'; }); return api; },
      order: function(){ return api; }, limit: function(){ return api; },
      maybeSingle: function(){ single = true; return api; }, single: function(){ single = true; return api; },
      upsert: function(){ mode = 'write'; return api; }, update: function(){ mode = 'write'; return api; }, delete: function(){ mode = 'write'; return api; }, insert: function(){ mode = 'write'; return api; },
      then: function(res, rej){
        var out = mode === 'write' ? { data: null, error: null } : { data: single ? (rows[0] || null) : rows, error: null };
        return Promise.resolve(out).then(res, rej);
      }
    };
    return api;
  }
  /* un filtre « doc_name » doit aussi s'appliquer */
  var origQ = Q;
  Q = function(table){
    var api = origQ(table), eq0 = api.eq;
    var rows = null;
    api.eq = function(k, v){
      if (k === 'doc_name' || k === 'item_id'){ var cur = api; cur.__f = (cur.__f || []); cur.__f.push([k, v]); return api; }
      return eq0(k, v);
    };
    var th = api.then;
    api.then = function(res, rej){
      return th.call(api, function(out){
        if (api.__f && out && out.data){
          var arr = Array.isArray(out.data) ? out.data : [out.data];
          arr = arr.filter(function(r){ return api.__f.every(function(f){ return r[f[0]] === f[1]; }); });
          out = { data: Array.isArray(out.data) ? arr : (arr[0] || null), error: null };
        }
        return res ? res(out) : out;
      }, rej);
    };
    return api;
  };
  var session = FX.signedOut ? null : { access_token: 'x', user: { id: uid, email: profile.email } };
  var listeners = [];
  /* DY (13.2.0) — behaves like the database functions: the guard answers BEFORE the PIN grant is looked at, records nothing, debits nothing */
  var dyS = { enabled: !!FX.dy, updatedAt: new Date(NOW - 5 * H).toISOString(), updatedBy: FX.dy ? 'Admin Test' : null, history: FX.dy ? [{ at: new Date(NOW - 5 * H).toISOString(), enabled: true, by: 'Admin Test' }] : [], blocked: 0 };
  var dyOverview = function(){ return { enabled: dyS.enabled, updatedAt: dyS.updatedAt, updatedBy: dyS.updatedBy, blocked24h: dyS.blocked, blockedTotal: dyS.blocked, history: dyS.history.slice() }; };
  var dyBlock = function(){ dyS.blocked++; return { ok: false, error: 'TRANSFER_UNAVAILABLE', blocked_by: 'DY' }; };
  window.__dyState = dyS;
  var wdB = [], wdC = [], wdEnabled = true;
  var acc = function(){ return tables.accounts[0]; };
  var adm = function(){ if (!FX.admin) throw { message: 'forbidden', code: '42501' }; };
  window.__wd = { bank: wdB, crypto: wdC };
  /* 14.1.0 — transactions waiting for the administrator (like admin_tx_list / admin_tx_confirm: one credit, one e-mail, never twice) */
  var txAdm = [
    { id: 'atx-1', reference: 'OMT48213999', kind: 'FIAT_TRANSFER', asset: 'OMR', network: null, amount: 12.5, status: 'PENDING', created_at: new Date(NOW - 20 * 60e3).toISOString(), confirmed_at: null,
      sender: { name: 'Salim Al Harthy', yor_id: 'YOR-ZZ1122', phone: '+96899112233' }, receiver: { name: 'Maryam Al Balushi', yor_id: 'YOR-MM3344', phone: '+96898445566', has_email: true }, email: null },
    { id: 'atx-2', reference: 'OMT48214001', kind: 'CRYPTO_TRANSFER', asset: 'USDT', network: 'tron', amount: 40, status: 'PENDING', created_at: new Date(NOW - 5 * 60e3).toISOString(), confirmed_at: null,
      sender: { name: 'Khalid Al Rawahi', yor_id: 'YOR-KK5566', phone: null }, receiver: { name: 'Noor Al Lawati', yor_id: 'YOR-NN7788', phone: null, has_email: false }, email: null }
  ];
  window.__tables = tables; window.__txAdm = txAdm; window.__txs = function(){ return txs; }; window.__txCredits = {}; window.__txMails = {};
  /* 19.2.0 — held crypto withdrawal + identity checks. FX.hold: 'closed' (the check opens in 48 h) | 'open' (the 48 h have passed); FX.kycQueue: two documents waiting for the administrator */
  /* FX.ext : liste de portefeuilles enregistrés ; absente, toute adresse est celle d'un membre */
  var xw = (FX.ext || []).slice();
  function xwState(net, adr){ if (!FX.ext) return { status: 'READY', mine: false }; var w = xw.filter(function(x){ return !x.gone && x.network === net && x.address === adr; })[0];
    return !w ? { status: 'UNKNOWN', mine: false } : { status: new Date(w.opens_at) <= new Date() ? 'READY' : 'WAITING', opens_at: w.opens_at, mine: !!w.mine }; }
  /* réseau Amvora d'essai : FX.netOff (injoignable), FX.altered (référence modifiée), FX.notOwner (second administrateur) ; __net.push() scelle un bloc de plus */
  var chainHex = function(v){ var h = 2166136261, o = ''; for (var i = 0; i < 8; i++){ for (var j = 0; j < v.length; j++){ h ^= v.charCodeAt(j) + i; h = Math.imul(h, 16777619) >>> 0; } o += ('0000000' + h.toString(16)).slice(-8); } return o; };
  var chain = [], chainBlock = function(items, at){ var n = chain.length, b = { height: n, prev: n ? chain[n - 1].hash : chainHex('0').replace(/./g, '0'), at: at || Date.now(), items: items }; b.hash = chainHex('b' + n + b.prev); return b; };
  var chainMine = function(x){ return txs.some(function(y){ return y.id === x.id; }); }, chainN = function(){ return chain.reduce(function(n, b){ return n + b.items.length; }, 0); };
  var mail = { on: !!FX.mailOn };
  var isOwn = function(){ return !!FX.admin && !FX.notOwner; }, netOff = function(){ if (FX.netOff) throw { message: 'Failed to fetch' }; };
  (function(){ var ok = txs.filter(function(x){ return x.status === 'CONFIRMED'; }).slice().reverse(), o = function(i){ return { id: 'other-' + i, reference: 'OMTX' + i, kind: 'CRYPTO_TRANSFER', asset: 'USDT', amount: 12 + i }; }, mk = function(x){ return { id: x.id, reference: x.reference, kind: x.kind, asset: x.asset, amount: x.amount }; };
    chain.push(chainBlock([], NOW - 90 * 864e5)); for (var i = 1; i < 30; i++) chain.push(chainBlock([o(i)].concat(ok[i - 1] && i < 8 ? [mk(ok[i - 1])] : []), NOW - (30 - i) * 7 * 60e3)); })();
  window.__net = { push: function(){ chain.push(chainBlock([{ id: 'other-n' + chain.length, reference: 'OMTXN' + chain.length, kind: 'CRYPTO_TRANSFER', asset: 'USDT', amount: 5 }])); return chain.length - 1; }, height: function(){ return chain.length - 1; }, fx: FX };
  var rules = { withdraw_enabled: true, ext_wallet_required: true, ext_wallet_wait_hours: 24, ext_max_open: 3, owner_free: true,
    exits: [['BTC', 'bitcoin', 0.0002], ['ETH', 'ethereum', 0.002], ['USDC', 'ethereum', 1], ['USDT', 'bsc', 0.5], ['USDT', 'ethereum', 1], ['USDT', 'tron', 2], ['XRP', 'xrp', 0.2]].map(function(x){ return { asset: x[0], network: x[1], fee: x[2], max: FX.exitMax && x[0] === 'USDT' ? FX.exitMax : null }; }) };
  var HR = 3600e3, hold = null, kycMe = null, kycQ = FX.kycQueue ? [
    { id: 'kyc-1', user_id: 'u-new', yor_id: 'YOR-NW0001', full_name: 'Nadia Al Habsi', phone: '+96895551111', email: 'nadia@example.com', status: 'PENDING', reason: null, front_path: 'u-new/front-1.jpg', back_path: 'u-new/back-1.jpg', selfie_path: 'u-new/selfie-1.jpg', created_at: new Date(NOW - 2 * HR).toISOString(), decided_at: null, decision: null, release_at: null, held: true },
    { id: 'kyc-2', user_id: 'u-old', yor_id: 'YOR-OL0002', full_name: 'Said Al Kindi', phone: '+96895552222', email: null, status: 'PENDING', reason: null, front_path: 'u-old/front-2.jpg', back_path: 'u-old/back-2.jpg', selfie_path: 'u-old/selfie-2.jpg', created_at: new Date(NOW - 5 * HR).toISOString(), decided_at: null, decision: null, release_at: null, held: false }] : [];
  if (FX.hold || FX.kycNew){ profile.kyc = { status: 'UNVERIFIED', level: 0 }; }
  var kycNeeded = function(){ return !!FX.hold && profile.kyc.status !== 'VERIFIED'; };
  var holdOut = function(){ return hold && { started_at: hold.started_at, opens_at: hold.opens_at, can_submit: Date.now() >= new Date(hold.opens_at).getTime() }; };
  window.__kyc = { decide: function(ok, why){ kycMe[0].status = ok ? 'APPROVED' : 'REJECTED'; kycMe[0].reason = why || null; profile.kyc = { status: ok ? 'VERIFIED' : 'REJECTED' }; }, subs: function(){ return kycMe || []; }, queue: function(){ return kycQ; }, hold: function(){ return hold; }, uploads: [] };
  /* 20.1.1.83 — clé USB : comme usb_key_list / usb_key_create / usb_key_load et la fonction Edge usb-key (signature vérifiée ici aussi) */
  var usb = window.__usb = { keys: [], done: {}, idem: {}, n: 0 };
  var usbBal = function(k){ return Object.keys(k.bal).filter(function(a){ return k.bal[a] > 0; }).sort().map(function(a){ return { asset: a, amount: Math.round(k.bal[a] * 1e8) / 1e8 }; }); };
  var usbList = function(k){ return { id: k.id, label: k.label, public_key: k.public_key, status: k.status, proven: k.proven, created_at: k.created_at, last_used_at: null, balances: usbBal(k), ops: k.ops.slice() }; };
  var usbTx = function(kind, direction, asset, amount, k, o){
    var id = 'usb-tx-' + (++usb.n), ref = 'YOR-USB' + (1000 + usb.n), at = new Date().toISOString();
    txs.unshift(Object.assign({ id: id, reference: ref, kind: kind, direction: direction, status: 'CONFIRMED', asset: asset, amount: amount, fee: 0, total: amount, network: 'Amvora', note: null, created_at: at,
      counterparty_name: null, counterparty_yor_id: null, meta: { confirm: 'AUTO', confirmedAt: at, flow: 'USB_KEY', usbKey: k.id, usbLabel: k.label } }, o || {}));
    k.ops.unshift({ op: kind === 'VAULT_IN' ? 'LOAD' : kind === 'VAULT_OUT' ? 'RESTORE' : 'SPEND', asset: asset, amount: amount, reference: ref, created_at: at });
    return { id: id, ref: ref, at: at };
  };
  var usbWallet = function(asset, delta){ var w = tables.crypto_wallets.filter(function(x){ return x.asset === asset; })[0];
    if (!w){ w = { id: 'w-' + asset, user_id: uid, asset: asset, network: 'Amvora', address: '', balance: 0, available_balance: 0 }; tables.crypto_wallets.push(w); } w.balance += delta; w.available_balance += delta; };
  var usbRaw = function(h){ return Uint8Array.from(h.match(/../g), function(x){ return parseInt(x, 16); }); };
  function usbApply(b){
    (window.__usbLog = window.__usbLog || []).push(b);
    var msg = ['AMVORA-CLE', '1', b.op, b.public_key, uid, b.asset, b.amount, b.to, String(b.nonce), String(b.exp)].join('|'), now = Math.floor(Date.now() / 1000);
    if (b.exp < now || b.exp > now + 600) return Promise.resolve({ ok: false, error: 'expired' });
    return crypto.subtle.importKey('raw', usbRaw(b.public_key), { name: 'Ed25519' }, false, ['verify']).then(function(pk){
      return crypto.subtle.verify({ name: 'Ed25519' }, pk, Uint8Array.from(atob(b.signature), function(c){ return c.charCodeAt(0); }), new TextEncoder().encode(msg));
    }).then(function(good){
      if (!good) return { ok: false, error: 'bad_signature' };
      var k = usb.keys.filter(function(x){ return x.public_key === b.public_key; })[0];
      if (!k) return { ok: false, error: 'key_unknown' };
      if (k.status !== 'ACTIVE') return { ok: false, error: 'key_disabled' };
      if (b.op === 'info'){ k.proven = true; return { ok: true, id: k.id, label: k.label, created_at: k.created_at, last_nonce: k.last_nonce, balances: usbBal(k), ops: k.ops.slice() }; }
      var seen = usb.done[k.id + ':' + b.nonce];
      if (seen) return seen.msg === msg ? seen.result : { ok: false, error: 'nonce_used' };
      if (!(b.nonce > k.last_nonce)) return { ok: false, error: 'nonce_old' };
      var a = Number(b.amount);
      if (!(a > 0)) return { ok: false, error: 'invalid_amount' };
      if (b.op === 'spend' && b.to !== 'YOR-ZZ1122') return { ok: false, error: b.to === profile.yor_id ? 'self_transfer' : 'recipient_not_found' };
      if ((k.bal[b.asset] || 0) + 1e-12 < a) return { ok: false, error: 'insufficient_balance' };
      k.bal[b.asset] -= a; k.last_nonce = b.nonce;
      var t = b.op === 'spend' ? usbTx('CRYPTO_TRANSFER', 'OUT', b.asset, a, k, { counterparty_name: 'Salim Al Harthy', counterparty_yor_id: 'YOR-ZZ1122' }) : usbTx('VAULT_OUT', 'IN', b.asset, a, k);
      if (b.op === 'restore') usbWallet(b.asset, a);
      var result = { ok: true, transaction_id: t.id, reference: t.ref, op: b.op, asset: b.asset, amount: a, to: b.op === 'spend' ? b.to : null, balances: usbBal(k), confirmed_at: t.at };
      usb.done[k.id + ':' + b.nonce] = { msg: msg, result: result };
      return result;
    });
  }
  /* 20.1.1.95 — jours à l'heure de Mascate, comme le serveur, et les alertes des sentinelles (gardées pendant l'essai : « Traité » reste traité) */
  function dayList(n){ return Array.from({ length: n }, function(_, i){ return new Date(Date.now() + 4 * 36e5 - (n - 1 - i) * 864e5).toISOString().slice(0, 10); }); }
  function sentAlerts(){ var iso = function(ms){ return new Date(Date.now() - ms).toISOString(); };
    return window.__sentAlerts = window.__sentAlerts || [
      { id: 94, kind: 'LOGIN_ATTACK', sev: 3, email: 'amira@gmail.com', ip: '203.0.113.24', yorId: 'YOR-A1B2C3', detail: { n: 9, admin: true }, seen: false, at: iso(4 * 6e4) },
      { id: 93, kind: 'WD_WAITING', sev: 2, email: 'salem@gmail.com', ip: null, yorId: 'YOR-D4E5F6', detail: { ref: 'OMT05423669', amount: 100, asset: 'USDT', since: iso(3 * 864e5) }, seen: false, at: iso(50 * 6e4) },
      { id: 91, kind: 'LOGIN_NEW_DEVICE', sev: 2, email: 'membre3@gmail.com', ip: '192.0.2.13', yorId: 'YOR-M00003', detail: { device: 'Windows · Edge' }, seen: false, at: iso(5 * 36e5) },
      { id: 88, kind: 'CREDIT_MANUAL', sev: 1, email: 'amira@gmail.com', ip: null, yorId: 'YOR-A1B2C3', detail: { ref: 'SP-901', amount: 1922.5, asset: 'OMR', usd: 5000 }, seen: false, at: iso(3 * 864e5) },
      { id: 41, kind: 'SENTINEL_BLOCK', sev: 2, email: 'bot@euploading.com', ip: null, yorId: 'YOR-A1B2C3', detail: {}, seen: true, at: iso(9 * 864e5) },
      { id: 40, kind: 'SIGNUP_DOMAIN', sev: 1, email: 'x@temp.io', ip: '198.51.100.7', yorId: null, detail: {}, seen: true, at: iso(9 * 864e5) },
      { id: 37, kind: 'IP_QUARANTINED', sev: 2, email: 'x@temp.io', ip: '198.51.100.7', yorId: null, detail: { reason: 'domain_attempts' }, seen: true, at: iso(10 * 864e5) }]; }
  var rpcs = {
    kyc_status: function(){ var last = (kycMe || [])[0] || null, h = holdOut();
      if (FX.kycDown) throw { message: 'network' };
      return { status: profile.kyc.status, required: !!FX.kycNew && profile.kyc.status !== 'VERIFIED', last: last && { id: last.id, status: last.status, reason: last.reason, created_at: last.created_at, decided_at: null }, hold: profile.kyc.status === 'VERIFIED' ? null : h,
        verdict_not_before: hold && last && last.status === 'PENDING' ? new Date(new Date(last.created_at).getTime() + 24 * HR).toISOString() : null }; },
    kyc_submit: function(a){ if (profile.kyc.status === 'VERIFIED') throw { message: 'already_verified' }; if (hold && Date.now() < new Date(hold.opens_at).getTime()) throw { message: 'kyc_not_open' };
      if ((kycMe || []).some(function(x){ return x.status === 'PENDING'; })) throw { message: 'request_pending' };
      if (!a.p_front || !a.p_back || !a.p_selfie || a.p_front === a.p_back) throw { message: 'invalid_media' };
      var r = { id: 'kyc-me-' + ((kycMe || []).length + 1), status: 'PENDING', reason: null, created_at: new Date().toISOString() }; kycMe = [r].concat(kycMe || []); profile.kyc = { status: 'PENDING', level: 0 }; return { ok: true, id: r.id }; },
    admin_kyc_queue: function(a){ adm(); return kycQ.filter(function(x){ return !a.p_status || x.status === a.p_status; }); },
    admin_kyc_decide: function(a){ adm(); var x = kycQ.filter(function(k){ return k.id === a.p_id; })[0]; if (!x) throw { message: 'not_found' }; if (x.status !== 'PENDING' || x.decision) throw { message: 'already_decided' };
      if (!a.p_approve && String(a.p_reason || '').trim().length < 3) throw { message: 'reason_required' };
      if (x.held){ x.decision = a.p_approve ? 'APPROVED' : 'REJECTED'; x.release_at = new Date(new Date(x.created_at).getTime() + 24 * HR).toISOString(); return { ok: true, status: 'PENDING', scheduled: true, release_at: x.release_at }; }
      x.status = a.p_approve ? 'APPROVED' : 'REJECTED'; x.reason = a.p_reason || null; return { ok: true, status: x.status, scheduled: false }; },
    dy_status: function(){ return { enabled: dyS.enabled, updatedAt: dyS.updatedAt }; },
    admin_console_stats: function(){ if (!FX.admin) throw { message: 'forbidden', code: '42501' }; return { users: 21, transfers_total: 220, transactions_today: 2, balance_omr: 1284.5 }; },
    admin_dy_overview: function(){ if (!FX.admin) throw { message: 'forbidden', code: '42501' }; return dyOverview(); },
    admin_dy_set: function(a){ if (!FX.admin) throw { message: 'forbidden', code: '42501' }; if (typeof a.p_enabled !== 'boolean') throw { message: 'invalid_value', code: '22023' };
      if (dyS.enabled !== a.p_enabled){ dyS.enabled = a.p_enabled; dyS.updatedAt = new Date().toISOString(); dyS.updatedBy = 'Amira Al Said'; dyS.history.unshift({ at: dyS.updatedAt, enabled: a.p_enabled, by: 'Amira Al Said' }); }
      return dyOverview(); },
    beneficiary_lookup: function(a){ return FX.dyName && a.p_phone === '+96898765432' ? { found: true, name: FX.dyName } : { found: false }; },
    my_transactions: function(){ return txs; },
    my_transaction_detail: function(a){ var r = txs.filter(function(x){ return (a.p_id && x.id === a.p_id) || (a.p_reference && x.reference === a.p_reference); })[0];
      return r ? [Object.assign({}, r, { confirmed_at: r.status === 'CONFIRMED' ? new Date(NOW - 3600e3).toISOString() : null })] : []; },
    pin_status: function(){ return { has_pin: true, locked: false }; },
    verify_pin: function(){ (window.__pinLog = window.__pinLog || []).push(Date.now()); if (window.__dyFlipOnPin) dyS.enabled = true; return { ok: true, grant: 'grant-1' }; },
    set_pin: function(){ return { ok: true }; },
    find_user_by_yor_id: function(a){ return String(a && a.p_yor_id || '').toUpperCase() === 'YOR-ZZ1122' ? [{ yor_id: 'YOR-ZZ1122', display_name: 'Salim Al Harthy', country: 'OM', photo: null }] : []; },
    /* 14.5 — swap / Spot market order: the quote is used once, the amount paid is held, the operation is PENDING; nothing is credited */
    swap_execute: function(a){
      if (FX.swapOff) throw { message: 'Could not find the function public.swap_execute', code: 'PGRST202' };
      var q = quotes[a.p_quote]; if (!q) throw { message: 'quote_not_found', code: 'P0002' };
      if (!a.p_pin_grant && !(q.usd_value != null && q.usd_value <= 500)) throw { message: 'pin_required', code: '42501' };   /* 16.4.0 — like the server */
      if (q.used) throw { message: 'quote_used', code: '22023' };
      if (Date.parse(q.expires_at) <= Date.now()) throw { message: 'quote_expired', code: '22023' };
      var w = tables.crypto_wallets.filter(function(x){ return x.asset === q.from_asset && x.network === q.from_network; })[0];
      if (!w || w.available_balance < q.from_amount) throw { message: 'insufficient_balance', code: '23514' };
      w.available_balance -= q.from_amount; w.locked_balance = (w.locked_balance || 0) + q.from_amount; q.used = true;
      txs.unshift(tx(0, { id: 'tx-sw' + q.id, reference: 'OMT4821' + (7000 + qn), kind: 'CRYPTO_SWAP', direction: 'OUT', status: 'PENDING', asset: q.from_asset, network: q.from_network, amount: q.from_amount, total: q.from_amount,
        counterparty_name: null, created_at: new Date().toISOString(), meta: { confirm: 'ADMIN', swap: { to_asset: q.to_asset, to_network: q.to_network, to_amount: q.to_amount, price: q.price } } }));
      return { ok: true, transaction_id: 'tx-sw' + q.id, reference: 'OMT4821' + (7000 + qn), status: 'PENDING', from_asset: q.from_asset, from_amount: q.from_amount, to_asset: q.to_asset, to_amount: q.to_amount, price: q.price };
    },
    /* 15.0 — credit transfer, administrator only: confirmed right away, no wallet movement, the SMS is sent by the server */
    admin_topup_send: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      (window.__topupCalls = window.__topupCalls || []).push(a);
      if (FX.topup === 'dup') throw { message: 'tid_in_use', code: '22023' };
      var n = window.__topupCalls.length, tid = a.p_tid || ('84032260219923' + (1000 + n)), ref = 'OMT0141' + (7000 + n), amt = Number(a.p_amount);
      txs.unshift(tx(0, { id: 'tx-tp' + n, reference: ref, kind: 'CREDIT_TOPUP', direction: 'OUT', status: 'CONFIRMED', asset: 'OMR', amount: amt, total: amt, counterparty_name: null, counterparty_yor_id: null, created_at: new Date().toISOString(),
        meta: { confirm: 'DIRECT', topup: { operator: a.p_operator, operatorName: a.p_operator === 'OOREDOO' ? 'Ooredoo' : a.p_operator === 'OMANTEL' ? 'Omantel' : 'Vodafone', phone: a.p_phone, tid: tid } } }));
      return { ok: true, transaction_id: 'tx-tp' + n, reference: ref, status: 'CONFIRMED', operator: a.p_operator, phone: a.p_phone, amount: amt, tid: tid };
    },
    /* 19.5.0 / 20.0.0 — bill payment for the administrator: paid at once (debit, confirmed transaction, e-mail and SMS happen on the server) */
    /* 20.1.1.43 — real SMS state of an operation (sms_log): by default the provider « accepted » both; FX-free tests read window.__smsRows when set */
    admin_sms_status: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      if (window.__smsRows) return window.__smsRows;
      var at = new Date().toISOString();
      /* 20.1.1.106 : un transfert par numéro n'a de SMS qu'avec la référence de la banque (credit-topup) */
      var at0 = String(a.p_tx || '').indexOf('tx-at') === 0 ? txs.filter(function(x){ return x.id === a.p_tx; })[0] : null;
      if (at0) return at0.meta.tid && at0.meta.channel === 'NUMBER' ? [{ role: 'admin', template: 'transfer_sent_admin', to: '9687****044', status: 'accepted', at: at }, { role: 'line', template: 'transfer_sent', to: '9689****435', status: 'delivered', at: at, done_at: at }] : [];
      return String(a.p_tx || '').indexOf('tx-tp') === 0 ? [{ role: 'admin', template: 'topup_confirmed', to: '+968****044', status: 'accepted', at: at }, { role: 'line', template: 'topup_received', to: '9689****435', status: 'accepted', at: at }] : [];
    },
    admin_bill_list: function(){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      return (window.__bills = window.__bills || []).slice().reverse();
    },
    admin_bill_create: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      (window.__billCalls = window.__billCalls || []).push(a);
      if (!/^968[79][0-9]{7}$/.test(String(a.p_phone))) throw { message: 'invalid_phone', code: '22023' };
      var n = (window.__bills = window.__bills || []).length + 1, b = { id: 'bill-' + n, reference: 'OMT0188' + (7000 + n), operator: a.p_operator, phone: a.p_phone, amount: Number(a.p_amount), status: 'PAID', created_at: new Date().toISOString() };
      window.__bills.push(b); return b;
    },
    /* 20.1.1.19 — services (Ooredoo / Omantel / Awasr / Orange Money / Wave / Likecard), same rules as supabase/migrations/20261212_service_requests.sql :
       the request reserves the amount (available -> reserved) and is « PENDING » ; the administrator confirms (the balance is debited, a FIAT_EXTERNAL operation with flow SERVICE is written) or refuses (the amount returns).
       window.__svc = the rows, window.__svcCalls = every create call. FX.svcDisabled: the services are switched off. */
    service_request_create: function(a){
      (window.__svcCalls = window.__svcCalls || []).push(a);
      var S = (window.__svc = window.__svc || []);
      if (FX.svcDisabled) throw { message: 'services_disabled' };
      var ex = S.filter(function(r){ return r.idem === a.p_key; })[0];
      if (ex) return { ok: true, id: ex.id, reference: ex.reference, replayed: true };
      var KIND = { OOREDOO: 'BILL', OMANTEL: 'BILL', AWASR: 'BILL', ORANGE_MONEY: 'MOBILE_MONEY', WAVE: 'MOBILE_MONEY', LIKECARD: 'GIFT_CARD', OPAY: 'MOBILE_MONEY', PALMPAY: 'MOBILE_MONEY', PAGA: 'MOBILE_MONEY', MONIEPOINT: 'MOBILE_MONEY', KUDA: 'MOBILE_MONEY', MTN_MOMO: 'MOBILE_MONEY', AIRTEL_MONEY: 'MOBILE_MONEY', ZELLE: 'MOBILE_MONEY', MONEYGRAM: 'MOBILE_MONEY' }, svc = String(a.p_service || '').toUpperCase(), kind = KIND[svc];
      if (!kind) throw { message: 'invalid_service' };
      var d = String(a.p_target || '').replace(/[^0-9]/g, ''), target = null, country = null, detail = null, rec = String(a.p_recipient || '').trim() || null;
      if (kind === 'BILL'){
        if (/^00968[79][0-9]{7}$/.test(d)) d = d.slice(2);
        if (/^[79][0-9]{7}$/.test(d)) d = '968' + d;
        if (/^968[79][0-9]{7}$/.test(d)) target = d;
        else if (svc === 'AWASR' && /^[0-9A-Za-z-]{6,20}$/.test(String(a.p_target || '').trim())) target = String(a.p_target).trim().toUpperCase();
        else throw { message: 'invalid_phone' };
        rec = null;
      } else if (kind === 'MOBILE_MONEY'){
        var C = { CI: ['225', 10], SN: ['221', 9], ML: ['223', 8], NG: ['234', 10], US: ['1', 10] }[String(a.p_country || '').toUpperCase()]; if (!C) throw { message: 'invalid_country' };
        if (String(a.p_country).toUpperCase() === 'NG' && /^0[0-9]{10}$/.test(d)) d = d.slice(1);
        if (d.indexOf(C[0]) === 0 && d.length === C[0].length + C[1]) d = d.slice(C[0].length);
        if (d.length !== C[1]) throw { message: 'invalid_phone' };
        target = C[0] + d; country = String(a.p_country).toUpperCase();
      } else { detail = String(a.p_detail || '').trim(); if (detail.length < 3) throw { message: 'invalid_card' }; rec = null; }
      var amt = Math.round(Number(a.p_amount) * 1000) / 1000;
      if (!(amt >= 1 && amt <= 500)) throw { message: 'amount_out_of_range' };
      if (S.filter(function(r){ return r.status === 'PENDING'; }).length >= 5) throw { message: 'too_many_open' };
      if (acc().available_balance < amt) throw { message: 'insufficient_balance' };
      acc().available_balance = Math.round((acc().available_balance - amt) * 1000) / 1000; acc().reserved_balance = Math.round((acc().reserved_balance + amt) * 1000) / 1000;
      var n = S.length + 1, r = { id: 'svc-' + n, reference: 'SV-TEST' + (1000 + n), user_id: uid, yor_id: profile.yor_id, full_name: 'Amira Al Said', phone: profile.phone, service: svc, kind: kind, target: target, recipient: rec, country: country, detail: detail,
        amount: amt, currency: 'OMR', status: 'PENDING', admin_note: null, ext_ref: null, created_at: new Date().toISOString(), decided_at: null, idem: a.p_key };
      S.push(r); return { ok: true, id: r.id, reference: r.reference };
    },
    crypto_vault_list: function(){
      var V = window.__cv = window.__cv || { items: {}, log: [], keys: {} };
      return { enabled: true, items: Object.keys(V.items).filter(function(k){ return V.items[k].amount > 0; }).map(function(k){ return V.items[k]; }), log: V.log.slice().reverse() };
    },
    crypto_vault_move: function(a){
      var V = window.__cv = window.__cv || { items: {}, log: [], keys: {} };
      (window.__cvCalls = window.__cvCalls || []).push(a);
      if (window.__cvLose) { window.__cvLose = false; throw new Error('Failed to fetch'); }
      if (V.keys[a.p_idempotency_key]) return V.keys[a.p_idempotency_key];
      var amt = Math.round(Number(a.p_amount) * 1e8) / 1e8, k = a.p_asset + '|' + a.p_network;
      if (!(amt > 0)) throw { message: 'invalid_amount' };
      var w = tables.crypto_wallets.filter(function(x){ return x.asset === a.p_asset && x.network === a.p_network; })[0];
      if (!w) throw { message: 'wallet_missing' };
      var it = V.items[k] = V.items[k] || { asset: a.p_asset, network: a.p_network, amount: 0, updated_at: new Date().toISOString() };
      if (a.p_direction === 'in') { if (w.available_balance < amt) throw { message: 'insufficient_balance' }; w.available_balance -= amt; w.balance -= amt; it.amount += amt; }
      else { if (it.amount < amt) throw { message: 'insufficient_vault' }; it.amount -= amt; w.available_balance += amt; w.balance += amt; }
      V.log.push({ asset: a.p_asset, network: a.p_network, direction: a.p_direction, amount: amt, reference: 'CV-T' + V.log.length, created_at: new Date().toISOString() });
      var r = { ok: true, reference: 'CV-T' + V.log.length, direction: a.p_direction, asset: a.p_asset, network: a.p_network, amount: amt, vault: it.amount, available: w.available_balance };
      V.keys[a.p_idempotency_key] = r; return r;
    },
    service_request_list: function(){
      return (window.__svc = window.__svc || []).slice().reverse().map(function(r){
        return { id: r.id, reference: r.reference, service: r.service, kind: r.kind, target: r.target, recipient: r.recipient, country: r.country, detail: r.detail, amount: r.amount, currency: r.currency,
          status: r.status, admin_note: (r.status === 'CONFIRMED' || r.status === 'REFUSED') ? r.admin_note : null, created_at: r.created_at, decided_at: r.decided_at };
      });
    },
    service_request_cancel: function(a){
      var r = (window.__svc = window.__svc || []).filter(function(x){ return x.id === a.p_id; })[0];
      if (!r) throw { message: 'not_found' };
      if (r.status !== 'PENDING') throw { message: 'invalid_state' };
      acc().available_balance = Math.round((acc().available_balance + r.amount) * 1000) / 1000; acc().reserved_balance = Math.max(0, Math.round((acc().reserved_balance - r.amount) * 1000) / 1000);
      r.status = 'CANCELLED'; r.decided_at = new Date().toISOString(); return { ok: true };
    },
    admin_service_list: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      return (window.__svc = window.__svc || []).filter(function(r){ return !a || !a.p_status || r.status === a.p_status; }).slice().reverse().map(function(r){ var o = Object.assign({}, r); delete o.idem; return o; });
    },
    admin_service_decide: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      (window.__svcDecides = window.__svcDecides || []).push(a);
      var r = (window.__svc = window.__svc || []).filter(function(x){ return x.id === a.p_id; })[0];
      if (!r) throw { message: 'not_found' };
      if (r.status !== 'PENDING') throw { message: 'invalid_state' };
      var NM = { OOREDOO: 'Ooredoo', OMANTEL: 'Omantel', AWASR: 'Awasr', ORANGE_MONEY: 'Orange Money', WAVE: 'Wave', LIKECARD: 'Likecard', OPAY: 'OPay', PALMPAY: 'PalmPay', PAGA: 'Paga', MONIEPOINT: 'Moniepoint', KUDA: 'Kuda', MTN_MOMO: 'MTN MoMo', AIRTEL_MONEY: 'Airtel Money', ZELLE: 'Zelle', MONEYGRAM: 'MoneyGram' };
      var note = String(a.p_note || '').trim() || null, ext = String(a.p_ext_ref || '').trim() || null, nn = window.__svcDecides.length;
      if (a.p_confirm){
        var isNum = /^[0-9]+$/.test(r.target || '');
        txs.unshift(tx(0, { id: 'tx-sv' + nn, reference: 'OMT0233' + (7000 + nn), kind: 'FIAT_EXTERNAL', direction: 'OUT', status: 'CONFIRMED', asset: 'OMR', amount: r.amount, total: r.amount, counterparty_name: null, counterparty_yor_id: null, created_at: new Date().toISOString(),
          meta: { flow: 'SERVICE', service: r.service, serviceKind: r.kind, serviceName: NM[r.service], operator: r.service,
            phone: isNum && (r.kind === 'MOBILE_MONEY' || /^968[79][0-9]{7}$/.test(r.target)) ? r.target : undefined, accountRef: r.kind === 'BILL' && !/^968[79][0-9]{7}$/.test(r.target) ? r.target : undefined,
            recipientName: r.recipient || undefined, country: r.country || undefined, detail: r.detail || undefined, serviceRequest: r.id, requestReference: r.reference, extRef: ext || undefined } }));
        acc().balance = Math.round((acc().balance - r.amount) * 1000) / 1000; acc().reserved_balance = Math.max(0, Math.round((acc().reserved_balance - r.amount) * 1000) / 1000);
        r.status = 'CONFIRMED'; r.admin_note = note; r.ext_ref = ext; r.decided_at = new Date().toISOString();
        tables.notifications.unshift({ id: 'n-sv' + nn, type: 'SERVICE_DECISION', title: 'Service confirmed', message: NM[r.service] + ' ' + r.amount + ' OMR', read: false, transaction_id: 'tx-sv' + nn, created_at: new Date().toISOString(),
          data: { status: 'CONFIRMED', request: r.id, reference: r.reference, service: r.service, amount: r.amount, currency: 'OMR' } });
      } else {
        if (!note || note.length < 3) throw { message: 'reason_required' };
        acc().available_balance = Math.round((acc().available_balance + r.amount) * 1000) / 1000; acc().reserved_balance = Math.max(0, Math.round((acc().reserved_balance - r.amount) * 1000) / 1000);
        r.status = 'REFUSED'; r.admin_note = note; r.decided_at = new Date().toISOString();
        tables.notifications.unshift({ id: 'n-sv' + nn, type: 'SERVICE_DECISION', title: 'Service refused', message: note, read: false, transaction_id: null, created_at: new Date().toISOString(),
          data: { status: 'REFUSED', request: r.id, reference: r.reference, service: r.service, amount: r.amount, currency: 'OMR', reason: note } });
      }
      return { ok: true, reference: r.reference };
    },
    /* 19.3.4 — money transfer to a bank account or a number, administrator only: confirmed right away, no wallet movement */
    admin_transfer_send: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      (window.__transferCalls = window.__transferCalls || []).push(a);
      var n = window.__transferCalls.length, ref = 'OMT0199' + (7000 + n), amt = Number(a.p_amount);
      txs.unshift(tx(0, { id: 'tx-at' + n, reference: ref, kind: 'FIAT_EXTERNAL', direction: 'OUT', status: 'CONFIRMED', asset: 'OMR', amount: amt, total: amt, counterparty_name: a.p_recipient, counterparty_yor_id: null, created_at: new Date().toISOString(),
        meta: { confirm: 'DIRECT', flow: 'ADMIN_DIRECT', channel: a.p_channel, recipientName: a.p_recipient, phone: a.p_phone || null, bankName: a.p_bank || null, accountMask: a.p_account ? '••••' + String(a.p_account).slice(-4) : null, tid: a.p_tid || null } }));
      return { ok: true, transaction_id: 'tx-at' + n, reference: ref, status: 'CONFIRMED', channel: a.p_channel, amount: amt, recipient: a.p_recipient, confirmed_at: new Date().toISOString() };
    },
    /* 20.1.1.106 — le lien de vérification d'un reçu (/r/<code>) : donné seulement si l'essai en demande un (fx.rlink) */
    my_receipt_link: function(a){ (window.__linkCalls = window.__linkCalls || []).push(a.p_reference || a.p_id); if (FX.rlink === 'down') throw { message: 'Failed to fetch' }; return { code: FX.rlink || null }; },
    /* 20.1.1.106 — la référence de la banque donnée après le transfert (mêmes refus que la base) */
    admin_transfer_reference: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      (window.__refCalls = window.__refCalls || []).push(a);
      var x = txs.filter(function(q){ return q.id === a.p_tx; })[0], v = String(a.p_tid || '').replace(/\s+/g, '');
      if (!x || x.kind !== 'FIAT_EXTERNAL' || x.meta.flow !== 'ADMIN_DIRECT' || x.status !== 'CONFIRMED') throw { message: 'not_found', code: 'P0002' };
      if (!/^[0-9A-Za-z._-]{6,32}$/.test(v) || v.replace(/\D/g, '').length < 4 || /^OMT\d{8}$/i.test(v)) throw { message: 'invalid_tid', code: '22023' };
      if (x.meta.tid && x.meta.tid !== v) throw { message: 'reference_exists', code: '22023' };
      var had = !!x.meta.tid; x.meta.tid = v;
      if (FX.refLost && !had) throw { message: 'Failed to fetch' };                         /* enregistrée, mais la réponse se perd */
      return { ok: true, transaction_id: x.id, reference: x.reference, tid: v, sms: x.meta.channel === 'NUMBER' && /^968[79]\d{7}$/.test(String(x.meta.phone || '')), already: had };
    },
    /* 20.9.12 — l'administrateur convertit son crédit OMR en USDT (parité 1 OMR = 2,6008 USD), confirmé tout de suite */
    admin_omr_to_usdt: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      (window.__omrUsdtCalls = window.__omrUsdtCalls || []).push(a);
      var av = Number(acc().available_balance), omr = a.p_amount == null ? Math.floor(av * 1000) / 1000 : Number(a.p_amount);
      if (!(omr > 0)) throw { message: 'invalid_amount', code: '22023' };
      if (omr > av) throw { message: 'insufficient_balance', code: '23514' };
      var u = Math.round(omr * 2.6008 * 1e8) / 1e8, w = tables.crypto_wallets.filter(function(x){ return x.asset === 'USDT'; })[0];
      acc().balance -= omr; acc().available_balance -= omr; if (w){ w.balance += u; w.available_balance += u; }
      return { ok: true, transaction_id: 'tx-ou1', reference: 'OMT0377001', status: 'CONFIRMED', omr: omr, usdt: u, rate: 2.6008, network: 'tron' };
    },
    /* 20.1.1.42 — l'administrateur convertit ses USDT (tous réseaux) en OMR : mêmes règles que le serveur (20261218_admin_crypto_to_omr.sql) :
       clé obligatoire, parité 1 OMR = 2,6008 USD, arrondi vers le bas au baisa, code PIN au-dessus de 500 USD, une transaction CRYPTO_SWAP par réseau, rien à convertir → nothing_to_convert */
    admin_crypto_to_omr: function(a){
      if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      (window.__c2oCalls = window.__c2oCalls || []).push(a);
      if (!a.p_idempotency_key || String(a.p_idempotency_key).length < 8) throw { message: 'idempotency_key_required', code: '22023' };
      if (FX.c2oFail) throw { message: FX.c2oFail, code: 'P0001' };
      var RATE = 2.6008, lines = tables.crypto_wallets.filter(function(x){ return x.asset === 'USDT' && Math.floor(Number(x.available_balance) / RATE * 1000) >= 1; })
        .sort(function(x, y){ return y.available_balance - x.available_balance; }).map(function(w){ var omr = Math.floor(Number(w.available_balance) / RATE * 1000) / 1000; return { w: w, omr: omr, usdt: Math.round(omr * RATE * 1e8) / 1e8 }; });
      if (!lines.length) throw { message: 'nothing_to_convert', code: '22023' };
      var usd = lines.reduce(function(n, l){ return n + l.usdt; }, 0);
      if ((usd > 500 || FX.c2oNeedPin) && !a.p_pin_grant) throw { message: 'pin_required', code: '42501' };
      var totO = 0, totU = 0;
      lines.forEach(function(l, i){
        l.w.balance -= l.usdt; l.w.available_balance -= l.usdt; acc().balance += l.omr; acc().available_balance += l.omr; totO += l.omr; totU += l.usdt;
        txs.unshift(tx(900 + i, { kind: 'CRYPTO_SWAP', direction: 'OUT', asset: 'USDT', network: l.w.network, amount: l.usdt, fee: 0, total: l.usdt, note: 'USDT → OMR', counterparty_name: null, counterparty_yor_id: null, created_at: new Date().toISOString(),
          meta: { confirm: 'DIRECT', flow: 'ADMIN_DIRECT', from: 'USDT', fromNetwork: l.w.network, to: 'OMR', rate: RATE, toAmount: l.omr,
            swap: { from_asset: 'USDT', from_network: l.w.network, from_amount: l.usdt, to_asset: 'OMR', to_network: null, to_amount: l.omr, price: 0.3844970778, px_from_usdt: 1, px_to_usdt: RATE, usd_value: l.usdt, source: 'official_peg' } } }));
      });
      return { ok: true, status: 'CONFIRMED', omr: totO, usdt: totU, rate: RATE, confirmed_at: new Date().toISOString(),
        lines: lines.map(function(l, i){ return { transaction_id: 'tx-' + (900 + i), reference: 'YOR-TX' + (100900 + i), network: l.w.network, usdt: l.usdt, omr: l.omr }; }) };
    },
    /* 20.1.1.68 — internal crypto send: confirmed at once by the server (balances moved, no administrator) */
    transfer_crypto: function(a){
      if (!a.p_pin_grant) throw { message: 'pin_required', code: '42501' };
      if (String(a.p_to_yor_id).toUpperCase() !== 'YOR-ZZ1122') throw { message: 'recipient_not_found', code: 'P0002' };
      var left = Number(a.p_amount), ws = tables.crypto_wallets.filter(function(x){ return x.asset === a.p_asset && x.available_balance > 0 && (a.p_network === 'Amvora' || x.network === a.p_network); }).sort(function(x, y){ return y.available_balance - x.available_balance; });
      if (ws.reduce(function(n, x){ return n + x.available_balance; }, 0) < left) throw { message: 'insufficient_balance', code: '23514' };
      ws.forEach(function(w){ var q = Math.min(left, w.available_balance); w.available_balance -= q; w.balance -= q; left -= q; });
      txs.unshift(tx(0, { id: 'tx-si1', reference: 'OMT48215555', kind: 'CRYPTO_TRANSFER', direction: 'OUT', status: 'CONFIRMED', asset: a.p_asset, network: 'Amvora', amount: Number(a.p_amount), total: Number(a.p_amount), counterparty_name: 'Salim Al Harthy', confirmed_at: new Date().toISOString(), meta: { confirm: 'AUTO' } }));
      chain.push(chainBlock([{ id: 'tx-si1', reference: 'OMT48215555', kind: 'CRYPTO_TRANSFER', asset: a.p_asset, amount: Number(a.p_amount) }]));
      return { ok: true, transaction_id: 'tx-si1', reference: 'OMT48215555', status: 'CONFIRMED', amount: Number(a.p_amount), asset: a.p_asset, network: 'Amvora', receiver: { yor_id: 'YOR-ZZ1122', name: 'Salim Al Harthy' } }; },
    transfer_fiat: function(){ if (dyS.enabled) return dyBlock(); return { ok: true }; },
    fiat_send_external: function(a){
      if (dyS.enabled) return dyBlock();
      if (!a.p_pin_grant) throw { message: 'pin_required' };
      var RATES = { OMR: 1, XOF: 1492 }, r = RATES[a.p_dest_currency] || 1, amt = Number(a.p_amount);
      var res = { ok: true, transaction_id: 'tx-new', reference: 'YOR-TXNEW01', status: 'CONFIRMED', amount: amt, fee: 0, vat: 0, total: amt, exchange_rate: r, destination_amount: amt * r, destination_currency: a.p_dest_currency };
      txs.unshift(tx(0, { id: 'tx-new', reference: 'YOR-TXNEW01', kind: 'FIAT_EXTERNAL', amount: amt, total: amt, counterparty_name: a.p_beneficiary && a.p_beneficiary.phone,
        meta: { provider: a.p_provider, destinationCurrency: a.p_dest_currency, destinationAmount: amt * r, rate: r, beneficiary: a.p_beneficiary } }));
      return res;
    },
    intl_send: function(a){
      if (dyS.enabled) return dyBlock();
      if (!a.p_pin_grant) throw { message: 'pin_required' };
      var b = a.p_beneficiary || {};
      if (!b.firstName || !b.lastName) throw { message: 'missing_field:first_name', code: 'P0001' };
      if (!/^\+[0-9]{8,15}$/.test(b.phone || '')) throw { message: 'invalid_phone', code: 'P0001' };
      if (Number(a.p_amount) < 0.5) throw { message: 'invalid_amount', code: 'P0001' };
      var rate = 1492, amt = Number(a.p_amount), dest = Math.floor(amt * rate);
      txs.unshift(tx(0, { id: 'tx-intl', reference: 'YOR-TXINTL1', kind: 'FIAT_EXTERNAL', status: 'PROCESSING', amount: amt, total: amt, counterparty_name: b.firstName + ' ' + b.lastName,
        meta: { provider: a.p_provider, payout: 'MANUAL', destinationCurrency: 'XOF', destinationAmount: dest, rate: rate, beneficiary: { name: b.firstName + ' ' + b.lastName, phone: b.phone, country: a.p_country } } }));
      return { ok: true, transaction_id: 'tx-intl', reference: 'YOR-TXINTL1', status: 'PROCESSING', amount: amt, currency: 'OMR', flow: 'INTL_TRANSFER', destination_currency: 'XOF', destination_amount: dest, payout: 'MANUAL' };
    },
    admin_payout_list: function(a){ if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      var out = payouts.map(function(p){ var c = Object.assign({}, p); if (p._q) { p._q--; if (!p._q) p.notice_status = 'SENT'; } return c; }); return out; },
    admin_payout_confirm: function(a){ if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      var p = payouts.filter(function(x){ return x.id === a.p_tx; })[0]; if (!p) throw { message: 'not_found', code: 'P0002' };
      var ref = String(a.p_paid_ref || '').trim(); if (ref.length < 4 || ref.length > 60) throw { message: 'payout_reference_required', code: '22023' };
      if (p.status !== 'PENDING' && p.status !== 'PROCESSING') throw { message: 'invalid_state', code: '22023' };
      p.status = 'COMPLETED'; p.paid_ref = ref; p.paid_at = new Date().toISOString(); p.notice_status = 'QUEUED'; p._q = 2; return { ok: true, reference: p.reference }; },
    admin_payout_resend_notice: function(a){ if (!FX.admin) throw { message: 'forbidden', code: '42501' };
      var p = payouts.filter(function(x){ return x.id === a.p_tx; })[0]; if (!p || p.status !== 'COMPLETED') throw { message: 'invalid_state', code: '22023' };
      p.notice_status = 'QUEUED'; p.notice_error = null; p._q = 2; return { ok: true }; },
    get_recipient_notice_status: function(){ return []; },
    /* 14.0.0 — withdrawals, behaving like the database functions */
    /* 14.3 — each account has its own real address per network (created by the server) + its saved QR code */
    get_receive_address: function(a){
      if (window.__noAddr) throw { message: 'deposit_address_unavailable', code: '22023' };
      if (window.__addrPending && !window.__addrCreated) throw { message: 'address_pending', code: '22023' };
      var m = { tron: 'TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY', ethereum: '0x4d47e11a28A91C2F10da1d598EB1aA68E4a091E9', bsc: '0xa23b10Fb739c2840bbfb46BfAE32f899ACD5305c', polygon: '0x934Eb559c2D6A30988d71E9da900B178Fc4FBcbD', bitcoin: 'bc1qtnelzndaatzx2xna7a0jkzpcd852c0x2hej5s3', solana: 'E3ULfuYpNzLa6bKcBGCBH3fyxHSbRYHJAPFRqDfsyy4J', xrp: 'raKSBh4eAB42hQaUs5pGiG1eQQpNhGNtaC', litecoin: 'ltc1qjkr585rnlm9zydgkw699a2fc748gl99vpes2y7' };
      return m[a.p_network] || null; },
    my_deposit_addresses: function(){ return [{ network: 'tron', address: 'TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY', qr_svg: '<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="100%" height="100%" fill="white"/><rect x="2" y="2" width="6" height="6" fill="black"/></svg>' }]; },
    admin_tx_pause: function(a){ adm(); var x = txAdm.filter(function(t){ return t.id === a.p_tx; })[0]; if (!x) throw { message: 'not_found' }; if (x.status !== 'PENDING') throw { message: 'invalid_state' };
      if (x.paused) return { ok: true, already: true, status: 'PENDING', paused: true }; x.paused = true; window.__txPauses = (window.__txPauses || 0) + 1; return { ok: true, status: 'PENDING', paused: true }; },
    withdraw_overview: function(){ return { items: wdB.slice(), banks: [{ code: 'BMUS', en: 'Bank Muscat', fr: 'Bank Muscat', ar: 'بنك مسقط' }, { code: 'NBOB', en: 'National Bank of Oman', fr: 'National Bank of Oman', ar: 'البنك الوطني العماني' }, { code: 'AHLI', en: 'Ahli Bank', fr: 'Ahli Bank', ar: 'البنك الأهلي' }, { code: 'OTHR', en: 'Other bank', fr: 'Autre banque', ar: 'بنك آخر' }],
      available: acc().available_balance, reserved: acc().reserved_balance, min: 10, enabled: wdEnabled }; },
    withdraw_request: function(a){
      if (!a.p_key || a.p_key.length < 8) throw { message: 'idempotency_key_required' };
      var ex = wdB.filter(function(w){ return w._idem === a.p_key; })[0]; if (ex) return { ok: true, id: ex.id, reference: ex.reference, replayed: true };
      if (!wdEnabled) throw { message: 'withdraw_disabled' };
      var amt = Math.round(Number(a.p_amount) * 1000) / 1000; if (!(amt >= 10)) throw { message: 'amount_out_of_range' };
      if (amt > acc().available_balance) throw { message: 'insufficient_balance' };
      acc().available_balance -= amt; acc().reserved_balance += amt;
      var w = { id: 'wdb-' + (wdB.length + 1), reference: 'WD-TEST000' + (wdB.length + 1), amount: amt, holder: a.p_holder, bank_code: a.p_bank_code, bank_name: 'Bank Muscat', account_number: a.p_account, iban: a.p_iban || null, status: 'PENDING', admin_note: null, paid_ref: null, created_at: new Date().toISOString(), decided_at: null, paid_at: null, _idem: a.p_key };
      wdB.unshift(w); return { ok: true, id: w.id, reference: w.reference }; },
    withdraw_cancel: function(a){ var w = wdB.filter(function(x){ return x.id === a.p_id; })[0]; if (!w) throw { message: 'not_found' }; if (w.status !== 'PENDING') throw { message: 'invalid_state' };
      w.status = 'CANCELLED'; acc().available_balance += w.amount; acc().reserved_balance -= w.amount; return { ok: true }; },
    crypto_withdraw_overview: function(){ var bal = {}; tables.crypto_wallets.forEach(function(w){ bal[w.asset] = (bal[w.asset] || 0) + w.available_balance; });
      return { enabled: wdEnabled, kyc_required: kycNeeded(), hold: kycNeeded() ? holdOut() : null, networks: [{ asset: 'BTC', network: 'bitcoin', fee: 0.0002 }, { asset: 'ETH', network: 'ethereum', fee: 0.002 }, { asset: 'USDT', network: 'ethereum', fee: 0 }, { asset: 'USDT', network: 'tron', fee: 0, max: FX.exitMax || null }, { asset: 'USDT', network: 'bsc', fee: 0 }, { asset: 'XRP', network: 'xrp', fee: 0.2 }],
        balances: bal, items: wdC.slice() }; },
    /* réseau Amvora : registre d'essai ; un membre ne reçoit ni les nombres ni les opérations des autres (comme le serveur) */
    amvora_chain: function(){ netOff(); var h = chain[chain.length - 1]; return Object.assign({ height: h.height, hash: h.hash, at: h.at, now: Date.now() }, isOwn() ? { entries: chainN() } : {}); },
    amvora_list: function(a){ netOff(); var own = isOwn(), l = chain.filter(function(b){ return a.p_before == null || b.height < a.p_before; }).slice().reverse().slice(0, a.p_limit || 12);
      return Object.assign({ owner: own, now: Date.now(), blocks: l.map(function(b){ return Object.assign({ height: b.height, hash: b.hash, at: b.at }, own ? { n: b.items.length } : {}); }) },
        a.p_before == null ? { mine: chain.reduce(function(m, b){ return b.items.filter(chainMine).map(function(x){ return { id: x.id, block: b.height }; }).concat(m); }, []).slice(0, 6) } : {}, own ? { entries: chainN() } : {}); },
    amvora_block: function(a){ netOff(); var b = chain[a.p_height], own = isOwn(); if (!b) throw { message: 'not_found', code: 'P0002' };
      return Object.assign({ height: b.height, hash: b.hash, prev: b.prev, at: b.at, owner: own, items: b.items.filter(function(x){ return own || chainMine(x); }).map(function(x){ return Object.assign({ intact: FX.altered !== x.reference }, x); }) }, own ? { n: b.items.length } : {}); },
    amvora_proof: function(a){ netOff(); var b = chain.filter(function(y){ return y.items.some(function(x){ return x.id === a.p_tx; }); })[0]; if (!b) throw { message: 'not_found', code: 'P0002' };
      return { block: b.height, hash: b.hash, digest: chainHex('t' + a.p_tx), at: b.at, intact: true }; },
    amvora_verify: function(){ if (!isOwn()) throw { message: 'forbidden', code: '42501' }; return { ok: !FX.altered, blocks: chain.length, entries: chainN(), bad_block: null, altered: FX.altered ? [FX.altered] : [] }; },
    usb_key_list: function(){ netOff(); var own = isOwn(); return { enabled: !FX.usbOff, owner: own, keys: own ? usb.keys.map(usbList) : [] }; },
    usb_key_create: function(a){ if (!isOwn()) throw { message: 'forbidden', code: '42501' }; if (!a.p_pin_grant) throw { message: 'pin_required', code: '42501' };
      var k = { id: 'usb-' + (usb.keys.length + 1), label: String(a.p_label), public_key: a.p_public_key, status: 'ACTIVE', proven: false, bal: {}, ops: [], last_nonce: 0, created_at: new Date().toISOString() };
      usb.keys.unshift(k); return { ok: true, id: k.id, label: k.label }; },
    usb_key_load: function(a){ if (!isOwn()) throw { message: 'forbidden', code: '42501' }; if (usb.idem[a.p_idempotency_key]) return usb.idem[a.p_idempotency_key];
      if (!a.p_pin_grant) throw { message: 'pin_required', code: '42501' };
      var k = usb.keys.filter(function(x){ return x.id === a.p_key_id; })[0], n = Number(a.p_amount);
      if (!k) throw { message: 'key_unknown' }; if (!k.proven) throw { message: 'key_not_proven' };
      var have = tables.crypto_wallets.filter(function(x){ return x.asset === a.p_asset; }).reduce(function(s, x){ return s + x.available_balance; }, 0);
      if (!(n > 0)) throw { message: 'invalid_amount' }; if (have + 1e-12 < n) throw { message: 'insufficient_balance' };
      usbWallet(a.p_asset, -n); k.bal[a.p_asset] = (k.bal[a.p_asset] || 0) + n;
      var t = usbTx('VAULT_IN', 'OUT', a.p_asset, n, k);
      return (usb.idem[a.p_idempotency_key] = { ok: true, transaction_id: t.id, reference: t.ref, asset: a.p_asset, amount: n, balances: usbBal(k) }); },
    vault_rules: function(){ return { enabled: wdEnabled, member_only: !!rules.ext_wallet_required, wait_hours: rules.ext_wallet_wait_hours, max_open: rules.ext_max_open, owner: isOwn(), free: isOwn() && rules.owner_free }; },
    /* 20.1.1.100 — e-mails d'Amvora : l'état de la boîte, jamais sa clé. FX.mailWait = e-mails en attente, FX.mailOn = boîte déjà ouverte */
    mail_route_get: function(){ if (!isOwn()) throw { message: 'forbidden', code: '42501' }; return { on: mail.on, from: mail.from || 'yordigitalefinance@gmail.com', since: mail.on ? new Date().toISOString() : null, waiting: mail.on ? 0 : (FX.mailWait || 0), members: 0 }; },
    owner_rules_get: function(){ if (!isOwn()) throw { message: 'forbidden', code: '42501' }; return JSON.parse(JSON.stringify(rules)); },
    owner_rules_set: function(a){ if (!isOwn()) throw { message: 'forbidden', code: '42501' }; if (!a.p_pin_grant) throw { message: 'pin_required', code: '42501' };
      Object.keys(a.p_rules).forEach(function(k){ if (k !== 'exits') rules[k] = a.p_rules[k]; }); (a.p_rules.exits || []).forEach(function(x){ rules.exits = rules.exits.map(function(y){ return y.asset === x.asset && y.network === x.network ? x : y; }); });
      return JSON.parse(JSON.stringify(rules)); },
    /* coffre : FX.ext = true applique la règle (adresse d'un membre, attente) ; sinon toute adresse est acceptée */
    ext_wallet_list: function(){ return xw.filter(function(w){ return w.mine && !w.gone; }).map(function(w){ return Object.assign({}, w); }); },
    ext_wallet_challenge: function(a){ var w = xw.filter(function(x){ return x.id === a.p_id && !x.gone; })[0]; if (!w) throw { message: 'not_found' }; w.msg = 'Amvora YOR-TEST owns ' + w.address + ' code 0a1b'; return { message: w.msg, until: new Date(Date.now() + 36e5).toISOString() }; },
    ext_wallet_check: function(a){ return xwState(a.p_network, a.p_address); },
    ext_wallet_add: function(a){ if (!a.p_pin_grant) throw { message: 'pin_required', code: '42501' }; if (xw.some(function(w){ return w.mine && !w.gone && w.network === a.p_network && w.address === a.p_address; })) throw { message: 'wallet_exists' };
      var w = { id: 'xw' + (xw.length + 1), mine: true, network: a.p_network, address: a.p_address, label: a.p_label, memo: a.p_memo, opens_at: new Date(Date.now() + 24 * HR).toISOString() }; xw.unshift(w); return { ok: true, id: w.id, opens_at: w.opens_at }; },
    ext_wallet_remove: function(a){ var w = xw.filter(function(x){ return x.id === a.p_id; })[0]; if (!w) throw { message: 'not_found' }; w.gone = true; return { ok: true }; },
    crypto_withdraw_request: function(a){
      var ex = wdC.filter(function(w){ return w._idem === a.p_idempotency_key; })[0]; if (ex) return { ok: true, id: ex.id, reference: ex.reference, status: ex.status, replayed: true };
      if (!a.p_pin_grant) throw { message: 'pin_required', code: '42501' };
      if (!wdEnabled) throw { message: 'withdraw_disabled' };
      if (kycNeeded()){ if (!hold) hold = { started_at: new Date().toISOString(), opens_at: new Date(Date.now() + (FX.hold === 'open' ? -HR : 48 * HR)).toISOString() };
        window.__holdMails = (window.__holdMails || 0) + (hold.mailed ? 0 : 1); hold.mailed = true; return { ok: false, hold: true, started_at: hold.started_at, opens_at: hold.opens_at }; }
      if (a.p_network === 'tron' && !/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a.p_address)) throw { message: 'invalid_address' };
      var xs = xwState(a.p_network, a.p_address).status; if (xs !== 'READY') throw { message: xs === 'WAITING' ? 'wallet_waiting' : 'recipient_not_member' };
      if (/^TInternal/.test(a.p_address)) throw { message: 'internal_address_not_allowed' };
      var fee = a.p_asset === 'BTC' ? 0.0002 : 0, w0 = tables.crypto_wallets.filter(function(w){ return w.asset === a.p_asset; })[0];
      if (!w0 || w0.available_balance < Number(a.p_amount) + fee) throw { message: 'insufficient_balance' };
      w0.available_balance -= Number(a.p_amount) + fee; w0.balance -= Number(a.p_amount) + fee;
      var w = { id: 'wdc-' + (wdC.length + 1), reference: 'OMT' + String(48213570 + wdC.length), asset: a.p_asset, network: a.p_network, address: a.p_address, memo: a.p_memo, amount: Number(a.p_amount), fee: fee, status: 'PENDING', tx_hash: null, admin_note: null, transaction_id: 'tx-wd' + wdC.length, created_at: new Date().toISOString(), _idem: a.p_idempotency_key };
      wdC.unshift(w); return { ok: true, id: w.id, reference: w.reference, status: 'PENDING', transaction_id: w.transaction_id, amount: w.amount, fee: fee, total: w.amount + fee, asset: w.asset, network: w.network }; },
    crypto_withdraw_cancel: function(a){ var w = wdC.filter(function(x){ return x.id === a.p_id; })[0]; if (!w) throw { message: 'not_found' }; if (w.status !== 'PENDING') throw { message: 'invalid_state' };
      w.status = 'CANCELLED'; var w0 = tables.crypto_wallets.filter(function(x){ return x.asset === w.asset; })[0]; w0.available_balance += w.amount + w.fee; w0.balance += w.amount + w.fee; return { ok: true }; },
    admin_withdrawal_list: function(){ adm(); return wdB.map(function(w){ return Object.assign({ user_id: uid, yor_id: 'YOR-A1B2C3', full_name: 'Amira Al Said', phone: '+96891234567' }, w); }); },
    admin_withdrawal_decide: function(a){ adm(); var w = wdB.filter(function(x){ return x.id === a.p_id; })[0]; if (!w || w.status !== 'PENDING') throw { message: 'invalid_state' };
      if (!a.p_approve && String(a.p_note || '').trim().length < 3) throw { message: 'reason_required' }; w.status = a.p_approve ? 'APPROVED' : 'REJECTED'; w.admin_note = a.p_note || null; return { ok: true }; },
    admin_withdrawal_mark_paid: function(a){ adm(); var w = wdB.filter(function(x){ return x.id === a.p_id; })[0]; if (!w || w.status !== 'APPROVED') throw { message: 'invalid_state' }; w.status = 'PAID'; w.paid_ref = a.p_bank_ref; return { ok: true }; },
    admin_crypto_withdrawal_list: function(){ adm(); return wdC.map(function(w){ return Object.assign({ user_id: uid, yor_id: 'YOR-A1B2C3', full_name: 'Amira Al Said', phone: '+96891234567' }, w); }); },
    admin_crypto_withdrawal_process: function(a){ adm(); var w = wdC.filter(function(x){ return x.id === a.p_id; })[0]; if (!w || w.status !== 'PENDING') throw { message: 'invalid_state' }; w.status = 'PROCESSING'; return { ok: true }; },
    admin_crypto_withdrawal_complete: function(a){ adm(); var w = wdC.filter(function(x){ return x.id === a.p_id; })[0]; if (!w || (w.status !== 'PENDING' && w.status !== 'PROCESSING')) throw { message: 'invalid_state' };
      if (w.network === 'tron' && !/^[0-9a-fA-F]{64}$/.test(a.p_tx_hash)) throw { message: 'invalid_tx_hash' }; w.status = 'COMPLETED'; w.tx_hash = a.p_tx_hash; return { ok: true }; },
    admin_crypto_withdrawal_reject: function(a){ adm(); var w = wdC.filter(function(x){ return x.id === a.p_id; })[0]; if (!w) throw { message: 'not_found' }; if (String(a.p_reason || '').trim().length < 3) throw { message: 'reason_required' }; w.status = 'REJECTED'; w.admin_note = a.p_reason; return { ok: true }; },
    admin_tx_list: function(a){ adm(); var st = a && a.p_status; return txAdm.filter(function(x){ return !st || x.status === st; }).map(function(x){ return JSON.parse(JSON.stringify(x)); }); },
    admin_tx_confirm: function(a){ adm(); var x = txAdm.filter(function(t){ return t.id === a.p_tx; })[0]; if (!x) throw { message: 'not_found' };
      if (x.status === 'CONFIRMED') return { ok: true, already: true, reference: x.reference, confirmed_at: x.confirmed_at };
      if (x.status !== 'PENDING') throw { message: 'invalid_state' };
      x.status = 'CONFIRMED'; x.confirmed_at = new Date().toISOString(); window.__txCredits[x.id] = (window.__txCredits[x.id] || 0) + x.amount;
      if (x.receiver.has_email){ window.__txMails[x.id] = (window.__txMails[x.id] || 0) + 1; x.email = { status: 'PENDING', sent_at: null }; }
      return { ok: true, id: x.id, reference: x.reference, amount: x.amount, asset: x.asset, status: 'CONFIRMED', confirmed_at: x.confirmed_at }; },
    admin_tx_reject: function(a){ adm(); if (String(a.p_reason || '').trim().length < 3) throw { message: 'reason_required' }; var x = txAdm.filter(function(t){ return t.id === a.p_tx; })[0];
      if (!x || x.status !== 'PENDING') throw { message: 'invalid_state' }; x.status = 'REJECTED'; return { ok: true, status: 'REJECTED' }; },
    admin_recent_users: function(){ adm(); return [{ yor_id: 'YOR-A1B2C3', first_name: 'Amira', last_name: 'Al Said', email: profile.email, phone: profile.phone, country: 'OM', status: 'active', role: profile.role, created_at: profile.created_at, email_confirmed: !window.__unconfirmed }]; },
    transfers_paused_until: function(){ return window.__paused || null; },
    my_location_set: function(a){ (window.__locSet = window.__locSet || []).push(a); return { ok: true }; },
    my_location_clear: function(){ window.__locCleared = (window.__locCleared || 0) + 1; return { ok: true }; },
    admin_user_location: function(){ adm(); return window.__userLoc || null; },
    admin_user_confirm: function(){ adm(); window.__confirmed = (window.__confirmed || 0) + 1; window.__unconfirmed = false; return { ok: true }; },
    admin_search_users: function(a){ adm(); return /amira/i.test(a.p_query || '') ? rpcs.admin_recent_users() : []; },
    /* 20.1.1.23: account access (Active / Restricted / Blocked) and activity */
    admin_security_overview: function(){ adm(); var q = window.__quar = window.__quar || [{ ip: '198.51.100.7', reason: 'domain_attempts', until: new Date(Date.now() + 864e5).toISOString(), hits: 4 }];
      return { last24h: { SIGNUP_DOMAIN: 6, SIGNUP_QUARANTINE: 4, IP_QUARANTINED: 1, SIGNUP_OK: 2 }, total: { SIGNUP_DOMAIN: 9, SIGNUP_QUARANTINE: 4, SENTINEL_BLOCK: 4 }, blockedAccounts: 4,
        quarantine: q.filter(function(x){ return new Date(x.until) > new Date(); }), lastSweep: new Date().toISOString(),
        events: [{ kind: 'SENTINEL_BLOCK', email: 'bot@euploading.com', ip: null, yorId: 'YOR-A1B2C3', at: new Date().toISOString() }, { kind: 'SIGNUP_DOMAIN', email: 'x@temp.io', ip: '198.51.100.7', yorId: null, at: new Date().toISOString() }] }; },
    /* 20.1.1.95 — les neuf sentinelles et les graphiques de la console : mêmes formes que les vraies fonctions, chiffres calculés (jamais au hasard).
       window.__FX.sentinels : 'quiet' = rien à signaler, 'stopped' = une sentinelle en panne ; window.__sentNew = une alerte de plus au prochain passage */
    login_failed: function(a){ (window.__refused = window.__refused || []).push(a); return null; },
    admin_sentinel_seen: function(a){ adm(); var l = sentAlerts(), n = 0; (window.__seenCalls = window.__seenCalls || []).push(a.p_id == null ? null : a.p_id); l.forEach(function(x){ if (!x.seen && (a.p_id == null || x.id === a.p_id)){ x.seen = true; n++; } }); return n; },
    admin_sentinel: function(a){ adm(); var days = Math.min(90, Math.max(7, a.p_days || 30)), quiet = FX.sentinels === 'quiet', now = Date.now(), iso = function(ms){ return new Date(now - ms).toISOString(); }, M = 6e4, H = 36e5, D = 864e5;
      (window.__sentCalls = window.__sentCalls || []).push(days);
      var q = window.__quar = window.__quar || [{ ip: '198.51.100.7', reason: 'domain_attempts', until: new Date(now + D).toISOString(), hits: 4 }], al = quiet ? [] : sentAlerts();
      if (window.__sentNew){ window.__sentNew = 0; al.unshift({ id: 900 + al.length, kind: 'WD_BIG', sev: 2, email: 'adam@gmail.com', ip: null, yorId: 'YOR-A1B2C3', detail: { ref: 'OMT900', amount: 15000, asset: 'USDT', usd: 15000 }, seen: false, at: iso(5e3) }); }
      var G = [['signup', 32], ['login', 1], ['code', 14], ['withdraw', 4], ['money', 0], ['ledger', 656], ['admin', 3], ['visit', 12], ['system', 30]];
      return { at: iso(0), days: days, since: iso(6 * D),
        guards: G.map(function(g, i){ var stop = FX.sentinels === 'stopped' && g[0] === 'ledger'; return { id: g[0], at: iso(stop ? 40 * M : 24e3), ms: 3 + i, n: g[1], runs: 900, err: stop ? 'canceling statement due to statement timeout' : null, open: 0, all: 0, last: null }; }),
        series: dayList(days).map(function(d, i){ var k = days - 1 - i; return { d: d, 'new': k % 9 === 0 ? 1 : 0, no: k % 11 === 0 ? 2 : 0, 'in': (k * 7) % 5, bad: quiet || k > 5 ? 0 : [3, 0, 9, 1, 0, 2][k], al: quiet || k > 5 ? 0 : [2, 1, 1, 0, 0, 0][k], vis: 4 + (k * 13) % 17 }; }),
        heat: [{ w: 0, h: 9, n: 3 }, { w: 1, h: 22, n: 6 }, { w: 3, h: 14, n: 2 }, { w: 5, h: 13, n: 4 }, { w: 6, h: 20, n: 1 }],
        kinds: quiet ? [] : [{ k: 'LOGIN_FAILED', n: 15 }, { k: 'SIGNUP_DOMAIN', n: 6 }, { k: 'LOGIN_ATTACK', n: 2 }, { k: 'WD_WAITING', n: 1 }, { k: 'LOGIN_NEW_DEVICE', n: 1 }],
        devices: [{ k: 'iPhone · Safari', n: 11, u: 3 }, { k: 'Android · Chrome', n: 10, u: 6 }, { k: 'Mac · Safari', n: 7, u: 1 }, { k: '?', n: 1, u: 1 }],
        nets: [{ ip: '203.0.113.24', n: 12, u: 1, bad: 9 }, { ip: '198.51.100.7', n: 4, u: 3, bad: 0 }, { ip: '2001:db8:4a::19', n: 2, u: 1, bad: 0 }],
        logins: [{ ok: false, why: 'password', site: 'exchange', device: 'Windows · Chrome', email: 'ad***@gmail.com', ip: '203.0.113.24', yorId: null, at: iso(4 * M) }, { ok: true, why: null, site: null, device: 'iPhone · Safari', email: 'amira@gmail.com', ip: '192.0.2.61', yorId: 'YOR-A1B2C3', at: iso(22 * M) },
          { ok: false, why: 'unconfirmed', site: 'app', device: 'Android · Chrome', email: 'salem@gmail.com', ip: '2001:db8:4a::19', yorId: 'YOR-D4E5F6', at: iso(2 * H) }].concat(Array.from({ length: 14 }, function(_, i){ return { ok: true, why: null, site: null, device: ['iPhone · Safari', 'Android · Samsung', 'Mac · Safari'][i % 3], email: 'membre' + i + '@gmail.com', ip: '192.0.2.' + (10 + i), yorId: 'YOR-M0000' + (i % 10), at: iso((i + 3) * 5 * H) }; })),
        alerts: al.slice(), open: al.filter(function(x){ return !x.seen && x.sev >= 2; }).length, blocked: 4, quarantine: q.filter(function(x){ return new Date(x.until) > new Date(); }),
        weak: { me: !!FX.meMfa, mfa: 0, old: 18, pin: 14, admins: 3, members: 28, adminMfa: 0, sessions: 42, unconfirmed: 7 } }; },
    admin_charts: function(a){ adm(); var days = Math.min(365, Math.max(7, a.p_days || 30)); (window.__chartCalls = window.__chartCalls || []).push(days); if (FX.chartsDown) throw { message: 'timeout' };
      var tot = 21 - Math.floor((days - 1) / 9);
      return { at: new Date().toISOString(), days: days, series: dayList(days).map(function(d, i){ var k = days - 1 - i, nw = k % 9 === 0 ? 1 : 0, n = FX.chartsEmpty ? 0 : [3, 0, 8, 5, 1, 0, 2][k % 7]; if (nw && i) tot++; return { d: d, n: n, usd: n ? n * 412.5 : 0, cr: k === 12 || k === 3 ? 5000 : 0, 'new': nw, tot: tot, mail: n + (k % 2), mailBad: k === 8 ? 1 : 0 }; }),
        types: FX.chartsEmpty ? [] : [{ k: 'transfer', n: 49, usd: 24882.17 }, { k: 'topup', n: 25, usd: 670.94 }, { k: 'swap', n: 11, usd: 3314.36 }, { k: 'send', n: 8, usd: 1589.73 }, { k: 'deposit', n: 2, usd: null }],
        heat: [{ w: 5, h: 13, n: 10 }, { w: 1, h: 22, n: 9 }, { w: 0, h: 15, n: 4 }, { w: 4, h: 14, n: 3 }, { w: 2, h: 19, n: 2 }],
        held: [{ a: 'OMR', n: 6170.2, u: 11, usd: 16047.45 }, { a: 'USDT', n: 3229.6, u: 6, usd: 3229.6 }, { a: 'BTC', n: 0.02, u: 1, usd: 1955 }, { a: 'AED', n: 500, u: 1, usd: 136.15 }, { a: 'XOF', n: 85000, u: 1, usd: 148.1 }, { a: 'ETH', n: 0.00001, u: 1, usd: null }],
        credits: [{ a: 'OMR', c: 2, n: 3845, usd: 10000 }], wd: [{ s: 'COMPLETED', n: 6, usd: 900, old: null }, { s: 'PENDING', n: 2, usd: 230, old: new Date(Math.floor(Date.now() / 36e5) * 36e5 - 2 * 864e5).toISOString() }, { s: 'REJECTED', n: 1, usd: 40, old: null }],
        top: [{ id: 'YOR-A1B2C3', n: 41, usd: 8200.5 }, { id: 'YOR-D4E5F6', n: 12, usd: 940 }] }; },
    admin_security_unblock_ip: function(a){ adm(); (window.__unblock = window.__unblock || []).push(a.p_ip); (window.__quar || []).forEach(function(x){ if (x.ip === a.p_ip) x.until = new Date(Date.now() - 1000).toISOString(); }); return true; },
    admin_user_activity: function(a){ adm(); var u = window.__users = window.__users || { 'YOR-A1B2C3': { status: 'ACTIVE', log: [] } }; var x = u[String(a.p_yor_id || '').toUpperCase()]; if (!x) throw { message: 'user_not_found' };
      return { profile: { yor_id: 'YOR-A1B2C3', first_name: 'Adam', last_name: 'Toure', email: 'adam@example.com', phone: '+96891234567', country: 'OM', status: x.status, role: 'user', created_at: '2026-12-08T10:00:00Z', kyc: null },
        auth: { last_sign_in_at: '2026-12-09T08:30:00Z', email_confirmed: !window.__unconfirmed, banned_until: x.status === 'SUSPENDED' ? 'infinity' : null },
        accounts: [{ currency: 'OMR', balance: 12.5, available: 12.5 }], counts: { tx: 2, services: 1, withdrawals: 0, devices: 1 },
        transactions: [{ id: 't1', kind: 'FIAT_EXTERNAL', status: 'CONFIRMED', amount: 5, asset: 'OMR', reference: 'SP-111', created_at: '2026-12-09T09:00:00Z', flow: null, outgoing: true },
                       { id: 't2', kind: 'DEPOSIT', status: 'CONFIRMED', amount: 17.5, asset: 'OMR', reference: 'SP-110', created_at: '2026-12-08T11:00:00Z', flow: null, outgoing: false }],
        log: x.log.slice() }; },
    admin_user_set_status: function(a){ adm(); var u = window.__users = window.__users || { 'YOR-A1B2C3': { status: 'ACTIVE', log: [] } }; var x = u[String(a.p_yor_id || '').toUpperCase()]; if (!x) throw { message: 'user_not_found' };
      var st = String(a.p_status || '').toUpperCase(); if (['ACTIVE', 'RESTRICTED', 'SUSPENDED'].indexOf(st) === -1) throw { message: 'invalid_status' };
      if (st !== 'ACTIVE' && String(a.p_reason || '').trim().length < 3) throw { message: 'reason_required' };
      window.__statusCalls = (window.__statusCalls || 0) + 1; x.log.unshift({ old_status: x.status, new_status: st, reason: a.p_reason || null, created_at: new Date().toISOString() }); x.status = st; return { ok: true, status: st }; },
    my_account_status: function(){ return FX.accountStatus || 'ACTIVE'; },
    admin_set_setting: function(a){ adm(); if (a.p_key === 'withdraw_enabled'){ if (typeof a.p_value !== 'boolean') throw { message: 'invalid_value' }; wdEnabled = a.p_value; } return {}; },
    get_tx_balance_after: function(){ return null; }
  };
  var client = {
    auth: {
      onAuthStateChange: function(cb){ listeners.push(cb); setTimeout(function(){ cb(session ? 'INITIAL_SESSION' : 'INITIAL_SESSION', session); }, 30); return { data: { subscription: { unsubscribe: function(){} } } }; },
      getSession: function(){ return Promise.resolve({ data: { session: session }, error: null }); },
      getUser: function(){ return Promise.resolve({ data: { user: session && session.user }, error: null }); },
      signInWithPassword: function(a){ (window.__pwTries = window.__pwTries || []).push(a && a.password); if (a && a.password === 'wrong') return Promise.resolve({ data: { session: null }, error: { message: 'Invalid login credentials' } }); session = { access_token: 'x', user: { id: uid, email: profile.email } }; listeners.forEach(function(l){ l('SIGNED_IN', session); }); return Promise.resolve({ data: { session: session }, error: null }); },
      signUp: function(a){ (window.__authLog = window.__authLog || []).push({ fn: 'signUp', args: a }); return Promise.resolve({ data: { session: null }, error: null }); },
      resend: function(a){ (window.__authLog = window.__authLog || []).push({ fn: 'resend', args: a }); return Promise.resolve({ data: {}, error: null }); },
      signOut: function(){ session = null; listeners.forEach(function(l){ l('SIGNED_OUT', null); }); return Promise.resolve({ error: null }); },
      mfa: (function(){
        var factors = [], aal = 'aal1';
        var log = function(fn, a){ (window.__authLog = window.__authLog || []).push({ fn: 'mfa.' + fn, args: a }); };
        return {
          listFactors: function(){ var all = factors.slice(); return Promise.resolve({ data: { all: all, totp: all.filter(function(f){ return f.factor_type === 'totp'; }) }, error: null }); },
          enroll: function(a){ log('enroll', a); var f = { id: 'fac-' + (factors.length + 1), factor_type: 'totp', status: 'unverified' }; factors.push(f);
            return Promise.resolve({ data: { id: f.id, type: 'totp', totp: { qr_code: 'data:image/svg+xml;utf-8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22/>', secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/x' } }, error: null }); },
          unenroll: function(a){ log('unenroll', a); factors = factors.filter(function(f){ return f.id !== a.factorId; }); return Promise.resolve({ data: {}, error: null }); },
          challengeAndVerify: function(a){ log('challengeAndVerify', a); if (a.code !== '123456') return Promise.resolve({ data: null, error: { message: 'Invalid TOTP code entered' } });
            factors.forEach(function(f){ if (f.id === a.factorId) f.status = 'verified'; }); aal = 'aal2'; return Promise.resolve({ data: {}, error: null }); },
          getAuthenticatorAssuranceLevel: function(){ var v = factors.some(function(f){ return f.status === 'verified'; }); return Promise.resolve({ data: { currentLevel: aal, nextLevel: v ? 'aal2' : 'aal1' }, error: null }); },
          __preset: function(){ factors = [{ id: 'fac-pre', factor_type: 'totp', status: 'verified' }]; aal = 'aal1'; }
        };
      })(),
      resetPasswordForEmail: function(){ return Promise.resolve({ data: {}, error: null }); },
      updateUser: function(){ return Promise.resolve({ data: {}, error: null }); }
    },
    storage: { from: function(b){ return {
      upload: function(path){ window.__kyc.uploads.push({ bucket: b, path: path }); return Promise.resolve({ data: { path: path }, error: null }); },
      createSignedUrl: function(p){ return Promise.resolve({ data: { signedUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=#' + encodeURIComponent(p) }, error: null }); } }; } },
    from: Q,
    rpc: function(name, args){
      var f = rpcs[name];
      (window.__rpcLog = window.__rpcLog || []).push({ name: name, args: args });
      try { return Promise.resolve({ data: f ? f(args) : null, error: null }); }
      catch (e) { return Promise.resolve({ data: null, error: e }); }
    },
    functions: { invoke: function(name, o){
      /* 14.5 — crypto-swap: a server-fixed quote (fixed test prices, 30 s), like the Edge function; FX.swapOff: the function is not deployed */
      if (name === 'crypto-swap'){
        if (FX.swapOff) return Promise.resolve({ data: null, error: { message: 'Function not found', context: { status: 404 } } });
        var b = (o && o.body) || {}, PX = { BTC: 97000, ETH: 3500, USDT: 1, USDC: 1.0002, BNB: 690, SOL: 210, XRP: 2.4, LTC: 110 };
        var w = tables.crypto_wallets.filter(function(x){ return x.asset === b.from_asset && x.network === b.from_network; })[0];
        if (!w) return Promise.resolve({ data: { ok: false, error: 'sender_wallet_missing' }, error: null });
        if (w.available_balance < Number(b.from_amount)) return Promise.resolve({ data: { ok: false, error: 'insufficient_balance' }, error: null });
        var price = PX[b.from_asset] / PX[b.to_asset], q = { id: 'q-' + (++qn), from_asset: b.from_asset, from_network: b.from_network, to_asset: b.to_asset, to_network: b.to_network,
          from_amount: Number(b.from_amount), to_amount: Math.floor(Number(b.from_amount) * price * 1e8) / 1e8, price: price, px_from_usdt: PX[b.from_asset], px_to_usdt: PX[b.to_asset], usd_value: Math.round(Number(b.from_amount) * PX[b.from_asset] * 100) / 100,
          source: 'binance:data-api.binance.vision', side: b.side || null, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + (FX.quoteTtl || 30) * 1000).toISOString() };
        quotes[q.id] = q; (window.__quotes = window.__quotes || []).push(q);
        return Promise.resolve({ data: { ok: true, fee: 0, ttl_s: 30, quote: q }, error: null });
      }
      /* 20.1.1.38 — bill-lookup: no provider configured yet, like the real function (503 service_unavailable) -> the screen falls back to the manual amount */
      if (name === 'wallet-proof'){ (window.__proofLog = window.__proofLog || []).push(o.body); var pw = xw.filter(function(x){ return x.id === o.body.id; })[0];
        if (o.body.signature !== 'BONNE') return Promise.resolve({ data: { ok: false, error: 'proof_invalid' }, error: null }); pw.proven_at = new Date().toISOString(); return Promise.resolve({ data: { ok: true }, error: null }); }
      if (name === 'send-email' && o.body && o.body.route){ (window.__mailLog = window.__mailLog || []).push(o.body);
        var mk = String(o.body.route.key).replace(/\s/g, ''), no = function(st, e){ return Promise.resolve({ data: null, error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status: st, json: function(){ return Promise.resolve({ ok: false, error: e }); } } } }); };
        if (FX.mailDown){ FX.mailDown = false; return Promise.resolve({ data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' } }); }
        if (!isOwn()) return no(403, 'forbidden'); if (mk === 'zzzzzzzzzzzzzzzz') return no(422, 'key_refused'); if (/^xkeysib-a/.test(mk)) return no(422, 'provider_blocked'); if (/^xkeysib-0/.test(mk)) return no(422, 'key_refused'); mail.from = /^xkeysib-/.test(mk) ? 'service@example.invalid' : '';
        return new Promise(function(r){ setTimeout(function(){ mail.on = true; r({ data: { ok: true, provider: 'smtp' }, error: null }); }, 250); }); }
      if (name === 'bill-lookup') return Promise.resolve({ data: null, error: { message: 'service_unavailable', context: { status: 503, json: function(){ return Promise.resolve({ ok: false, error: 'service_unavailable' }); } } } });
      /* 20.1.1.83 — usb-key : FX.usbDrop = la première dépense est faite mais la réponse se perd (la même demande rejouée ne débite pas deux fois) */
      /* FX.usbLost = la première dépense n'arrive jamais au serveur (rien n'est fait) */
      if (name === 'usb-key' && FX.usbLost && o.body.op !== 'info' && !usb.lost){ usb.lost = true; (window.__usbLog = window.__usbLog || []).push(o.body);
        return Promise.resolve({ data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' } }); }
      if (name === 'usb-key') return usbApply(o.body).then(function(d){
        if (FX.usbDrop && o.body.op !== 'info' && !usb.dropped){ usb.dropped = true; return { data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' } }; }
        return { data: d, error: null }; });
      return Promise.resolve({ data: { ok: true }, error: null }); } },
    channel: function(){ var c = { on: function(){ return c; }, subscribe: function(){ return c; } }; return c; },
    removeChannel: function(){}
  };
  window.supabase = { createClient: function(u, k, o){ window.__opts = o; return client; } };
})();
