'use strict';
/* ============================================================
   20.1.1.100 — E-MAILS D'AMVORA (propriétaire, 30/12/2026 : « Désactive Doom, renvoie tous les emails vers Amvora »).
   Une carte de « Mes règles », pour le propriétaire seul : tous les e-mails partent de la boîte d'Amvora dès que sa clé est posée.
   Le SERVEUR essaie la clé pour de vrai (un message d'essai au propriétaire) avant de la garder dans son coffre : « En service » vient de lui.
   L'écran ne garde jamais la clé : ni en mémoire, ni sur le téléphone, ni dans le journal.
   20.1.1.103 : la clé d'un compte Brevo d'Amvora est acceptée ici, nue (xkeysib-…) ou emballée comme Brevo la donne (base64 de {"api_key":"xkeysib-…"}).
   ============================================================ */
Object.assign(TR.fr, {
  'ml.t':'E-mails d’Amvora','ml.on':'En service','ml.off':'À activer','ml.w1':'1 e-mail en attente','ml.wn':'{n} e-mails en attente','ml.make':'Créer la clé chez','ml.key':'Clé Brevo ou mot de passe Google','ml.go':'Activer','ml.done':'Les e-mails partent d’Amvora',
  'ml.e.key_format':'Collez la clé API de Brevo (xkeysib-…) ou le mot de passe Google de 16 lettres.','ml.e.key_refused':'Google refuse ce mot de passe.','ml.e.brevo_refused':'Brevo refuse cette clé.','ml.e.provider_blocked':'L’envoi est coupé sur ce compte.','ml.e.forbidden':'Seul le propriétaire peut le faire.','ml.e.network':'Pas de réponse. Réessayez.'
});
Object.assign(TR.en, {
  'ml.t':'Amvora e-mails','ml.on':'In service','ml.off':'To activate','ml.w1':'1 e-mail waiting','ml.wn':'{n} e-mails waiting','ml.make':'Create the key at','ml.key':'Brevo key or Google password','ml.go':'Activate','ml.done':'E-mails now leave from Amvora',
  'ml.e.key_format':'Paste the Brevo API key (xkeysib-…) or the 16-letter Google password.','ml.e.key_refused':'Google refuses this password.','ml.e.brevo_refused':'Brevo refuses this key.','ml.e.provider_blocked':'Sending is cut on this account.','ml.e.forbidden':'Only the owner can do this.','ml.e.network':'No answer. Try again.'
});
Object.assign(TR.ar, {
  'ml.t':'بريد Amvora','ml.on':'يعمل','ml.off':'للتفعيل','ml.w1':'رسالة واحدة في الانتظار','ml.wn':'{n} رسائل في الانتظار','ml.make':'أنشئ المفتاح لدى','ml.key':'مفتاح Brevo أو كلمة مرور Google','ml.go':'تفعيل','ml.done':'الرسائل تُرسل الآن من Amvora',
  'ml.e.key_format':'ألصق مفتاح API من Brevo (\u2066xkeysib-…\u2069) أو كلمة مرور Google من 16 حرفاً.','ml.e.key_refused':'رفض Google كلمة المرور هذه.','ml.e.brevo_refused':'رفض Brevo هذا المفتاح.','ml.e.provider_blocked':'الإرسال موقوف على هذا الحساب.','ml.e.forbidden':'المالك وحده يمكنه ذلك.','ml.e.network':'لا رد. حاول مرة أخرى.'
});

const OwnerMail = (() => {
  const E = escapeHtml, S = { r: null, busy: false }, WHERE = [['Brevo', 'https://app.brevo.com/settings/keys/api'], ['Google', 'https://myaccount.google.com/apppasswords']];
  const bare = v => { const k = v.trim(); try { const o = /^ey[\w+/-]{60,}={0,2}$/.test(k) && JSON.parse(atob(k.replace(/-/g, '+').replace(/_/g, '/'))); return o && typeof o.api_key === 'string' ? o.api_key.trim() : k; } catch(e){ return k; } };
  let gen = 0, at = 0; resetRuntime.also.push(() => { gen++; at = 0; S.r = null; S.busy = false; });
  const redraw = () => { const n = document.querySelector('[data-ml="open"]'); if (n) n.outerHTML = card(); };
  async function load(){
    const g = gen; at = Date.now();
    try { const { data, error } = await sb.rpc('mail_route_get'); if (!error && data && g === gen){ S.r = data; redraw(); } } catch(e){}
  }
  const addr = a => '<small class="ml-ad" dir="ltr">' + E(a).replace('@', '@<wbr>') + '</small>';      /* un petit écran la coupe après l'arobase, jamais au milieu d'un mot */
  function card(){
    const r = S.r, n = r && !r.on ? Number(r.waiting) || 0 : 0;
    return '<button type="button" class="or-row ml-row" data-ml="open"><span class="or-ic" aria-hidden="true">' + icon('mail', 20) + '</span><b>' + E(t('ml.t')) + '</b>' +
      (r ? '<span class="ml-st ' + (r.on ? 'on' : 'off') + '">' + E(t(r.on ? 'ml.on' : 'ml.off')) + '</span>' + addr(r.from) + (n ? '<small>' + E(n === 1 ? t('ml.w1') : tf('ml.wn', { n })) + '</small>' : '') : '') + '</button>';
  }
  function open(){
    const close = R.overlay.open('<div class="omx-sheet or-sheet ml-sheet"><div class="or-sh"><span class="or-ic" aria-hidden="true">' + icon('mail', 22) + '</span><span class="ml-tt"><h2>' + E(t('ml.t')) + '</h2>' + (S.r ? addr(S.r.from) : '') + '</span></div>' +
      '<div class="ml-src"><span>' + E(t('ml.make')) + '</span>' + WHERE.map(w => '<a class="btn btn-secondary" href="' + w[1] + '" target="_blank" rel="noopener noreferrer"><span dir="ltr">' + w[0] + '</span>' + icon('arrowUpRight', 18) + '</a>').join('') + '</div>' +
      '<div class="ml-f"><label for="ml-key">' + E(t('ml.key')) + '</label><input id="ml-key" class="input ltr" type="password" dir="ltr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="300" placeholder="xkeysib-…" aria-describedby="ml-e"><p class="wd-err" id="ml-e" role="alert"></p></div>' +
      '<button type="button" class="btn btn-primary btn-block" id="ml-go"><span>' + E(t('ml.go')) + '</span></button></div>');
    setTimeout(() => { const g = document.getElementById('ml-go'), k = document.getElementById('ml-key'); if (!g || !k) return; g.onclick = () => send(g, k, close); k.onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); send(g, k, close); } }; k.oninput = () => say(''); }, 40);
  }
  const say = c => { const x = document.getElementById('ml-e'), k = document.getElementById('ml-key'); if (x) x.textContent = c ? t('ml.e.' + c) : ''; if (k) k.setAttribute('aria-invalid', String(!!c)); };
  async function send(btn, field, close){
    if (S.busy) return; say('');
    const v = bare(field.value), brevo = /^xkeysib-[\w-]{40,}$/.test(v);
    if (!brevo && !/^[a-z]{16}$/i.test(v.replace(/[\s\u00a0-]+/g, ''))) return say('key_format');
    const g = gen; S.busy = true; UIKit.loading(btn, true);
    let code = '';
    try {
      const { data, error } = await sb.functions.invoke('send-email', { body: { route: { key: v } } });
      if (error || !data || data.ok !== true){ let b = data; try { if (error && error.context && error.context.json) b = await error.context.json(); } catch(e){} code = (b && b.error) || 'network'; }
    } catch(e){ code = 'network'; }
    if (g !== gen) return;
    S.busy = false; UIKit.loading(btn, false);
    if (code === 'key_refused' && brevo) code = 'brevo_refused';
    if (code) return say(TR.en['ml.e.' + code] ? code : code === 'unauthenticated' ? 'forbidden' : 'network');
    field.value = ''; close(); toast(t('ml.done'), 'success'); load();
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-ml="open"]')) open(); });
  R.on(i => { if (i.id === 'owner-rules' && OwnerRules.isOwner() && Date.now() - at > 3000) load(); });
  return { card, load, state: S };
})();
