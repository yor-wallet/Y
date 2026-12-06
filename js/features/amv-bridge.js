'use strict';
/* ============================================================
   Amvora 18.0.0 — LA COQUE AMVORA (écrans de la maquette « Amvora Pay », copiés à l'identique)
   Choix du propriétaire (03/12) : « applique exactement tout ce qu'il y a dans la maquette », avec les VRAIES données de chaque personne.
   - Les cinq onglets de la maquette (Accueil · Wallet · Télécom · Historique · Profil) tournent tels quels dans /amv/ (cadre de même origine,
     ses styles ne touchent pas l'application). Ce pont leur donne le nom, les soldes, les prix en direct et l'historique réels.
   - L'argent réel passe toujours par les écrans de l'application, avec leurs contrôles (code, double vérification, confirmation serveur) :
     Échanger → exchange, Recevoir → deposit, Retirer → withdraw, Crédit (administrateur) → topup.
   - Ce que le serveur ne fait pas encore (factures, crédit pour les clients, retrait banque/carte, parrainage) garde l'écran de la maquette,
     mais la dernière étape le dit honnêtement : rien n'est débité, aucun faux reçu.
   - La coque se montre seulement sur l'accueil d'une personne connectée ; le verrouillage de l'application reste au-dessus.
   ============================================================ */
const AMVShell = (() => {
  let frame = null, ready = false, lastSig = '';
  const lang = () => (typeof LANG !== 'undefined' && ['ar', 'fr', 'en'].includes(LANG)) ? LANG : 'ar';
  const theme = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const signedIn = () => !!(typeof Runtime !== 'undefined' && Runtime.ctx && Runtime.profile);
  const isAdmin = () => !!(signedIn() && Runtime.ctx.role === 'admin');
  const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };

  function logoUrl(sym){
    const S = String(sym).toUpperCase();
    if (S === 'OMR') return new URL('assets/brand/omr-symbol.svg', document.baseURI).href;
    /* other money accounts (XOF, AED…): no official mark in the kit, a plain disc with the currency code (never an invented logo) */
    if (fiatRate(S) && !OMX_ASSETS.some(a => a.sym === S))
      return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#E5141B"/><text x="20" y="24.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="#fff">' + S.slice(0, 3) + '</text></svg>');
    try { const h = omxLogo(sym, 40); const m = /src="([^"]+)"/.exec(h); if (m) return new URL(m[1], document.baseURI).href; } catch(e){}
    return new URL('assets/amvora/crypto/usdt.svg', document.baseURI).href;
  }
  function assets(){
    const q = {};
    (Runtime.wallets || []).forEach(w => { const s = String(w.asset || '').toUpperCase(); const v = num(w.balance); if (v > 0) q[s] = (q[s] || 0) + v; });
    const list = OMX_ASSETS.map(a => { const k = OMXMarket.get(a.sym); const price = a.sym === 'USDT' ? 1 : (k ? num(k.price) : 0);
      return { sym: a.sym, name: a.name, qty: q[a.sym] || 0, price, pct: a.sym === 'USDT' ? 0 : (k && k.pct != null ? num(k.pct) : null) }; });
    /* the person's own assets first (by value), then the others with a live price — never an asset we cannot price */
    /* 20.4.0 — every balance: the person's money accounts (OMR, AED…) are listed with the crypto, at the official peg (OMX_FIAT_USD) */
    const FN = { OMR: 'Rial omanais', AED: 'Dirham', XOF: 'Franc CFA', XAF: 'Franc CFA', USD: 'Dollar', EUR: 'Euro', GBP: 'Livre sterling', SAR: 'Riyal saoudien', QAR: 'Riyal qatari', BHD: 'Dinar bahreïni', KWD: 'Dinar koweïtien', EGP: 'Livre égyptienne', GNF: 'Franc guinéen', SDG: 'Livre soudanaise' };
    const fiat = [];
    (Runtime.accounts || []).forEach(a => { const c = String(a.currency || '').toUpperCase(); const r = fiatRate(c); if (!r) return;
      const f = fiat.find(x => x.sym === c); if (f) f.qty += num(a.balance); else fiat.push({ sym: c, name: FN[c] || c, qty: num(a.balance), price: r, pct: 0, fiat: true }); });
    return fiat.concat(list.filter(a => a.qty > 0 || a.price > 0)).sort((x, y) => (y.qty * y.price) - (x.qty * x.price));
  }
  /* USD for 1 unit of a money account: the official pegs first (OMX_FIAT_USD), else the app's table FX_RATES (units per 1 OMR, same values as the server's fx_rates) */
  function fiatRate(c){
    if (OMX_FIAT_USD[c]) return OMX_FIAT_USD[c];
    if (c === 'USD') return 1;
    try { const usdPerOmr = OMX_FIAT_USD.OMR || FX_RATES.USD;
      const u = FX_RATES[c]; return u && isFinite(u) && u > 0 ? usdPerOmr / u : 0; } catch(e){ return 0; }
  }
  function pct(list){
    let now = 0, ago = 0;
    list.forEach(a => { if (!a.qty || !a.price) return; const p = a.pct == null ? 0 : a.pct; now += a.qty * a.price; ago += a.qty * a.price / (1 + p / 100); });
    return ago > 0 ? (now / ago - 1) * 100 : null;
  }
  const TOPUP_OPS = { OMANTEL: 'omantel', OOREDOO: 'ooredoo', VODAFONE: 'vodafone', ORANGE: 'orange' };
  function mapTx(x){
    const state = txState(x.status), inn = x.direction === 'IN';
    const op = opLabel(x) || String(x.type || '').replace(/_/g, ' ');
    const party = x.beneficiary && x.beneficiary.name ? x.beneficiary.name : '';
    const isCr = /TOPUP|CREDIT_TRANSFER/i.test(String(x.type || x.kind || '')) || !!x.operator;
    const asset = x.asset ? String(x.asset).toUpperCase() : '';
    const amtTxt = asset ? CurrencyEngine.formatCrypto(x.amount, asset) : CurrencyEngine.format(x.amount, x.currency || 'OMR');
    const omr = !inn && state === 'success' && !asset && String(x.currency || 'OMR').toUpperCase() === 'OMR' ? num(x.amount) : null;
    const parts = String(amtTxt).trim().split(/\s+/);
    const opKey = TOPUP_OPS[String(x.operator || '').toUpperCase()] || null;
    const stLabel = t('tx.st.' + state);
    const rows = [[t('tx.amount') !== 'tx.amount' ? t('tx.amount') : 'Montant', amtTxt]];
    if (party) rows.unshift([t('tp.to') !== 'tp.to' ? t('tp.to') : '→', party]);
    if (x.fee != null && num(x.fee) > 0) rows.push([t('tx.fee') !== 'tx.fee' ? t('tx.fee') : 'Frais', asset ? CurrencyEngine.formatCrypto(x.fee, asset) : CurrencyEngine.format(x.fee, x.currency || 'OMR')]);
    rows.push([t('tx.status') !== 'tx.status' ? t('tx.status') : 'Statut', stLabel]);
    return {
      id: String(x.id), ts: Date.parse(x.createdAt) || num(x.createdAt) || Date.now(),
      title: party || op, sub: party ? op : (asset || x.currency || ''), dir: inn ? 'in' : 'out', amtTxt,
      state: state === 'success' ? 'ok' : state, stLabel, cat: isCr ? 'credit' : (asset ? 'crypto' : 'credit'),
      c: asset || 'USDT', crypto: !!asset, op: opKey, omr, ref: String(x.reference || x.ref || x.id),
      big: parts.slice(0, -1).join(' ') || parts[0], cur: parts.length > 1 ? parts[parts.length - 1] : '', eq: '',
      rows, again: asset ? (x.type === 'CRYPTO_SWAP' ? 'exchange' : x.type === 'DEPOSIT' ? 'deposit' : 'withdraw') : 'home'
    };
  }
  function snapshot(){
    if (!signedIn()) return null;
    const p = Runtime.profile || {}, list = assets();
    const name = String(p.displayName || [p.firstName, p.lastName].filter(Boolean).join(' ') || p.firstName || '').trim();
    const ini = (name || String(p.email || 'A')).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || 'A';
    const txs = (typeof visibleTransactions === 'function' ? visibleTransactions(Runtime.transactions || []) : (Runtime.transactions || [])).slice(0, 200).map(mapTx);
    return {
      profile: { name: name || (p.email || ''), initials: ini, email: p.email || (Runtime.ctx && Runtime.ctx.email) || '', verified: !!(p.kycStatus === 'VERIFIED' || p.verified),
        admin: isAdmin(), unread: (Runtime.notifications || []).filter(n => !n.read).length, version: (CONFIG.APP && CONFIG.APP.version) || '', pct: pct(list) },
      assets: list, fiatUsd: 0, tx: txs   /* money accounts are rows of `assets` now: never counted twice */
    };
  }
  function hide(){ if (frame) frame.classList.remove('on'); document.documentElement.classList.remove('amv-on'); }
  const shown = () => !!(frame && ready && frame.classList.contains('on'));
  function show(){
    if (!signedIn()) return hide();
    let made = false;
    if (!frame){
      made = true;
      frame = document.createElement('iframe');
      frame.id = 'amv-frame'; frame.title = 'Amvora'; frame.setAttribute('allow', 'clipboard-write; publickey-credentials-get *');
      frame.src = new URL('amv/', document.baseURI).href + '?lang=' + lang() + '&theme=' + theme();
      lastSig = lang() + '|' + theme();   /* 20.9.9 : the frame opens with this language and theme (URL) — no second full render 1.5 s later */
      frame.addEventListener('load', () => { ready = true; });
      document.body.appendChild(frame);
    }
    frame.classList.add('on'); document.documentElement.classList.add('amv-on');
    if (!made) refresh();
  }
  /* 20.9.9 — une coque cachée ne se redessine plus (avant : toutes les 4 s, cachée ou non) ; `tick` = les prix seulement :
     les pages sont mises à jour en place (amv-app.js, patchPages), rien n'est recréé, aucune animation ne se rejoue. */
  function refresh(){
    if (!shown()) return;
    try { const w = frame.contentWindow; if (w && w.AMV) w.AMV.refresh(); } catch(e){}
  }
  function tick(){
    if (!shown()) return;
    try { const w = frame.contentWindow; if (w && w.AMV) (w.AMV.tick || w.AMV.refresh)(); } catch(e){}
  }
  function syncLook(){
    if (!frame || !ready) return;
    try { const w = frame.contentWindow; if (!w || !w.AMV) return; const sig = lang() + '|' + theme();
      if (sig !== lastSig){ lastSig = sig; w.AMV.setLang(lang()); w.AMV.setTheme(theme()); } } catch(e){}
  }
  async function savePref(patch){
    try { const uid = UserContext.requireCtx().uid; await UserDataEngine.writeDoc(uid, 'preferences', Object.assign({}, Runtime.settings, patch)); Object.assign(Runtime.settings, patch); } catch(e){}
  }
  /* called by the Amvora screens (same origin) */
  window.AMVBridge = {
    snapshot, logo: logoUrl,
    go(route){ hide(); R.go(route); },
    /* Acheter / Vendre / Échanger une crypto : les écrans réels et activés de l'app (Spot = ordre réel au marché, PIN serveur ; Échanger = conversion). La pièce et le sens sont présélectionnés via Runtime.spotIntent, lu une fois par l'écran Spot. */
    goAsset(action, sym){
      let target = 'spot';
      try {
        const S = String(sym || '').toUpperCase();
        if (action === 'buy' || action === 'sell'){
          Runtime.spotIntent = { side: action === 'buy' ? 'BUY' : 'SELL', base: (S && S !== 'USDT') ? S : null };
          target = 'spot';
        } else if (action === 'swap'){ target = 'exchange'; }
      } catch(e){ target = 'spot'; }
      hide(); R.go(target);
    },
    notifications(){ hide(); R.go('notifications'); },
    viewTx(id){ hide(); try { openTxReceipt(id); } catch(e){ R.go('history'); } },
    async logout(){ hide(); try { await AuthEngine.signOut(); } catch(e){} R.go('login', { reset: true, force: true }); },
    setLang(l){ if (!['ar', 'fr', 'en'].includes(l) || l === LANG) return; LANG = l; try { DeviceLang.set(l); } catch(e){} lastSig = l + '|' + theme(); savePref({ language: l }); try { applyI18n(); } catch(e){} },
    setTheme(v){ const m = v === 'auto' ? 'system' : v; try { applyTheme(m); } catch(e){} lastSig = lang() + '|' + theme(); savePref({ theme: m }); }
  };
  /* the owner's « Style » choice (Réglages → Apparence) : the mockup screens belong to the Amvora style only.
     20.9.9 — and to the « Amvora » MATERIAL only. Under « Liquid Glass » (the default since 20.9.0) this frame, which is the
     20.4.0 mockup with its own stylesheet, covered the home screen: the owner opened the app on the old look (« l'ancien thème
     s'affiche encore ») and only the screens behind its buttons were in glass. Under glass, home is the app's own glass home. */
  const amvStyle = () => document.documentElement.getAttribute('data-skin') !== 'dyt' && document.documentElement.getAttribute('data-mat') !== 'glass';
  function onRoute(id){ if (id === 'home' && signedIn() && amvStyle()) show(); else hide(); }
  function init(){
    if (typeof FEATURES !== 'undefined' && FEATURES.amvShell === false) return;
    if (window.__noAmvShell) return;   /* tests of the classic screens underneath (tests/ux/harness.mjs) */
    try { R.on(info => onRoute(info.id)); } catch(e){}
    setInterval(() => { if (frame && frame.classList.contains('on') && !document.hidden){ syncLook(); } }, 1500);
    /* balances, prices and history change on the server: the screens follow */
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    try { if (R.current() === 'home') onRoute('home'); } catch(e){}
  }
  return { init, show, hide, refresh, tick, snapshot };
})();
AMVShell.init();
try { let tq = 0; OMXMarket.on(() => { const n = Date.now(); if (n - tq > 4000){ tq = n; AMVShell.tick(); } }); } catch(e){}
