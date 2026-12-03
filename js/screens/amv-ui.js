'use strict';
/* AMVORA 20.4.0 — the rest of the owner's « Amvora Pay · Maquette » (zip of 03/12/2026):
   - the tab bar of the maquette: Home · Wallet · Telecom · History · Profile (Telecom only for the administrator: airtime and bills are admin-only on the server);
   - the « Telecom » page (pgTel of the maquette): one card per operator, « Airtime » (→ topup) and « Bill » (→ admin-bills) — real screens only;
   - the five-page welcome with Amvo the mascot (showOnb of the maquette), shown once after the first unlock.
   Nothing here invents an amount or an operation: the maquette's demo figures (balances, bills, « +2.000 ») are left out. */
Object.assign(TR.en, {
  'amv.tabHome':'Home', 'amv.tabWallet':'Wallet', 'amv.tabTel':'Telecom', 'amv.tabHist':'History', 'amv.tabMe':'Profile',
  'amv.tel':'Telecom', 'amv.telL':'Airtime and bills for every operator', 'amv.mobile':'Mobile', 'amv.fibre':'Fibre · Home internet',
  'amv.credit':'Airtime', 'amv.bill':'Bill', 'amv.payBill':'Pay bill', 'amv.total':'Total balance',
  'amv.skip':'Skip', 'amv.start':'Let’s go', 'amv.paid':'PAID',
  'amv.o1t':'Hi, I’m <span class="hl">Amvo</span>', 'amv.o1s':'Your Amvora buddy. Let me show you around in thirty seconds.',
  'amv.o2t':'Your balance <span class="hl">in dollars</span>, and in your currency', 'amv.o2s':'Dollars by default, plus rial, euro or dirham in one tap.',
  'amv.o3t':'Your bills, <span class="hl3">no surprises</span>', 'amv.o3s':'Ooredoo, Omantel, Vodafone, Awasr: every detail before you pay.',
  'amv.o4t':'Airtime and crypto <span class="hl2">in seconds</span>', 'amv.o4s':'Send airtime to any number, buy or sell Bitcoin at a locked price.',
  'amv.o5t':'Every <span class="hl">baisa</span> counts', 'amv.o5s':'Exact maths, Face ID and a QR receipt for every operation.'
});
Object.assign(TR.fr, {
  'amv.tabHome':'Accueil', 'amv.tabWallet':'Wallet', 'amv.tabTel':'Télécom', 'amv.tabHist':'Historique', 'amv.tabMe':'Profil',
  'amv.tel':'Télécom', 'amv.telL':'Crédit et factures pour tous les opérateurs', 'amv.mobile':'Mobile', 'amv.fibre':'Fibre · Internet à domicile',
  'amv.credit':'Crédit', 'amv.bill':'Facture', 'amv.payBill':'Payer la facture', 'amv.total':'Solde total',
  'amv.skip':'Passer', 'amv.start':'C’est parti', 'amv.paid':'PAYÉE',
  'amv.o1t':'Salut, moi c’est <span class="hl">Amvo</span>', 'amv.o1s':'Ton compagnon dans Amvora. Je te fais visiter en trente secondes.',
  'amv.o2t':'Ton solde <span class="hl">en dollar</span>, et dans ta devise', 'amv.o2s':'Le dollar par défaut, et le rial, l’euro ou le dirham en une touche.',
  'amv.o3t':'Tes factures, <span class="hl3">sans surprise</span>', 'amv.o3s':'Ooredoo, Omantel, Vodafone, Awasr : tout le détail avant de payer.',
  'amv.o4t':'Crédit et crypto <span class="hl2">en quelques secondes</span>', 'amv.o4s':'Envoie du crédit à n’importe quel numéro, achète ou vends du Bitcoin à prix garanti.',
  'amv.o5t':'Chaque <span class="hl">baisa</span> compte', 'amv.o5s':'Calcul exact, Face ID et un reçu avec QR code pour chaque opération.'
});
Object.assign(TR.ar, {
  'amv.tabHome':'الرئيسية', 'amv.tabWallet':'المحفظة', 'amv.tabTel':'الاتصالات', 'amv.tabHist':'السجل', 'amv.tabMe':'حسابي',
  'amv.tel':'الاتصالات', 'amv.telL':'رصيد وفواتير لكل المشغّلين', 'amv.mobile':'جوال', 'amv.fibre':'ألياف · إنترنت منزلي',
  'amv.credit':'رصيد', 'amv.bill':'فاتورة', 'amv.payBill':'ادفع الفاتورة', 'amv.total':'الرصيد الإجمالي',
  'amv.skip':'تخطَّ', 'amv.start':'لنبدأ', 'amv.paid':'مدفوعة',
  'amv.o1t':'مرحبًا، أنا <span class="hl">أمفو</span>', 'amv.o1s':'رفيقك في أمفورا. خذ جولة سريعة معي في ثلاثين ثانية.',
  'amv.o2t':'رصيدك <span class="hl">بالدولار</span>، وبعملتك أيضًا', 'amv.o2s':'الدولار افتراضيًا، وأضف الريال أو اليورو أو الدرهم بلمسة.',
  'amv.o3t':'فواتيرك <span class="hl3">بلا مفاجآت</span>', 'amv.o3s':'أوريدو وعمانتل وفودافون وأوسار: كل التفاصيل قبل أن تدفع.',
  'amv.o4t':'رصيد وعملات رقمية <span class="hl2">في ثوانٍ</span>', 'amv.o4s':'حوّل رصيدًا لأي رقم، واشترِ أو بِع Bitcoin وEthereum بسعر مضمون.',
  'amv.o5t':'كل <span class="hl">بيسة</span> محسوبة', 'amv.o5s':'حساب دقيق، وFace ID، وإيصال برمز QR لكل عملية.'
});

const AmvUI = (() => {
  const skinOn = () => typeof AMV !== 'undefined' && AMV.on();
  const isAdmin = () => { try { return !!(Runtime && Runtime.ctx && Runtime.ctx.role === 'admin'); } catch (e) { return false; } };
  const LOGO = { OOREDOO: 'assets/logos/om-ooredoo.svg', OMANTEL: 'assets/logos/om-omantel.svg', VODAFONE: 'assets/logos/om-vodafone.svg', AWASR: 'assets/logos/om-awasr.png' };
  const NAME = { OOREDOO: { ar: 'أوريدو', fr: 'Ooredoo', en: 'Ooredoo' }, OMANTEL: { ar: 'عمانتل', fr: 'Omantel', en: 'Omantel' }, VODAFONE: { ar: 'فودافون', fr: 'Vodafone', en: 'Vodafone' }, AWASR: { ar: 'أوسار', fr: 'Awasr', en: 'Awasr' } };
  const nm = k => (NAME[k] && (NAME[k][LANG] || NAME[k].en)) || k;
  const logo = (k, cls) => '<span class="amv-logo' + (cls ? ' ' + cls : '') + '"><img src="' + LOGO[k] + '" alt="' + escapeHtml(nm(k)) + '" decoding="async"></span>';

  /* ---------- the tab bar of the maquette ---------- */
  function navHtml(){
    const it = (nav, ic, lbl) => '<a class="nav-item" href="#/' + nav + '" data-nav="' + nav + '"><span class="nav-ic">' + icon(ic, 24) + '</span><span class="nav-lb">' + escapeHtml(lbl) + '</span></a>';
    return '<div class="nav-dock">' + it('home', 'home', t('amv.tabHome')) + it('wallet', 'wallet', t('amv.tabWallet')) +
      (isAdmin() ? it('telecom', 'phone', t('amv.tabTel')) : '') + it('history', 'clock', t('amv.tabHist')) + it('account', 'user', t('amv.tabMe')) + '<i class="nav-ind" aria-hidden="true"></i></div>';
  }
  /* the router's « current tab » for a screen, in the Amvora tab bar */
  function navKey(id, key){
    if (!skinOn()) return key;
    if (/^(topup|topup-done|admin-bills|transfers|telecom)$/.test(id)) return 'telecom';
    if (/^(markets|exchange|spot|networks|asset|deposit|withdraw.*|send-internal.*|trade-.*)$/.test(id)) return 'wallet';
    if (id === 'receipt') return 'history';
    return key;
  }

  /* ---------- Telecom (pgTel of the maquette) ---------- */
  function renderTelecom(){
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const tile = k => '<div class="opt lg">' + logo(k) + '<div><b>' + escapeHtml(nm(k)) + '</b><span class="s">' + escapeHtml(t('amv.mobile')) + '</span></div>' +
      '<div class="duo"><button type="button" class="press p" data-amv-credit="' + k + '">' + escapeHtml(t('amv.credit')) + '</button><button type="button" class="press" data-amv-bill="' + k + '">' + escapeHtml(t('amv.bill')) + '</button></div></div>';
    return '<div class="screen-body amv-pg"><div class="amv-hdr"><h2>' + escapeHtml(t('amv.tel')) + '</h2></div><p class="sub amv-lead">' + escapeHtml(t('amv.telL')) + '</p>' +
      '<div class="opg">' + ['OOREDOO', 'OMANTEL', 'VODAFONE'].map(tile).join('') +
      '<div class="opt lg wide">' + logo('AWASR') + '<div><b>' + escapeHtml(nm('AWASR')) + '</b><span class="s">' + escapeHtml(t('amv.fibre')) + '</span></div>' +
        '<div class="duo" style="grid-template-columns:1fr"><button type="button" class="press p" data-amv-bill="AWASR">' + escapeHtml(t('amv.payBill')) + '</button></div></div></div></div>';
  }
  document.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('#telecom [data-amv-credit]');
    if (c) { try { OMXTopup.state.f.op = c.getAttribute('data-amv-credit'); } catch (x) {} R.go('topup', { force: true }); return; }
    const b = e.target.closest && e.target.closest('#telecom [data-amv-bill]');
    if (b) { try { AdminBills.state.op = b.getAttribute('data-amv-bill'); AdminBills.state.okMsg = ''; } catch (x) {} R.go('admin-bills', { force: true }); }
  });

  /* ---------- welcome with Amvo (showOnb of the maquette), once ---------- */
  const OKEY = 'amv_onb_done';
  const CUR = [['OMR', 'ر.ع', '#E5141B'], ['EUR', '€', '#2E5BFF'], ['GBP', '£', '#5A2A82'], ['AED', 'د.إ', '#00843D'], ['SAR', 'ر.س', '#006C35'], ['KWD', 'د.ك', '#007A3D']];
  function vis(i){
    if (i === 0) return '<div class="ov ov1"><span class="orb"></span><span class="orb o2"></span><img class="om" src="assets/amvora/mascot/mascot.webp" alt="Amvo"><i class="st s1"></i><i class="st s2"></i><i class="st s3"></i><span class="patch"></span></div>';
    if (i === 1) {
      const tot = document.querySelector('[data-omx-total]'), txt = tot ? tot.textContent.trim() : '';
      return '<div class="ov ov2"><div class="ring">' + CUR.map((c, k) => '<span class="rc" style="--k:' + k + '"><span class="cbadge" style="--cc:' + c[2] + '"><b>' + c[1] + '</b></span></span>').join('') + '</div>' +
        '<div class="cen"><small>' + escapeHtml(t('amv.total')) + '</small><b class="num">' + escapeHtml(txt || '—') + '</b></div></div>';
    }
    if (i === 2) return '<div class="ov ov3"><div class="paper"><div class="ph">' + ['OOREDOO', 'OMANTEL', 'VODAFONE', 'AWASR'].map((o, k) => '<span class="lgc" style="--k:' + k + '">' + logo(o) + '</span>').join('') + '</div><i class="ln w1"></i><i class="ln w2"></i><i class="ln w3"></i><span class="laser"></span><span class="stamp">' + escapeHtml(t('amv.paid')) + '</span></div></div>';
    if (i === 3) return '<div class="ov ov4">' + ['BTC', 'ETH', 'USDT', 'SOL', 'XRP', 'BNB'].map((c, k) => '<span class="fc" style="--k:' + k + '"><span class="coin"><img src="assets/crypto/kit/light/' + c + '.svg" alt=""></span></span>').join('') +
      '<div class="ph2 a">' + logo('OOREDOO', 'sq') + '</div><span class="flow"><i></i><i></i><i></i></span><div class="ph2 b">' + logo('OMANTEL', 'sq') + '</div></div>';
    return '<div class="ov ov5"><div class="tk"><span class="ck">' + icon('check', 26) + '</span><i class="ln w1"></i><i class="ln w2"></i></div><img class="pk" src="assets/amvora/mascot/mascot-head.webp" alt=""></div>';
  }
  function showOnb(){
    if (document.getElementById('amv-onb')) return;
    const el = document.createElement('div'); el.className = 'amv-onb onb'; el.id = 'amv-onb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<button type="button" class="skip press" data-onb="skip">' + escapeHtml(t('amv.skip')) + '</button><div class="otr">' +
      [0, 1, 2, 3, 4].map(i => '<section class="os' + (i === 0 ? ' on' : '') + '"><div class="vis">' + vis(i) + '</div><h2>' + t('amv.o' + (i + 1) + 't') + '</h2><p>' + escapeHtml(t('amv.o' + (i + 1) + 's')) + '</p></section>').join('') + '</div>' +
      '<div class="ofoot"><div class="dots">' + [0, 1, 2, 3, 4].map(i => '<i class="' + (i === 0 ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<button type="button" class="onx press" data-onb="next" aria-label="' + escapeHtml(t('amv.start')) + '"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" class="bgc"/><circle cx="30" cy="30" r="27" class="pr"/></svg><span class="ar">' + icon('chev', 22) + '</span><span class="go">' + escapeHtml(t('amv.start')) + '</span></button></div>';
    document.body.appendChild(el);
    const tr = el.querySelector('.otr'), rtl = () => document.documentElement.dir === 'rtl'; let cur = 0;
    const set = i => { cur = i; el.querySelectorAll('.os').forEach((s, k) => s.classList.toggle('on', k === i)); el.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i));
      el.querySelector('.pr').style.strokeDashoffset = String(170 * (1 - (i + 1) / 5)); el.classList.toggle('last', i === 4); };
    const close = () => { try { localStorage.setItem(OKEY, '1'); } catch (x) {} el.classList.add('out'); setTimeout(() => el.remove(), 700); };
    let lock = 0;   /* while a « next » scroll is running, the scroll position is not the page shown */
    tr.addEventListener('scroll', () => { if (Date.now() < lock) return; const i = Math.round(Math.abs(tr.scrollLeft) / tr.clientWidth); if (i !== cur) set(i); }, { passive: true });
    el.addEventListener('click', e => { const b = e.target.closest('[data-onb]'); if (!b) return;
      if (b.getAttribute('data-onb') === 'skip' || cur === 4) { close(); return; }
      lock = Date.now() + 800; tr.scrollTo({ left: (rtl() ? -1 : 1) * (cur + 1) * tr.clientWidth, behavior: 'smooth' }); set(cur + 1); });
    set(0);
  }
  R.register({ telecom: renderTelecom });
  R.on(info => {
    if (!info || info.id !== 'home' || !skinOn()) return;
    let done = false; try { done = localStorage.getItem(OKEY) === '1' || !!window.__AMV_NO_ONB; } catch (x) { done = true; }
    /* the Amvora shell (/amv/, js/features/amv-bridge.js) has its own presentation: never show both */
    if (!done) setTimeout(() => { if (!document.documentElement.classList.contains('amv-on')) showOnb(); }, 600);
  });
  return { navHtml, navKey, showOnb };
})();
