'use strict';

/* ============================================================
   ROUTER
   ============================================================ */
const R = (() => {
  let current = null, curHash = '', token = 0, bound = false, drawn = false, cleanups = [];
  const stack = [], overlays = [], SCREENS = {}, routeListeners = [];
  const LOCKED = ['processing','tx-network-validation','tx-confirmation','boot'];
  const PUBLIC_SCREENS = ['login','signup','reset'];
  const ROOTS = ['home','login','boot'];     /* no screen behind them: « back » leads out of the application */
  const ADMIN_SCREENS = ['chain'];     /* écrans réservés au rôle admin (masquage d'interface) */
  const PARENT = {
    'services':'home', 'chain':'services', 'settings':'home', 'banks':'home', 'banks-add':'banks', 'contact-add':'settings',
    'notifications':'home', 'profile':'account', 'account':'home', 'settings':'account',
    'crypto-market':'crypto', 'crypto-networks':'crypto', 'crypto-spot':'crypto',
    'crypto-buy':'crypto', 'crypto-buy-amount':'crypto-buy',
    'crypto-sell':'crypto', 'crypto-sell-amount':'crypto-sell',
    'crypto-swap':'crypto', 'crypto-swap-to':'crypto-swap', 'crypto-swap-amount':'crypto-swap-to',
    'crypto-send':'crypto', 'crypto-send-network':'crypto-send', 'crypto-send-address':'crypto-send-network', 'crypto-send-amount':'crypto-send-address',
    'crypto-review':'crypto', 'crypto-receive':'crypto', 'crypto-receive-address':'crypto-receive',
    'crypto-to-bank':'crypto', 'crypto-to-bank-account':'crypto-to-bank',
    'crypto-to-bank-amount':'crypto-to-bank-account', 'crypto-bank-review':'crypto-to-bank-amount',
    'country-select':'home',
    'tx-amount':'country-select', 'tx-review':'tx-amount', 'receipt':'home',
    'receive':'home', 'profile-edit':'profile', 'tx-result':'home',
    'devices':'settings', 'sessions':'settings', 'privacy':'settings', 'help':'account', 'about':'account', 'history':'home', 'dy-control':'account', 'admin-user':'dy-control', 'payouts':'dy-control',
    /* 14.0.0 — Amvora crypto + withdrawals */
    'crypto':'home', 'wallet':'crypto', 'markets':'crypto', 'networks':'home', 'asset':'markets', 'deposit':'home', 'exchange':'crypto',
    /* 14.5 — Spot / Swap */
    'spot':'home', 'trade-review':'exchange', 'trade-done':'home',
    'send-internal':'wallet', 'send-internal-review':'send-internal', 'send-internal-done':'wallet',
    'topup':'home', 'topup-done':'home', 'admin-transfer':'home', 'admin-transfer-pick':'admin-transfer', 'admin-transfer-done':'home', 'transfers':'home', 'admin-bills':'home', 'telecom':'home', 'svc':'home', 'vault':'wallet', 'svc-form':'svc',
    'withdraw':'home', 'withdraw-bank':'withdraw', 'withdraw-crypto':'withdraw', 'withdraw-confirm':'withdraw', 'withdraw-track':'withdraw', 'ext-wallets':'withdraw', 'ext-wallet-add':'ext-wallets', 'ext-wallet-proof':'ext-wallets', 'usb':'amvora-net', 'usb-new':'usb', 'usb-load':'usb', 'usb-use':'usb', 'amvora-net':'crypto', 'owner-rules':'account', 'verify':'account', 'accounts':'account', 'beneficiaries':'account', 'tx-detail':'history'
  };
  /* 14.0.0 — money transfers are retired from the app (their history and receipts stay readable). An old link, a saved screen or a
     shortcut to a transfer screen lands on the home screen; the server functions are not changed by this. */
  const RETIRED_RE = /^(country-select|service-select|identifier-input|tx-amount|tx-review|tx-result|receive|processing|tx-network-validation|tx-confirmation|contact-add)$/;   /* 17.3.0: + contact-add (owner: nobody adds or sees numbers any more) */
  /* 14.5.1 — the October buy / sell / swap screens (instant credit at a stored price) are closed on the server
     (20261125_close_legacy_instant_trades.sql). An old link or shortcut to them opens the real Swap: price fixed by the server,
     PIN, « En cours », confirmed by the administrator. */
  const LEGACY_TRADE_RE = /^crypto-(buy|sell|swap)(-amount|-to)?$/;
  const NAV_KEYS = {
    'home':'home','services':'services','chain':'services','history':'history','country-select':'country-select','service-select':'country-select','identifier-input':'country-select','tx-amount':'country-select','tx-review':'country-select','profile':'account','settings':'account','account':'account','admin-user':'account','dy-control':'account','payouts':'account','banks':'services','banks-add':'services','privacy':'settings','help':'settings','about':'settings',
    'accounts':'account','beneficiaries':'account','tx-detail':'history','notifications':'notifications','crypto':'crypto','crypto-market':'crypto-market','crypto-networks':'crypto-market','crypto-spot':'crypto-market',
    'crypto-buy':'crypto','crypto-buy-amount':'crypto','crypto-sell':'crypto','crypto-sell-amount':'crypto',
    'crypto-swap':'crypto','crypto-swap-to':'crypto','crypto-swap-amount':'crypto',
    'crypto-send':'crypto','crypto-send-network':'crypto','crypto-send-address':'crypto','crypto-send-amount':'crypto',
    'crypto-review':'crypto','crypto-receive':'crypto','crypto-receive-address':'crypto',
    'crypto-to-bank':'crypto','crypto-to-bank-account':'crypto','crypto-to-bank-amount':'crypto','crypto-bank-review':'crypto',
    'wallet':'wallet','networks':'networks','asset':'wallet','deposit':'home','exchange':'exchange','spot':'spot','trade-review':'exchange','trade-done':'exchange','withdraw':'home','withdraw-bank':'home','withdraw-crypto':'home','withdraw-confirm':'home','withdraw-track':'home','ext-wallets':'crypto','ext-wallet-add':'crypto','ext-wallet-proof':'crypto','amvora-net':'crypto','usb':'crypto','usb-new':'crypto','usb-load':'crypto','usb-use':'crypto','owner-rules':'account',
    'crypto':'crypto','markets':'markets','topup':'telecom','topup-done':'telecom','telecom':'telecom','admin-transfer':'transfers','admin-transfer-pick':'transfers','admin-transfer-done':'transfers','transfers':'transfers','admin-bills':'telecom','svc':'svc','vault':'wallet','svc-form':'svc','receipt':'history','send-internal':'home','send-internal-review':'home','send-internal-done':'home'
  };
  const BAR_KEYS = { settings:'account', notifications:'home', services:'home', spot:'markets', networks:'crypto', wallet:'crypto', exchange:'crypto', markets:'crypto', transfers:'home', svc:'telecom', telecom:'svc' };
  function register(map){ Object.assign(SCREENS, map); }
  function onLeave(fn){ if (typeof fn === 'function') cleanups.push(fn); }
  function runCleanups(){ const l = cleanups; cleanups = []; l.forEach(fn => { try { fn(); } catch(e){} }); }
  function pathOf(id){ return '#/' + id.split('-').join('/'); }
  function parse(h){
    const p = String(h || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    for (let k = p.length; k > 0; k--){ const id = p.slice(0, k).join('-'); if (SCREENS[id]) return { id, rest: p.slice(k) }; }
    return null;
  }
  /* Écran désigné par un lien (« #/cards », « #/country/select »…) ; null si inconnu. Sert aux raccourcis de l'icône. */
  function resolve(h){ const c = parse(h); return c ? c.id : null; }
  function setHash(h){ try { if (location.hash !== h) history.replaceState(history.state, '', h); } catch(e){} }
  function syncHash(id){ const c = parse(location.hash); if (!c || c.id !== id) setHash(pathOf(id)); }
  function sync(id){ syncHash(id); curHash = location.hash; }
  function arm(){ try { if (!(history.state && history.state.yorTop)) history.pushState({ yorTop:true }, '', location.href); } catch(e){} }
  function chrome(id){
    /* 20.1.1.36 — deux zones (principale / crypto) : le menu du bas suit la zone de l'écran (OMZone, js/screens/om-home.js ; V12.buildNav) */
    let zone = 'main';
    try { if (typeof OMZone !== 'undefined') zone = OMZone.set(id); if (typeof V12 !== 'undefined' && V12.buildNav) V12.buildNav(); } catch(e){}
    const nav = document.getElementById('bottom-nav');
    const hideNav = /^settings|^banks-add|^contact-add|^cards-add|^login|^signup|^reset|^devices|^sessions|^processing|^exchange$|^receipt$|^admin-transfer-done$/.test(id) || kycLocked();   /* 12.12.0 + 19.1.0 (board 05/06 without tab bar): the send animation is full-screen, nothing else to tap */
    if (nav) nav.hidden = hideNav;
    const m = document.getElementById('main'); if (m) m.classList.toggle('no-nav', hideNav);
    let key = NAV_KEYS[id];
    if (zone === 'crypto' && key === 'home') key = 'crypto';      /* dépôt, retrait, envoi crypto… vus depuis la zone crypto */
    /* 20.1.1.65 : un écran sans onglet à lui (Aide, Notifications, Spot…) allume dans la barre du bas celui dont il dépend ; le menu latéral garde sa ligne */
    const barKey = key && document.querySelector('.nav-item[data-nav="' + key + '"]') ? key : BAR_KEYS[key];
    document.querySelectorAll('.nav-item,.side-item').forEach(a => {
      const side = a.classList.contains('side-item'), k = side ? key : barKey, on = !!k && a.getAttribute('data-nav') === k;
      if (a.classList.contains('side-item')) a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  const kycLocked = () => typeof KycLock !== 'undefined' && KycLock.on();
  function go(id, opts){
    opts = opts || {};
    if (current === id && !opts.force){ sync(id); return; }
    const fn = SCREENS[id];
    if (!fn){ console.warn('[R] no screen for', id); return; }
    /* Auth guard */
    if (PUBLIC_SCREENS.indexOf(id) === -1 && !AuthEngine.hasValidContext() && id !== 'boot'){
      return go('login', { reset:true, force:true });
    }
    if (PUBLIC_SCREENS.indexOf(id) !== -1 && AuthEngine.hasValidContext()){
      return go('home', { reset:true, force:true });
    }
    if (id !== 'verify' && id !== 'boot' && kycLocked()){       /* 20.1.1.98 — compte neuf : la vérification d'identité d'abord, aucun autre écran */
      return go('verify', { reset:true, force: current !== 'verify' });
    }
    if (ADMIN_SCREENS.indexOf(id) !== -1 && !(typeof canUseChain === 'function' && canUseChain())){
      return go('home', { reset:true, force:true });
    }
    if (RETIRED_RE.test(id)){
      return go('home', { reset:true, force:true });
    }
    if (LEGACY_TRADE_RE.test(id) && SCREENS.exchange){
      return go('exchange', { reset:true, force:true });
    }
    if (!FEATURES.crypto && CRYPTO_SCREEN_RE.test(id)){
      return go('home', { reset:true, force:true });     /* crypto section hidden: an old link or a saved screen lands on the home screen */
    }
    if (opts.hash) setHash(opts.hash);
    const my = ++token;
    runCleanups(); closeAll(true);
    let html, failed = false;
    try { html = fn(); } catch(e){ console.error('[R] render', id, e); failed = true; }
    if (my !== token) return;
    if (failed || !html){
      /* un écran qui ne s'affiche pas ne doit jamais laisser la personne devant un écran figé : message clair + réessayer */
      if (!failed) return;
      if (typeof Resilience === 'undefined') return;
      try { html = Resilience.errorScreen(id); } catch(e2){ return; }
      if (!html) return;
    }
    const from = current;
    const prevEl = from ? document.getElementById(from) : null;
    if (opts.reset){ stack.length = 0; }
    else if (from && from !== id && !opts.back && !opts.replace){ stack.push(from); if (stack.length > 40) stack.shift(); }
    const container = document.getElementById('screens');
    let el = document.getElementById(id);
    if (!el){ el = document.createElement('section'); el.id = id; el.className = 'screen'; container.appendChild(el); }
    el.innerHTML = html;
    document.querySelectorAll('.screen').forEach(s => { if (s !== el) s.classList.remove('active'); });
    el.classList.toggle('from-back', !!opts.back);
    el.classList.add('active');
    el.scrollTop = 0;
    current = id;
    if (id === 'receipt'){ stack.length = 0; stack.push('home'); }
    sync(id);
    if (stack.length || ROOTS.indexOf(id) === -1) arm();    /* a screen with something behind it keeps « back » inside the application */
    try { chrome(id); } catch(e){ console.error('[R] chrome', id, e); }
    if (!failed){
      try { wire(id); } catch(e){ console.error('[R] wire', id, e); }
    }
    try { UIKit.enhanceSync(el); } catch(e){ console.error('[R] enhance', id, e); }
    /* 12.16.0 : presentation layers (iOS transitions, large titles…) listen here; they never change what navigation does */
    if (routeListeners.length){
      const info = { id, from, el, prevEl, back: !!opts.back, reset: !!opts.reset, replace: !!opts.replace, force: !!opts.force, drawn };
      routeListeners.slice().forEach(fn => { try { fn(info); } catch(e){ console.error('[R] route listener', e); } });
    }
  }
  /* where back() would go from here (null when back() would do nothing) — used by the interactive swipe-back gesture */
  function peekBack(){
    if (overlays.length || LOCKED.includes(current) || kycLocked()) return null;
    if (stack.length) return stack[stack.length - 1];
    if (PARENT[current]) return PARENT[current];
    return current && ROOTS.indexOf(current) === -1 ? 'home' : null;
  }
  function on(fn){ if (typeof fn === 'function') routeListeners.push(fn); }
  function back(){
    if (overlays.length){ closeTop(); return; }
    if (LOCKED.includes(current) || kycLocked()) return;
    if (stack.length){ go(stack.pop(), { back:true }); return; }
    if (PARENT[current]){ go(PARENT[current], { back:true }); return; }
    if (ROOTS.indexOf(current) === -1) go('home', { back:true });
  }
  /* what lies over the screens without being one of our sheets: the side menu (back closes it), a lock or an identity check (back leaves it alone) */
  function cover(){ return Array.from(document.querySelectorAll('[aria-modal="true"]')).find(e => !e.closest('#ov-root')) || null; }
  /* 20.1.1.67 — the phone's back does what the screen's own « back » button does (some forms go back one step before leaving). It was dead: it waited
     for a flag that nothing set any more, so the first press did nothing and the second one left the application. */
  function phoneBack(e){
    if (!current || !(e.state && e.state.yorBase)) return;
    setHash(curHash);
    const over = cover();
    if (over){ const x = over.querySelector('[data-yd-close]'); if (x){ arm(); x.click(); } return; }
    if (overlays.length){ arm(); closeTop(); return; }
    if (LOCKED.includes(current) || kycLocked()){ arm(); return; }
    if (!stack.length && ROOTS.indexOf(current) !== -1) return;
    arm();
    const rcx = document.querySelector('.screen.active #rcx');                 /* the receipt draws its own arrow inside its own closed-off styles */
    const own = document.querySelector('.screen.active :is([data-action="back"],[data-chain="back"])') || (rcx && rcx.shadowRoot && rcx.shadowRoot.querySelector('[data-act="back"]'));
    drawn = !!e.hasUAVisualTransition;      /* the browser has already slid the page under the finger: no second movement */
    try { if (own) own.click(); else back(); } finally { drawn = false; }
  }
  function home(){ stack.length = 0; go('home', { reset:true }); }
  function open(html, o){
    o = o || {};
    let root = document.getElementById('ov-root');
    if (!root){ root = document.createElement('div'); root.id = 'ov-root'; root.className = 'ov-root'; document.body.appendChild(root); }
    const wrap = document.createElement('div');
    wrap.className = 'ov' + (o.kind === 'modal' ? ' is-modal' : '');
    wrap.innerHTML = '<div class="ov-backdrop"></div><div class="ov-panel" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div>';
    const rec = { wrap, panel: wrap.querySelector('.ov-panel'), prev: document.activeElement, onClose: o.onClose, dismissible: o.dismissible !== false, closed:false };
    root.appendChild(wrap); overlays.push(rec);
    const bd = wrap.querySelector('.ov-backdrop');
    bd.addEventListener('click', () => { if (rec.dismissible) closeRec(rec); });
    /* 16.0.0 — read the closed state once (style only, no layout) so the browser has a starting point: without it the class below is
       already there the first time the panel is styled, and the sheet / dialog appears at once instead of travelling */
    try { void getComputedStyle(rec.panel).opacity; void getComputedStyle(bd).opacity; } catch(e){}
    requestAnimationFrame(() => { wrap.classList.add('is-open'); try { rec.panel.focus({ preventScroll:true }); } catch(e){} });
    arm();
    return () => closeRec(rec);
  }
  function closeRec(rec, instant){
    if (rec.closed) return; rec.closed = true;
    const i = overlays.indexOf(rec); if (i >= 0) overlays.splice(i, 1);
    rec.wrap.classList.remove('is-open');
    const done = () => { if (rec.wrap.parentNode) rec.wrap.parentNode.removeChild(rec.wrap); };
    if (instant) done(); else setTimeout(done, 340);
    if (typeof rec.onClose === 'function'){ try { rec.onClose(); } catch(e){} }
  }
  function closeTop(){ const r = overlays[overlays.length - 1]; if (r && r.dismissible) closeRec(r); }
  function closeAll(instant){ overlays.slice().forEach(r => closeRec(r, instant)); }
  function bind(){
    if (bound) return; bound = true;
    try { history.replaceState({ yorBase:true }, '', location.href); history.pushState({ yorTop:true }, '', location.href); } catch(e){}
    window.addEventListener('popstate', phoneBack);
    document.addEventListener('keydown', e => {
      if (!overlays.length) return;
      if (e.key === 'Escape'){ e.preventDefault(); closeTop(); return; }
      if (e.key !== 'Tab') return;
      const p = overlays[overlays.length - 1].panel;
      const f = p.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])');
      if (!f.length){ e.preventDefault(); p.focus(); return; }
      const first = f[0], last = f[f.length - 1], ae = document.activeElement;
      if (e.shiftKey && (ae === first || ae === p)){ e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && ae === last){ e.preventDefault(); first.focus(); }
    });
  }
  return { go, back, home, bind, arm, current: () => current, register, resolve, onLeave, on, peekBack, overlay:{ open, close:closeTop, isOpen:() => overlays.length > 0 } };
})();

