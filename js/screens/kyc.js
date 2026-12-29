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
  const homeBtn = () => '<div class="omx-btns"><button class="btn btn-secondary" data-nav="withdraw">' + escapeHtml(t('kv.back2')) + '</button></div>';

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
      return refTop(t('kv.t')) + '<div class="screen-body omx-page">' + (S.err ? '<div class="omx-block">' + icon('warn', 28) + '<p>' + escapeHtml(t('kv.loadErr')) + '</p><button class="omx-retry" data-kv-go="reload">' + escapeHtml(t('kv.retry')) + '</button></div>' : skeletonRows(3)) + '</div>';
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
    return refTop(t('kv.t')) + '<div class="screen-body omx-page kv-page">' + body + '</div>';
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

/* Nouveau compte non vérifié : les boutons d'argent sont grisés et mènent à la vérification (le serveur refuse de toute façon). */
(() => {
  const MONEY = '[data-nav="send-internal"],[data-nav="withdraw"],[data-nav="svc"]';
  let uid = null, need = false, at = 0;
  const mark = () => { document.querySelectorAll(MONEY).forEach(el => { el.style.opacity = need ? '0.45' : ''; if (need) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled'); }); };
  async function check(){
    try {
      const g = await sb.auth.getSession(), id = g && g.data && g.data.session && g.data.session.user.id;
      if (!id){ uid = null; need = false; return; }
      if (id !== uid || (need && Date.now() - at > 30000)){ uid = id; at = Date.now(); const r = await sb.rpc('kyc_status'); need = !!(r && r.data && r.data.required); }
    } catch(e){}
    mark();
  }
  R.on(() => { check(); });
  document.addEventListener('click', e => {
    if (!need || !e.target.closest || !e.target.closest(MONEY)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    toast(LANG === 'ar' ? 'وثّق هويتك أولاً' : LANG === 'fr' ? 'Vérifiez d’abord votre identité' : 'Verify your identity first', 'error'); R.go('verify');
  }, true);
})();
