'use strict';

/* ============================================================
   Amvora 19.2 — IDENTITY VERIFICATION (screen « verify »)
   The person sends the front and back of an ID and a selfie (private bucket « kyc-docs », folder = their own id), then kyc_submit records the request.
   A new account whose first crypto withdrawal was held (crypto_withdraw_holds) can open the form only from `hold.opens_at` (the server refuses before: kyc_not_open).
   The answer arrives by e-mail and in the app; its publication time is decided by the server (kyc_status.verdict_not_before) — never by this screen.
   ============================================================ */
Object.assign(TR.en, {
  'kv.t':'Identity verification','kv.lead':'To protect your account, send a photo of your ID (front and back) and a selfie. The photos stay private.',
  'kv.front':'ID — front','kv.back':'ID — back','kv.selfie':'Selfie','kv.pick':'Choose or take a photo','kv.change':'Change','kv.send':'Send for verification','kv.sending':'Sending…',
  'kv.sentT':'Documents received','kv.sentD':'Our team is reviewing them. You will receive the answer by e-mail.','kv.sentAt':'Answer expected from {t}',
  'kv.okT':'Identity verified','kv.okD':'Your account is verified. You can now withdraw your crypto.',
  'kv.rejT':'Your last verification was not accepted','kv.rejD':'You can send a new one below.','kv.reason':'Reason',
  'kv.waitT':'The verification opens soon','kv.waitD':'For your security the verification opens on {t}. We also sent you an e-mail.','kv.back2':'Back',
  'kv.err.photos':'Add the three photos.','kv.err.type':'Choose an image file.','kv.load':'Loading…','kv.loadErr':'Could not load. Try again.','kv.retry':'Try again',
  'kv.e.kyc_not_open':'The verification is not open yet.','kv.e.request_pending':'A verification is already being reviewed.','kv.e.already_verified':'Your identity is already verified.','kv.e.invalid_media':'The photos are not valid. Try again.','kv.e.upload':'A photo could not be uploaded. Check your connection and try again.','kv.e.generic':'The verification could not be sent.',
  'kv.lockDo':'Finish this step to open your account. The other pages open once your identity is verified.','kv.lockWait':'Your account opens by itself once your identity is verified. Until then, this page stays on hold.',
  'kv.sentToast':'Documents sent','px.kycOpen':'Verify my identity'
});
Object.assign(TR.fr, {
  'kv.t':'Vérification d’identité','kv.lead':'Pour protéger votre compte, envoyez une photo de votre pièce d’identité (recto et verso) et un selfie. Les photos restent privées.',
  'kv.front':'Pièce d’identité — recto','kv.back':'Pièce d’identité — verso','kv.selfie':'Selfie','kv.pick':'Choisir ou prendre une photo','kv.change':'Changer','kv.send':'Envoyer pour vérification','kv.sending':'Envoi…',
  'kv.sentT':'Documents reçus','kv.sentD':'Notre équipe les examine. Vous recevrez la réponse par e-mail.','kv.sentAt':'Réponse attendue à partir du {t}',
  'kv.okT':'Identité vérifiée','kv.okD':'Votre compte est vérifié. Vous pouvez maintenant retirer vos cryptos.',
  'kv.rejT':'Votre dernière vérification n’a pas été acceptée','kv.rejD':'Vous pouvez en envoyer une nouvelle ci-dessous.','kv.reason':'Motif',
  'kv.waitT':'La vérification s’ouvre bientôt','kv.waitD':'Pour votre sécurité, la vérification s’ouvre le {t}. Nous vous avons aussi envoyé un e-mail.','kv.back2':'Retour',
  'kv.err.photos':'Ajoutez les trois photos.','kv.err.type':'Choisissez un fichier image.','kv.load':'Chargement…','kv.loadErr':'Chargement impossible. Réessayez.','kv.retry':'Réessayer',
  'kv.e.kyc_not_open':'La vérification n’est pas encore ouverte.','kv.e.request_pending':'Une vérification est déjà en cours d’examen.','kv.e.already_verified':'Votre identité est déjà vérifiée.','kv.e.invalid_media':'Les photos ne sont pas valides. Réessayez.','kv.e.upload':'Une photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.','kv.e.generic':'La vérification n’a pas pu être envoyée.',
  'kv.lockDo':'Terminez cette étape pour ouvrir votre compte. Les autres pages s’ouvrent une fois votre identité vérifiée.','kv.lockWait':'Votre compte s’ouvrira tout seul une fois votre identité vérifiée. D’ici là, cette page reste en attente.',
  'kv.sentToast':'Documents envoyés','px.kycOpen':'Vérifier mon identité'
});
Object.assign(TR.ar, {
  'kv.t':'التحقق من الهوية','kv.lead':'لحماية حسابك، أرسل صورة هويتك (الوجه والظهر) وصورة شخصية. تبقى الصور خاصة.',
  'kv.front':'الهوية — الوجه','kv.back':'الهوية — الظهر','kv.selfie':'صورة شخصية','kv.pick':'اختر صورة أو التقطها','kv.change':'تغيير','kv.send':'إرسال للتحقق','kv.sending':'جارٍ الإرسال…',
  'kv.sentT':'تم استلام الوثائق','kv.sentD':'يراجعها فريقنا. ستصلك الإجابة عبر البريد الإلكتروني.','kv.sentAt':'الإجابة متوقعة اعتباراً من {t}',
  'kv.okT':'تم التحقق من الهوية','kv.okD':'حسابك موثّق. يمكنك الآن سحب عملاتك الرقمية.',
  'kv.rejT':'لم يتم قبول آخر تحقق','kv.rejD':'يمكنك إرسال تحقق جديد أدناه.','kv.reason':'السبب',
  'kv.waitT':'سيُفتح التحقق قريباً','kv.waitD':'لأمانك، يُفتح التحقق في {t}. أرسلنا لك أيضاً رسالة بريد إلكتروني.','kv.back2':'رجوع',
  'kv.err.photos':'أضف الصور الثلاث.','kv.err.type':'اختر ملف صورة.','kv.load':'جارٍ التحميل…','kv.loadErr':'تعذّر التحميل. حاول مرة أخرى.','kv.retry':'إعادة المحاولة',
  'kv.e.kyc_not_open':'التحقق غير مفتوح بعد.','kv.e.request_pending':'يوجد تحقق قيد المراجعة بالفعل.','kv.e.already_verified':'تم التحقق من هويتك بالفعل.','kv.e.invalid_media':'الصور غير صالحة. حاول مرة أخرى.','kv.e.upload':'تعذّر رفع صورة. تحقق من اتصالك وحاول مرة أخرى.','kv.e.generic':'تعذّر إرسال التحقق.',
  'kv.lockDo':'أكمل هذه الخطوة لفتح حسابك. تُفتح بقية الصفحات بعد توثيق هويتك.','kv.lockWait':'يُفتح حسابك تلقائياً بعد توثيق هويتك. وحتى ذلك الحين تبقى هذه الصفحة قيد الانتظار.',
  'kv.sentToast':'تم إرسال الوثائق','px.kycOpen':'التحقق من هويتي'
});

const OMXKyc = (() => {
  const S = { st: null, err: false, loading: false, files: {}, busy: false, msg: '' };
  const KINDS = ['front', 'back', 'selfie'];
  const dt = iso => { try { return new Date(iso).toLocaleString(LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch(e){ return ''; } };
  const errKey = e => { const m = String(e && (e.message || e.code) || e || ''); const k = (m.match(/[a-z_]{5,}/g) || []).find(x => TR.en['kv.e.' + x]); return 'kv.e.' + (k || 'generic'); };

  async function load(){
    if (S.loading) return;
    S.loading = true;
    try { const { data, error } = await sb.rpc('kyc_status'); if (error) throw error; S.st = data || {}; S.err = false; }
    catch(e){ S.err = true; console.warn('[kyc] status', e); }
    finally { S.loading = false; }
  }
  const card = (ic, title, body, extra) => '<section class="omx-card omx-block big">' + icon(ic, 40) + '<b>' + escapeHtml(title) + '</b>' + (body ? '<p>' + escapeHtml(body) + '</p>' : '') + (extra || '') + '</section>';
  const locked = () => typeof KycLock !== 'undefined' && KycLock.on();
  const homeBtn = () => locked() ? '' : '<div class="omx-btns"><button class="btn btn-secondary" data-nav="withdraw">' + escapeHtml(t('kv.back2')) + '</button></div>';

  const L3 = (en, fr, ar) => LANG === 'ar' ? ar : LANG === 'fr' ? fr : en;
  function slot(k){
    const f = S.files[k];
    return '<button type="button" class="kv-slot' + (f ? ' has' : '') + '" id="kv-' + k + '" data-kv="' + k + '"><span class="kv-ic">' + (f ? (k === 'selfie' ? icon('check', 28) : '<img alt="" src="' + escapeHtml(f.url) + '">') : icon('user', 28)) + '</span>' +
      '<span class="kv-tx"><b>' + escapeHtml(t('kv.' + k)) + '</b><small>' + escapeHtml(k === 'selfie' ? L3(f ? 'Film again' : 'Film your face', f ? 'Filmer à nouveau' : 'Filmer votre visage', f ? 'أعد التصوير' : 'صوّر وجهك بالفيديو') : L3(f ? 'Scan again' : 'Scan with the camera', f ? 'Scanner à nouveau' : 'Scanner avec la caméra', f ? 'أعد المسح' : 'امسح بالكاميرا')) + '</small></span></button>';
  }
  async function capture(k){
    const face = k === 'selfie';
    const blob = await LiveCapture.open({ kind: face ? 'face' : 'doc', title: t('kv.' + k),
      hint: face ? L3('Put your face in the oval, then start. Turn your head slowly.', 'Placez votre visage dans l’ovale, puis lancez. Tournez lentement la tête.', 'ضع وجهك داخل الإطار ثم ابدأ. أدر رأسك ببطء.') : L3('Put the whole document in the frame and hold still: it is taken by itself.', 'Placez toute la pièce dans le cadre et ne bougez plus : la prise est automatique.', 'ضع الوثيقة كاملة داخل الإطار وثبّت يدك: تُلتقط تلقائياً.'),
      shot: face ? L3('Start filming', 'Filmer', 'ابدأ التصوير') : L3('Capture now', 'Prendre maintenant', 'التقط الآن'), cancel: L3('Cancel', 'Annuler', 'إلغاء'), rec: L3('Filming', 'Enregistrement', 'جارٍ التصوير'),
      denied: L3('The camera cannot be used. Allow it in your browser, then try again.', 'La caméra ne peut pas être utilisée. Autorisez-la dans le navigateur, puis réessayez.', 'تعذّر استخدام الكاميرا. اسمح بها في المتصفح ثم أعد المحاولة.') });
    if (!blob) return;
    if (S.files[k]) try { URL.revokeObjectURL(S.files[k].url); } catch(x){}
    S.files[k] = { file: blob, url: URL.createObjectURL(blob) }; S.msg = ''; R.go('verify', { force: true });
  }
  function render(){
    if (!S.st){
      setTimeout(() => { load().then(() => { if (R.current() === 'verify') R.go('verify', { force: true }); }); }, 0);
      return refTop(t('kv.t'), locked() ? false : undefined) + '<div class="screen-body omx-page">' + (S.err ? '<div class="omx-block">' + icon('warn', 28) + '<p>' + escapeHtml(t('kv.loadErr')) + '</p><button class="omx-retry" data-kv-go="reload">' + escapeHtml(t('kv.retry')) + '</button></div>' : skeletonRows(3)) + '</div>';
    }
    const st = S.st, status = String(st.status || 'UNVERIFIED').toUpperCase(), last = st.last, pend = last && last.status === 'PENDING';
    let body;
    if (status === 'VERIFIED') body = card('shield', t('kv.okT'), t('kv.okD')) + homeBtn();
    else if (pend) body = card('clock', t('kv.sentT'), t('kv.sentD'), st.verdict_not_before ? '<small class="omx-muted">' + escapeHtml(tf('kv.sentAt', { t: dt(st.verdict_not_before) })) + '</small>' : '') + homeBtn();
    else if (st.hold && st.hold.can_submit === false) body = card('clock', t('kv.waitT'), tf('kv.waitD', { t: dt(st.hold.opens_at) })) + homeBtn();
    else {
      const rej = last && last.status === 'REJECTED';
      body = (rej ? '<p class="omx-warn">' + icon('warn', 18) + '<span><b>' + escapeHtml(t('kv.rejT')) + '</b> ' + escapeHtml(t('kv.rejD')) + (last.reason ? ' · ' + escapeHtml(t('kv.reason')) + ' : ' + escapeHtml(last.reason) : '') + '</span></p>' : '') +
        '<p class="omx-lead">' + escapeHtml(t('kv.lead')) + '</p><section class="omx-card kv-form">' + KINDS.map(slot).join('') + '</section>' +
        '<p class="wd-err" id="kv-err" role="alert">' + escapeHtml(S.msg || '') + '</p>' +
        '<button class="btn btn-primary btn-block" id="kv-send"' + (S.busy ? ' disabled' : '') + '>' + escapeHtml(t(S.busy ? 'kv.sending' : 'kv.send')) + '</button>';
    }
    const lock = locked();
    return refTop(t('kv.t'), lock ? false : undefined) + '<div class="screen-body omx-page kv-page">' + (lock ? '<p class="kv-lock">' + icon('lock', 18) + '<span>' + escapeHtml(t(pend ? 'kv.lockWait' : 'kv.lockDo')) + '</span></p>' : '') + body +
      (lock ? '<div class="omx-btns"><button type="button" class="btn btn-secondary" data-action="sign-out">' + escapeHtml(t('ac.logout')) + '</button></div>' : '') + '</div>';
  }

  async function send(){
    if (S.busy) return;
    if (!KINDS.every(k => S.files[k])){ S.msg = t('kv.err.photos'); R.go('verify', { force: true }); return; }
    if (navigator.onLine === false){ toast(t('px.offlineSend'), 'error'); return; }
    S.busy = true; S.msg = ''; R.go('verify', { force: true });
    try {
      const u = await sb.auth.getUser(), uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) throw new Error('unauthenticated');
      const stamp = Date.now(), paths = {};
      for (const k of KINDS){
        const blob = S.files[k].file, type = blob.type || 'image/jpeg', path = uid + '/' + k + '-' + stamp + (type === 'video/mp4' ? '.mp4' : type === 'video/webm' ? '.webm' : '.jpg');
        const up = await sb.storage.from('kyc-docs').upload(path, blob, { contentType: type, upsert: false });
        if (up.error){ const e = new Error('upload'); e.cause = up.error; throw e; }
        paths[k] = path;
      }
      const { error } = await sb.rpc('kyc_submit', { p_front: paths.front, p_back: paths.back, p_selfie: paths.selfie });
      if (error) throw error;
      Object.keys(S.files).forEach(k => { try { URL.revokeObjectURL(S.files[k].url); } catch(e){} }); S.files = {};
      toast(t('kv.sentToast'), 'success');
      S.st = null; await load();
    } catch(e){ console.warn('[kyc] send', e); S.msg = t(errKey(e)); }
    S.busy = false;
    if (R.current() === 'verify') R.go('verify', { force: true });
  }

  function init(){
    R.register({ verify: render });
    R.on(info => {
      if (info.id !== 'verify') return;
      const el = info.el; if (!el) return;
      if (!el.__kvBound){
        el.__kvBound = true;
        el.addEventListener('click', e => {
          if (e.target.closest && e.target.closest('#kv-send')) return send();
          const c = e.target.closest && e.target.closest('[data-kv]'); if (c) return capture(c.getAttribute('data-kv'));
          const g = e.target.closest && e.target.closest('[data-kv-go]');
          if (g && g.getAttribute('data-kv-go') === 'reload'){ S.err = false; S.st = null; R.go('verify', { force: true }); }
        });
      }
      /* every visit re-reads the real status (the answer may have arrived) */
      if (S.st && !S.loading && !S.busy){ const before = JSON.stringify(S.st); load().then(() => { if (R.current() === 'verify' && JSON.stringify(S.st) !== before) R.go('verify', { force: true }); }); }
    });
  }
  init();
  return { state: S };
})();

/* 20.1.1.98 — NOUVEAU COMPTE : la vérification d'abord, rien d'autre (demande du propriétaire, 30/12/2026 : « il ne peut pas ouvrir une autre section »).
   kyc_status().required (serveur) ferme toute l'application sauf « verify » : le routeur (R.go, retour, geste) y ramène toujours. Le dernier état connu est gardé
   par personne, pour que la page fermée le reste sans réseau ; l'argent, lui, est refusé par le serveur (trg_kyc_gate). Seule sortie : se déconnecter. */
const KycLock = (() => {
  const KEY = 'fp.kyclock', me = () => { const c = UserContext.get(); return (c && c.uid) || null; };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch(e){ return {}; } };
  let uid = null, need = false, known = false, timer = 0;
  const sync = () => { const u = me(); if (u !== uid){ uid = u; const v = u ? read()[u] : undefined; known = v !== undefined; need = v === 1; } return u; };
  const on = () => { sync(); return !!uid && need; };
  const paint = () => { document.documentElement.classList.toggle('kyc-lock', on()); clearInterval(timer); timer = on() ? setInterval(() => { if (!document.hidden) check(); }, 20000) : 0; };
  function set(v){ const was = need; need = !!v; known = true; try { const m = read(); m[uid] = need ? 1 : 0; localStorage.setItem(KEY, JSON.stringify(m)); } catch(e){}
    paint();
    if (need && R.current() && R.current() !== 'verify' && R.current() !== 'boot') R.go('verify', { reset: true, force: true });
    else if (was && !need && R.current() === 'verify'){ toast(t('kv.okT'), 'success'); R.go('home', { reset: true, force: true }); } }
  async function check(){
    const u = sync(); if (!u || !supabaseReady) return;
    try { const r = await sb.rpc('kyc_status'); if (r.error || !r.data || me() !== u) return; const before = JSON.stringify(OMXKyc.state.st), busy = OMXKyc.state.busy; OMXKyc.state.st = r.data; set(r.data.required);
      if (need && !busy && R.current() === 'verify' && before !== JSON.stringify(r.data) && !document.querySelector('.lc')) R.go('verify', { force: true }); } catch(e){ /* l'état gardé reste */ }
  }
  /* première ouverture sur cet appareil : l'état est demandé avant d'afficher l'accueil (2,5 s au plus) ; ensuite, aucune attente */
  async function ready(){ const u = sync(); if (!u) return; if (known){ paint(); check(); return; } await Promise.race([check(), new Promise(r => setTimeout(r, 2500))]); }
  let last = 0; R.on(() => { paint(); if (!me() || known && !need || Date.now() - last < 15000) return; last = Date.now(); check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) check(); });
  return { on, ready, check };
})();
