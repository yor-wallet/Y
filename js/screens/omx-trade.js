'use strict';

/* ============================================================
   Amvora 14.5 — SPOT · SWAP
   - Live market (public Binance stream, data-stream.binance.vision): order book, market trades, candles, last price. The state of the
     feed is always shown (« En direct » / « Actualisé à … » / « Hors ligne — dernier cours à … »). Nothing is invented: no data → « — ».
   - REAL execution, same rules as every money movement in Amvora:
       1. the server function crypto-swap fixes the price (Binance, read on the server) for 30 seconds — the app never sets a price;
       2. swap_execute (PIN checked by the server, one request per idempotency key) sets the amount paid aside and records the
          operation IN PROGRESS; nothing is credited;
       3. only the administrator confirms: the crypto bought is credited, one e-mail. Until then the screen says « En cours ».
   - Spot = market order (buy / sell against USDT). Limit orders are not offered (no button that would not really execute).
   ============================================================ */
Object.assign(TR.en, {
  'tr.omr':'Convert {o} OMR to USDT','tr.omrC':'Confirm: {o} OMR → {u} USDT','tr.omrOk':'Credit converted: {u} USDT.','tr.omrKo':'Not converted.',
  'tr.spot':'Spot','tr.swap':'Swap','tr.navAssets':'Assets','tr.activity':'Activity',
  'tr.live':'Live','tr.delayed':'Updated at {t}','tr.offline':'Offline — last price at {t}','tr.connecting':'Connecting to the market…',
  'tr.h24':'24h high','tr.l24':'24h low','tr.v24':'24h vol (USDT)','tr.candles':'Candles','tr.line':'Line','tr.o':'Open','tr.h':'High','tr.l':'Low','tr.c':'Close','tr.vol':'Vol','tr.ma':'MA {n}','tr.maL':'Moving average, {n} candles','tr.tfL':'Time per candle','tr.type':'Chart type','tr.zin':'Zoom in','tr.zout':'Zoom out','tr.big':'Full screen','tr.small':'Close full screen','tr.now':'Back to the latest price','tr.book':'Order book','tr.trades':'Market trades','tr.price':'Price','tr.qty':'Amount','tr.time':'Time',
  'tr.buy':'Buy','tr.sell':'Sell','tr.market':'Market order','tr.marketInfo':'Executed at the market price fixed when you ask. Limit orders are not offered.',
  'tr.spend':'Amount to spend','tr.sellQ':'Amount to sell','tr.avail':'Available: {v}','tr.est':'≈ {v}','tr.buyX':'Buy {a}','tr.sellX':'Sell {a}',
  'lt.convertT':'Convert {a}','lt.bal':'Balance: {v}','lt.pay':'You pay','lt.get':'You get','lt.preview':'Preview conversion','lt.del':'Delete','lt.keypad':'Keypad',
  'tr.from':'From','tr.to':'To (estimated)','tr.flip':'Swap the two cryptos','tr.rate':'Live rate: 1 {a} ≈ {v}','tr.rateL':'Live rate:','tr.max':'Max',
  'tr.fee':'Fees','tr.priceL':'Price','tr.priceV':'fixed when you ask (valid 30 s)','tr.follow':'Tracking','tr.followV':'In progress, then Confirmed','tr.src':'Price source','tr.srcLive':'Live market','tr.go':'Swap',
  'tr.review':'Check your swap','tr.pay':'You pay','tr.get':'You receive','tr.valid':'Price valid for {s} s','tr.expired':'This price has expired','tr.refresh':'Get a new price','tr.confirm':'Confirm',
  'tr.rule':'The amount you pay is set aside until Amvora confirms. You receive exactly the amount shown here.',
  'tr.pick':'Choose a pair','tr.pickA':'Choose a crypto','tr.noBal':'No available balance','tr.risk':'Crypto prices are volatile.','tr.data':'Market data: public, live.',
  'tr.s.SUBMIT':'Recording your swap…','tr.s.PENDING':'In progress','tr.s.CONFIRMED':'Swap confirmed','tr.s.REJECTED':'Refused — the amount was returned to your balance','tr.s.FAILED':'Not recorded',
  'tr.st.rec':'Submitted','tr.st.wait':'In progress','tr.st.done':'Confirmed','tr.again':'Back','tr.home':'Back to Swap',
  'tr.e.insufficient_balance':'Insufficient available balance.','tr.e.min_amount':'The minimum is 1 USD of value.','tr.e.price_unavailable':'The price is unavailable right now. Try again.',
  'tr.e.quote_expired':'This price has expired. Get a new price.','tr.e.quote_used':'This price was already used.','tr.e.too_many_requests':'Too many requests. Wait a minute.',
  'tr.e.unsupported_pair':'This pair is not available.','tr.e.unsupported_asset_network':'This crypto is not available on this network.','tr.e.sender_inactive':'Your account cannot swap.',
  'tr.e.sender_wallet_missing':'You have no balance in this crypto.','tr.e.invalid_amount':'Enter a valid amount.','tr.e.amount_too_small':'The amount is too small.','tr.e.pin_required':'Confirm with your code.',
  'tr.e.server_off':'Swapping is not activated on the server yet.','tr.e.unknown':'The swap could not be recorded.','tr.e.offline':'You are offline.',
  'tr.e.uncertain':'No answer from the server. Check Activity before trying again: the same swap is never counted twice.'
});
Object.assign(TR.fr, {
  'tr.omr':'Convertir {o} OMR en USDT','tr.omrC':'Confirmer : {o} OMR → {u} USDT','tr.omrOk':'Crédit converti : {u} USDT.','tr.omrKo':'Conversion non faite.',
  'tr.spot':'Spot','tr.swap':'Swap','tr.navAssets':'Actifs','tr.activity':'Activité',
  'tr.live':'En direct','tr.delayed':'Actualisé à {t}','tr.offline':'Hors ligne — dernier cours à {t}','tr.connecting':'Connexion au marché…',
  'tr.h24':'Haut 24 h','tr.l24':'Bas 24 h','tr.v24':'Vol. 24 h (USDT)','tr.candles':'Bougies','tr.line':'Ligne','tr.o':'Ouv.','tr.h':'Haut','tr.l':'Bas','tr.c':'Clôt.','tr.vol':'Vol.','tr.ma':'MM {n}','tr.maL':'Moyenne mobile sur {n} bougies','tr.tfL':'Durée d’une bougie','tr.type':'Type de graphique','tr.zin':'Zoomer','tr.zout':'Dézoomer','tr.big':'Plein écran','tr.small':'Quitter le plein écran','tr.now':'Revenir au dernier cours','tr.book':'Carnet d’ordres','tr.trades':'Transactions du marché','tr.price':'Prix','tr.qty':'Quantité','tr.time':'Heure',
  'tr.buy':'Acheter','tr.sell':'Vendre','tr.market':'Ordre au marché','tr.marketInfo':'Exécuté au prix du marché fixé au moment de la demande. Les ordres à cours limité ne sont pas proposés.',
  'tr.spend':'Montant à dépenser','tr.sellQ':'Quantité à vendre','tr.avail':'Disponible : {v}','tr.est':'≈ {v}','tr.buyX':'Acheter {a}','tr.sellX':'Vendre {a}',
  'lt.convertT':'Convertir {a}','lt.bal':'Solde : {v}','lt.pay':'Vous payez','lt.get':'Vous recevez','lt.preview':'Aperçu de la conversion','lt.del':'Effacer','lt.keypad':'Pavé numérique',
  'tr.from':'De','tr.to':'Vers (estimé)','tr.flip':'Inverser les deux cryptos','tr.rate':'Cours en direct : 1 {a} ≈ {v}','tr.rateL':'Cours en direct :','tr.max':'Max',
  'tr.fee':'Frais','tr.priceL':'Prix','tr.priceV':'fixé au moment de la demande (valable 30 s)','tr.follow':'Suivi','tr.followV':'En cours, puis Confirmé','tr.src':'Source du prix','tr.srcLive':'Marché en direct','tr.go':'Échanger',
  'tr.review':'Vérifiez votre échange','tr.pay':'Vous payez','tr.get':'Vous recevez','tr.valid':'Prix valable {s} s','tr.expired':'Ce prix a expiré','tr.refresh':'Obtenir un nouveau prix','tr.confirm':'Confirmer',
  'tr.rule':'Le montant payé est mis de côté jusqu’à la confirmation par Amvora. Vous recevez exactement le montant affiché ici.',
  'tr.pick':'Choisir une paire','tr.pickA':'Choisir une crypto','tr.noBal':'Aucun solde disponible','tr.risk':'Les prix des cryptos sont volatils.','tr.data':'Données de marché : publiques, en direct.',
  'tr.s.SUBMIT':'Enregistrement de votre échange…','tr.s.PENDING':'En cours','tr.s.CONFIRMED':'Échange confirmé','tr.s.REJECTED':'Refusé — le montant est revenu sur votre solde','tr.s.FAILED':'Non enregistré',
  'tr.st.rec':'Soumis','tr.st.wait':'En cours','tr.st.done':'Confirmé','tr.again':'Retour','tr.home':'Retour au Swap',
  'tr.e.insufficient_balance':'Solde disponible insuffisant.','tr.e.min_amount':'Le minimum est de 1 USD de valeur.','tr.e.price_unavailable':'Le prix est indisponible pour le moment. Réessayez.',
  'tr.e.quote_expired':'Ce prix a expiré. Obtenez un nouveau prix.','tr.e.quote_used':'Ce prix a déjà été utilisé.','tr.e.too_many_requests':'Trop de demandes. Patientez une minute.',
  'tr.e.unsupported_pair':'Cette paire n’est pas disponible.','tr.e.unsupported_asset_network':'Cette crypto n’est pas disponible sur ce réseau.','tr.e.sender_inactive':'Votre compte ne peut pas échanger.',
  'tr.e.sender_wallet_missing':'Vous n’avez pas de solde dans cette crypto.','tr.e.invalid_amount':'Saisissez un montant valide.','tr.e.amount_too_small':'Le montant est trop petit.','tr.e.pin_required':'Confirmez avec votre code.',
  'tr.e.server_off':'L’échange n’est pas encore activé sur le serveur.','tr.e.unknown':'L’échange n’a pas pu être enregistré.','tr.e.offline':'Vous êtes hors ligne.',
  'tr.e.uncertain':'Aucune réponse du serveur. Vérifiez l’Activité avant de réessayer : le même échange n’est jamais compté deux fois.'
});
Object.assign(TR.ar, {
  'tr.omr':'تحويل {o} ريال عُماني إلى USDT','tr.omrC':'تأكيد: {o} ريال ← {u} USDT','tr.omrOk':'تم تحويل الرصيد: {u} USDT.','tr.omrKo':'لم يتم التحويل.',
  'tr.spot':'سبوت','tr.swap':'تبديل','tr.navAssets':'الأصول','tr.activity':'النشاط',
  'tr.live':'مباشر','tr.delayed':'حُدّث في {t}','tr.offline':'غير متصل — آخر سعر في {t}','tr.connecting':'جارٍ الاتصال بالسوق…',
  'tr.h24':'أعلى 24 س','tr.l24':'أدنى 24 س','tr.v24':'حجم 24 س (USDT)','tr.candles':'شموع','tr.line':'خط','tr.o':'الفتح','tr.h':'الأعلى','tr.l':'الأدنى','tr.c':'الإغلاق','tr.vol':'الحجم','tr.ma':'متوسط {n}','tr.maL':'المتوسط المتحرك لـ {n} شمعة','tr.tfL':'مدة الشمعة','tr.type':'نوع الرسم','tr.zin':'تكبير','tr.zout':'تصغير','tr.big':'ملء الشاشة','tr.small':'إغلاق ملء الشاشة','tr.now':'العودة إلى آخر سعر','tr.book':'دفتر الأوامر','tr.trades':'صفقات السوق','tr.price':'السعر','tr.qty':'الكمية','tr.time':'الوقت',
  'tr.buy':'شراء','tr.sell':'بيع','tr.market':'أمر بسعر السوق','tr.marketInfo':'يُنفَّذ بسعر السوق المثبّت عند الطلب. الأوامر المحددة السعر غير متاحة.',
  'tr.spend':'المبلغ المراد إنفاقه','tr.sellQ':'الكمية المراد بيعها','tr.avail':'المتاح: {v}','tr.est':'≈ {v}','tr.buyX':'شراء {a}','tr.sellX':'بيع {a}',
  'lt.convertT':'تحويل {a}','lt.bal':'الرصيد: {v}','lt.pay':'تدفع','lt.get':'تستلم','lt.preview':'معاينة التحويل','lt.del':'حذف','lt.keypad':'لوحة الأرقام',
  'tr.from':'من','tr.to':'إلى (تقديري)','tr.flip':'تبديل العملتين','tr.rate':'السعر المباشر: 1 {a} ≈ {v}','tr.rateL':'السعر المباشر:','tr.max':'الكل',
  'tr.fee':'الرسوم','tr.priceL':'السعر','tr.priceV':'مثبّت عند الطلب (صالح 30 ث)','tr.follow':'المتابعة','tr.followV':'قيد التنفيذ، ثم مؤكَّد','tr.src':'مصدر السعر','tr.srcLive':'السوق المباشر','tr.go':'تبديل',
  'tr.review':'راجع عملية التبديل','tr.pay':'تدفع','tr.get':'تستلم','tr.valid':'السعر صالح لمدة {s} ث','tr.expired':'انتهت صلاحية هذا السعر','tr.refresh':'الحصول على سعر جديد','tr.confirm':'تأكيد',
  'tr.rule':'يُحجز المبلغ المدفوع حتى يؤكده Amvora. تستلم بالضبط المبلغ المعروض هنا.',
  'tr.pick':'اختر زوجاً','tr.pickA':'اختر عملة','tr.noBal':'لا يوجد رصيد متاح','tr.risk':'أسعار العملات الرقمية متقلبة.','tr.data':'بيانات السوق: عامة ومباشرة.',
  'tr.s.SUBMIT':'جارٍ تسجيل عملية التبديل…','tr.s.PENDING':'قيد التنفيذ','tr.s.CONFIRMED':'تم تأكيد التبديل','tr.s.REJECTED':'مرفوض — أُعيد المبلغ إلى رصيدك','tr.s.FAILED':'لم يُسجَّل',
  'tr.st.rec':'أُرسل','tr.st.wait':'قيد التنفيذ','tr.st.done':'تم التأكيد','tr.again':'رجوع','tr.home':'العودة إلى التبديل',
  'tr.e.insufficient_balance':'الرصيد المتاح غير كافٍ.','tr.e.min_amount':'الحد الأدنى قيمة 1 دولار.','tr.e.price_unavailable':'السعر غير متاح حالياً. حاول مرة أخرى.',
  'tr.e.quote_expired':'انتهت صلاحية هذا السعر. احصل على سعر جديد.','tr.e.quote_used':'استُخدم هذا السعر من قبل.','tr.e.too_many_requests':'طلبات كثيرة. انتظر دقيقة.',
  'tr.e.unsupported_pair':'هذا الزوج غير متاح.','tr.e.unsupported_asset_network':'هذه العملة غير متاحة على هذه الشبكة.','tr.e.sender_inactive':'لا يمكن لحسابك إجراء التبديل.',
  'tr.e.sender_wallet_missing':'ليس لديك رصيد من هذه العملة.','tr.e.invalid_amount':'أدخل مبلغاً صحيحاً.','tr.e.amount_too_small':'المبلغ صغير جداً.','tr.e.pin_required':'أكّد برمزك.',
  'tr.e.server_off':'التبديل غير مفعّل على الخادم بعد.','tr.e.unknown':'تعذّر تسجيل التبديل.','tr.e.offline':'أنت غير متصل.',
  'tr.e.uncertain':'لا يوجد رد من الخادم. تحقق من النشاط قبل المحاولة مجدداً: لا تُحتسب العملية نفسها مرتين.'
});

const OMXTrade = (() => {
  const SUP = ['BTC', 'ETH', 'USDT', 'USDC', 'BNB', 'SOL', 'XRP', 'LTC'];            /* assets the server can swap (public.asset_networks) */
  const SRV_NETS = { BTC: ['bitcoin'], ETH: ['ethereum'], USDT: ['tron', 'ethereum', 'bsc', 'polygon'], USDC: ['ethereum', 'bsc', 'polygon', 'solana'], BNB: ['bsc'], SOL: ['solana'], XRP: ['xrp'], LTC: ['litecoin'] };
  const DEF_NET = { BTC: 'bitcoin', ETH: 'ethereum', USDT: 'tron', USDC: 'ethereum', BNB: 'bsc', SOL: 'solana', XRP: 'xrp', LTC: 'litecoin' };
  const PAIRS = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDC'];                  /* Spot pairs, all against USDT */
  const TFS = { '1m': ['1m', 6e4], '15m': ['15m', 9e5], '1H': ['1h', 36e5], '4H': ['4h', 144e5], '1D': ['1d', 864e5], '1W': ['1w', 6048e5] };       /* durée d'une bougie : [clé du flux, ms] */
  const MAS = [7, 25, 99], BARS = 300, KEEP = 'amvora_spot';
  const REST = 'https://data-api.binance.vision/api/v3', WSU = 'wss://data-stream.binance.vision/stream?streams=';
  const TTL = 30;
  const S = { view: 'candle', base: 'BTC', tf: '1H', ma: [true, true, false], side: 'BUY', amt: '', sw: { from: 'USDT', to: 'BTC', amt: '' }, quote: null, done: null, back: 'exchange' };
  /* le choix de la personne (durée, bougies ou ligne, moyennes) est gardé sur son téléphone */
  try { const k = JSON.parse(localStorage.getItem(KEEP) || 'null'); if (k){ if (TFS[k.tf]) S.tf = k.tf; if (k.view === 'line') S.view = 'line'; if (Array.isArray(k.ma)) S.ma = MAS.map((_, i) => !!k.ma[i]); } } catch(e){}
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ tf: S.tf, view: S.view, ma: S.ma })); } catch(e){} };
  const M = { tag: '', pair: '', bars: new Map(), bids: [], asks: [], trades: [], last: null, dir: 0, state: 'idle', at: 0, ws: null, retry: 0, timer: 0, poll: 0, prevBook: {} };
  const top = (title, back) => refTop(title, back);
  const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return false; } };
  const hhmm = ts => { try { return new Date(ts).toLocaleTimeString(LANG === 'ar' ? 'ar-OM' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch(e){ return ''; } };

  /* ---------- account balances (Runtime.wallets, from the server) ---------- */
  const ws = () => (Runtime.wallets || []).filter(w => SUP.indexOf(String(w.asset).toUpperCase()) !== -1 && (SRV_NETS[String(w.asset).toUpperCase()] || []).indexOf(w.network) !== -1);
  function walletsOf(sym){ return ws().filter(w => String(w.asset).toUpperCase() === sym).sort((a, b) => Number(b.availableBalance || 0) - Number(a.availableBalance || 0)); }
  function fromNet(sym){ const l = walletsOf(sym); return l.length ? l[0].network : DEF_NET[sym]; }
  function toNet(sym){ const l = walletsOf(sym).sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0)); return l.length ? l[0].network : DEF_NET[sym]; }
  function avail(sym, net){ const w = ws().find(x => String(x.asset).toUpperCase() === sym && x.network === net); return w ? Math.max(0, Number(w.availableBalance) || 0) : 0; }
  /* price in USDT (USDT = 1, as the server counts it) */
  function px(sym){ if (sym === 'USDT') return 1; if (sym === S.base && M.last > 0 && M.pair === sym + 'USDT') return M.last; const k = OMXMarket.get(sym); return k && k.price > 0 ? k.price : null; }
  const dpOf = v => { const a = Math.abs(Number(v)); return a >= 1000 ? 2 : a >= 10 ? 3 : a >= 1 ? 4 : a >= 0.01 ? 5 : 8; };
  /* number formatters are built once per precision (toLocaleString with options builds one on every call: ~40 per frame here) */
  const NF = {}, nf = (mn, mx) => NF[mn + ':' + mx] || (NF[mn + ':' + mx] = new Intl.NumberFormat('en-US', { minimumFractionDigits: mn, maximumFractionDigits: mx }));
  const fmtP = v => !(Number(v) > 0) ? '—' : nf(dpOf(v), dpOf(v)).format(Number(v));
  const fmtQ = v => { const n = Number(v); if (!isFinite(n)) return '—'; const d = n >= 1000 ? 2 : n >= 1 ? 4 : 6; return nf(0, d).format(n); };
  const cut8 = n => Math.floor(Number(n) * 1e8 + 1e-6) / 1e8;
  /* « 1 BTC = 96,972 USDT » rather than « 1 USDT = 0.00001 BTC »: the side worth more than 1 is named first */
  const rateTxt = (fa, ta, price, approx) => !(price > 0) ? '—' : price >= 1 ? '1 ' + fa + (approx ? ' ≈ ' : ' = ') + fmtP(price) + ' ' + ta : '1 ' + ta + (approx ? ' ≈ ' : ' = ') + fmtP(1 / price) + ' ' + fa;
  const srcTxt = s2 => String(s2 || '').replace(/binance[:\s·]*/ig, '').trim() || 'Amvora';   /* 17.1.0: the data provider is not named to the user */
  const num = v => { const n = Number(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; };

  /* ---------- live market for the Spot screen ---------- */
  /* 20.1.1.67 — le graphique est ProChart (js/crypto/pro-chart.js) : C garde les bougies. Les dernières lues par paire et par durée restent en
     mémoire (KC) : un écran redessiné les montre aussitôt, puis elles sont rafraîchies. */
  let C = null, healed = 0, shut = null; const KC = new Map();
  const J = u => fetch(REST + u, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)));
  const klines = (n, end) => J('/klines?symbol=' + M.pair + '&interval=' + TFS[S.tf][0] + '&limit=' + n + (end ? '&endTime=' + end : ''))
    .then(l => (Array.isArray(l) ? l : []).map(x => ({ t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] || 0 })).filter(c => c.c > 0));
  function older(t){ const tag = M.tag; return klines(500, t - 1).then(r => M.tag === tag ? r : Promise.reject(new Error('changed'))); }      /* le doigt arrive au début : la suite de l'historique */
  function remember(){ if (!C || !C.data().length || C.step !== TFS[S.tf][1]) return; const k = M.pair + S.tf; KC.delete(k); KC.set(k, C.data().slice(-BARS)); if (KC.size > 10) KC.delete(KC.keys().next().value); }
  async function bars(tag){
    const st = TFS[S.tf][1], D = C ? C.data() : [], L = D[D.length - 1];
    if (L && C.step === st){                                                          /* déjà des bougies : seulement celles qui manquent */
      const r = await klines(Math.max(3, Math.min(BARS, Math.ceil((Date.now() - L.t) / st) + 2)));
      if (M.tag !== tag || !C) return; const now = C.data(), Z = now[now.length - 1];
      if (r.length && r[0].t <= Z.t + st * 1.5){ r.forEach(k => C.tick(k)); remember(); return; }
    }
    const r = await klines(BARS); if (M.tag !== tag || !C || !r.length) return;
    const same = C.step === st && C.data().length > 0; C.step = st; C.set_('step', st); C.set(r, same); remember();
  }
  async function snapshot(tag, chartOnly){
    const pair = M.pair, k = bars(tag).then(() => { if (M.tag === tag){ const L = C && C.data()[C.data().length - 1]; if (L) setLast(L.c, true); note(''); read(); } });
    if (chartOnly){ await k; if (M.tag === tag) M.at = Date.now(); return; }
    const [, d, tr] = await Promise.all([k, J('/depth?symbol=' + pair + '&limit=10'), J('/trades?symbol=' + pair + '&limit=16')]);
    if (M.tag !== tag) return;
    M.bids = ((d && d.bids) || []).map(r => [+r[0], +r[1]]); M.asks = ((d && d.asks) || []).map(r => [+r[0], +r[1]]);
    M.trades = (Array.isArray(tr) ? tr : []).slice(-16).reverse().map(x => ({ p: +x.price, q: +x.qty, t: +x.time, sell: !!x.isBuyerMaker }));
    M.at = Date.now();
  }
  /* tfOnly : la même paire, une autre durée — le prix, le carnet et les transactions restent à l'écran */
  function open(tfOnly){
    close();
    const tag = S.base + '|' + S.tf + '|' + Date.now(), st = TFS[S.tf][1]; M.tag = tag; M.pair = S.base + 'USDT';
    if (!tfOnly){ M.bids = []; M.asks = []; M.trades = []; M.last = null; M.dir = 0; M.prevBook = {}; }
    M.state = 'connecting';
    const k = KC.get(M.pair + S.tf);
    if (C && k){ C.step = st; C.set_('step', st); C.set(k.map(x => Object.assign({}, x)), false, !tfOnly); note(''); setLast(k[k.length - 1].c, true); }
    else note(C && C.data().length ? 'wait' : 'load');
    paint('all');
    snapshot(tag, tfOnly).then(() => { if (M.tag === tag){ if (M.state !== 'live') M.state = 'delayed'; paint('all'); } })
      .catch(() => { if (M.tag === tag){ M.state = M.at ? 'delayed' : 'offline'; if (!C || C.step !== st || !C.data().length) note('off'); paint('status'); } })
      .then(() => { if (M.tag === tag) connect(tag); });
  }
  function close(){
    remember(); M.tag = ''; clearTimeout(M.timer); clearInterval(M.poll); M.poll = 0; clearTimeout(feedT); feedT = 0; pend.clear(); M.bars.clear();
    if (M.ws){ const w = M.ws; M.ws = null; try { w.onclose = null; w.close(); } catch(e){} }
  }
  /* hidden tab / screen off: the stream is closed (no data, no battery spent); the figures stay, dated « Actualisé à … ».
     Back on screen: a fresh snapshot, then the stream again. */
  function pause(){
    if (!M.tag) return;
    clearTimeout(M.timer);
    if (M.ws){ const w = M.ws; M.ws = null; try { w.onclose = null; w.close(); } catch(e){} }
    if (M.at) M.state = 'delayed';
  }
  function resume(){
    const tag = M.tag; if (!tag || M.ws || R.current() !== 'spot') return;
    snapshot(tag).then(() => { if (M.tag === tag && M.state !== 'live'){ M.state = 'delayed'; paint('all'); } }).catch(() => {})
      .then(() => { if (M.tag === tag && !M.ws && document.visibilityState !== 'hidden') connect(tag); });
  }
  function startPoll(tag){
    if (M.poll) return;
    M.poll = setInterval(() => {
      if (M.tag !== tag || R.current() !== 'spot' || document.visibilityState === 'hidden') return;
      snapshot(tag).then(() => { if (M.tag === tag && M.state !== 'live'){ M.state = 'delayed'; paint('all'); } }).catch(() => { if (M.tag === tag && M.state !== 'live'){ M.state = 'offline'; paint('status'); } });
    }, 10000);
  }
  function connect(tag){
    if (typeof WebSocket === 'undefined'){ startPoll(tag); return; }
    const p = M.pair.toLowerCase(), url = WSU + [p + '@depth10@1000ms', p + '@aggTrade', p + '@kline_' + TFS[S.tf][0]].join('/');
    let w; try { w = new WebSocket(url); } catch(e){ startPoll(tag); return; }
    M.ws = w;
    w.onopen = () => { if (M.tag !== tag){ try { w.close(); } catch(e){} return; } if (M.retry) bars(tag).catch(() => {}); M.retry = 0; M.state = 'live'; clearInterval(M.poll); M.poll = 0; paint('status'); };        /* flux coupé puis revenu : les bougies manquées sont relues */
    w.onmessage = ev => {
      if (M.tag !== tag) return;
      let m; try { m = JSON.parse(ev.data); } catch(e){ return; }
      const s = (m && m.stream) || '', d = m && m.data; if (!d) return;
      M.at = Date.now();
      if (s.indexOf('@depth') !== -1){ M.bids = (d.bids || []).map(r => [+r[0], +r[1]]); M.asks = (d.asks || []).map(r => [+r[0], +r[1]]); feed('book'); }
      else if (d.e === 'aggTrade'){ M.trades.unshift({ p: +d.p, q: +d.q, t: +d.T, sell: !!d.m, fresh: true }); if (M.trades.length > 16) M.trades.length = 16; setLast(+d.p); trade(+d.p, +d.T); feed('trades'); feed('price'); feed('chart'); }
      else if (d.e === 'kline' && d.k){
        const k = d.k; M.bars.set(+k.t, { t: +k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v || 0 });
        setLast(+k.c); feed('chart'); feed('price');
      }
      if (M.state !== 'live'){ M.state = 'live'; paint('status'); }
    };
    w.onclose = () => {
      if (M.ws === w) M.ws = null;
      if (M.tag !== tag) return;
      M.state = M.at ? 'delayed' : 'offline'; paint('status'); startPoll(tag);
      const wait = Math.min(30000, 2000 * Math.pow(2, M.retry++));
      M.timer = setTimeout(() => { if (M.tag === tag && R.current() === 'spot' && document.visibilityState !== 'hidden') connect(tag); }, wait);
    };
    w.onerror = () => { /* onclose follows */ };
  }
  /* entre deux bougies du flux, chaque transaction fait déjà bouger la bougie en cours */
  function trade(p, at){
    const D = C ? C.data() : [], z = D[D.length - 1], st = TFS[S.tf][1]; if (!z || C.step !== st || !(p > 0) || at >= z.t + st || at < z.t) return;
    const b = M.bars.get(z.t) || z; M.bars.set(z.t, Object.assign({}, b, { c: p, h: Math.max(b.h, p), l: Math.min(b.l, p) }));
  }
  function setLast(p, quiet){
    if (!(p > 0)) return;
    if (M.last > 0 && !quiet) M.dir = p > M.last ? 1 : p < M.last ? -1 : M.dir;
    M.last = p;
  }

  /* stream updates are painted at most every FEED_MS: a busy market sends dozens of messages a second, the eye reads ~5 updates
     (every message is still applied to the data at once, so nothing is lost or late by more than FEED_MS) */
  const FEED_MS = 200, pend = new Set(); let feedT = 0, feedAt = 0;
  function feed(part){
    pend.add(part);
    if (feedT) return;
    feedT = setTimeout(() => { feedT = 0; feedAt = Date.now(); pend.forEach(p => paint(p)); pend.clear(); }, Math.max(0, feedAt + FEED_MS - Date.now()));
  }
  /* batched painting: one frame for everything that changed */
  const dirty = new Set(); let raf = 0;
  function paint(part){
    dirty.add(part);
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; const parts = new Set(dirty); dirty.clear();
      if (R.current() !== 'spot') return;
      const all = parts.has('all');
      if (all || parts.has('status')) paintStatus();
      if (all || parts.has('price')) paintPrice();
      if (all || parts.has('chart')) flush();
      if (all || parts.has('book')) paintBook();
      if (all || parts.has('trades')) paintTrades();
      if (all || parts.has('price')) paintOrderEst();
    });
  }
  function statusHtml(){
    const st = M.state;
    if (st === 'live') return '<span class="tr-dot live"></span>' + escapeHtml(t('tr.live'));
    if (st === 'delayed') return '<span class="tr-dot"></span>' + escapeHtml(tf('tr.delayed', { t: hhmm(M.at) }));
    if (st === 'offline') return '<span class="tr-dot off"></span>' + escapeHtml(M.at ? tf('tr.offline', { t: hhmm(M.at) }) : t('tr.e.price_unavailable'));
    return '<span class="tr-dot wait"></span>' + escapeHtml(t('tr.connecting'));
  }
  /* writes the HTML only when it changed (no needless layout) */
  function setHtml(el, h){ if (el && el.__h !== h){ el.innerHTML = h; el.__h = h; } }
  /* restarts a flash without forcing a layout: two identical animations, used in turn */
  function flash(el){ if (reduced()) return; const f = el.classList.contains('flash') ? 'flash2' : 'flash'; el.classList.remove('flash', 'flash2'); el.classList.add(f); }
  function paintStatus(){ setHtml(document.getElementById('tr-status'), statusHtml()); }
  function paintPrice(){
    const el = document.getElementById('tr-px'); if (!el) return;
    const mk = OMXMarket.get(S.base), txt = fmtP(M.last > 0 ? M.last : mk && mk.price), fp = document.getElementById('tr-fpx');
    if (fp && fp.textContent !== txt){ fp.textContent = txt; fp.classList.toggle('up', M.dir > 0); fp.classList.toggle('down', M.dir < 0); }
    if (el.textContent !== txt){
      el.textContent = txt;
      el.classList.toggle('up', M.dir > 0); el.classList.toggle('down', M.dir < 0);
      flash(el);
    }
    const k = OMXMarket.get(S.base), u = document.getElementById('tr-pxu');
    if (u){ const v = M.last > 0 ? '≈ ' + omxUsd(M.last) : ''; if (u.textContent !== v) u.textContent = v; }
    const c = document.getElementById('tr-chg');
    if (c && k && k.pct != null){ const v = omxPct(k.pct); if (c.textContent !== v){ c.textContent = v; c.classList.toggle('up', k.pct >= 0); c.classList.toggle('down', k.pct < 0); } }
    const st = document.getElementById('tr-stats');
    if (st && k) setHtml(st, stat(t('tr.h24'), fmtP(k.high)) + stat(t('tr.l24'), fmtP(k.low)) + stat(t('tr.v24'), k.qvol ? compact(k.qvol) : '—'));
  }
  const stat = (a, b) => '<div><small>' + escapeHtml(a) + '</small><b class="ltr">' + escapeHtml(b) + '</b></div>';
  function compact(n){ n = Number(n); if (!isFinite(n)) return '—'; const u = [[1e9, LANG === 'fr' ? ' Md' : LANG === 'ar' ? ' مليار' : 'B'], [1e6, LANG === 'fr' ? ' M' : LANG === 'ar' ? ' مليون' : 'M'], [1e3, LANG === 'fr' ? ' k' : LANG === 'ar' ? ' ألف' : 'K']]; for (const [v, s] of u) if (n >= v) return (n / v).toFixed(2) + s; return n.toFixed(2); }

  /* ---------- graphique : ProChart + lecture de la bougie visée (sinon la dernière) ---------- */
  function flush(){
    if (!C) return;
    const st = TFS[S.tf][1], D = C.data(), L = D[D.length - 1];
    if (M.bars.size){
      const l = [...M.bars.values()].sort((a, b) => a.t - b.t);
      if (L && C.step === st && l[0].t <= L.t + st * 1.5){ l.forEach(k => C.tick(k)); M.bars.clear(); }
      else if (Date.now() - healed > 8000){                                           /* rien encore, ou un trou depuis la dernière bougie : on relit la série */
        healed = Date.now(); const tag = M.tag; bars(tag).then(() => { if (M.tag === tag){ M.bars.clear(); note(''); paint('chart'); } }).catch(() => {});
      }
    }
    if (C.view().hover == null) read();
  }
  function read(k, i){
    const box = document.getElementById('tr-ohlc'); if (!box || !C) return;
    const D = C.data(), put = MarketChart.put, f = n => box.querySelector('[data-r="' + n + '"]');
    if (!k){ i = D.length - 1; k = D[i]; }
    const e = read.box === box ? read.el : (read.box = box, read.el = { t: f('t'), p: f('p'), v: f('v'), o: f('o'), h: f('h'), l: f('l'), c: f('c'), ma: MAS.map(n => document.querySelector('#tr-card [data-tr-ma="' + n + '"] b')) });
    if (!k){ Object.keys(e).forEach(n => { if (n !== 'ma') put(e[n], n === 't' ? '' : '—'); }); return; }
    const r = k.o > 0 ? (k.c / k.o - 1) * 100 : 0, m = C.maAt(i);
    put(e.t, MarketChart.when(k.t, TFS[S.tf][1])); put(e.p, omxPct(r)); e.p.classList.toggle('up', r >= 0); e.p.classList.toggle('down', r < 0); put(e.v, compact(k.v));
    put(e.o, fmtP(k.o)); put(e.h, fmtP(k.h)); put(e.l, fmtP(k.l)); put(e.c, fmtP(k.c));
    let j = 0; e.ma.forEach((x, n) => { const v = S.ma[n] ? m[j++] : null; put(x, v != null ? fmtP(v) : '—'); });
    const cv = document.getElementById('tr-cv'); if (cv && C.view().hover != null){ cv.setAttribute('aria-valuemax', D.length - 1); cv.setAttribute('aria-valuenow', i); cv.setAttribute('aria-valuetext', MarketChart.when(k.t, TFS[S.tf][1]) + ' · ' + ['o', 'h', 'l', 'c'].map(n => t('tr.' + n) + ' ' + fmtP(k[n])).join(' · ')); }
  }
  function averages(){ const on = MAS.map((_, i) => i).filter(i => S.ma[i]); if (C) C.ma(on.map(i => MAS[i]), on); }
  /* message posé sur le graphique : chargement, attente d'une autre durée, indisponible */
  function note(k){
    const n = document.getElementById('tr-note'), cv = document.getElementById('tr-cv'); if (!n || !cv) return;
    cv.classList.toggle('wait', k === 'wait' || k === 'off'); n.className = 'mc-msg' + (k === 'load' || k === 'off' ? ' on' : '');
    setHtml(n, k === 'load' ? '<i class="mc-spin" aria-hidden="true"></i>' : k === 'off' ? '<span>' + escapeHtml(t('omx.noChart')) + '</span><button type="button" class="omx-retry" data-mc="retry">' + escapeHtml(t('omx.retry')) + '</button>' : '');
  }

  function paintBook(){
    const el = document.getElementById('tr-book'); if (!el) return;
    const asks = M.asks.slice(0, 7).reverse(), bids = M.bids.slice(0, 7);
    if (!asks.length && !bids.length){ el.innerHTML = '<p class="tr-empty">—</p>'; return; }
    const mx = Math.max.apply(null, asks.concat(bids).map(r => r[1]).concat([1e-12])), prev = M.prevBook, next = {};
    const row = (r, side) => { const k = side + r[0]; next[k] = r[1]; const ch = prev[k] != null && prev[k] !== r[1] && !reduced();
      return '<div class="tb-row ' + side + (ch ? ' chg' : '') + '"><i style="transform:scaleX(' + Math.min(1, r[1] / mx).toFixed(3) + ')"></i><span class="ltr">' + fmtP(r[0]) + '</span><span class="ltr">' + fmtQ(r[1]) + '</span></div>'; };
    el.innerHTML = '<div class="tb-h"><span>' + escapeHtml(t('tr.price')) + '</span><span>' + escapeHtml(t('tr.qty')) + '</span></div>' +
      asks.map(r => row(r, 'ask')).join('') + '<div class="tb-mid ltr' + (M.dir > 0 ? ' up' : M.dir < 0 ? ' down' : '') + '">' + fmtP(M.last) + '</div>' + bids.map(r => row(r, 'bid')).join('');
    M.prevBook = next;
  }
  function paintTrades(){
    const el = document.getElementById('tr-trades'); if (!el) return;
    if (!M.trades.length){ el.innerHTML = '<p class="tr-empty">—</p>'; return; }
    el.innerHTML = '<div class="tt-h"><span>' + escapeHtml(t('tr.price')) + '</span><span>' + escapeHtml(t('tr.qty')) + '</span><span>' + escapeHtml(t('tr.time')) + '</span></div>' +
      M.trades.slice(0, 12).map(x => '<div class="tt-row' + (x.fresh && !reduced() ? ' fresh' : '') + '"><span class="ltr ' + (x.sell ? 'down' : 'up') + '">' + fmtP(x.p) + '</span><span class="ltr">' + fmtQ(x.q) + '</span><span class="ltr">' + escapeHtml(hhmm(x.t)) + '</span></div>').join('');
    M.trades.forEach(x => { x.fresh = false; });
  }

  /* ---------- Spot: order panel (market order = a swap against USDT) ---------- */
  function spotLegs(){
    return S.side === 'BUY' ? { fa: 'USDT', fn: fromNet('USDT'), ta: S.base, tn: toNet(S.base) } : { fa: S.base, fn: fromNet(S.base), ta: 'USDT', tn: toNet('USDT') };
  }
  function paintOrder(){
    const p = document.querySelector('#tr-spot .tr-order'), q = s => p.querySelector(s); if (!p) return;
    const buy = S.side === 'BUY', L = spotLegs(), go = q('#tr-go'), a = q('#tr-amt');
    p.querySelectorAll('[data-tr-side]').forEach(b => { const v = b.getAttribute('data-tr-side'), on = v === S.side; b.classList.toggle('on', on); b.classList.toggle(v.toLowerCase(), on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    q('.tr-lbl').textContent = t(buy ? 'tr.spend' : 'tr.sellQ'); a.value = S.amt; q('.tr-field > span').textContent = L.fa; q('.tr-av').textContent = tf('tr.avail', { v: omxQty(avail(L.fa, L.fn), L.fa) });
    go.classList.toggle('tr-buy', buy); go.classList.toggle('tr-sell', !buy); go.textContent = tf(buy ? 'tr.buyX' : 'tr.sellX', { a: S.base }); paintOrderEst();
  }
  function paintOrderEst(){
    const el = document.getElementById('tr-est'); if (!el) return;
    const a = num(S.amt), p = px(S.base);
    el.textContent = a > 0 && p ? tf('tr.est', { v: S.side === 'BUY' ? omxQty(a / p, S.base) : omxQty(a * p, 'USDT') }) : '';
  }
  /* 20.1.1.67 — carte du graphique : durée d'une bougie, lecture, dessin, moyennes mobiles, outils (la même carte passe en plein écran) */
  const GL = { candle: '<path d="M7 3v4M7 15v6M17 3v3M17 14v7"/><rect x="4.5" y="7" width="5" height="8" rx="1"/><rect x="14.5" y="6" width="5" height="8" rx="1"/>', line: '<path d="M3 16.5 8.5 10l4.5 4L21 6"/>', out: '<path d="M5 12h14"/>', in: '<path d="M12 5v14M5 12h14"/>',
    big: '<path d="M14.5 4.5h5v5M19.5 4.5l-6 6M9.5 19.5h-5v-5M4.5 19.5l6-6"/>', small: '<path d="M6 6l12 12M18 6 6 18"/>', now: '<path d="M5 7l5 5-5 5M11 7l5 5-5 5M19.500 6.500v11"/>' };
  const gl = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + GL[k] + '</svg>';
  function chartCard(b){
    const L = k => escapeHtml(t(k)), val = n => '<div><dt>' + L('tr.' + n) + '</dt><dd class="ltr" data-r="' + n + '">—</dd></div>', on = v => '" aria-pressed="' + (v ? 'true' : 'false') + '"';
    const tool = (a, k) => '<button type="button" data-mc="' + a + '" aria-label="' + L(k) + '">' + gl(a) + '</button>', vw = (v, k) => '<button type="button" data-tr-view="' + v + on(S.view === v) + ' aria-label="' + L(k) + '">' + gl(v) + '</button>';
    return '<section class="omx-card tr-chart" id="tr-card" aria-label="' + escapeHtml(b) + '/USDT">' +
      '<div class="mc-top">' + omxLogo(b, 28) + '<b class="ltr">' + escapeHtml(b) + '/USDT</b><span id="tr-fpx" class="ltr"></span>' + tool('small', 'tr.small') + '</div>' +
      '<div class="chips tr-tfs" role="group" aria-label="' + L('tr.tfL') + '">' + Object.keys(TFS).map(x => '<button type="button" class="chip" data-tr-tf="' + x + on(S.tf === x) + '>' + escapeHtml(periodLabel(x)) + '</button>').join('') + '</div>' +
      '<div class="mc-ohlc" id="tr-ohlc"><p><span data-r="t"></span><em class="ltr" data-r="p"></em><small>' + L('tr.vol') + ' <b class="ltr" data-r="v">—</b></small></p><dl>' + ['o', 'h', 'l', 'c'].map(val).join('') + '</dl></div>' +
      '<div class="mc-cv ltr" dir="ltr"><canvas id="tr-cv" role="slider" tabindex="0" aria-label="' + escapeHtml(b) + '/USDT" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"></canvas>' + tool('now', 'tr.now').replace('<button', '<button class="mc-now" tabindex="-1"') + '<div id="tr-note" class="mc-msg"></div></div>' +
      '<div class="mc-mas" role="group">' + MAS.map((n, i) => '<button type="button" data-tr-ma="' + n + on(S.ma[i]) + ' aria-label="' + escapeHtml(tf('tr.ma', { n }) + ' · ' + tf('tr.maL', { n })) + '"><i aria-hidden="true"></i><span>' + escapeHtml(tf('tr.ma', { n })) + '</span><b class="ltr">—</b></button>').join('') + '</div>' +
      '<div class="mc-tools"><div class="tr-vw" role="group" aria-label="' + L('tr.type') + '">' + vw('candle', 'tr.candles') + vw('line', 'tr.line') + '</div><i></i>' + tool('out', 'tr.zout') + tool('in', 'tr.zin') + tool('big', 'tr.big') + '</div></section>';
  }
  function renderSpot(){
    const b = S.base, k = OMXMarket.get(b), L = spotLegs(), av = avail(L.fa, L.fn), buy = S.side === 'BUY';
    return top(t('tr.spot'), false) + '<div class="screen-body omx-page tr-page" id="tr-spot">' +
      '<section class="tr-pairbar"><button class="tr-pairbtn w-press" data-tr="pair" aria-haspopup="dialog">' + omxLogo(b, 30) + '<b class="ltr">' + escapeHtml(b) + '/USDT</b>' + icon('chevron-down', 18) + '</button>' +
        '<span class="tr-status" id="tr-status" aria-live="polite">' + statusHtml() + '</span></section>' +
      '<section class="tr-head"><div><b id="tr-px" class="tr-px ltr">' + fmtP(M.last || (k && k.price)) + '</b><small id="tr-pxu" class="ltr"></small></div>' +
        '<span id="tr-chg" class="tr-chg ltr' + (k && k.pct != null ? (k.pct >= 0 ? ' up' : ' down') : '') + '">' + (k ? omxPct(k.pct) : '—') + '</span></section>' +
      '<section class="omx-card tr-stats" id="tr-stats">' + (k ? stat(t('tr.h24'), fmtP(k.high)) + stat(t('tr.l24'), fmtP(k.low)) + stat(t('tr.v24'), k.qvol ? compact(k.qvol) : '—') : '') + '</section>' +
      chartCard(b) +
      '<div class="tr-two">' +
        '<section class="omx-card tr-order"><div class="tr-side" role="group"><button data-tr-side="BUY" class="' + (buy ? 'on buy' : '') + '" aria-pressed="' + buy + '">' + escapeHtml(t('tr.buy')) + '</button>' +
          '<button data-tr-side="SELL" class="' + (!buy ? 'on sell' : '') + '" aria-pressed="' + !buy + '">' + escapeHtml(t('tr.sell')) + '</button></div>' +
          '<p class="tr-kind">' + escapeHtml(t('tr.market')) + '</p>' +
          '<label class="tr-lbl" for="tr-amt">' + escapeHtml(t(buy ? 'tr.spend' : 'tr.sellQ')) + '</label>' +
          '<div class="tr-field"><input id="tr-amt" class="ltr" inputmode="decimal" autocomplete="off" placeholder="0" value="' + escapeHtml(S.amt) + '"><span>' + escapeHtml(L.fa) + '</span></div>' +
          '<div class="tr-pcts">' + [25, 50, 75, 100].map(p => '<button data-tr-pct="' + p + '">' + p + '%</button>').join('') + '</div>' +
          '<small class="tr-av ltr">' + escapeHtml(tf('tr.avail', { v: omxQty(av, L.fa) })) + '</small><small class="tr-est ltr" id="tr-est"></small>' +
          '<button class="btn ' + (buy ? 'tr-buy' : 'tr-sell') + ' btn-block" id="tr-go">' + escapeHtml(tf(buy ? 'tr.buyX' : 'tr.sellX', { a: b })) + '</button>' +
          '<p class="tr-note">' + escapeHtml(t('tr.marketInfo')) + '</p></section>' +
        '<section class="omx-card tr-bookc"><h3>' + escapeHtml(t('tr.book')) + '</h3><div id="tr-book" class="tr-book"></div></section>' +
      '</div>' +
      '<section class="omx-card tr-tradesc"><h3>' + escapeHtml(t('tr.trades')) + '</h3><div id="tr-trades" class="tr-trades"></div></section>' +
      '<p class="omx-info">' + icon('info', 18) + '<span>' + escapeHtml(t('tr.risk') + ' ' + t('tr.data')) + '</span></p></div>';
  }

  /* ---------- Swap ---------- */
  function swapRate(){ const a = px(S.sw.from), b = px(S.sw.to); return a && b ? a / b : null; }
  function renderSwap(){
    /* 19.1.0 — DYT board, screen 05, pixel for pixel (css/dyt-mq.css): « You pay » / « You receive », the flip button over the seam, the 30-second
       ring, Rate · Fees · Minimum, « Review swap » at the bottom. The flow behind it is unchanged (server price for 30 s at review, PIN, « In progress »
       until the administrator confirms). Coins: official logos (owner's only exception). */
    const s = S.sw, fn = fromNet(s.from), av = avail(s.from, fn), r = swapRate(), a = num(s.amt), I = '!important';
    const out = a > 0 && r ? cut8(a * r) : null;
    const tok = (which, sym) => '<button type="button" class="mq-token" data-tr="pick-' + which + '" aria-haspopup="dialog">' + mqCoin(sym, 26) + escapeHtml(sym) + mqI('chev', '', 'width:16px' + I + ';height:16px' + I) + '</button>';
    return '<div class="mq mq-nobar"><div class="mq-body screen-body" id="tr-swap">' +
      '<div class="mq-topnav"><button type="button" class="mq-iconbtn" data-action="back" aria-label="' + escapeHtml(t('ui.back')) + '">' + mqI('back', 'flip') + '</button>' +
        '<b style="font-size:17px' + I + '">' + escapeHtml(mqT('swap')) + '</b><span style="width:40px' + I + '"></span></div>' +
      '<div class="mq-card mq-swapbox" style="margin-top:14px' + I + '">' +
        '<div class="mq-top"><label for="sw-amt">' + escapeHtml(mqT('pay')) + '</label><span><span>' + escapeHtml(mqT('avail')) + '</span> <span class="mq-num">' + escapeHtml(mqQty(av, s.from)) + '</span></span></div>' +
        '<div class="mq-mid"><input id="sw-amt" class="mq-big mq-num" inputmode="decimal" autocomplete="off" placeholder="0.00" value="' + escapeHtml(s.amt) + '" lang="en">' + tok('from', s.from) + '</div>' +
        '<div class="mq-top" style="margin-top:4px' + I + '"><span class="mq-num" id="sw-usd">' + escapeHtml(swUsd() || '≈ $0.00') + '</span><span class="mq-link" role="button" tabindex="0" data-tr="max">' + escapeHtml(mqT('max')) + '</span></div></div>' +
      '<div class="mq-swapmid"><span role="button" tabindex="0" data-tr="flip" aria-label="' + escapeHtml(t('tr.flip')) + '">' + mqI('swap') + '</span></div>' +
      '<div class="mq-card mq-swapbox">' +
        '<div class="mq-top"><span>' + escapeHtml(mqT('receive')) + '</span></div>' +
        '<div class="mq-mid"><span class="mq-big mq-num" id="sw-out" style="color:var(--accent)' + I + '">' + (out != null ? escapeHtml(fmtQ(out)) : '0.00') + '</span>' + tok('to', s.to) + '</div></div>' +
      '<div class="mq-timer"><span class="mq-ring" id="sw-ring"><svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="rgba(143,170,255,.22)" stroke-width="3"/>' +
        '<circle cx="18" cy="18" r="15" fill="none" stroke="#8FAAFF" stroke-width="3" stroke-linecap="round" stroke-dasharray="94.2" stroke-dashoffset="0" transform="rotate(-90 18 18)"/></svg><b>30</b></span>' +
        '<span>' + escapeHtml(mqT('fixed')) + '</span></div>' +
      '<div class="mq-card mq-quote"><div><span>' + escapeHtml(mqT('rate')) + '</span><span class="mq-num" id="sw-rate-q">' + (r ? escapeHtml(rateTxt(s.from, s.to, r, false)) : '—') + '</span></div>' +
        '<div><span>' + escapeHtml(mqT('fees')) + '</span><span class="mq-num up">0.00 ' + escapeHtml(s.from) + '</span></div>' +
        '<div><span>' + escapeHtml(mqT('min')) + '</span><span class="mq-num">1 USD</span></div></div>' +
      '<span class="mq-sp"></span>' +
      '<button type="button" class="mq-btn mq-btn-primary mq-btn-block" id="sw-go" style="margin-bottom:12px' + I + '">' + escapeHtml(mqT('review')) + '</button>' + omrBtn() + (typeof AdminConvert !== 'undefined' ? AdminConvert.html() : '') +   /* 20.1.1.42 : sens inverse du bouton ci-dessus, tous les USDT vers le compte OMR */
    '</div></div>';
  }
  /* 20.9.12 — administrateur : le crédit OMR du compte principal en USDT (admin_omr_to_usdt, parité 1 OMR = 2,6008 USD, confirmé tout de suite) */
  const omrAvail = () => { const a = (Runtime.accounts || []).find(x => String(x.currency).toUpperCase() === 'OMR'); return a ? Math.floor((Number(a.availableBalance != null ? a.availableBalance : a.available_balance) || 0) * 1000) / 1000 : 0; };
  const omrBtn = () => { const o = omrAvail(); return Runtime.ctx && Runtime.ctx.role === 'admin' && o > 0 ? '<button type="button" class="mq-btn mq-btn-block" id="sw-omr" data-o="' + o + '" style="margin-bottom:12px !important">' + escapeHtml(tf('tr.omr', { o: nf(3, 3).format(o) })) + '</button>' : ''; };
  /* 18.1.0 maquette : « ≈ $250.00 » sous le montant payé (valeur en dollars au prix du marché) */
  function swUsd(){ const a = num(S.sw.amt), k = OMXMarket.get(S.sw.from); return a > 0 && k && k.price > 0 ? '≈ ' + omxUsd(a * k.price, { dp: 2 }) : ''; }
  function liveDot(){ const st = OMXMarket.status(); return st.state === 'live' ? '<span class="tr-dot live"></span>' + escapeHtml(t('tr.live')) : st.lastSync ? '<span class="tr-dot"></span>' + escapeHtml(tf('tr.delayed', { t: hhmm(st.lastSync) })) : '<span class="tr-dot wait"></span>' + escapeHtml(t('tr.connecting')); }
  function paintSwapLive(){
    if (R.current() !== 'exchange') return;
    const s = S.sw, r = swapRate(), a = num(s.amt), o = document.getElementById('sw-out'), rt = document.getElementById('sw-rate'), lv = document.getElementById('sw-live');
    if (o){ const v = a > 0 && r ? fmtQ(cut8(a * r)) : (o.closest('.mq') ? '0.00' : '—'); if (o.textContent !== v){ o.textContent = v; flash(o); } }
    if (rt) rt.textContent = r ? t('tr.rateL') + ' ' + rateTxt(s.from, s.to, r, true) : '—';
    const rq = document.getElementById('sw-rate-q'); if (rq) rq.textContent = r ? rateTxt(s.from, s.to, r, false) : '—';
    const us = document.getElementById('sw-usd'); if (us) us.textContent = swUsd() || '≈ $0.00';
    if (lv) lv.innerHTML = liveDot();
  }

  /* ---------- pickers ---------- */
  function pickAsset(title, list, onPick){
    const close = R.overlay.open('<div class="omx-sheet tr-sheet"><h2>' + escapeHtml(title) + '</h2><div class="omx-nets">' + list.map(x => {
      const k = OMXMarket.get(x.sym);
      return '<button type="button" class="omx-net pick" data-sym="' + x.sym + '">' + omxLogo(x.sym, 34) + '<span class="omx-nt"><b>' + escapeHtml(x.label || x.sym) + '</b><small class="ltr">' + escapeHtml(x.sub || '') + '</small></span>' +
        (k && x.showPx !== false ? '<span class="tr-pk ltr"><b>' + escapeHtml(fmtP(x.sym === 'USDT' ? 1 : k.price)) + '</b><small class="' + (k.pct >= 0 ? 'up' : 'down') + '">' + escapeHtml(omxPct(k.pct)) + '</small></span>' : '') + '</button>'; }).join('') + '</div></div>');
    setTimeout(() => { document.querySelectorAll('.tr-sheet [data-sym]').forEach(b => { b.onclick = () => { close(); onPick(b.getAttribute('data-sym')); }; }); }, 40);
  }
  const nameOf = s => (omxAsset(s) || { name: s }).name;
  function pickPair(){ pickAsset(t('tr.pick'), PAIRS.map(s => ({ sym: s, label: s + '/USDT', sub: nameOf(s) })), s => { S.base = s; S.amt = ''; R.go('spot', { force: true }); }); }
  function pickSwap(which){
    const s = S.sw, other = which === 'from' ? s.to : s.from;
    const list = SUP.filter(x => x !== other).map(x => { const n = which === 'from' ? fromNet(x) : toNet(x); return { sym: x, label: x, sub: which === 'from' ? tf('tr.avail', { v: omxQty(avail(x, n), x) }) : nameOf(x) }; });
    pickAsset(t('tr.pickA'), list, x => { if (which === 'from') s.from = x; else s.to = x; if (s.from === s.to) s.to = s.from === 'USDT' ? 'BTC' : 'USDT'; R.go('exchange', { force: true }); });
  }

  /* ---------- quote → review → execute ---------- */
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  function errCode(e){
    const m = String((e && (e.code === 'PGRST202' ? 'server_off' : e.message)) || e || '');
    if (/could not find the function|PGRST202|function .* does not exist/i.test(m)) return 'server_off';
    const k = (m.match(/[a-z]+(?:_[a-z]+)+/) || [m])[0];
    return TR.en['tr.e.' + k] ? k : 'unknown';
  }
  async function getQuote(p){
    if (navigator.onLine === false) throw 'offline';
    let res; try { res = await sb.functions.invoke('crypto-swap', { body: p }); } catch(e){ throw isNetErr(e) ? 'price_unavailable' : 'unknown'; }
    const { data, error } = res || {};
    if (error){
      let code = '';
      try { const ctx = error.context; if (ctx && ctx.status === 404) code = 'server_off'; else if (ctx && typeof ctx.json === 'function'){ const j = await ctx.json(); code = j && j.error; } } catch(x){}
      if (!code && /not.?found|404/i.test(String(error.message || ''))) code = 'server_off';
      throw code || (isNetErr(error) ? 'price_unavailable' : 'unknown');
    }
    if (!data || data.ok === false || !data.quote) throw (data && data.error) || 'unknown';
    const q = data.quote;
    return { id: q.id, fa: q.from_asset, fn: q.from_network, ta: q.to_asset, tn: q.to_network, fAmt: Number(q.from_amount), tAmt: Number(q.to_amount), price: Number(q.price),
      src: q.source, side: q.side || null, usd: q.usd_value != null ? Number(q.usd_value) : null, exp: Date.parse(q.expires_at) || (Date.now() + TTL * 1000), idem: uuid() };
  }
  async function ask(btn, p, back){
    if (btn.__busy) return; btn.__busy = true; UIKit.loading(btn, true);
    try { S.quote = await getQuote(p); S.back = back; R.go('trade-review'); }
    catch(c){ const k = TR.en['tr.e.' + c] ? c : 'unknown'; toast(t('tr.e.' + k), 'error'); try { UIKit.haptic('error'); } catch(x){} }
    finally { btn.__busy = false; UIKit.loading(btn, false); }
  }
  function validAmount(a, sym, net){
    if (!(a > 0)) return 'invalid_amount';
    if (a > avail(sym, net) + 1e-12) return 'insufficient_balance';
    return '';
  }
  function renderReview(){
    const q = S.quote; if (!q){ setTimeout(() => R.go('exchange', { replace: true }), 0); return ''; }
    const left = Math.max(0, Math.ceil((q.exp - Date.now()) / 1000)), exp = left <= 0;
    const line = (a, b) => '<div><dt>' + escapeHtml(a) + '</dt><dd class="ltr" dir="auto">' + b + '</dd></div>';
    return top(t('tr.review')) + '<div class="screen-body omx-page tr-page"><section class="omx-card tr-rv">' +
        '<div class="tr-rv-leg"><small>' + escapeHtml(t('tr.pay')) + '</small><b class="ltr">' + omxLogo(q.fa, 30) + escapeHtml(omxQty(q.fAmt, q.fa)) + '</b></div>' +
        '<div class="tr-rv-arrow" aria-hidden="true">' + icon('arrow-down', 20) + '</div>' +
        '<div class="tr-rv-leg"><small>' + escapeHtml(t('tr.get')) + '</small><b class="ltr">' + omxLogo(q.ta, 30) + escapeHtml(omxQty(q.tAmt, q.ta)) + '</b></div>' +
        '<dl class="wd-sum">' + line(t('tr.priceL'), escapeHtml(rateTxt(q.fa, q.ta, q.price))) + line(t('tr.fee'), escapeHtml('0 ' + q.fa)) +
          line(t('wd.network'), escapeHtml((OMX_NETWORKS[q.fn] || { name: q.fn }).name + ' → ' + (OMX_NETWORKS[q.tn] || { name: q.tn }).name)) + line(t('tr.src'), escapeHtml(srcTxt(q.src))) + '</dl>' +
        '<div class="tr-ttl' + (exp ? ' exp' : '') + '" id="tr-ttl" role="timer"><svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><circle cx="18" cy="18" r="15" class="bg"/><circle cx="18" cy="18" r="15" class="fg" pathLength="100" style="stroke-dashoffset:' + (100 - left / TTL * 100).toFixed(1) + '"/></svg>' +
          '<span>' + escapeHtml(exp ? t('tr.expired') : tf('tr.valid', { s: left })) + '</span></div></section>' +
      '<p class="omx-info">' + icon('shield', 18) + '<span>' + escapeHtml(t('tr.rule')) + '</span></p>' +
      (exp ? '<button class="btn btn-secondary btn-block" id="tr-requote">' + icon('refresh', 18) + '<span>' + escapeHtml(t('tr.refresh')) + '</span></button>'
           : '<button class="btn btn-primary btn-block" id="tr-confirm">' + icon('lock', 18) + '<span>' + escapeHtml(t('tr.confirm')) + '</span></button>') + '</div>';
  }
  async function execute(btn){
    const q = S.quote; if (!q || q.busy) return;
    if (Date.now() >= q.exp){ R.go('trade-review', { force: true }); return; }
    if (navigator.onLine === false){ toast(t('tr.e.offline'), 'error'); return; }
    q.busy = true; UIKit.loading(btn, true);
    const pin = await PinEngine.authorize({ usd: q.usd });            /* 16.4.0 — code only above 500 USD (value fixed by the server's quote) */
    if (!pin.ok){ q.busy = false; UIKit.loading(btn, false); if (pin.error) toast(t(pin.error), 'error'); return; }
    if (Date.now() >= q.exp){ q.busy = false; UIKit.loading(btn, false); toast(t('tr.e.quote_expired'), 'error'); R.go('trade-review', { force: true }); return; }
    S.done = { submitting: true, q }; R.go('trade-done', { reset: true });
    let res; try { res = await sb.rpc('swap_execute', { p_quote: q.id, p_idempotency_key: q.idem, p_pin_grant: pin.grant }); } catch(e){ res = { error: e }; }
    q.busy = false;
    if (res.error || !res.data || res.data.ok === false){
      const e = res.error || (res.data && res.data.error) || 'unknown';
      S.done = { q, error: isNetErr(e) ? t('tr.e.uncertain') : t('tr.e.' + errCode(e)), uncertain: isNetErr(e) };
    } else {
      S.done = { q, id: res.data.transaction_id, reference: res.data.reference, status: String(res.data.status || 'PENDING').toUpperCase() };
      S.quote = null; S.amt = ''; S.sw.amt = '';
      try { await AuthEngine.hydrateRuntime(); } catch(e){}
    }
    if (R.current() === 'trade-done') R.go('trade-done', { force: true });
  }
  /* the REAL status of the operation, read from the account's transactions; a normal user sees only « En cours » until it is decided */
  function liveStatus(){
    const d = S.done; if (!d || !d.id) return d && d.status;
    const tx = (Runtime.transactions || []).find(x => x.id === d.id); if (!tx) return d.status;
    const s = String(tx.status || '').toUpperCase();
    return s === 'SUCCESS' || s === 'CONFIRMED' ? 'CONFIRMED' : s === 'REJECTED' || s === 'REFUNDED' ? 'REJECTED' : 'PENDING';
  }
  function renderDone(){
    const d = S.done; if (!d){ setTimeout(() => R.go('exchange', { replace: true }), 0); return ''; }
    const q = d.q || {}, st = d.submitting ? 'SUBMIT' : d.error ? 'FAILED' : liveStatus(), fail = st === 'REJECTED' || st === 'FAILED';
    const k = { SUBMIT: 'prep', PENDING: 'wait', CONFIRMED: 'done', REJECTED: 'fail', FAILED: 'fail' }[st] || 'wait';
    const g = { prep: '<circle class="a-ring" cx="40" cy="40" r="30"/>', wait: '<circle class="a-face" cx="40" cy="40" r="30"/><path class="a-hand" d="M40 40V22"/><path class="a-hand2" d="M40 40h12"/>',
      done: '<circle class="a-face ok" cx="40" cy="40" r="30"/><path class="a-check" pathLength="1" d="M27 41l9 9 18-20"/>', fail: '<circle class="a-face ko" cx="40" cy="40" r="30"/><path class="a-x" pathLength="1" d="M29 29l22 22M51 29L29 51"/>' }[k];
    const at = { SUBMIT: 0, PENDING: 1, CONFIRMED: 3 }[st];
    const steps = ['tr.st.rec', 'tr.st.wait', 'tr.st.done'].map((s, i) => {
      let c = 'todo'; if (fail) c = i === 0 && st === 'REJECTED' ? 'ok' : i === (st === 'REJECTED' ? 1 : 0) ? 'ko' : 'todo'; else if (at != null) c = i < at ? 'ok' : i === at ? 'now' : 'todo';
      return '<li class="wd-step ' + c + '"' + (c === 'now' ? ' aria-current="step"' : '') + '><i aria-hidden="true"></i><span>' + escapeHtml(t(s)) + '</span></li>'; }).join('');
    const legs = q.fa ? escapeHtml(omxQty(q.fAmt, q.fa)) + ' → ' + escapeHtml(omxQty(q.tAmt, q.ta)) : '';
    return top(t('tr.swap'), false) + '<div class="screen-body omx-page wd-track"><section class="omx-card wd-hero s-' + (st === 'CONFIRMED' ? 'success' : fail ? 'failed' : 'pending') + '" aria-live="polite">' +
        '<div class="wd-anim k-' + k + '" aria-hidden="true"><svg viewBox="0 0 80 80" width="96" height="96">' + g + '</svg></div><div class="wd-hamt ltr">' + legs + '</div><b>' + escapeHtml(t('tr.s.' + st)) + '</b>' +
        (d.error ? '<p class="wd-msg">' + escapeHtml(d.error) + '</p>' : '') + '</section>' +
      (d.uncertain ? '' : '<ol class="wd-steps si-steps">' + steps + '</ol>') +
      (d.reference ? '<section class="omx-card"><dl class="wd-sum"><div><dt>' + escapeHtml(t('wd.ref')) + '</dt><dd class="ltr">' + escapeHtml(d.reference) + '</dd></div></dl></section>' : '') +
      '<div class="omx-btns">' + (d.error && !d.uncertain ? '<button class="btn btn-secondary" data-tr="again">' + escapeHtml(t('tr.again')) + '</button>' : '') +
        '<button class="btn btn-primary" data-tr="done">' + escapeHtml(t('tr.home')) + '</button></div></div>';
  }

  /* ---------- wiring ---------- */
  /* commandes de la carte du graphique : posées sur la carte elle-même, qui les garde en plein écran */
  function onCard(e){
    const card = e.currentTarget, q = s => e.target.closest(s), pick = (s, b) => card.querySelectorAll(s).forEach(c => c.setAttribute('aria-pressed', c === b ? 'true' : 'false')); if (!C) return;
    const vb = q('[data-tr-view]'); if (vb){ S.view = vb.getAttribute('data-tr-view'); pick('[data-tr-view]', vb); C.type(S.view); keep(); return; }
    const tb = q('[data-tr-tf]'); if (tb){ const v = tb.getAttribute('data-tr-tf'); if (v !== S.tf){ remember(); S.tf = v; pick('[data-tr-tf]', tb); keep(); open(true); } return; }
    const mb = q('[data-tr-ma]'); if (mb){ const i = MAS.indexOf(Number(mb.getAttribute('data-tr-ma'))); S.ma[i] = !S.ma[i]; mb.setAttribute('aria-pressed', S.ma[i] ? 'true' : 'false'); keep(); averages(); read(); return; }
    const b = q('[data-mc]'), a = b && b.getAttribute('data-mc');
    if (a === 'in') C.zoom(1.4); else if (a === 'out') C.zoom(1 / 1.4); else if (a === 'now') C.toEnd(); else if (a === 'retry') open(true);
    else if (a === 'big' && !shut) shut = MarketChart.expand(card, () => { shut = null; const g = card.querySelector('[data-mc="big"]'); if (g && g.isConnected) g.focus({ preventScroll: true }); });
    else if (a === 'small' && shut) shut();
  }
  let ttlT = 0, pollT = 0;
  function bind(info){
    const id = info.id, el = info.el;
    if (id !== 'spot') close();
    clearInterval(ttlT);
    if (['spot', 'exchange', 'trade-review', 'trade-done'].indexOf(id) === -1) return;
    OMXMarket.start();
    if (id === 'spot'){
      const cv = el.querySelector('#tr-cv'), card = el.querySelector('#tr-card'), a = el.querySelector('#tr-amt');
      if (C){ C.destroy(); C = null; }
      if (cv){
        const now = card.querySelector('.mc-now');
        C = MarketChart.make(cv, { type: S.view, vol: true, more: older, fmt: (v, d) => d == null ? fmtP(v) : nf(d, d).format(v), onHover: read, onEdge: e => now.classList.toggle('on', !e) });
        averages(); card.addEventListener('click', onCard);
      }
      open();
      if (a) a.oninput = () => { S.amt = a.value; paintOrderEst(); };
      const onVis = () => { if (document.visibilityState === 'hidden') pause(); else resume(); };
      document.addEventListener('visibilitychange', onVis);
      R.onLeave(() => { document.removeEventListener('visibilitychange', onVis); close(); if (C){ C.destroy(); C = null; } });
    }
    if (id === 'exchange'){ const a = el.querySelector('#sw-amt'); if (a) a.oninput = () => { S.sw.amt = a.value; paintSwapLive(); };
      /* 20.1.1.2 — the ring of the 30 seconds turns continuously (one linear sweep, in the browser's animation engine) instead of jumping
         once a second; the figure inside still changes each second. Reduced motion: the ring steps with the figure, as before. */
      const t0 = Date.now(), c0 = el.querySelectorAll('#sw-ring circle')[1];
      const sweep = c0 && c0.animate && !reduced() ? c0.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 94.2 }], { duration: 30000, iterations: Infinity, easing: 'linear' }) : null;
      const ring = () => { const x = document.getElementById('sw-ring'); if (!x){ clearInterval(rT); return; }
        const left = 30 - (Math.floor((Date.now() - t0) / 1000) % 30), c = x.querySelectorAll('circle')[1], b = x.querySelector('b');
        if (c && !sweep) c.setAttribute('stroke-dashoffset', (94.2 * (30 - left) / 30).toFixed(1)); if (b && b.textContent !== String(left)) b.textContent = String(left); };
      const rT = setInterval(ring, 250); R.onLeave(() => { clearInterval(rT); if (sweep) sweep.cancel(); }); }
    if (id === 'trade-review'){
      const q = S.quote;
      if (q && Date.now() < q.exp){
        ttlT = setInterval(() => {
          const x = document.getElementById('tr-ttl'); if (!x || !S.quote){ clearInterval(ttlT); return; }
          const left = Math.max(0, Math.ceil((S.quote.exp - Date.now()) / 1000));
          if (left <= 0){ clearInterval(ttlT); R.go('trade-review', { force: true }); return; }
          const fg = x.querySelector('.fg'); if (fg) fg.style.strokeDashoffset = (100 - left / TTL * 100).toFixed(1);
          const sp = x.querySelector('span'); if (sp) sp.textContent = tf('tr.valid', { s: left });
        }, 500);
        R.onLeave(() => clearInterval(ttlT));
      }
      const c = el.querySelector('#tr-confirm'); if (c) c.onclick = () => execute(c);
      const rq = el.querySelector('#tr-requote');
      if (rq) rq.onclick = () => { const o = S.quote; if (!o) return; ask(rq, { from_asset: o.fa, from_network: o.fn, to_asset: o.ta, to_network: o.tn, from_amount: o.fAmt, side: o.side }, S.back).then(() => { if (R.current() === 'trade-review') R.go('trade-review', { force: true }); }); };
    }
    if (id === 'trade-done'){
      clearInterval(pollT);
      if (S.done && S.done.id && liveStatus() === 'PENDING'){
        pollT = setInterval(async () => {
          if (document.visibilityState === 'hidden' || R.current() !== 'trade-done') return;
          const before = liveStatus(); try { await AuthEngine.hydrateRuntime(); } catch(e){ return; }
          if (liveStatus() !== before && R.current() === 'trade-done') R.go('trade-done', { force: true });
        }, 5000);
        R.onLeave(() => clearInterval(pollT));
      }
    }
    if (el.__tr) return; el.__tr = true;
    /* 16.5.1 — the amount pad types on CONTACT (pointerdown), not on release: immediate, like a real keypad */
    function typeKey(b){
      const k = b.getAttribute('data-k'), i = el.querySelector('#sw-amt'); let v = S.sw.amt || '';
      if (k === 'del') v = v.slice(0, -1);
      else if (k === '.') v = v.indexOf('.') !== -1 ? v : (v ? v + '.' : '0.');
      else { const n = v === '0' ? k : v + k; const dec = n.indexOf('.') === -1 ? '' : n.split('.')[1]; if (n.length <= 18 && dec.length <= 8) v = n; }
      S.sw.amt = v; if (i) i.value = v; paintSwapLive();
      try { UIKit.haptic('tap'); } catch(e){}
    }
    el.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const b = e.target.closest && e.target.closest('[data-tr="key"]'); if (!b) return;
      b.__downAt = Date.now(); typeKey(b);
    });
    el.addEventListener('click', e => {
      const q = sel => e.target.closest && e.target.closest(sel);
      const sd = q('[data-tr-side]'); if (sd){ const v = sd.getAttribute('data-tr-side'); if (v !== S.side){ S.side = v; S.amt = ''; paintOrder(); } return; }
      const pc = q('[data-tr-pct]'); if (pc){ const L = spotLegs(), av = avail(L.fa, L.fn), p = Number(pc.getAttribute('data-tr-pct')); S.amt = av > 0 ? String(cut8(av * p / 100)) : ''; const a = el.querySelector('#tr-amt'); if (a) a.value = S.amt; paintOrderEst(); return; }
      const om = q('#sw-omr');
      if (om){
        const o = Number(om.getAttribute('data-o'));
        if (!om.__ask || Date.now() > om.__ask){ om.__ask = Date.now() + 8000; om.textContent = tf('tr.omrC', { o: nf(3, 3).format(o), u: nf(2, 2).format(o * 2.6008) }); return; }
        if (S.omrBusy) return; S.omrBusy = true; if (!S.omrIdem) S.omrIdem = uuid();
        UIKit.loading(om, true);
        (async () => {
          let res; try { res = await sb.rpc('admin_omr_to_usdt', { p_amount: null, p_idempotency_key: S.omrIdem }); } catch (x) { res = { error: x }; }
          S.omrBusy = false; UIKit.loading(om, false);
          if (res.error || !res.data || res.data.ok === false){ if (!(res.error && isNetErr(res.error))) S.omrIdem = ''; om.__ask = 0; toast(t('tr.omrKo'), 'error'); return; }
          S.omrIdem = ''; try { await AuthEngine.hydrateRuntime(); } catch (x) {}
          toast(tf('tr.omrOk', { u: nf(2, 2).format(Number(res.data.usdt)) }), 'success'); R.go('exchange', { force: true });
        })();
        return;
      }
      const b = q('[data-tr]'), go = q('#tr-go,#sw-go');
      if (go && go.id === 'tr-go'){
        const L = spotLegs(), a = num(S.amt), bad = validAmount(a, L.fa, L.fn);
        if (bad){ toast(t('tr.e.' + bad), 'error'); return; }
        ask(go, { from_asset: L.fa, from_network: L.fn, to_asset: L.ta, to_network: L.tn, from_amount: cut8(a), side: S.side }, 'spot'); return;
      }
      if (go && go.id === 'sw-go'){
        const s = S.sw, fn = fromNet(s.from), a = num(s.amt), bad = validAmount(a, s.from, fn);
        if (bad){ toast(t('tr.e.' + bad), 'error'); return; }
        ask(go, { from_asset: s.from, from_network: fn, to_asset: s.to, to_network: toNet(s.to), from_amount: cut8(a), side: null }, 'exchange'); return;
      }
      if (!b) return;
      const a = b.getAttribute('data-tr');
      if (a === 'pair') pickPair();
      else if (a === 'pick-from') pickSwap('from');
      else if (a === 'pick-to') pickSwap('to');
      else if (a === 'key'){ if (Date.now() - (b.__downAt || 0) > 600) typeKey(b); }   /* keyboard / assistive click; a finger already typed on contact */
      else if (a === 'max'){ const s = S.sw, v = avail(s.from, fromNet(s.from)); s.amt = v > 0 ? String(cut8(v)) : ''; const i = el.querySelector('#sw-amt'); if (i) i.value = s.amt; paintSwapLive(); }
      else if (a === 'flip'){
        const s = S.sw, x = s.from; s.from = s.to; s.to = x; s.amt = '';
        if (reduced() || !b.animate){ R.go('exchange', { force: true }); return; }
        /* 20.1.1.2 — the two amount rows trade places (each one crosses to the other card, dimming as they pass) while the arrows turn half a turn;
           then the screen is drawn swapped, each row exactly where the other one ended */
        const mids = [...el.querySelectorAll('.mq-swapbox .mq-mid')], ic = b.querySelector('svg'), T = 280;
        const sp = (typeof IOS !== 'undefined' && IOS.SPR) ? IOS.SPR.snappy.css : 'cubic-bezier(.2,.8,.2,1)';
        if (mids.length === 2){
          const d = mids[1].getBoundingClientRect().top - mids[0].getBoundingClientRect().top;
          mids.forEach((m, i) => { const y = i ? -d : d; m.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate3d(0,' + (y / 2).toFixed(1) + 'px,0)', opacity: .35, offset: .5 }, { transform: 'translate3d(0,' + y.toFixed(1) + 'px,0)', opacity: 1 }], { duration: T, easing: sp, fill: 'forwards' }); });
        }
        if (ic) ic.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }], { duration: T, easing: sp, fill: 'forwards' });
        setTimeout(() => R.go('exchange', { force: true }), T);
      }
      else if (a === 'done'){ S.done = null; R.go(S.back === 'spot' ? 'spot' : 'exchange', { reset: true }); }
      else if (a === 'again'){ S.done = null; R.go(S.back === 'spot' ? 'spot' : 'exchange'); }
    });
  }
  function init(){
    R.register({ spot: renderSpot, exchange: renderSwap, 'trade-review': renderReview, 'trade-done': renderDone });
    R.on(info => { try { bind(info); } catch(e){ console.error('[trade]', e); } });
    OMXMarket.on(() => { try { if (R.current() === 'exchange') paintSwapLive(); else if (R.current() === 'spot') paint('price'); } catch(e){ console.error('[trade] live', e); } });
  }
  init();
  return { state: S, market: M };
})();
