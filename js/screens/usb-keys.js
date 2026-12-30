'use strict';
/* 20.1.1.83 — CLÉ USB AMVORA (propriétaire, 28/12/2026 : la clé garde des fonds, les dépense et les restaure).
   Écrans : « usb » (mes clés), « usb-new » (créer, propriétaire), « usb-load » (charger, propriétaire), « usb-use » (ouvrir une clé :
   restaurer sur son compte ou envoyer à un membre, toute personne qui la détient). Les secrets (mot de passe, 24 mots, clé privée)
   restent en mémoire et sont effacés en quittant l'écran, à la déconnexion et après 3 minutes sans geste. Chiffres et états : le serveur. */
Object.assign(TR.fr, {
  'uk.t':'Clé USB','uk.short':'Des fonds gardés sur une clé','uk.intro':'Des crypto du réseau Amvora gardées hors de votre solde. La clé privée reste chiffrée sur la clé USB (mot de passe ou 24 mots). Sans le serveur Amvora, la clé seule ne déplace rien.',
  'uk.mine':'Mes clés','uk.none':'Aucune clé pour le moment.','uk.new':'Créer une clé','uk.use':'Utiliser une clé','uk.load':'Charger','uk.reread':'Relire la clé','uk.openIt':'Ouvrir','uk.empty':'Vide',
  'uk.st.ok':'Prête','uk.st.wait':'À relire avant de charger','uk.st.off':'Désactivée','uk.noWc':'Ce navigateur ne sait pas signer (Ed25519). Mettez-le à jour : Chrome 137, Safari 17 ou plus récent.','uk.disabled':'Les clés USB sont fermées pour le moment.',
  'uk.label':'Nom de la clé','uk.labelPh':'Clé du coffre','uk.pw':'Mot de passe de la clé (8 caractères au moins)','uk.pw2':'Retapez le mot de passe','uk.make':'Créer les 24 mots',
  'uk.wordsT':'Vos 24 mots','uk.wordsW':'Notez-les sur papier, dans l’ordre (mots anglais). Toute personne qui les lit peut prendre les fonds. Ils ne seront plus affichés.','uk.noted':'J’ai noté les 24 mots',
  'uk.checkT':'Vérification','uk.checkD':'Tapez ces mots de votre liste.','uk.word':'Mot n° {n}','uk.checkGo':'Vérifier',
  'uk.regT':'Enregistrer la clé','uk.regD':'Le serveur ne reçoit que la clé publique. Votre code PIN est demandé.','uk.reg':'Enregistrer',
  'uk.fileT':'Le fichier sur la clé USB','uk.fileD':'Branchez la clé USB, enregistrez le fichier dessus, puis choisissez-le ici avec son mot de passe. Le chargement n’est possible qu’après cette relecture.','uk.dl':'Télécharger le fichier','uk.pick':'Fichier de la clé','uk.verify':'Vérifier la clé',
  'uk.doneT':'Clé prête','uk.doneD':'La clé se relit. Vous pouvez la charger.',
  'uk.loadT':'Charger la clé','uk.asset':'Crypto','uk.amt':'Montant','uk.max':'Max','uk.avail':'Disponible','uk.loadGo':'Charger la clé','uk.loaded':'{a} sont sur la clé « {l} ».','uk.noBal':'Aucune crypto disponible à charger.',
  'uk.openT':'Ouvrir une clé','uk.pass':'Mot de passe de la clé','uk.byWords':'Utiliser les 24 mots','uk.byFile':'Utiliser le fichier','uk.words':'Les 24 mots, dans l’ordre','uk.open':'Ouvrir la clé',
  'uk.bal':'Sur la clé','uk.hist':'Historique','uk.op.LOAD':'Chargement','uk.op.SPEND':'Envoi','uk.op.RESTORE':'Restauration',
  'uk.restore':'Restaurer sur mon compte','uk.out':'Retirer vers une autre plateforme','uk.send':'Envoyer à un membre','uk.close':'Fermer la clé','uk.to':'ID Amvora du destinataire','uk.who':'Destinataire','uk.from':'Depuis la clé',
  'uk.next':'Continuer','uk.slideSend':'Glisser pour envoyer','uk.slideRest':'Glisser pour restaurer','uk.signing':'Signature…','uk.sent':'Envoyé depuis la clé','uk.restored':'Restauré sur votre compte','uk.ref':'Référence','uk.ok':'Terminé','uk.locked':'Clé refermée après 3 minutes sans geste.',
  'uk.noTool':'La clé est enregistrée, mais sans l’outil Windows : la connexion a été coupée. Enregistrez-la de nouveau pour l’avoir.','uk.ftitle':'Clé Amvora','uk.fintro':'Ce fichier contient la clé chiffrée par son mot de passe. Aucun solde n’y est écrit. Pour l’utiliser : ouvrez Amvora, « Clé USB », « Utiliser une clé », et choisissez ce fichier.','uk.foffline':'Le mot de passe affiche aussi les 24 mots, sans connexion. Sans le serveur Amvora, la clé seule ne déplace rien.','uk.fshow':'Afficher les 24 mots','uk.fbad':'Mot de passe incorrect.',
  'uk.e.pw_short':'Mot de passe trop court (8 caractères au moins).','uk.e.pw_diff':'Les deux mots de passe sont différents.','uk.e.label_required':'Donnez un nom à la clé.','uk.e.words':'Ces mots ne forment pas une clé valide (24 mots, dans l’ordre).','uk.e.check':'Ce n’est pas le bon mot.',
  'uk.e.file':'Ce fichier n’est pas une clé Amvora.','uk.e.pass':'Mot de passe incorrect ou fichier abîmé.','uk.e.other_key':'Ce fichier n’est pas celui de cette clé.','uk.e.key_unknown':'Cette clé n’est pas enregistrée sur Amvora.','uk.e.key_disabled':'Cette clé est désactivée.','uk.e.key_not_proven':'Relisez d’abord la clé depuis son fichier.',
  'uk.e.insufficient_balance':'Le montant dépasse ce qui est disponible.','uk.e.invalid_amount':'Montant invalide.','uk.e.recipient_not_found':'Aucun membre avec cet identifiant.','uk.e.self_transfer':'Pour votre compte, utilisez « Restaurer ».','uk.e.transfers_paused':'Les transferts sont en pause pour le moment.',
  'uk.checkHist':'La clé a changé depuis votre demande précédente : vérifiez l’historique avant de recommencer.','uk.e.account_inactive':'Votre compte ne permet pas cette opération.','uk.e.mfa_required':'Confirmez la double vérification, puis réessayez.','uk.e.expired':'Demande expirée : vérifiez l’heure de l’appareil et réessayez.','uk.e.nonce_old':'Demande dépassée : rouvrez la clé.','uk.e.nonce_used':'Demande déjà traitée : rouvrez la clé.',
  'uk.e.usb_disabled':'Les clés USB sont fermées pour le moment.','uk.e.too_many_keys':'10 clés au maximum.','uk.e.forbidden':'Réservé au propriétaire.','uk.e.bad_signature':'Signature refusée.','uk.e.network':'Pas de réponse du serveur. Réessayez : la même demande ne sera jamais exécutée deux fois.','uk.e.unknown':'L’opération n’a pas pu être faite.',
  'op.USB_LOAD':'Chargement clé USB','op.USB_RESTORE':'Restauration clé USB','op.USB_SPEND':'Envoi depuis la clé USB','nt.usb':'Clé USB utilisée','nt.usbMsg':'{a} sont sortis de votre clé « {l} ».' });
Object.assign(TR.en, {
  'uk.t':'USB key','uk.short':'Funds kept on a key','uk.intro':'Amvora network crypto kept outside your balance. The private key stays encrypted on the USB key (password or 24 words). Without the Amvora server, the key alone moves nothing.',
  'uk.mine':'My keys','uk.none':'No key yet.','uk.new':'Create a key','uk.use':'Use a key','uk.load':'Load','uk.reread':'Re-read the key','uk.openIt':'Open','uk.empty':'Empty',
  'uk.st.ok':'Ready','uk.st.wait':'Re-read it before loading','uk.st.off':'Disabled','uk.noWc':'This browser cannot sign (Ed25519). Update it: Chrome 137, Safari 17 or later.','uk.disabled':'USB keys are closed for now.',
  'uk.label':'Key name','uk.labelPh':'Safe key','uk.pw':'Key password (at least 8 characters)','uk.pw2':'Type the password again','uk.make':'Create the 24 words',
  'uk.wordsT':'Your 24 words','uk.wordsW':'Write them on paper, in order. Anyone who reads them can take the funds. They will not be shown again.','uk.noted':'I wrote down the 24 words',
  'uk.checkT':'Check','uk.checkD':'Type these words from your list.','uk.word':'Word {n}','uk.checkGo':'Check',
  'uk.regT':'Register the key','uk.regD':'The server only receives the public key. Your PIN code is asked.','uk.reg':'Register',
  'uk.fileT':'The file on the USB key','uk.fileD':'Plug in the USB key, save the file on it, then pick it here with its password. Loading is only possible after this re-read.','uk.dl':'Download the file','uk.pick':'Key file','uk.verify':'Check the key',
  'uk.doneT':'Key ready','uk.doneD':'The key reads back. You can load it.',
  'uk.loadT':'Load the key','uk.asset':'Crypto','uk.amt':'Amount','uk.max':'Max','uk.avail':'Available','uk.loadGo':'Load the key','uk.loaded':'{a} are on the key “{l}”.','uk.noBal':'No crypto available to load.',
  'uk.openT':'Open a key','uk.pass':'Key password','uk.byWords':'Use the 24 words','uk.byFile':'Use the file','uk.words':'The 24 words, in order','uk.open':'Open the key',
  'uk.bal':'On the key','uk.hist':'History','uk.op.LOAD':'Load','uk.op.SPEND':'Send','uk.op.RESTORE':'Restore',
  'uk.restore':'Restore to my account','uk.out':'Withdraw to another platform','uk.send':'Send to a member','uk.close':'Close the key','uk.to':'Recipient’s Amvora ID','uk.who':'Recipient','uk.from':'From the key',
  'uk.next':'Continue','uk.slideSend':'Slide to send','uk.slideRest':'Slide to restore','uk.signing':'Signing…','uk.sent':'Sent from the key','uk.restored':'Restored to your account','uk.ref':'Reference','uk.ok':'Done','uk.locked':'Key closed after 3 minutes without a touch.',
  'uk.noTool':'The key is saved, but without the Windows tool: the connection was lost. Save it again to get it.','uk.ftitle':'Amvora key','uk.fintro':'This file holds the key, encrypted with its password. No balance is written in it. To use it: open Amvora, “USB key”, “Use a key”, and pick this file.','uk.foffline':'The password also shows the 24 words, offline. Without the Amvora server, the key alone moves nothing.','uk.fshow':'Show the 24 words','uk.fbad':'Wrong password.',
  'uk.e.pw_short':'Password too short (at least 8 characters).','uk.e.pw_diff':'The two passwords are different.','uk.e.label_required':'Give the key a name.','uk.e.words':'These words are not a valid key (24 words, in order).','uk.e.check':'That is not the right word.',
  'uk.e.file':'This file is not an Amvora key.','uk.e.pass':'Wrong password or damaged file.','uk.e.other_key':'This file is not this key’s file.','uk.e.key_unknown':'This key is not registered on Amvora.','uk.e.key_disabled':'This key is disabled.','uk.e.key_not_proven':'Re-read the key from its file first.',
  'uk.e.insufficient_balance':'The amount is more than what is available.','uk.e.invalid_amount':'Invalid amount.','uk.e.recipient_not_found':'No member with this ID.','uk.e.self_transfer':'For your own account, use “Restore”.','uk.e.transfers_paused':'Transfers are paused for now.',
  'uk.checkHist':'The key has changed since your previous request: check its history before trying again.','uk.e.account_inactive':'Your account does not allow this.','uk.e.mfa_required':'Confirm two-step verification, then try again.','uk.e.expired':'Request expired: check the device clock and try again.','uk.e.nonce_old':'Outdated request: open the key again.','uk.e.nonce_used':'Request already handled: open the key again.',
  'uk.e.usb_disabled':'USB keys are closed for now.','uk.e.too_many_keys':'10 keys at most.','uk.e.forbidden':'Owner only.','uk.e.bad_signature':'Signature refused.','uk.e.network':'No answer from the server. Try again: the same request is never run twice.','uk.e.unknown':'This could not be done.',
  'op.USB_LOAD':'USB key load','op.USB_RESTORE':'USB key restore','op.USB_SPEND':'Sent from USB key','nt.usb':'USB key used','nt.usbMsg':'{a} left your key “{l}”.' });
Object.assign(TR.ar, {
  'uk.t':'مفتاح USB','uk.short':'أموال محفوظة على مفتاح','uk.intro':'عملات على شبكة Amvora محفوظة خارج رصيدك. يبقى المفتاح الخاص مشفّرًا على مفتاح USB (كلمة مرور أو 24 كلمة). بدون خادم Amvora لا يحرّك المفتاح وحده أي شيء.',
  'uk.mine':'مفاتيحي','uk.none':'لا يوجد مفتاح بعد.','uk.new':'إنشاء مفتاح','uk.use':'استخدام مفتاح','uk.load':'شحن','uk.reread':'إعادة قراءة المفتاح','uk.openIt':'فتح','uk.empty':'فارغ',
  'uk.st.ok':'جاهز','uk.st.wait':'أعد قراءته قبل الشحن','uk.st.off':'معطّل','uk.noWc':'هذا المتصفح لا يستطيع التوقيع (Ed25519). حدّثه: Chrome 137 أو Safari 17 أو أحدث.','uk.disabled':'مفاتيح USB مغلقة حاليًا.',
  'uk.label':'اسم المفتاح','uk.labelPh':'مفتاح الخزنة','uk.pw':'كلمة مرور المفتاح (8 أحرف على الأقل)','uk.pw2':'أعد كتابة كلمة المرور','uk.make':'إنشاء الكلمات الـ24',
  'uk.wordsT':'كلماتك الـ24','uk.wordsW':'اكتبها على ورقة بالترتيب (كلمات إنجليزية). من يقرأها يستطيع أخذ الأموال. لن تظهر مرة أخرى.','uk.noted':'كتبت الكلمات الـ24',
  'uk.checkT':'تحقّق','uk.checkD':'اكتب هذه الكلمات من قائمتك.','uk.word':'الكلمة رقم {n}','uk.checkGo':'تحقّق',
  'uk.regT':'تسجيل المفتاح','uk.regD':'لا يستلم الخادم إلا المفتاح العام. سيُطلب رمز PIN.','uk.reg':'تسجيل',
  'uk.fileT':'الملف على مفتاح USB','uk.fileD':'وصّل مفتاح USB واحفظ الملف عليه، ثم اختره هنا مع كلمة مروره. لا يمكن الشحن إلا بعد إعادة القراءة.','uk.dl':'تنزيل الملف','uk.pick':'ملف المفتاح','uk.verify':'التحقق من المفتاح',
  'uk.doneT':'المفتاح جاهز','uk.doneD':'يمكن قراءة المفتاح. تستطيع شحنه.',
  'uk.loadT':'شحن المفتاح','uk.asset':'العملة','uk.amt':'المبلغ','uk.max':'الكل','uk.avail':'المتاح','uk.loadGo':'شحن المفتاح','uk.loaded':'{a} على المفتاح «{l}».','uk.noBal':'لا توجد عملة متاحة للشحن.',
  'uk.openT':'فتح مفتاح','uk.pass':'كلمة مرور المفتاح','uk.byWords':'استخدام الكلمات الـ24','uk.byFile':'استخدام الملف','uk.words':'الكلمات الـ24 بالترتيب','uk.open':'فتح المفتاح',
  'uk.bal':'على المفتاح','uk.hist':'السجل','uk.op.LOAD':'شحن','uk.op.SPEND':'إرسال','uk.op.RESTORE':'استرجاع',
  'uk.restore':'استرجاع إلى حسابي','uk.out':'سحب إلى منصة أخرى','uk.send':'إرسال إلى عضو','uk.close':'إغلاق المفتاح','uk.to':'معرّف Amvora للمستلم','uk.who':'المستلم','uk.from':'من المفتاح',
  'uk.next':'متابعة','uk.slideSend':'اسحب للإرسال','uk.slideRest':'اسحب للاسترجاع','uk.signing':'جارٍ التوقيع…','uk.sent':'أُرسل من المفتاح','uk.restored':'استُرجع إلى حسابك','uk.ref':'المرجع','uk.ok':'تم','uk.locked':'أُغلق المفتاح بعد 3 دقائق دون لمس.',
  'uk.noTool':'حُفظ المفتاح دون أداة ويندوز لأن الاتصال انقطع. احفظه مرة أخرى للحصول عليها.','uk.ftitle':'مفتاح Amvora','uk.fintro':'يحتوي هذا الملف على المفتاح مشفّرًا بكلمة مروره. لا يُكتب فيه أي رصيد. لاستخدامه: افتح Amvora، «مفتاح USB»، «استخدام مفتاح»، واختر هذا الملف.','uk.foffline':'تُظهر كلمة المرور الكلمات الـ24 أيضًا دون اتصال. بدون خادم Amvora لا يحرّك المفتاح وحده أي شيء.','uk.fshow':'إظهار الكلمات الـ24','uk.fbad':'كلمة المرور غير صحيحة.',
  'uk.e.pw_short':'كلمة المرور قصيرة (8 أحرف على الأقل).','uk.e.pw_diff':'كلمتا المرور مختلفتان.','uk.e.label_required':'سمِّ المفتاح.','uk.e.words':'هذه الكلمات لا تكوّن مفتاحًا صحيحًا (24 كلمة بالترتيب).','uk.e.check':'ليست هذه الكلمة.',
  'uk.e.file':'هذا الملف ليس مفتاح Amvora.','uk.e.pass':'كلمة مرور خاطئة أو ملف تالف.','uk.e.other_key':'هذا الملف ليس ملف هذا المفتاح.','uk.e.key_unknown':'هذا المفتاح غير مسجّل في Amvora.','uk.e.key_disabled':'هذا المفتاح معطّل.','uk.e.key_not_proven':'أعد قراءة المفتاح من ملفه أولًا.',
  'uk.e.insufficient_balance':'المبلغ أكبر من المتاح.','uk.e.invalid_amount':'مبلغ غير صالح.','uk.e.recipient_not_found':'لا يوجد عضو بهذا المعرّف.','uk.e.self_transfer':'لحسابك استخدم «استرجاع».','uk.e.transfers_paused':'التحويلات متوقفة حاليًا.',
  'uk.checkHist':'تغيّر المفتاح منذ طلبك السابق: راجع سجله قبل المحاولة من جديد.','uk.e.account_inactive':'حسابك لا يسمح بهذه العملية.','uk.e.mfa_required':'أكّد التحقق بخطوتين ثم أعد المحاولة.','uk.e.expired':'انتهت صلاحية الطلب: تحقق من ساعة الجهاز وأعد المحاولة.','uk.e.nonce_old':'طلب قديم: افتح المفتاح من جديد.','uk.e.nonce_used':'سبق تنفيذ الطلب: افتح المفتاح من جديد.',
  'uk.e.usb_disabled':'مفاتيح USB مغلقة حاليًا.','uk.e.too_many_keys':'10 مفاتيح كحد أقصى.','uk.e.forbidden':'للمالك فقط.','uk.e.bad_signature':'رُفض التوقيع.','uk.e.network':'لا رد من الخادم. أعد المحاولة: لا يُنفّذ الطلب نفسه مرتين.','uk.e.unknown':'تعذّر تنفيذ العملية.',
  'op.USB_LOAD':'شحن مفتاح USB','op.USB_RESTORE':'استرجاع من مفتاح USB','op.USB_SPEND':'إرسال من مفتاح USB','nt.usb':'استُخدم مفتاح USB','nt.usbMsg':'خرج {a} من مفتاحك «{l}».' });

const UsbScreens = (() => {
  const E = escapeHtml, MIN_PW = 8, IDLE_MS = 3 * 60 * 1000, ROUTES = ['usb', 'usb-new', 'usb-load', 'usb-use'];
  const S = { list: null, owner: false, enabled: true, err: false, wc: null, at: 0, n: null, l: null, u: null };
  let gen = 0, idle = 0;
  const dropUse = () => { clearTimeout(idle); S.u = null; };
  resetRuntime.also.push(() => { gen++; Object.assign(S, { list: null, owner: false, err: false, at: 0, n: null, l: null, lp: null }); dropUse(); });
  const redraw = id => { if (R.current() === id) R.go(id, { force: true }); };
  const rpc = async (n, a) => { const { data, error } = await sb.rpc(n, a || {}); if (error) throw error; return data; };
  async function call(body){
    const { data, error } = await sb.functions.invoke('usb-key', { body });
    if (error) throw new Error(error.name === 'FunctionsFetchError' ? 'network' : 'unknown');
    if (!data || data.ok === false || data.error){ const e = new Error((data && data.error) || 'unknown'); e.sure = !!data && data.ok === false; throw e; }   /* sure : refus clair, rien n'a bougé */
    return data;
  }
  const code = e => { const m = String((e && (e.message || e.code)) || ''); return (m.match(/[a-z_]{4,}/g) || []).find(c => TR.en['uk.e.' + c]) || (/failed to fetch|networkerror|load failed/i.test(m) ? 'network' : 'unknown'); };
  const say = e => t('uk.e.' + code(e));
  const userId = async () => { const { data } = await sb.auth.getSession(); return (data && data.session && data.session.user && data.session.user.id) || ''; };
  const signed = async (key, op, o) => UsbKeys.sign(key, await userId(), op, o);
  const dt = v => { try { return new Date(v).toLocaleString(LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch(e){ return ''; } };
  const qty = (a, asset) => omxQty(Number(a), asset);
  const setErr = (id, m) => { const x = document.getElementById(id); if (x) x.textContent = m || ''; };
  const err = id => '<p class="wd-err uk-err" id="' + id + '" role="alert"></p>';
  const btn = (act, cls, label, ic) => '<button type="button" class="btn ' + cls + ' btn-block" data-uk="' + act + '">' + (ic ? icon(ic, 18) : '') + '<span>' + E(t(label)) + '</span></button>';
  const warn = k => '<p class="uk-warn" role="status">' + icon('warn', 18) + '<span>' + E(t(k)) + '</span></p>';
  const field = (id, label, type, value, extra) => '<label for="' + id + '">' + E(t(label)) + '</label><input id="' + id + '" class="input" type="' + type + '" value="' + E(value || '') + '" ' + (extra || '') + '>';
  const balances = l => l && l.length ? '<ul class="uk-bal">' + l.map(x => '<li>' + omxLogo(x.asset, 26) + '<b class="ltr" dir="ltr">' + E(qty(x.amount, x.asset)) + '</b></li>').join('') + '</ul>' : '<p class="uk-muted">' + E(t('uk.empty')) + '</p>';
  const page = (title, body) => refTop(t(title)) + '<div class="screen-body omx-page uk">' + body + '</div>';

  /* ---------- mes clés ---------- */
  async function load(){
    const g = gen; S.at = Date.now();
    try { const d = await rpc('usb_key_list'); if (g !== gen) return; S.list = d.keys || []; S.owner = !!d.owner; S.enabled = d.enabled !== false; S.err = false; }
    catch(e){ if (g === gen) S.err = true; }
    finally { if (g === gen) S.at = Date.now(); }
  }
  const snapshot = () => JSON.stringify([S.list, S.owner, S.enabled, S.err]);
  function keyCard(k){
    const st = k.status !== 'ACTIVE' ? 'off' : k.proven ? 'ok' : 'wait';
    return '<article class="omx-card uk-key" data-uk-key="' + E(k.id) + '"><div class="uk-kh"><span class="uk-ic">' + icon('key', 22) + '</span><span class="uk-n"><b><bdi>' + E(k.label) + '</bdi></b><small class="uk-st ' + st + '">' + E(t('uk.st.' + st)) + '</small></span></div>' +
      balances(k.balances) + (st === 'off' ? '' : '<div class="uk-acts">' + (k.proven ? '<button type="button" class="btn btn-primary" data-uk-load="' + E(k.id) + '">' + E(t('uk.load')) + '</button>' : '') +
      '<button type="button" class="btn btn-secondary" data-uk-open="' + E(k.id) + '">' + E(t(k.proven ? 'uk.openIt' : 'uk.reread')) + '</button></div>') + '</article>';
  }
  function renderHub(){
    const mine = !S.owner ? '' : '<h2 class="uk-h">' + E(t('uk.mine')) + '</h2>' + (S.list && S.list.length ? S.list.map(keyCard).join('') : '<p class="uk-muted">' + E(t('uk.none')) + '</p>');
    return page('uk.t', '<section class="omx-card uk-intro"><span class="uk-ic big">' + icon('key', 28) + '</span><p>' + E(t('uk.intro')) + '</p></section>' +
      (S.wc === false ? warn('uk.noWc') : '') + (S.enabled ? '' : warn('uk.disabled')) + (S.err ? warn('uk.e.network') : '') + (S.list === null && !S.err ? skeletonRows(2) : mine) +
      (S.owner && S.enabled ? btn('new', 'btn-primary', 'uk.new') : '') + btn('use', S.owner ? 'btn-secondary' : 'btn-primary', 'uk.use', 'key'));
  }

  /* ---------- créer (propriétaire) ---------- */
  const freshNew = () => ({ step: 'form', label: '', pw: '', pw2: '', words: null, key: null, ask: [], ans: {}, data: null, file: null, vpw: '', busy: false });
  function renderNew(){
    if (S.list !== null && !S.owner){ setTimeout(() => R.go('usb', { replace: true }), 0); return ''; }
    const n = S.n || (S.n = freshNew()), title = n.step === 'words' ? 'uk.wordsT' : n.step === 'check' ? 'uk.checkT' : n.step === 'reg' ? 'uk.regT' : n.step === 'file' ? 'uk.fileT' : n.step === 'done' ? 'uk.doneT' : 'uk.new';
    let b = '';
    if (n.step === 'form') b = '<section class="omx-card wd-fields">' + field('ukn-label', 'uk.label', 'text', n.label, 'maxlength="40" dir="auto" autocomplete="off" placeholder="' + E(t('uk.labelPh')) + '"') +
      field('ukn-pw', 'uk.pw', 'password', n.pw, 'autocomplete="new-password" dir="ltr"') + field('ukn-pw2', 'uk.pw2', 'password', n.pw2, 'autocomplete="new-password" dir="ltr"') + err('ukn-e') + '</section>' + btn('make', 'btn-primary', 'uk.make', 'key');
    else if (n.step === 'words') b = warn('uk.wordsW') + '<section class="omx-card"><ol class="uk-words" data-latin>' + n.words.map(w => '<li><span dir="ltr">' + E(w) + '</span></li>').join('') + '</ol></section>' + btn('noted', 'btn-primary', 'uk.noted');
    else if (n.step === 'check') b = '<section class="omx-card wd-fields"><p class="uk-muted">' + E(t('uk.checkD')) + '</p>' + n.ask.map(i => '<label for="ukn-w' + i + '">' + E(tf('uk.word', { n: i + 1 })) + '</label><input id="ukn-w' + i + '" class="input ltr" dir="ltr" data-uk-w="' + i + '" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + E(n.ans[i] || '') + '">').join('') + err('ukn-e') + '</section>' + btn('check', 'btn-primary', 'uk.checkGo', 'check');
    else if (n.step === 'reg') b = '<section class="omx-card"><p class="uk-muted">' + E(t('uk.regD')) + '</p>' + err('ukn-e') + '</section>' + btn('register', 'btn-primary', 'uk.reg', 'lock');
    else if (n.step === 'file') b = '<section class="omx-card"><p class="uk-muted">' + E(t('uk.fileD')) + '</p>' + btn('download', 'btn-secondary', 'uk.dl', 'download') + '</section>' +
      '<section class="omx-card wd-fields"><label for="ukn-file">' + E(t('uk.pick')) + '</label><input id="ukn-file" class="input" type="file" accept=".html,text/html">' + field('ukn-vpw', 'uk.pass', 'password', n.vpw, 'autocomplete="off" dir="ltr"') + err('ukn-e') + '</section>' + btn('verify', 'btn-primary', 'uk.verify', 'shield');
    else b = '<section class="omx-card uk-done"><span class="uk-ok">' + icon('check', 34) + '</span><p>' + E(t('uk.doneD')) + '</p></section>' + btn('loadNew', 'btn-primary', 'uk.load') + btn('hub', 'btn-secondary', 'uk.ok');
    return page(title, b);
  }
  async function make(b){
    const n = S.n; if (!n || n.busy) return;
    const label = n.label.trim();
    if (!label) return setErr('ukn-e', t('uk.e.label_required'));
    if (n.pw.length < MIN_PW) return setErr('ukn-e', t('uk.e.pw_short'));
    if (n.pw !== n.pw2) return setErr('ukn-e', t('uk.e.pw_diff'));
    n.busy = true; UIKit.loading(b, true);
    try {
      n.label = label.slice(0, 40); n.words = await UsbKeys.newWords(); n.key = await UsbKeys.keyFromWords(n.words);
      n.step = 'words'; redraw('usb-new');
    } catch(e){ setErr('ukn-e', t('uk.noWc')); }
    finally { n.busy = false; UIKit.loading(b, false); }
  }
  function noted(){
    const n = S.n, r = crypto.getRandomValues(new Uint32Array(24)), order = [...Array(24).keys()].sort((a, b) => r[a] - r[b]);
    n.ask = order.slice(0, 3).sort((a, b) => a - b); n.ans = {}; n.step = 'check'; redraw('usb-new');
  }
  function check(){
    const n = S.n, bad = n.ask.find(i => String(n.ans[i] || '').trim().toLowerCase() !== n.words[i]);
    if (bad !== undefined) return setErr('ukn-e', t('uk.e.check') + ' (' + tf('uk.word', { n: bad + 1 }) + ')');
    n.step = 'reg'; redraw('usb-new');
  }
  async function register(b){
    const n = S.n; if (!n || n.busy) return; n.busy = true; UIKit.loading(b, true);
    try {
      const data = await UsbKeys.seal(n.words, n.pw, n.key.pub, n.label);
      const pin = await PinEngine.authorize(); if (!pin.ok){ if (pin.error) toast(t(pin.error), 'error'); return; }
      try { await rpc('usb_key_create', { p_public_key: n.key.pub, p_label: n.label, p_pin_grant: pin.grant }); }
      catch(e){ await load(); if (!(S.list || []).some(k => k.public_key === n.key.pub)) throw e; }   /* réponse perdue : la clé est bien là */
      n.data = data; n.words = null; n.pw = n.pw2 = ''; n.step = 'file'; S.at = 0; SecureExport.tool().catch(() => { /* relu au moment d'enregistrer */ }); redraw('usb-new');
    } catch(e){ setErr('ukn-e', say(e)); }
    finally { n.busy = false; UIKit.loading(b, false); }
  }
  async function verifyFile(b){
    const n = S.n; if (!n || n.busy) return; setErr('ukn-e', '');
    if (!n.file) return setErr('ukn-e', t('uk.e.file'));
    if (n.file.pub !== n.data.pub) return setErr('ukn-e', t('uk.e.other_key'));
    n.busy = true; UIKit.loading(b, true);
    try {
      const o = await UsbKeys.open(n.file, n.vpw); if (!o){ setErr('ukn-e', t('uk.e.pass')); return; }
      const info = await call(await signed(o.key, 'info'));
      n.id = info.id; n.file = null; n.vpw = ''; n.step = 'done'; await load(); redraw('usb-new');
    } catch(e){ setErr('ukn-e', say(e)); }
    finally { n.busy = false; UIKit.loading(b, false); }
  }
  const fileTexts = () => ({ lang: LANG, dir: document.documentElement.dir || 'ltr', title: t('uk.ftitle'), intro: t('uk.fintro'), offline: t('uk.foffline'), pass: t('uk.pass'), show: t('uk.fshow'), bad: t('uk.fbad') });

  /* ---------- charger (propriétaire) ---------- */
  const sources = () => { const m = {}; (Runtime.wallets || []).forEach(w => { const a = String(w.asset || '').toUpperCase(), q = Number(w.availableBalance); if (q > 0) m[a] = (m[a] || 0) + q; });
    return Object.keys(m).map(a => ({ asset: a, max: Math.floor(m[a] * 1e8) / 1e8 })); };
  const picker = (list, cur, attr) => '<div class="omx-grid" role="group">' + list.map(x => '<button type="button" class="omx-pick' + (x.asset === cur ? ' on' : '') + '" ' + attr + '="' + E(x.asset) + '" aria-pressed="' + (x.asset === cur) + '">' + omxLogo(x.asset, 30) + '<b data-latin>' + E(x.asset) + '</b></button>').join('') + '</div>';
  const amountCard = (pre, value, cur) => '<section class="omx-card wd-amt"><label for="' + pre + '-amt">' + E(t('uk.amt')) + '</label><div class="wd-amt-in"><input id="' + pre + '-amt" inputmode="decimal" autocomplete="off" placeholder="0" value="' + E(value || '') + '"><button type="button" class="wd-max" data-uk="max">' + E(t('uk.max')) + '</button></div>' +
    '<div class="wd-meta"><span>' + E(t('uk.avail')) + ' <b class="ltr" dir="ltr">' + E(qty(cur.max, cur.asset)) + '</b></span></div>' + err(pre + '-e') + '</section>';
  function renderLoad(){
    const l = S.l, k = l && (S.list || []).find(x => x.id === l.id);
    if (!l || (S.list !== null && !k)){ setTimeout(() => R.go('usb', { replace: true }), 0); return ''; }
    if (l.done) return page('uk.loadT', '<section class="omx-card uk-done"><span class="uk-ok">' + icon('check', 34) + '</span><p>' + E(tf('uk.loaded', { a: qty(l.done.amount, l.done.asset), l: k ? k.label : '' })) + '</p><small>' + E(t('uk.ref')) + ' ' + apId(dispId(String(l.done.reference || ''))) + '</small></section>' + btn('hub', 'btn-primary', 'uk.ok'));
    const list = sources();
    if (!k) return page('uk.loadT', S.err ? warn('uk.e.network') : skeletonRows(2));
    if (!list.length) return page('uk.loadT', '<p class="uk-muted">' + E(t('uk.noBal')) + '</p>');
    if (!list.some(x => x.asset === l.asset)) l.asset = list[0].asset;
    const cur = list.find(x => x.asset === l.asset);
    return page('uk.loadT', '<section class="omx-card uk-key"><div class="uk-kh"><span class="uk-ic">' + icon('key', 22) + '</span><span class="uk-n"><b><bdi>' + E(k.label) + '</bdi></b></span></div>' + balances(k.balances) + '</section>' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + E(t('uk.asset')) + '</h2></div>' + picker(list, l.asset, 'data-uk-asset') + '</section>' + amountCard('ukl', l.amount, cur) + btn('load', 'btn-primary', 'uk.loadGo', 'lock'));
  }
  async function doLoad(b){
    const l = S.l; if (!l || l.busy) return; setErr('ukl-e', '');
    const cur = sources().find(x => x.asset === l.asset), a = UsbKeys.amount(l.amount);
    if (!a) return setErr('ukl-e', t('uk.e.invalid_amount'));
    if (!cur || Number(a) > cur.max) return setErr('ukl-e', t('uk.e.insufficient_balance'));
    /* même chargement relancé = même clé d'idempotence, jusqu'à la réponse du serveur (un échec n'enregistre rien côté base) */
    const sig = l.id + '|' + l.asset + '|' + a, keys = S.lp || (S.lp = {}), idem = keys[sig] || (keys[sig] = uuid());
    l.busy = true; UIKit.loading(b, true);
    try {
      const pin = await PinEngine.authorize(); if (!pin.ok){ if (pin.error) toast(t(pin.error), 'error'); return; }
      const d = await rpc('usb_key_load', { p_key_id: l.id, p_asset: l.asset, p_amount: a, p_idempotency_key: idem, p_pin_grant: pin.grant });
      delete keys[sig]; l.done = d; await load(); try { await AuthEngine.hydrateRuntime(); } catch(e){} redraw('usb-load');
    } catch(e){ setErr('ukl-e', say(e)); }
    finally { l.busy = false; UIKit.loading(b, false); }
  }

  /* ---------- ouvrir une clé : restaurer ou envoyer ---------- */
  const freshUse = expect => ({ step: 'open', mode: 'file', data: null, name: '', pass: '', words: '', key: null, info: null, op: '', to: '', who: null, look: 0, asset: '', amount: '', req: null, pending: 0, result: null, expect: expect || '', busy: false });
  const held = () => (S.u.info.balances || []).map(x => ({ asset: x.asset, max: Number(x.amount) }));
  const COINS = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDT', 'USDC'];   /* ce qu'un retrait externe sait envoyer */
  const coins = () => held().filter(x => COINS.includes(x.asset));
  const history = ops => ops && ops.length ? '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + E(t('uk.hist')) + '</h2></div><ul class="uk-ops">' + ops.map(o => '<li><span><b>' + E(t('uk.op.' + o.op)) + '</b><small>' + E(dt(o.created_at)) + ' · ' + apId(dispId(String(o.reference || ''))) + '</small></span><b class="ltr" dir="ltr">' + (o.op === 'LOAD' ? '+' : '−') + E(qty(o.amount, o.asset)) + '</b></li>').join('') + '</ul></section>' : '';
  function renderUse(){
    const u = S.u || (S.u = freshUse());
    if (u.step === 'open') return page('uk.openT', (S.wc === false ? warn('uk.noWc') : '') + '<section class="omx-card wd-fields">' + (u.mode === 'file'
        ? '<label for="uku-file">' + E(t('uk.pick')) + '</label><input id="uku-file" class="input" type="file" accept=".html,text/html">' + (u.name ? '<small class="uk-muted" dir="ltr">' + E(u.name) + '</small>' : '') + field('uku-pass', 'uk.pass', 'password', u.pass, 'autocomplete="off" dir="ltr"')
        : '<label for="uku-words">' + E(t('uk.words')) + '</label><textarea id="uku-words" class="input ltr" dir="ltr" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false">' + E(u.words) + '</textarea>') + err('uku-e') + '</section>' +
      btn('open', 'btn-primary', 'uk.open', 'key') + btn('mode', 'btn-secondary', u.mode === 'file' ? 'uk.byWords' : 'uk.byFile'));
    if (u.step === 'home') return page('uk.t', '<section class="omx-card uk-key"><div class="uk-kh"><span class="uk-ic">' + icon('key', 22) + '</span><span class="uk-n"><b><bdi>' + E(u.info.label) + '</bdi></b><small class="uk-muted">' + E(t('uk.bal')) + '</small></span></div>' + balances(u.info.balances) + '</section>' +
      ((u.info.balances || []).length ? btn('restore', 'btn-primary', 'uk.restore', 'download') + btn('send', 'btn-secondary', 'uk.send', 'send') + (coins().length ? btn('out', 'btn-secondary', 'uk.out', 'globe') : '') : '') + history(u.info.ops) + btn('close', 'btn-secondary', 'uk.close', 'lock'));
    const list = u.out ? coins() : held(), cur = list.find(x => x.asset === u.asset) || list[0];
    if (u.step === 'form') return page(u.op === 'spend' ? 'uk.send' : u.out ? 'uk.out' : 'uk.restore', (u.op === 'spend' ? '<section class="omx-card wd-fields"><label for="uku-to">' + E(t('uk.to')) + '</label><input id="uku-to" class="input ltr" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + E(u.to) + '"><div id="uku-who" aria-live="polite">' + whoHtml() + '</div></section>' : '') +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + E(t('uk.asset')) + '</h2></div>' + picker(list, u.asset, 'data-uk-use') + '</section>' + amountCard('uku', u.amount, cur) + btn('next', 'btn-primary', 'uk.next'));
    const line = (k, v) => '<div><dt>' + E(t(k)) + '</dt><dd>' + v + '</dd></div>';
    if (u.step === 'confirm') return page(u.op === 'spend' ? 'uk.send' : u.out ? 'uk.out' : 'uk.restore', '<section class="omx-card wd-review"><div class="wd-rv-amt ltr" dir="ltr">' + E(qty(u.amount, u.asset)) + '</div><dl class="wd-sum">' + line('uk.from', '<bdi>' + E(u.info.label) + '</bdi>') +
      (u.op === 'spend' ? line('uk.who', E(u.who.name) + ' · ' + apId(dispId(u.who.id))) : '') + '</dl>' + err('uku-e') + '</section>' + SlideConfirm.html('uku-slide', t(u.op === 'spend' ? 'uk.slideSend' : 'uk.slideRest'), t('uk.signing')));
    const r = u.result;
    return page(u.op === 'spend' ? 'uk.send' : 'uk.restore', '<section class="omx-card uk-done"><span class="uk-ok">' + icon('check', 34) + '</span><p>' + E(t(u.op === 'spend' ? 'uk.sent' : 'uk.restored')) + '</p><b class="ltr" dir="ltr">' + E(qty(r.amount, r.asset)) + '</b><small>' + E(t('uk.ref')) + ' ' + apId(dispId(String(r.reference || ''))) + '</small></section>' + btn('back-home', 'btn-primary', 'uk.ok'));
  }
  const whoHtml = () => { const w = S.u && S.u.who; return !w ? '' : w.name ? '<div class="si-who">' + icon('user', 18) + '<span>' + E(t('uk.who')) + '</span><b>' + E(w.name) + '</b></div>' : w.err ? '<p class="wd-err" role="alert">' + E(w.err) + '</p>' : ''; };
  /* le serveur garde YOR-XXXXXX ; l'application montre FRD-XXXXXX ; un code nu est accepté (comme « Envoyer ») */
  const serverId = v => { const s = String(v || '').trim().toUpperCase().replace(/\s+/g, ''); if (!s) return ''; const n = normId(s); return /^YOR-/.test(n) ? n : 'YOR-' + n.replace(/^-+/, ''); };
  async function lookup(){
    const u = S.u, id = serverId(u.to), seq = ++u.look, mine = String((Runtime.ctx && Runtime.ctx.yorId) || (Runtime.profile && (Runtime.profile.yorId || Runtime.profile.yor_id)) || '').toUpperCase();
    const paint = () => { const b = document.getElementById('uku-who'); if (b) b.innerHTML = whoHtml(); };
    if (!id || id.length < 8){ u.who = null; paint(); return null; }
    if (u.who && u.who.id === id) return u.who;
    if (mine && id === mine){ u.who = { id, err: t('uk.e.self_transfer') }; paint(); return u.who; }
    let r = null, failed = false;
    try { const d = await rpc('find_user_by_yor_id', { p_yor_id: id }); r = (Array.isArray(d) ? d[0] : d) || null; } catch(e){ failed = true; }
    if (S.u !== u || seq !== u.look) return u.who;
    u.who = r ? { id, name: r.display_name && r.display_name !== r.yor_id ? maskName(r.display_name) : dispId(r.yor_id) } : { id, err: t(failed ? 'uk.e.network' : 'uk.e.recipient_not_found') };   /* le nom d'une autre personne est caché à l'affichage */
    paint(); return u.who;
  }
  async function openKey(b){
    const u = S.u; if (!u || u.busy) return; setErr('uku-e', '');
    u.busy = true; UIKit.loading(b, true);
    try {
      let key = null;
      if (u.mode === 'file'){
        if (!u.data){ setErr('uku-e', t('uk.e.file')); return; }
        const o = await UsbKeys.open(u.data, u.pass); if (!o){ setErr('uku-e', t('uk.e.pass')); return; }
        key = o.key;
      } else {
        const w = UsbKeys.split(u.words); if (!(await UsbKeys.validWords(w))){ setErr('uku-e', t('uk.e.words')); return; }
        key = await UsbKeys.keyFromWords(w);
      }
      const info = await call(await signed(key, 'info'));
      if (S.u !== u) return;
      Object.assign(u, { key, info, words: '', pass: '', data: null, name: '', step: 'home' });
      if (u.expect && info.id === u.expect){ toast(t('uk.doneD'), 'success'); u.expect = ''; }
      S.at = 0; redraw('usb-use');
    } catch(e){ setErr('uku-e', say(e)); }
    finally { u.busy = false; UIKit.loading(b, false); }
  }
  async function next(){
    const u = S.u, list = held(), cur = list.find(x => x.asset === u.asset), a = UsbKeys.amount(u.amount);
    setErr('uku-e', '');
    if (u.op === 'spend'){ const w = await lookup(); if (!w || !w.name){ if (!w) setErr('uku-e', t('uk.e.recipient_not_found')); return; } }
    if (!a) return setErr('uku-e', t('uk.e.invalid_amount'));
    if (!cur || Number(a) > cur.max) return setErr('uku-e', t('uk.e.insufficient_balance'));
    u.amount = a; u.req = null; u.step = 'confirm'; redraw('usb-use');
  }
  async function submit(el){
    const u = S.u; if (!u || u.busy || u.step !== 'confirm') return; u.busy = true; setErr('uku-e', '');
    const anim = SlideConfirm.start(el);
    let res = null, fail = null, sent = null, moved = null;
    try {
      /* la même demande signée est renvoyée après une coupure : le serveur rejoue sa réponse, il ne refait rien */
      if (!u.req || u.req.exp < Math.floor(Date.now() / 1000) + 5){
        /* une demande précédente est restée sans réponse : on relit la clé. Si elle a avancé, on n'en signe pas d'autre ;
           sinon la nouvelle reprend le même numéro : le serveur ne peut en exécuter qu'une des deux */
        if (u.pending){ const now = await call(await signed(u.key, 'info')); if (Number(now.last_nonce || 0) >= u.pending) moved = now; }
        if (!moved) u.req = await signed(u.key, u.op, { asset: u.asset, amount: u.amount, to: u.op === 'spend' ? u.who.id : '-', nonce: u.pending || Math.max(Date.now(), Number(u.info.last_nonce || 0) + 1) });
      }
      if (!moved){ sent = u.req; res = await call(sent); }
    } catch(e){ fail = e; }
    await anim;
    u.busy = false;
    if (S.u !== u) return;
    if (moved){
      Object.assign(u, { pending: 0, req: null, info: moved, step: 'home' }); S.at = 0; redraw('usb-use');
      toast(t('uk.checkHist'), 'info'); try { await AuthEngine.hydrateRuntime(); } catch(e){} return;
    }
    if (fail){
      if (sent) u.pending = !fail.sure || fail.message === 'nonce_used' ? sent.nonce : 0;
      if (code(fail) !== 'network') u.req = null;
      SlideConfirm.reset(el); setErr('uku-e', say(fail)); return;
    }
    u.result = res; u.info.balances = res.balances || []; u.info.last_nonce = u.req.nonce; u.req = null; u.pending = 0; S.at = 0;
    if (u.out){   /* « dans d'autres plateformes » : les fonds sont sur le compte, le retrait externe prend la suite (adresse, code, validation) */
      u.out = false; u.step = 'home'; toast(t('uk.restored'), 'success'); await OMXWithdraw.load(); OMXWithdraw.startCrypto(res.asset, ''); return;
    }
    u.step = 'done'; redraw('usb-use');
    try { await AuthEngine.hydrateRuntime(); } catch(e){}
  }
  async function refreshInfo(){
    const u = S.u; if (!u || !u.key) return;
    try { const info = await call(await signed(u.key, 'info')); if (S.u === u){ u.info = info; redraw('usb-use'); } } catch(e){ toast(say(e), 'error'); }
  }
  /* 3 minutes sans geste : la clé privée est oubliée */
  function arm(){
    clearTimeout(idle);
    if (S.u && S.u.key) idle = setTimeout(() => { if (!S.u || !S.u.key) return; S.u = freshUse(); toast(t('uk.locked'), 'info'); redraw('usb-use'); }, IDLE_MS);
  }

  /* ---------- gestes (la page est remplacée à chaque étape : les gestes passent par le document) ---------- */
  const here = e => e.target && e.target.closest && e.target.closest('#usb, #usb-new, #usb-load, #usb-use');
  /* « retour » d'un écran à étapes : une étape en arrière, pas l'accueil */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#usb-new [data-action="back"], #usb-use [data-action="back"]'); if (!b) return;
    const scr = b.closest('#usb-new') ? 'new' : 'use';
    if (scr === 'new' && S.n && (S.n.step === 'words' || S.n.step === 'check' || S.n.step === 'reg')){ e.preventDefault(); e.stopImmediatePropagation(); S.n.step = S.n.step === 'words' ? 'form' : S.n.step === 'check' ? 'words' : 'check'; redraw('usb-new'); }
    else if (scr === 'use' && S.u && (S.u.step === 'form' || S.u.step === 'confirm' || S.u.step === 'done')){ e.preventDefault(); e.stopImmediatePropagation(); S.u.step = S.u.step === 'confirm' ? 'form' : 'home'; S.u.req = null; redraw('usb-use'); }
  }, true);
  document.addEventListener('click', e => {
    if (!here(e)) return; arm();
    const q = s => e.target.closest(s);
    const ld = q('[data-uk-load]'); if (ld){ S.l = { id: ld.getAttribute('data-uk-load'), asset: '', amount: '', done: null }; R.go('usb-load'); return; }
    const op = q('[data-uk-open]'); if (op){ S.u = freshUse(op.getAttribute('data-uk-open')); R.go('usb-use'); return; }
    const as = q('[data-uk-asset]'); if (as && S.l){ S.l.asset = as.getAttribute('data-uk-asset'); redraw('usb-load'); return; }
    const au = q('[data-uk-use]'); if (au && S.u){ S.u.asset = au.getAttribute('data-uk-use'); redraw('usb-use'); return; }
    const b = q('[data-uk]'); if (!b) return;
    const k = b.getAttribute('data-uk');
    if (k === 'new'){ S.n = freshNew(); R.go('usb-new'); }
    else if (k === 'use'){ S.u = freshUse(); R.go('usb-use'); }
    else if (k === 'hub') R.go('usb');
    else if (k === 'make') make(b);
    else if (k === 'noted') noted();
    else if (k === 'check') check();
    else if (k === 'register') register(b);
    else if (k === 'download'){ if (S.n && S.n.data) UsbKeys.download(S.n.data, fileTexts()).then(whole => { if (!whole) toast(t('uk.noTool'), 'error'); }); }
    else if (k === 'verify') verifyFile(b);
    else if (k === 'loadNew'){ S.l = { id: S.n.id, asset: '', amount: '', done: null }; R.go('usb-load'); }
    else if (k === 'max'){
      const scr = q('#usb-load') ? S.l : S.u; if (!scr) return;
      const list = scr === S.l ? sources() : held(), cur = list.find(x => x.asset === scr.asset) || list[0]; if (!cur) return;
      scr.amount = UsbKeys.amount(cur.max.toFixed(8)); const i = document.getElementById(scr === S.l ? 'ukl-amt' : 'uku-amt'); if (i) i.value = scr.amount;
    }
    else if (k === 'load') doLoad(b);
    else if (k === 'mode'){ S.u.mode = S.u.mode === 'file' ? 'words' : 'file'; S.u.data = null; S.u.name = ''; redraw('usb-use'); }
    else if (k === 'open') openKey(b);
    else if (k === 'restore' || k === 'send' || k === 'out'){ const u = S.u, first = (k === 'out' ? coins() : held())[0] || { asset: '', max: 0 }; Object.assign(u, { op: k === 'send' ? 'spend' : 'restore', out: k === 'out', step: 'form', amount: '', who: null, to: '', asset: first.asset }); if (u.op === 'restore') u.amount = UsbKeys.amount(first.max.toFixed(8)); redraw('usb-use'); }
    else if (k === 'next') next();
    else if (k === 'back-home'){ S.u.step = 'home'; redraw('usb-use'); refreshInfo(); }
    else if (k === 'close'){ dropUse(); R.go('usb'); }
  });
  document.addEventListener('input', e => {
    if (!here(e)) return; arm();
    const i = e.target, v = i.value, id = i.id, n = S.n, u = S.u, l = S.l;
    if (n){ if (id === 'ukn-label') n.label = v; if (id === 'ukn-pw') n.pw = v; if (id === 'ukn-pw2') n.pw2 = v; if (id === 'ukn-vpw') n.vpw = v; const w = i.getAttribute('data-uk-w'); if (w != null) n.ans[w] = v; }
    if (id === 'ukl-amt' && l){ l.amount = v; setErr('ukl-e', ''); }
    if (u){ if (id === 'uku-amt'){ u.amount = v; setErr('uku-e', ''); } if (id === 'uku-pass') u.pass = v; if (id === 'uku-words') u.words = v; if (id === 'uku-to'){ u.to = v.toUpperCase(); u.who = null; clearTimeout(u.typing); u.typing = setTimeout(() => { if (S.u === u) lookup(); }, 350); } }
  });
  document.addEventListener('change', async e => {
    const id = e.target.id; if (!here(e) || (id !== 'ukn-file' && id !== 'uku-file')) return; arm();
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const d = f.size < 200000 ? UsbKeys.read(await f.text()) : null;
    if (id === 'ukn-file'){ if (S.n) S.n.file = d; setErr('ukn-e', d ? '' : t('uk.e.file')); }
    else if (S.u){ S.u.data = d; S.u.name = f.name; setErr('uku-e', d ? '' : t('uk.e.file')); }
  });

  R.register({ 'usb': renderHub, 'usb-new': renderNew, 'usb-load': renderLoad, 'usb-use': renderUse });
  R.on(info => {
    const id = info.id;
    if (id !== 'usb-new') S.n = null;
    if (id !== 'usb-load') S.l = null;
    if (id !== 'usb-use') dropUse();
    if (ROUTES.indexOf(id) === -1) return;
    if (S.wc === null){ S.wc = undefined; UsbKeys.supported().then(ok => { S.wc = ok; if (!ok) redraw(R.current()); }); }
    /* la liste est relue à l'entrée ; l'écran n'est repeint que si elle a changé, jamais au milieu d'une saisie ou d'une étape */
    if ((id === 'usb' || (id !== 'usb-use' && S.list === null)) && Date.now() - S.at > 4000){
      const before = snapshot();
      load().then(() => { if (snapshot() === before || (S.l && S.l.busy) || (S.n && S.n.step !== 'form')) return; redraw(id); });
    }
    if (id === 'usb-use' && S.u && S.u.step === 'confirm'){ const el = info.el.querySelector('#uku-slide'); if (el) SlideConfirm.bind(el, submit); }
    if (id === 'usb-use') arm();
  });
  return { state: S, load };
})();
