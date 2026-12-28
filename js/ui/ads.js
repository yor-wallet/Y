'use strict';
/* ============================================================
   ANNONCES (20.1.1.78) — « améliore et augmente la publicité » (propriétaire, 28/12/2026) : le principe des grandes applications d'échange, une ligne
   d'annonces et une bannière qui défile, dans la marque Amvora.
   Chaque annonce ouvre une fonction qui existe ; aucun gain promis, aucun chiffre inventé, aucune fausse urgence. Le cours affiché est le vrai.
   Ads.line(place) : une ligne, un texte à la fois. Ads.banner(place) : bannières pleine largeur, compteur, croix (masquée 24 h).
   Rien ne bouge sous un doigt : tout toucher = pause de 8 s ; faire défiler soi-même = plus de défilement automatique. Mouvement réduit = fixe.
   ============================================================ */
Object.assign(TR.en, { 'ad.region':'Announcements', 'ad.close':'Hide',
  'ad.swap':'Convert your crypto', 'ad.swapD':'{n} assets at live prices', 'ad.swapC':'Convert',
  'ad.live':'Bitcoin live', 'ad.liveC':'See chart', 'ad.vault':'Crypto vault', 'ad.vaultD':'Set aside, take back any time', 'ad.vaultC':'Open',
  'ad.send':'Send to a friend', 'ad.sendD':'Between Amvora accounts', 'ad.sendC':'Send', 'ad.recv':'Receive crypto', 'ad.recvD':'Your address and QR code', 'ad.recvC':'Receive',
  'ad.spot':'Spot market', 'ad.spotD':'Chart and order book', 'ad.spotC':'Open', 'ad.cash':'Withdraw in rials', 'ad.cashD':'To your bank in Oman', 'ad.cashC':'Withdraw',
  'ad.bills':'Pay your bills', 'ad.billsD':'Mobile, internet, landline', 'ad.billsC':'Pay', 'ad.credit':'Credit transfer', 'ad.creditD':'To an Oman number', 'ad.creditC':'Top up',
  'ad.sec':'Protect your account with a PIN code' });
Object.assign(TR.fr, { 'ad.region':'Annonces', 'ad.close':'Masquer',
  'ad.swap':'Convertissez vos cryptos', 'ad.swapD':'{n} actifs au cours en direct', 'ad.swapC':'Convertir',
  'ad.live':'Bitcoin en direct', 'ad.liveC':'Voir la courbe', 'ad.vault':'Coffre crypto', 'ad.vaultD':'Mettez de côté, reprenez quand vous voulez', 'ad.vaultC':'Ouvrir',
  'ad.send':'Envoyez à un proche', 'ad.sendD':'Entre comptes Amvora', 'ad.sendC':'Envoyer', 'ad.recv':'Recevez des cryptos', 'ad.recvD':'Votre adresse et votre QR code', 'ad.recvC':'Recevoir',
  'ad.spot':'Marché Spot', 'ad.spotD':'Courbe et carnet d’ordres', 'ad.spotC':'Ouvrir', 'ad.cash':'Retirez en rials', 'ad.cashD':'Vers votre banque à Oman', 'ad.cashC':'Retirer',
  'ad.bills':'Payez vos factures', 'ad.billsD':'Mobile, internet, ligne fixe', 'ad.billsC':'Payer', 'ad.credit':'Transfert de crédit', 'ad.creditD':'Vers un numéro d’Oman', 'ad.creditC':'Recharger',
  'ad.sec':'Protégez votre compte avec un code PIN' });
Object.assign(TR.ar, { 'ad.region':'الإعلانات', 'ad.close':'إخفاء',
  'ad.swap':'حوّل عملاتك الرقمية', 'ad.swapD':'{n} عملة بالسعر المباشر', 'ad.swapC':'حوّل',
  'ad.live':'بيتكوين مباشر', 'ad.liveC':'عرض الرسم البياني', 'ad.vault':'خزنة العملات الرقمية', 'ad.vaultD':'ضعها جانبًا واسترجعها متى شئت', 'ad.vaultC':'افتح',
  'ad.send':'أرسل إلى شخص تعرفه', 'ad.sendD':'بين حسابات Amvora', 'ad.sendC':'أرسل', 'ad.recv':'استلم عملات رقمية', 'ad.recvD':'عنوانك ورمز QR الخاص بك', 'ad.recvC':'استلم',
  'ad.spot':'سوق Spot', 'ad.spotD':'رسم بياني ودفتر الأوامر', 'ad.spotC':'افتح', 'ad.cash':'اسحب بالريال العُماني', 'ad.cashD':'إلى حسابك البنكي في عُمان', 'ad.cashC':'اسحب',
  'ad.bills':'ادفع فواتيرك', 'ad.billsD':'الهاتف والإنترنت والخط الثابت', 'ad.billsC':'ادفع', 'ad.credit':'تحويل الرصيد', 'ad.creditD':'إلى رقم عُماني', 'ad.creditC':'اشحن',
  'ad.sec':'احمِ حسابك برمز PIN' });

const Ads = (() => {
  const E = s => escapeHtml(s), KEY = 'amv.ads.', DAY = 864e5;
  const PLACES = { crypto: ['swap', 'live', 'vault', 'send'], markets: ['spot', 'recv', 'swap'], admin: ['bills', 'credit', 'cash', 'swap'] };
  const LINES = { home: ['cash', 'live', 'sec', 'swap'], admin: ['live', 'cash', 'swap'] };
  const coin = s => '<span class="ad-c">' + omxLogo(s, 52) + '</span>', op = id => '<span class="ad-c">' + BrandMarks.plate(id, 'ad-op') + '</span>';
  /* go : écran ; tone : fond (js/ui/ribbons.js) ; vis : vrais logos */
  const AD = {
    swap: { go: 'exchange', tone: 'blue', vis: () => coin('BTC') + coin('USDT') + coin('ETH') },
    live: { go: 'asset:BTC', tone: 'black', vis: () => coin('BTC') },
    vault: { go: 'vault', tone: 'blue', vis: () => '<span class="ad-c ad-ic">' + icon('lock', 32) + '</span>' },
    send: { go: 'send-internal', tone: 'black', vis: () => coin('USDT') + coin('BTC') },
    recv: { go: 'deposit', tone: 'blue', vis: () => coin('USDT') + coin('SOL') + coin('TRX') },
    spot: { go: 'spot', tone: 'black', vis: () => coin('ETH') + coin('BTC') },
    cash: { go: 'withdraw-bank', tone: 'black', vis: () => '<i class="ad-omr"></i>' },
    bills: { go: 'admin-bills', tone: 'blue', vis: () => op('OMANTEL') + op('OOREDOO') + op('AWASR') },
    credit: { go: 'topup', tone: 'black', vis: () => op('OOREDOO') + op('VODAFONE') + op('OMANTEL') },
    sec: { go: 'settings#sec' }
  };
  const btc = () => { const k = OMXMarket.get('BTC'); return k && k.price > 0 ? k : null; };
  /* le Bitcoin n'est annoncé que si son vrai cours est là */
  const usable = l => l.filter(k => k !== 'live' || btc());
  const price = () => { const k = btc(), p = k.pct; return '<span class="ltr" dir="ltr"><span data-ad-v>' + E(omxUsd(k.price)) + '</span>' + (p == null ? '' : ' <span data-ad-p>' + E(omxPct(p)) + '</span>') + '</span>'; };
  const sub = k => k === 'live' ? price() : E(tf('ad.' + k + 'D', { n: OMX_ASSETS.length }));
  const hidden = place => { try { return Date.now() - Number(localStorage.getItem(KEY + place) || 0) < DAY; } catch (e) { return false; } };
  const CLOSE = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const HORN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4a1 1 0 0 0 1 1h3l8 4V5L8 9H5a1 1 0 0 0-1 1z"/><path d="M8 15l1.2 4.5M19 9.5a4 4 0 0 1 0 5"/></svg>';
  const idx = {}, at = {};

  function banner(place) {
    const l = usable(PLACES[place] || []); if (!l.length || hidden(place)) return '';
    const n = l.length, i0 = Math.min(idx[place] || 0, n - 1);
    return '<section class="ad" data-ad="' + place + '" aria-label="' + E(t('ad.region')) + '"><div class="ad-tr">' + l.map((k, i) =>
      '<button type="button" class="ad-s" data-ad-go="' + AD[k].go + '">' + Ribbons.html(AD[k].tone, true) +
        '<span class="ad-tx"><b>' + E(t('ad.' + k)) + '</b><small>' + sub(k) + '</small><span class="ad-cta">' + E(t('ad.' + k + 'C')) + '</span></span>' +
        '<span class="ad-v n' + ((AD[k].vis().match(/class="ad-c/g) || []).length) + '" aria-hidden="true">' + AD[k].vis() + '</span></button>').join('') + '</div>' +
      (n > 1 ? '<span class="ad-n" aria-hidden="true"><span class="ltr" dir="ltr"><b>' + (i0 + 1) + '</b>/' + n + '</span></span>' : '') +
      '<button type="button" class="ad-x" data-ad-x aria-label="' + E(t('ad.close')) + '"><i>' + CLOSE + '</i></button></section>';
  }
  const lineTx = k => '<span class="ad-l-t" data-k="' + k + '">' + E(t('ad.' + k)) + (k === 'live' ? ' · ' + price() : '') + '</span>';
  function line(place) {
    const l = usable(LINES[place] || []); if (!l.length) return '';
    const k = l[(at[place] || 0) % l.length];
    return '<button type="button" class="ad-l" data-ad-line="' + place + '" data-ad-go="' + AD[k].go + '"><span class="ad-l-i">' + HORN + '</span>' + lineTx(k) + '<span class="ad-l-g" aria-hidden="true">' + icon('chev', 16) + '</span></button>';
  }

  /* ---------- mouvement ---------- */
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  let touched = 0, own = false, timer = 0, ios = [];
  ['pointerdown', 'wheel', 'keydown'].forEach(ev => document.addEventListener(ev, () => { touched = Date.now(); }, { passive: true, capture: true }));
  const stop = () => { clearInterval(timer); timer = 0; ios.forEach(o => o.disconnect()); ios = []; };
  function wire(root) {
    stop();
    const ad = root.querySelector('.ad'), ln = root.querySelector('.ad-l'); if (!ad && !ln) return;
    let seen = false, tr = null, cs = [], place = '';
    if (ad) {
      tr = ad.querySelector('.ad-tr'); cs = Array.from(tr.children); place = ad.dataset.ad;
      const i0 = Math.min(idx[place] || 0, cs.length - 1); if (i0) tr.scrollTo({ left: cs[i0].offsetLeft, behavior: 'instant' });
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; idx[place] = cs.indexOf(e.target); const b = ad.querySelector('.ad-n b'); if (b) b.textContent = idx[place] + 1; }), { root: tr, threshold: [.6] });
        cs.forEach(c => io.observe(c));
        const io2 = new IntersectionObserver(es => { seen = es[0].isIntersecting; ad.classList.toggle('on', seen); }, { threshold: [.6] }); io2.observe(ad);
        ios.push(io, io2); const nr = Ribbons.near(tr); if (nr) ios.push(nr);
      }
      ['pointerdown', 'wheel', 'keydown', 'focusin'].forEach(ev => tr.addEventListener(ev, () => { own = true; }, { passive: true }));
    }
    if (reduced()) return;
    const here = R.current(); let tick = 0;
    timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || R.current() !== here || Date.now() - touched < 8000 || reduced()) return;
      tick++;
      if (ln && ln.isConnected) { const p = ln.dataset.adLine, l = usable(LINES[p]); if (l.length > 1) {
        at[p] = ((at[p] || 0) + 1) % l.length; const k = l[at[p]]; ln.querySelector('.ad-l-t').outerHTML = lineTx(k); ln.querySelector('.ad-l-t').classList.add('in'); ln.dataset.adGo = AD[k].go; } }
      if (ad && seen && !own && cs.length > 1 && ad.isConnected) { const i = ((idx[place] || 0) + 1) % cs.length; tr.scrollTo({ left: cs[i].offsetLeft, behavior: 'smooth' }); }
    }, 5200);
  }
  R.on(info => { if (info && /^(home|crypto|markets)$/.test(info.id) && info.el) wire(info.el); else stop(); });
  document.addEventListener('click', e => {
    const c = e.target.closest ? e.target.closest('[data-ad-x],[data-ad-go]') : null; if (!c) return;
    e.preventDefault();
    if (c.hasAttribute('data-ad-x')) { const s = c.closest('.ad'); try { localStorage.setItem(KEY + s.dataset.ad, String(Date.now())); } catch (x) {} stop(); s.remove(); return; }
    open(c.dataset.adGo);
  });
  /* le cours suit le marché (écrit seulement s'il change), sans l'animation des chiffres : elle est réservée aux montants de la personne */
  OMXMarket.on(() => { const k = btc(); if (!k) return; const set = (q, x) => document.querySelectorAll(q).forEach(e => { if (e.textContent !== x) e.textContent = x; }); set('[data-ad-v]', omxUsd(k.price)); set('[data-ad-p]', omxPct(k.pct)); });
  function open(go) {
    if (go.startsWith('asset:')) { OMX.state.cur = go.slice(6); OMX.state.period = '1D'; R.go('asset'); return; }
    if (go === 'settings#sec') { R.go('settings'); requestAnimationFrame(() => requestAnimationFrame(() => { const a = document.getElementById('set-a-sec'); if (a) a.scrollIntoView({ block: 'start' }); })); return; }
    R.go(go);
  }
  return { banner, line };
})();
