'use strict';

/* ============================================================
   SETTINGS AFTER THE OWNER'S KIT (17.6.0, 04_iOS27_UI_KIT §5): profile card, five labelled groups, coloured 30 px icon squares (7 px corners),
   value on the right, chevron; Appearance (visual 3-thumbnail choice), Glass effect (slider), Language (own-language names, tick), Display currency
   — as sheets; sign-out in its own group with a confirmation sheet. Every action calls the same engines as before (preferences document, auth, router).
   ============================================================ */
const KitSettings = (() => {
  const TXT = {
    en: { me: 'Personal information', profile: 'Profile', admin: 'Admin control', acc: 'Account', sec: 'Security', pref: 'Preferences', help: 'Help', about: 'About', id: 'Identity verification', qr: 'My receiving QR code', pin: '6-digit code', pw: 'Password', dev: 'Devices and sessions',
      look: 'Appearance', glass: 'Glass effect', lang: 'Language', cur: 'Display currency', notif: 'Notifications', hc: 'Help centre', sup: 'Contact support', rep: 'Report a problem', terms: 'Terms and policies', priv: 'Privacy', risk: 'Risk warning', ver: 'App version',
      auto: 'Automatic', light: 'Light', dark: 'Dark', ultra: 'Ultra clear', tinted: 'Tinted', glassD: 'Transparency of the glass bars and buttons', out: 'Sign out', outQ: 'Sign out of Amvora?', outD: 'You will need your e-mail and password to sign in again.', cancel: 'Cancel',
      riskT: 'Crypto prices are volatile: the value of your assets can fall as well as rise. Only use money you can afford to lose.', verified: 'Verified', soon: 'Not verified', copy: 'Copy ID', sess: 'Sessions', bank: 'Bank accounts', net: 'Networks', conf: 'Confirm before sending', vib: 'Vibration', desk: 'Desktop layout' },
    fr: { me: 'Informations personnelles', profile: 'Profil', admin: 'Contrôle administrateur', acc: 'Compte', sec: 'Sécurité', pref: 'Préférences', help: 'Aide', about: 'À propos', id: 'Vérification d’identité', qr: 'Mon QR de réception', pin: 'Code à 6 chiffres', pw: 'Mot de passe', dev: 'Appareils et sessions',
      look: 'Apparence', glass: 'Effet verre', lang: 'Langue', cur: 'Devise d’affichage', notif: 'Notifications', hc: 'Centre d’aide', sup: 'Contacter le support', rep: 'Signaler un problème', terms: 'Conditions et politiques', priv: 'Confidentialité', risk: 'Avertissement sur les risques', ver: 'Version de l’app',
      auto: 'Automatique', light: 'Clair', dark: 'Sombre', ultra: 'Ultra clair', tinted: 'Teinté', glassD: 'Transparence des barres et boutons en verre', out: 'Se déconnecter', outQ: 'Se déconnecter de Amvora ?', outD: 'Il faudra votre e-mail et votre mot de passe pour vous reconnecter.', cancel: 'Annuler',
      riskT: 'Les prix des cryptos sont volatils : la valeur de vos actifs peut baisser comme monter. N’utilisez que de l’argent que vous pouvez vous permettre de perdre.', verified: 'Vérifié', soon: 'Non vérifié', copy: 'Copier l’ID', sess: 'Sessions', bank: 'Comptes bancaires', net: 'Réseaux', conf: 'Confirmer avant l’envoi', vib: 'Vibration', desk: 'Mise en page bureau' },
    ar: { me: 'المعلومات الشخصية', profile: 'الملف الشخصي', admin: 'لوحة التحكم الإدارية', acc: 'الحساب', sec: 'الأمان', pref: 'التفضيلات', help: 'المساعدة', about: 'حول', id: 'التحقق من الهوية', qr: 'رمز QR للاستلام', pin: 'الرمز السري من 6 أرقام', pw: 'كلمة المرور', dev: 'الأجهزة والجلسات',
      look: 'المظهر', glass: 'تأثير الزجاج', lang: 'اللغة', cur: 'عملة العرض', notif: 'الإشعارات', hc: 'مركز المساعدة', sup: 'التواصل مع الدعم', rep: 'الإبلاغ عن مشكلة', terms: 'الشروط والسياسات', priv: 'الخصوصية', risk: 'تنبيه المخاطر', ver: 'إصدار التطبيق',
      auto: 'تلقائي', light: 'فاتح', dark: 'داكن', ultra: 'شفاف جدًا', tinted: 'ملوّن', glassD: 'شفافية الأشرطة والأزرار الزجاجية', out: 'تسجيل الخروج', outQ: 'تسجيل الخروج من Amvora؟', outD: 'ستحتاج إلى بريدك الإلكتروني وكلمة مرورك لتسجيل الدخول من جديد.', cancel: 'إلغاء',
      riskT: 'أسعار العملات الرقمية متقلبة: قد تنخفض قيمة أصولك كما قد ترتفع. استخدم فقط مبلغًا يمكنك تحمّل خسارته.', verified: 'موثّق', soon: 'غير موثّق', copy: 'نسخ المعرّف', sess: 'الجلسات', bank: 'الحسابات المصرفية', net: 'الشبكات', conf: 'التأكيد قبل الإرسال', vib: 'الاهتزاز', desk: 'تخطيط سطح المكتب' }
  };
  /* 18.1.0 — wording copied from the owner's 06_reglages-profil, word for word */
  Object.assign(TXT.fr, { acc:'Compte', sec:'Sécurité', pref:'Préférences', help:'Aide', about:'À propos', me:'Informations personnelles', id:'Vérification d’identité', verified:'Vérifié', qr:'Mon QR de réception', pin:'Code à 6 chiffres', on:'Activé', off:'Désactivée',
    mfa:'Double authentification', pw:'Mot de passe', dev:'Appareils et sessions', look:'Apparence', glass:'Effet verre', lang:'Langue', cur:'Devise d’affichage', notif:'Notifications', hc:'Centre d’aide', sup:'Contacter le support', rep:'Signaler un problème',
    terms:'Conditions d’utilisation', priv:'Confidentialité', risk:'Avertissement sur les risques', ver:'Version', out:'Se déconnecter', outQ:'Voulez-vous vraiment vous déconnecter de Amvora sur cet appareil ?' });
  Object.assign(TXT.en, { acc:'Account', sec:'Security', pref:'Preferences', help:'Help', about:'About', me:'Personal information', id:'Identity verification', verified:'Verified', qr:'My receive QR', pin:'6-digit code', on:'On', off:'Off',
    mfa:'Two-step verification', pw:'Password', dev:'Devices and sessions', look:'Appearance', glass:'Glass effect', lang:'Language', cur:'Display currency', notif:'Notifications', hc:'Help centre', sup:'Contact support', rep:'Report a problem',
    terms:'Terms of use', priv:'Privacy', risk:'Risk warning', ver:'Version', out:'Sign out', outQ:'Do you really want to sign out of Amvora on this device?' });
  Object.assign(TXT.ar, { acc:'الحساب', sec:'الأمان', pref:'التفضيلات', help:'المساعدة', about:'حول', me:'المعلومات الشخصية', id:'التحقق من الهوية', verified:'موثّق', qr:'رمز الاستلام QR', pin:'الرمز المكوّن من 6 أرقام', on:'مفعّل', off:'غير مفعّلة',
    mfa:'التحقق بخطوتين', pw:'كلمة المرور', dev:'الأجهزة والجلسات', look:'المظهر', glass:'تأثير الزجاج', lang:'اللغة', cur:'عملة العرض', notif:'الإشعارات', hc:'مركز المساعدة', sup:'التواصل مع الدعم', rep:'الإبلاغ عن مشكلة',
    terms:'شروط الاستخدام', priv:'الخصوصية', risk:'تحذير المخاطر', ver:'الإصدار', out:'تسجيل الخروج', outQ:'هل تريد حقًا تسجيل الخروج من Amvora على هذا الجهاز؟' });
  const k = key => (TXT[LANG] || TXT.en)[key] || TXT.en[key] || key;
  /* glass amount: 0 = ultra clear … 1 = tinted (kept on this device) */
  const GKEY = 'dyt_glass';
  function glassGet(){ try { const v = parseFloat(localStorage.getItem(GKEY)); return isFinite(v) ? Math.max(0, Math.min(1, v)) : .5; } catch (e) { return .5; } }
  function glassApply(v){ document.documentElement.style.setProperty('--glass-amount', String(v)); }
  glassApply(glassGet());
  const SUPPORT = 'yordigitalefinance@gmail.com';
  /* coloured icon squares (30 px, 7 px corners, white glyph) */
  const SQ_DYT = { gray: '#8E8E93', blue: '#0088FF', green: '#34C759', red: '#FF383C', orange: '#FF8D28', purple: '#6155F5', teal: '#00C3D0', lime: '#D7E600' };   /* 18.1.0: the colours of the owner's 06_reglages-profil */
  /* 20.9.0 — sous Amvora, les huit carrés ne sont plus ceux d'iOS (bleu, vert, violet, cyan, citron vert) : la marque n'a qu'une famille.
     Ils gardent leur rôle — huit repères qu'on distingue d'un coup d'œil — mais sur une seule échelle, du rouge profond au gris ardoise,
     plus l'unique orangé d'attente. Les noms des clés ne bougent pas : chaque ligne des réglages garde le sien. */
  const SQ_AMV = { gray: '#55555E', blue: '#8B94A6', green: '#E5141B', red: '#F04438', orange: '#F79009', purple: '#A30008', teal: '#6F788B', lime: '#FF3B3B' };
  const sq = (c, ic) => { const dyt = document.documentElement.getAttribute('data-skin') === 'dyt';
    return '<span class="kr-i" style="background:' + (dyt ? SQ_DYT : SQ_AMV)[c] + (dyt && c === 'lime' ? ';color:#090909' : '') + '">' + icon(ic, 17) + '</span>'; };
  const row = (c, ic, title, o) => { o = o || {}; if (o.plain) return '<div class="kr kr-plain no-ic"><span class="kr-t">' + escapeHtml(title) + '</span><span class="kr-v ltr">' + escapeHtml(o.value || '') + '</span></div>';
    const attr = o.nav ? ' data-nav="' + o.nav + '"' : o.k ? ' data-k="' + o.k + '"' : o.px ? ' data-px="' + o.px + '"' : o.action ? ' data-action="' + o.action + '"' : '';
    return '<button type="button" class="kr"' + attr + (o.copy ? ' data-copy="' + escapeHtml(o.copy) + '"' : '') + '>' + (c ? sq(c, ic) : '') + '<span class="kr-t">' + escapeHtml(title) + '</span>' +
      (o.value ? '<span class="kr-v">' + escapeHtml(o.value) + '</span>' : '') + '<span class="kr-chev dir-flip">' + icon('chev', 16) + '</span></button>'; };
  const tog = (c, ic, title, checked, action) => '<button type="button" class="kr settings-row" data-action="' + action + '" role="switch" aria-checked="' + (checked ? 'true' : 'false') + '">' + sq(c, ic) + '<span class="kr-t">' + escapeHtml(title) + '</span><span class="switch" aria-hidden="true"></span></button>';
  const grp = (title, inner) => '<h2 class="kg-h">' + escapeHtml(title) + '</h2><div class="kg">' + inner + '</div>';
  const modeName = m => k(m === 'system' ? 'auto' : m);
  const langName = l => l === 'fr' ? 'Français' : l === 'ar' ? 'العربية' : 'English';

  function render(opts){
    opts = opts || {};
    const setts = Runtime.settings || {}, sec = Runtime.security || {}, p = Runtime.profile || {}, yid = dispId(Runtime.ctx.yorId || '');
    const name = ((p.firstName || '') + ' ' + (p.lastName || '')).trim() || '—', kyc = String((p.kyc && p.kyc.status) || '').toUpperCase(), verified = kyc === 'VERIFIED' || kyc === 'APPROVED';
    const isAdmin = Runtime.ctx && Runtime.ctx.role === 'admin';
    const notifsOn = setts.notifications !== false, vibOn = setts.vibration !== false, txOn = sec.transactionConfirmationRequired !== false;
    let h = '<div class="screen-body set-body kit-set">' +
      (opts.tab ? '<h1 class="ks-large">' + escapeHtml(k('profile')) + '</h1>' : '<div class="w-title lt-title"><button class="w-sq" data-action="back" aria-label="' + escapeHtml(t('ui.back')) + '"><span class="dir-flip" style="display:inline-flex">' + icon('back', 22) + '</span></button><h1>' + escapeHtml(t('settings.title')) + '</h1><span class="w-sp"></span></div>') +
      '<section class="k-me dyt-me-card"><button type="button" class="k-me-go" data-nav="profile">' + /* 20.9.0 — sans photo, ce sont les initiales de la personne, comme partout ailleurs dans l'application (pxAvatar).
       La mascotte DYT tenait cette place : ce n'est pas une illustration ici, c'est l'emplacement d'identité de quelqu'un,
       et la maquette du propriétaire n'a pas de mascotte. Elle reste sur le site et l'accueil, où le propriétaire l'a voulue. */
      (typeof pxAvatar === 'function' ? pxAvatar(p) : '<span class="px-ava">' + escapeHtml((typeof pxInitials === 'function' ? pxInitials(p) : '')) + '</span>') +
        '<span class="k-me-body"><b class="k-name">' + escapeHtml(name) + (verified ? ' <span class="k-badge">' + escapeHtml(k('verified')) + '</span>' : '') + (isAdmin ? ' <span class="k-ad">ADMIN</span>' : '') + '</b>' + (p.email ? '<small class="ltr" dir="ltr">' + escapeHtml(p.email) + '</small>' : '') + '</span><span class="kr-chev dir-flip">' + icon('chev', 16) + '</span></button>' +
        '<div class="k-me-foot"><button type="button" class="k-id ltr" data-action="copy" data-copy="' + escapeHtml(yid) + '" aria-label="' + escapeHtml(k('copy') + ' ' + yid) + '"><span>Amvora ID · ' + escapeHtml(yid) + '</span>' + icon('copy', 13) + '</button></div></section>';
    /* 18.1.0 — groups, rows, colours and order of the owner's 06_reglages-profil; every row opens a real page or sheet */
    h += grp(k('acc'), row('blue', 'user', k('me'), { nav: 'profile' }) + row('green', 'shield', k('id'), { nav: 'profile', value: verified ? k('verified') : k('soon') }) + row('lime', 'qr', k('qr'), { nav: 'deposit' }) +
      (isAdmin ? row('purple', 'shield', k('admin'), { nav: 'dy-control' }) : ''));
    h += '<div id="set-a-sec" class="w-anchor"></div>' + grp(k('sec'), row('red', 'lock', k('pin'), { px: 'pin', value: '\u200B' }).replace('class="kr-v"', 'class="kr-v" data-pin-v') +
      (typeof Mfa !== 'undefined' ? Mfa.row().replace(/<div class="tile">[\s\S]*?<\/div>/, sq('orange', 'device')).replace('class="settings-row mfa-row', 'class="kr mfa-row').replace(/<div class="settings-row-body"><div class="settings-row-title">([\s\S]*?)<\/div><div class="settings-row-sub">[\s\S]*?<\/div><\/div>/, '<span class="kr-t">' + escapeHtml(k('mfa')) + '</span>').replace(/<span class="settings-value[^"]*">([\s\S]*?)<\/span>/, '<span class="kr-v">$1</span>') : '') +
      row('gray', 'key', k('pw'), { k: 'password' }) + row('blue', 'device', k('dev'), { nav: 'devices' }));   /* 18.1.1 (owner): « Confirmation avant envoi » retirée — elle n'était lue par aucune opération */
    h += '<div id="set-a-notif" class="w-anchor"></div><div id="set-a-look" class="w-anchor"></div>' + grp(k('pref'),
      row('purple', 'sparkle', k('look'), { k: 'look', value: modeName(savedThemeMode()) }) + row('teal', 'sparkle', k('glass'), { k: 'glass', value: Math.round(glassGet() * 100) + '\u00A0%' }) + row('blue', 'globe', k('lang'), { k: 'lang', value: langName(LANG) }) +
      row('green', 'banknote', k('cur'), { k: 'cur', value: displayCurrency() }) + row('red', 'bell', k('notif'), { k: 'notifs' }));
    h += grp(k('help'), row('gray', 'help', k('hc'), { nav: 'help' }) + row('gray', 'mail', k('sup'), { k: 'support' }) + row('gray', 'warn', k('rep'), { k: 'report' }));
    h += grp(k('about'), row('', '', k('terms'), { nav: 'about' }) + row('', '', k('priv'), { nav: 'privacy' }) + row('', '', k('risk'), { k: 'risk' }) + row('', '', k('ver'), { plain: true, value: CONFIG.APP.version }));
    h += '<div class="kg kg-out"><button type="button" class="kr kr-out" data-k="logout">' + escapeHtml(k('out')) + '</button></div><div style="height:var(--sp-6)"></div></div>';
    setTimeout(() => { try { if (typeof PinEngine !== 'undefined' && PinEngine.hasPin) Promise.resolve(PinEngine.hasPin()).then(has => { document.querySelectorAll('[data-pin-v]').forEach(el => { el.textContent = has ? k('on') : has === false ? k('off') : ''; }); }); } catch (e) {} }, 0);
    return h;
  }

  /* ---------- sheets ---------- */
  const sheet = (title, body) => R.overlay.open('<div class="omx-sheet ks-sheet"><h2>' + escapeHtml(title) + '</h2>' + body + '</div>', { kind: 'sheet' });
  const tick = on => on ? '<span class="ks-tick">' + icon('check', 18) + '</span>' : '';
  const opt = (attrs, title, sub, on) => '<button type="button" class="ks-opt"' + attrs + ' aria-pressed="' + on + '"><span class="ks-ot"><b>' + escapeHtml(title) + '</b>' + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '') + '</span>' + tick(on) + '</button>';
  async function savePref(patch){
    const uid = UserContext.requireCtx().uid;
    await UserDataEngine.writeDoc(uid, 'preferences', Object.assign({}, Runtime.settings, patch));
    Object.assign(Runtime.settings, patch);
  }
  const phone = (m) => '<span class="ks-ph ks-ph-' + m + '"><i></i><i></i><i></i></span>';
  function openLook(){
    const cur = savedThemeMode();
    const cards = ['system', 'light', 'dark'].map(m => '<button type="button" class="ks-th" data-th="' + m + '" aria-pressed="' + (cur === m) + '">' + phone(m) + '<b>' + escapeHtml(modeName(m)) + '</b><span class="ks-dot">' + (cur === m ? icon('check', 14) : '') + '</span></button>').join('');
    /* 20.3.0 — Style: Amvora (default) or the previous look.
       20.9.0 — on lit l'attribut plutôt que AMV.on() : depuis la matière « Liquid Glass », AMV.on() dit si la GALAXIE tourne,
       pas quelle peau est choisie (sous le verre la galaxie se tait, mais la peau reste Amvora). */
    const skinOn = document.documentElement.getAttribute('data-skin') !== 'dyt', styleT = LANG === 'ar' ? 'النمط' : LANG === 'fr' ? 'Style' : 'Style';
    const styleBlock = '<h3 class="ks-p" style="margin:16px 4px 8px;font-weight:600">' + styleT + '</h3><div class="ks-list">' + [['amvora', 'Amvora'], ['dyt', 'DYT']].map(([v, n]) => '<button type="button" class="ks-opt" data-skin-set="' + v + '" aria-pressed="' + ((v === 'amvora') === skinOn) + '"><span class="ks-ot"><b>' + n + '</b></span>' + tick((v === 'amvora') === skinOn) + '</button>').join('') + '</div>';
    /* 20.9.0 — Matière : « Liquid Glass » (la maquette du propriétaire, par défaut) ou l'aspect Amvora d'avant.
       Le bloc n'apparaît que sous la peau Amvora : la matière ne se pose pas sur le style DYT, qui reste exactement lui-même. */
    const glassOn = document.documentElement.getAttribute('data-mat') === 'glass';
    const matT = LANG === 'ar' ? 'المادة' : LANG === 'fr' ? 'Matière' : 'Material';
    const matSub = LANG === 'ar' ? 'زجاج سائل فوق خلفية حيّة' : LANG === 'fr' ? 'Verre liquide sur un fond vivant' : 'Liquid glass over a living backdrop';
    const matBlock = '<h3 class="ks-p" style="margin:16px 4px 8px;font-weight:600">' + matT + '</h3><div class="ks-list">'
      + [['glass', 'Liquid Glass', matSub], ['plain', 'Amvora', '']].map(([v, n, sub]) => '<button type="button" class="ks-opt" data-mat-set="' + v + '" aria-pressed="' + ((v === 'glass') === glassOn) + '"><span class="ks-ot"><b>' + n + '</b>'
        + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '') + '</span>' + tick((v === 'glass') === glassOn) + '</button>').join('') + '</div>';
    const close = sheet(k('look'), '<div class="ks-ths">' + cards + '</div>' + styleBlock + (skinOn ? matBlock : ''));
    document.querySelectorAll('#ov-root [data-skin-set]').forEach(b => { b.onclick = () => { const v = b.getAttribute('data-skin-set'); if (typeof AMV !== 'undefined') AMV.set(v); close(); }; });
    document.querySelectorAll('#ov-root [data-mat-set]').forEach(b => { b.onclick = () => { const v = b.getAttribute('data-mat-set'); if (typeof AMVGlass !== 'undefined') AMVGlass.set(v); close(); }; });
    document.querySelectorAll('#ov-root .ks-th').forEach(b => { b.onclick = async () => {
      const th = b.getAttribute('data-th'), prev = savedThemeMode(); if (th === prev) return;
      const swap = () => { applyTheme(th); };
      /* 20.0.0 — the new theme spreads in a circle from the tapped button (View Transitions); instant with « reduce motion » or an old browser */
      try {
        const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        if (document.startViewTransition && !reduce) {
          const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, root = document.documentElement;
          root.style.setProperty('--tx', x + 'px'); root.style.setProperty('--ty', y + 'px');
          root.style.setProperty('--tr', Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 'px');
          root.setAttribute('data-theme-fx', '1');
          const vt = document.startViewTransition(swap);
          vt.finished.then(() => root.removeAttribute('data-theme-fx'), () => root.removeAttribute('data-theme-fx'));
        } else swap();
      } catch (e) { swap(); document.documentElement.removeAttribute('data-theme-fx'); }
      document.querySelectorAll('#ov-root .ks-th').forEach(c => { const on = c === b; c.setAttribute('aria-pressed', on); c.querySelector('.ks-dot').innerHTML = on ? icon('check', 14) : ''; });
      const v = document.querySelector(':is(#settings,#account) [data-k="look"] .kr-v'); if (v) v.textContent = modeName(th);
      try { await savePref({ theme: th }); } catch (e) { applyTheme(prev); toast(t('errors.UNKNOWN_ERROR'), 'error'); }
    }; });
  }
  function openGlass(){
    const v = glassGet();
    sheet(k('glass'), '<p class="ks-p">' + escapeHtml(k('glassD')) + '</p><div class="ks-sl"><small>' + escapeHtml(k('ultra')) + '</small><input type="range" min="0" max="100" value="' + Math.round(v * 100) + '" aria-label="' + escapeHtml(k('glass')) + '"><small>' + escapeHtml(k('tinted')) + '</small></div>');
    const r = document.querySelector('#ov-root .ks-sl input'); if (r) r.oninput = () => { const x = r.value / 100; glassApply(x); try { localStorage.setItem(GKEY, String(x)); } catch (e) {} const gv = document.querySelector(':is(#settings,#account) [data-k="glass"] .kr-v'); if (gv) gv.textContent = r.value + '\u00A0%'; };
  }
  function openLang(){
    const rows = ['en', 'ar', 'fr'].map(l => opt(' data-l="' + l + '"', langName(l), l === LANG ? '' : (({ en: { fr: 'Anglais', ar: 'الإنجليزية' }, ar: { en: 'Arabic', fr: 'Arabe' }, fr: { en: 'French', ar: 'الفرنسية' } })[l] || {})[LANG] || '', l === LANG)).join('');
    const close = sheet(k('lang'), '<div class="ks-list">' + rows + '</div>');
    document.querySelectorAll('#ov-root [data-l]').forEach(b => { b.onclick = async () => {
      const l = b.getAttribute('data-l'); if (l === LANG) { close(); return; }
      LANG = l; DeviceLang.set(l); try { await savePref({ language: l }); } catch (e) {}
      applyI18n(); close(); if (R.current() === 'settings' || R.current() === 'account') R.go(R.current(), { force: true });
    }; });
  }
  function openCur(){
    const cur = displayCurrency();
    const close = sheet(k('cur'), '<div class="ks-list">' + ['OMR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'XOF', 'XAF', 'QAR', 'EGP'].map(c => opt(' data-c="' + c + '"', c, '', c === cur)).join('') + '</div>');
    document.querySelectorAll('#ov-root [data-c]').forEach(b => { b.onclick = async () => {
      const c = b.getAttribute('data-c'); try { await savePref({ primaryCurrency: c }); toast(c, 'success'); } catch (e) { toast(t('errors.UNKNOWN_ERROR'), 'error'); }
      close(); const v = document.querySelector(':is(#settings,#account) [data-k="cur"] .kr-v'); if (v) v.textContent = c;
    }; });
  }
  function openNotifs(){
    const setts = Runtime.settings || {};
    sheet(k('notif'), '<div class="kg ks-tg">' + tog('red', 'bell', k('notif'), setts.notifications !== false, 'settings-toggle-notifs') + (typeof Push !== 'undefined' ? Push.rowHtml() : '') +
      tog('orange', 'vibrate', k('vib'), setts.vibration !== false, 'settings-toggle-vibration') + tog('gray', 'device', k('desk'), LayoutMode.isDesktop(), 'layout-toggle') + (typeof PxInstall !== 'undefined' ? PxInstall.settingsRow() : '') + '</div>');
  }
  function openRisk(){ sheet(k('risk'), '<p class="ks-p">' + escapeHtml(k('riskT')) + '</p>'); }
  function openLogout(){
    const close = sheet(k('outQ'), '<p class="ks-p">' + escapeHtml(k('outD')) + '</p><button type="button" class="btn btn-danger-fill" data-lo="1">' + escapeHtml(k('out')) + '</button><button type="button" class="btn btn-secondary" data-lo="0" style="margin-top:8px">' + escapeHtml(k('cancel')) + '</button>');
    document.querySelectorAll('#ov-root [data-lo]').forEach(b => { b.onclick = async () => {
      close(); if (b.getAttribute('data-lo') !== '1') return;
      await AuthEngine.signOut(); toast(t('profile.logout'), 'success'); R.go('login', { reset: true, force: true });
    }; });
  }
  function onClick(e){
    const el = e.target.closest && e.target.closest(':is(#settings,#account) [data-k]'); if (!el) return;
    const a = el.getAttribute('data-k');
    if (a === 'look') openLook(); else if (a === 'glass') openGlass(); else if (a === 'lang') openLang(); else if (a === 'cur') openCur(); else if (a === 'risk') openRisk(); else if (a === 'notifs') openNotifs(); else if (a === 'logout') openLogout();
    else if (a === 'password') { try { openRecovery(); } catch (er) {} }
    else if (a === 'support') location.href = 'mailto:' + SUPPORT;
    else if (a === 'report') location.href = 'mailto:' + SUPPORT + '?subject=' + encodeURIComponent('Amvora — ' + k('rep'));
  }
  document.addEventListener('click', onClick);
  return { render, glassGet };
})();
