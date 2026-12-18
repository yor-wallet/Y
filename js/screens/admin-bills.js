'use strict';

/* ============================================================
   Amvora 19.5.0 — PAIEMENT DE FACTURES OMANTEL / OOREDOO / VODAFONE — RÉSERVÉ À L'ADMINISTRATEUR
   Circuit (décision du propriétaire, 01/12/2026) : l'administrateur saisit une facture (opérateur, numéro, montant) → « En attente ».
   Il paie la facture chez l'opérateur, hors de l'application, puis appuie sur « Paiement effectué » : seulement alors le montant
   est débité du solde OMR de l'administrateur (admin_bill_confirm). L'application n'envoie rien à l'opérateur elle-même.
   ============================================================ */
Object.assign(TR.en, {
  'bl.short':'Bills','bl.title':'Pay bills','bl.operator':'Operator','bl.phone':'Mobile number','bl.amount':'Amount (OMR)',
  'bl.create':'Add bill','bl.pending':'Waiting for payment','bl.paid':'Paid','bl.cancelled':'Cancelled',
  'bl.confirm':'Payment made','bl.cancel':'Cancel','bl.sure':'Confirm that you paid this bill at the operator? The amount is debited from your OMR balance.',
  'bl.none':'No bill yet','bl.noneD':'Bills you pay appear here.','bl.ok':'Bill added','bl.paidOk':'Payment recorded',
  'bl.delay':'Delay: up to 8 h after validation by the local operator.','bl.note':'Delivery times may vary because of the different time zones, and they also depend on when the operator confirms the order. The payment has already been made: please wait for the operator’s confirmation.','bl.balance':'Your OMR balance','bl.e.invalid_operator':'Choose an operator.','bl.e.invalid_phone':'Enter an Omani number (8 digits, starting with 7 or 9).',
  'bl.e.invalid_amount':'Enter an amount.','bl.e.insufficient_balance':'Insufficient balance. Nothing was debited.','bl.e.invalid_state':'This bill is no longer waiting.',
  'bl.e.forbidden':'Your account is not allowed to do this.','bl.e.unknown':'The bill could not be saved. Nothing was debited.','bl.e.uncertain':'No answer from the server. Check the list before trying again.'
});
Object.assign(TR.fr, {
  'bl.short':'Factures','bl.title':'Payer des factures','bl.operator':'Opérateur','bl.phone':'Numéro de mobile','bl.amount':'Montant (OMR)',
  'bl.create':'Ajouter la facture','bl.pending':'En attente de paiement','bl.paid':'Payée','bl.cancelled':'Annulée',
  'bl.confirm':'Paiement effectué','bl.cancel':'Annuler','bl.sure':'Confirmer que vous avez payé cette facture chez l’opérateur ? Le montant sera débité de votre solde OMR.',
  'bl.none':'Aucune facture','bl.noneD':'Les factures payées apparaissent ici.','bl.ok':'Facture ajoutée','bl.paidOk':'Paiement enregistré',
  'bl.delay':'Délai : jusqu’à 8 h après la validation par l’opérateur local.','bl.note':'Les délais de livraison peuvent varier, à cause des différents fuseaux horaires. Tout dépend aussi du moment où l’opérateur confirmera la commande. Le paiement est déjà effectué : il suffit d’attendre la confirmation de l’opérateur.','bl.balance':'Votre solde OMR','bl.e.invalid_operator':'Choisissez un opérateur.','bl.e.invalid_phone':'Saisissez un numéro omanais (8 chiffres, commence par 7 ou 9).',
  'bl.e.invalid_amount':'Saisissez un montant.','bl.e.insufficient_balance':'Solde insuffisant. Rien n’a été débité.','bl.e.invalid_state':'Cette facture n’est plus en attente.',
  'bl.e.forbidden':'Votre compte ne peut pas faire cette opération.','bl.e.unknown':'La facture n’a pas pu être enregistrée. Rien n’a été débité.','bl.e.uncertain':'Pas de réponse du serveur. Vérifiez la liste avant de recommencer.'
});
Object.assign(TR.ar, {
  'bl.short':'الفواتير','bl.title':'دفع الفواتير','bl.operator':'المشغّل','bl.phone':'رقم الهاتف','bl.amount':'المبلغ (ريال)',
  'bl.create':'إضافة الفاتورة','bl.pending':'بانتظار الدفع','bl.paid':'مدفوعة','bl.cancelled':'ملغاة',
  'bl.confirm':'تم الدفع','bl.cancel':'إلغاء','bl.sure':'هل تؤكد أنك دفعت هذه الفاتورة لدى المشغّل؟ سيُخصم المبلغ من رصيدك بالريال.',
  'bl.none':'لا توجد فواتير','bl.noneD':'تظهر الفواتير التي تدفعها هنا.','bl.ok':'تمت إضافة الفاتورة','bl.paidOk':'تم تسجيل الدفع',
  'bl.delay':'المدة: حتى 8 ساعات بعد اعتماد المشغّل المحلي.','bl.note':'قد تختلف مدة التنفيذ بسبب اختلاف المناطق الزمنية، وتعتمد أيضًا على وقت تأكيد المشغّل للطلب. تم الدفع بالفعل، يُرجى انتظار تأكيد المشغّل.','bl.balance':'رصيدك بالريال','bl.e.invalid_operator':'اختر مشغّلاً.','bl.e.invalid_phone':'أدخل رقماً عُمانياً (8 أرقام تبدأ بـ 7 أو 9).',
  'bl.e.invalid_amount':'أدخل مبلغاً.','bl.e.insufficient_balance':'الرصيد غير كافٍ. لم يُخصم أي مبلغ.','bl.e.invalid_state':'هذه الفاتورة لم تعد بانتظار الدفع.',
  'bl.e.forbidden':'حسابك غير مخوّل لهذه العملية.','bl.e.unknown':'تعذّر حفظ الفاتورة. لم يُخصم أي مبلغ.','bl.e.uncertain':'لا رد من الخادم. تحقق من القائمة قبل المحاولة من جديد.'
});

/* 20.1.1.38 — LIVRAISON DU 18/12 : consultation du montant (bill-lookup) puis paiement de la cotation (admin_bill_pay_quote). Le module ci-dessous est
   le code livré tel quel (déjà compacté) : le modifier en le lisant avec prudence ; le retour à la saisie manuelle d'avant est prévu dans le module. */
Object.assign(TR.en,{"bl.q.target":"Mobile number or account reference","bl.q.look":"Check the amount","bl.q.looking":"Checking the bill…","bl.q.due":"Amount due","bl.q.customer":"Customer","bl.q.dueDate":"Due date","bl.q.fee":"Fees","bl.q.validity":"Amount valid for","bl.q.expiredS":"Expired","bl.q.expired":"This amount is no longer valid. Check the bill again.","bl.q.again":"Check again","bl.q.pay":"Pay {a}","bl.q.change":"Change the number","bl.q.retry":"Try again","bl.q.manual":"Enter the amount manually","bl.q.auto":"Check the amount automatically","bl.q.noDue":"No bill to pay","bl.q.noDueD":"This number or account has nothing outstanding right now.","bl.q.notFound":"Number or account not found","bl.q.notFoundD":"Check the operator and the number or account reference.","bl.q.limited":"Too many checks","bl.q.limitedD":"Wait a few minutes before checking again.","bl.q.unavail":"Amount unavailable","bl.q.unavailD":"The operator did not answer. Try again, or enter the amount manually.","bl.q.downNote":"Automatic check is not available yet: enter the amount manually.","bl.q.e.target":"Enter an Omani number (8 digits) or an account reference.","bl.e.quote_used":"This bill has already been paid.","bl.e.quote_expired":"This amount is no longer valid. Check the bill again."}),
Object.assign(TR.fr,{"bl.q.target":"Numéro de mobile ou référence de compte","bl.q.look":"Consulter le montant","bl.q.looking":"Consultation en cours…","bl.q.due":"Montant à payer","bl.q.customer":"Client","bl.q.dueDate":"Échéance","bl.q.fee":"Frais","bl.q.validity":"Montant valable encore","bl.q.expiredS":"Expiré","bl.q.expired":"Ce montant n’est plus valable. Consultez à nouveau la facture.","bl.q.again":"Consulter à nouveau","bl.q.pay":"Payer {a}","bl.q.change":"Changer de numéro","bl.q.retry":"Réessayer","bl.q.manual":"Saisir le montant à la main","bl.q.auto":"Consulter le montant automatiquement","bl.q.noDue":"Aucune facture à payer","bl.q.noDueD":"Ce numéro ou ce compte n’a rien à régler pour le moment.","bl.q.notFound":"Numéro ou compte introuvable","bl.q.notFoundD":"Vérifiez l’opérateur et le numéro ou la référence de compte.","bl.q.limited":"Trop de consultations","bl.q.limitedD":"Attendez quelques minutes avant de recommencer.","bl.q.unavail":"Montant indisponible","bl.q.unavailD":"L’opérateur n’a pas répondu. Réessayez, ou saisissez le montant à la main.","bl.q.downNote":"La consultation automatique n’est pas encore disponible : saisissez le montant à la main.","bl.q.e.target":"Saisissez un numéro omanais (8 chiffres) ou une référence de compte.","bl.e.quote_used":"Cette facture a déjà été payée.","bl.e.quote_expired":"Ce montant n’est plus valable. Consultez à nouveau la facture."}),
Object.assign(TR.ar,{"bl.q.target":"رقم الهاتف أو رقم الحساب","bl.q.look":"الاستعلام عن المبلغ","bl.q.looking":"جارٍ الاستعلام عن الفاتورة…","bl.q.due":"المبلغ المستحق","bl.q.customer":"العميل","bl.q.dueDate":"تاريخ الاستحقاق","bl.q.fee":"الرسوم","bl.q.validity":"المبلغ صالح لمدة","bl.q.expiredS":"انتهت الصلاحية","bl.q.expired":"لم يعد هذا المبلغ صالحًا. استعلم عن الفاتورة من جديد.","bl.q.again":"استعلام جديد","bl.q.pay":"ادفع {a}","bl.q.change":"تغيير الرقم","bl.q.retry":"إعادة المحاولة","bl.q.manual":"إدخال المبلغ يدويًا","bl.q.auto":"الاستعلام التلقائي عن المبلغ","bl.q.noDue":"لا توجد فاتورة مستحقة","bl.q.noDueD":"لا يوجد مبلغ مستحق على هذا الرقم أو الحساب حاليًا.","bl.q.notFound":"الرقم أو الحساب غير موجود","bl.q.notFoundD":"تحقق من المشغّل ومن الرقم أو رقم الحساب.","bl.q.limited":"عدد كبير من الاستعلامات","bl.q.limitedD":"انتظر بضع دقائق قبل المحاولة من جديد.","bl.q.unavail":"المبلغ غير متاح","bl.q.unavailD":"لم يرد المشغّل. أعد المحاولة أو أدخل المبلغ يدويًا.","bl.q.downNote":"الاستعلام التلقائي غير متاح بعد: أدخل المبلغ يدويًا.","bl.q.e.target":"أدخل رقمًا عُمانيًا (8 أرقام) أو رقم الحساب.","bl.e.quote_used":"تم دفع هذه الفاتورة من قبل.","bl.e.quote_expired":"لم يعد هذا المبلغ صالحًا. استعلم عن الفاتورة من جديد."});
/* 20.1.1.43 — écran « Payer une facture » à l'identique de la maquette du propriétaire (zip « AMVORA — nouvelle interface », 18/12/2026 :
   fr/ar-03-factures-saisie, 04-factures-consultation, 05-factures-montant-trouve, 06-facture-payee-sms). Styles : css/amvora-bills.css.
   Rien n'est simulé : le montant vient de la consultation (bill-lookup) ou de la saisie à la main ; « Facture payée » n'apparaît qu'après la
   réponse du serveur ; les SMS affichés sont les lignes réelles de sms_log (admin_sms_status), avec l'état que le fournisseur a répondu. */
Object.assign(TR.en,{"bl.title":"Pay a bill","bl.hint":"8 digits, starting with 9 or 7","bl.hintAcc":"Account reference","bl.clear":"Clear",
  "bl.delay2":"Delay: up to 8 h after validation by the local operator. The payment is already made, you only need to wait for its confirmation.",
  "bl.slide":"Slide to pay {a}","bl.run":"Paying…","bl.free":"Free","bl.done":"Bill paid","bl.auto":"Confirmed","bl.ref":"Reference",
  "bl.sms":"SMS sent","bl.smsYou":"You","bl.smsLine":"Line holder","bl.smsWait":"Waiting for the SMS server…",
  "bl.smsNone":"No SMS recorded for this payment.","bl.s.processing":"Sending","bl.s.requested":"Sending","bl.s.accepted":"Accepted by the network","bl.s.delivered":"Delivered","bl.s.failed":"Not sent","bl.s.cancelled":"Cancelled",
  "bl.close":"Close","bl.amtPay":"Amount to pay"});
Object.assign(TR.fr,{"bl.title":"Payer une facture","bl.hint":"8 chiffres, commence par 9 ou 7","bl.hintAcc":"Référence du compte","bl.clear":"Effacer",
  "bl.delay2":"Délai : jusqu'à 8 h après la validation de l'opérateur local. Le paiement est déjà effectué, il suffit d'attendre sa confirmation.",
  "bl.slide":"Glisser pour payer {a}","bl.run":"Paiement en cours…","bl.free":"Gratuit","bl.done":"Facture payée","bl.auto":"Confirmé","bl.ref":"Référence",
  "bl.sms":"SMS envoyés","bl.smsYou":"Vous","bl.smsLine":"Titulaire de la ligne","bl.smsWait":"En attente du serveur SMS…",
  "bl.smsNone":"Aucun SMS enregistré pour ce paiement.","bl.s.processing":"Envoi en cours","bl.s.requested":"Envoi en cours","bl.s.accepted":"Accepté par le réseau","bl.s.delivered":"Remis","bl.s.failed":"Non envoyé","bl.s.cancelled":"Annulé",
  "bl.close":"Fermer","bl.amtPay":"Montant à payer"});
Object.assign(TR.ar,{"bl.title":"دفع فاتورة","bl.hint":"8 أرقام، يبدأ بـ 9 أو 7","bl.hintAcc":"رقم الحساب","bl.clear":"مسح",
  "bl.delay2":"المدة: حتى 8 ساعات بعد اعتماد المشغّل المحلي. تم الدفع بالفعل، يكفي انتظار تأكيده.",
  "bl.slide":"اسحب لدفع {a}","bl.run":"جارٍ الدفع…","bl.free":"مجانًا","bl.done":"تم دفع الفاتورة","bl.auto":"تم التأكيد","bl.ref":"المرجع",
  "bl.sms":"الرسائل المرسلة","bl.smsYou":"أنت","bl.smsLine":"صاحب الخط","bl.smsWait":"بانتظار خادم الرسائل…",
  "bl.smsNone":"لا توجد رسالة مسجّلة لهذا الدفع.","bl.s.processing":"جارٍ الإرسال","bl.s.requested":"جارٍ الإرسال","bl.s.accepted":"قبلتها الشبكة","bl.s.delivered":"تم التسليم","bl.s.failed":"لم تُرسل","bl.s.cancelled":"ملغاة",
  "bl.close":"إغلاق","bl.amtPay":"المبلغ المطلوب"});
/* 20.1.1.44 — écran de succès partagé (Factures, Crédit) : rond vert, titre, montant, « opérateur · numéro », pastille, identifiant
   (référence ou TID), puis les SMS RÉELS de l'opération (admin_sms_status : destinataire masqué, état du fournisseur). Le texte d'un SMS
   n'est affiché que s'il est connu exactement (fourni par l'écran appelant, construit comme credit-topup/lib.ts). */
const AmvOk=(()=>{const E=escapeHtml,st={};
const MSG='<svg class="bl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19.5l1.5-4.3A7.5 7.5 0 1 1 20 11.5Z"/></svg>';
const num=C=>{const v=(Math.round(Number(C)*1e3)/1e3).toFixed(3);return LANG==="fr"?v.replace(".",","):v};
const big=C=>'<span class="bl-num ltr" dir="ltr"><b>'+E(num(C))+"</b><small>OMR</small></span>";
const hm=C=>{const N=new Date(C);if(isNaN(N.getTime()))return"";return String(N.getHours()).padStart(2,"0")+":"+String(N.getMinutes()).padStart(2,"0")};
function rows(k){const x=st[k]||{};if(x.sms==null)return'<p class="bl-sms-wait" role="status">'+E(t("bl.smsWait"))+"</p>";if(!x.sms.length)return'<p class="bl-sms-wait">'+E(t(x.n>=20?"bl.smsNone":"bl.smsWait"))+"</p>";
return x.sms.map(s=>{const ok=s.status==="delivered",bad=s.status==="failed"||s.status==="cancelled",txt=s.text||(x.texts||{})[s.role]||"";return'<article class="bl-card bl-sms" data-role="'+E(s.role)+'"><header><span class="bl-tag">AMVORA</span><b>'+E(s.role==="admin"?t("bl.smsYou"):x.line||t("bl.smsLine"))+'</b><span class="bl-to ltr" dir="ltr">'+E(String(s.to||""))+"</span></header>"+(txt?'<p class="bl-sms-t" dir="rtl" lang="ar"'+(s.role==="admin"&&x.msgId?' id="'+E(x.msgId)+'"':"")+">"+E(txt)+"</p>":"")+'<footer class="'+(ok?"ok":bad?"bad":"")+'">'+(ok?icon("check",16):bad?icon("warn",16):"")+"<span>"+E(t("bl.s."+(TR.en["bl.s."+s.status]?s.status:"processing")))+(ok&&s.done_at?" · "+E(hm(s.done_at)):s.at?" · "+E(hm(s.at)):"")+"</span></footer></article>"}).join("")}
/* o : {key, act (data-*-act de fermeture), attr (nom de l'attribut), title, amount, who, idLabel, idValue, line, texts, msgId} */
function html(o){const k=o.key;st[k]=Object.assign(st[k]||{},{line:o.line,texts:o.texts,msgId:o.msgId});
return'<div class="bl-top"><button type="button" class="bl-close" '+o.attr+'="'+E(o.act)+'" aria-label="'+E(t("bl.close"))+'">'+icon("close",22)+"</button>"+(typeof appSymbol==="function"?appSymbol(34,"bl-sym"):"")+'</div><div class="screen-body omx-page bl-page bl-ok-page"><div class="bl-ok" role="status"><span class="bl-mark" aria-hidden="true">'+icon("check",46)+"</span><h1>"+E(o.title)+"</h1>"+big(o.amount)+'<p class="bl-who">'+o.who+'</p><span class="bl-pill">'+icon("shield",18)+"<span>"+E(t("bl.auto"))+"</span></span>"+(o.idValue?'<p class="bl-refl">'+E(o.idLabel)+' <b class="ltr" dir="ltr">'+E(o.idValue)+"</b></p>":"")+'</div><h2 class="bl-sh">'+MSG+"<span>"+E(t("bl.sms"))+'</span></h2><div class="bl-smsbox" data-ok="'+E(k)+'">'+rows(k)+"</div>"+(o.extra||"")+"</div>"}
/* relit l'état toutes les 3 s pendant une minute ; s'arrête quand chaque SMS a un état final */
function poll(k,tx,screen){const x=st[k]=st[k]||{};clearTimeout(x.t);x.sms=null;x.n=0;if(!tx){x.sms=[];x.n=20;return}
const go=async()=>{if(R.current()!==screen)return;x.n++;try{const{data:C,error:N}=await sb.rpc("admin_sms_status",{p_tx:tx});if(N)throw N;x.sms=Array.isArray(C)&&C.length?C:x.n>=20?[]:null}catch{x.n>=20&&(x.sms=x.sms||[])}
document.querySelectorAll('.bl-smsbox[data-ok="'+k+'"]').forEach(b=>{b.innerHTML=rows(k)});
const fin=Array.isArray(x.sms)&&x.sms.length&&x.sms.every(s=>["delivered","failed","cancelled"].includes(s.status));if(!fin&&x.n<20)x.t=setTimeout(go,3e3)};go()}
const stop=k=>{st[k]&&clearTimeout(st[k].t)};
return{html,poll,stop,big,num,state:st}})();
const AdminBills=(()=>{
const OPS=[{id:"OMANTEL",name:"Omantel",logo:"om-omantel",color:"#1B2E8F"},{id:"OOREDOO",name:"Ooredoo",logo:"om-ooredoo",color:"#E4002B"},{id:"VODAFONE",name:"Vodafone",logo:"om-vodafone",color:"#E60000"},{id:"AWASR",name:"Awasr",logo:"om-awasr",ext:"png",color:"#4B5563"}];
const opOf=id=>OPS.find(o=>o.id===id)||{id,name:String(id||""),logo:"",color:"#4B5563"};
const E=escapeHtml;
const logo=(o,cls)=>'<span class="xp-logo bl-logo'+(cls?" "+cls:"")+'" style="--xp:'+E(o.color)+'"><i class="xp-mono" aria-hidden="true">'+E(o.name.slice(0,2).toUpperCase())+"</i>"+(o.logo?'<img src="assets/logos/'+E(o.logo)+"."+(o.ext||"svg")+'" alt="" loading="lazy" decoding="async"'+(o.ext?"":` onerror="this.onerror=null;this.src='assets/logos/`+E(o.logo)+`.png'"`)+">":"")+"</span>";
const PEN='<svg class="bl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>';
/* phase : idle | looking | found | expired | no_due | not_found | limited | unavailable ; done = paiement fait (écran de succès) */
const a={op:"",target:"",phone:"",amount:"",busy:!1,idem:"",list:null,phase:"idle",quote:null,payKey:"",manual:!1,down:!1,timer:0,done:null,sms:null,smsT:0,smsN:0};
const isAdmin=()=>{try{return!!(Runtime&&Runtime.ctx&&Runtime.ctx.role==="admin")}catch{return!1}};
const netErr=C=>{const N=String(C&&C.message||C||"");return/Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(N)&&!/[a-z]+_[a-z_]+/.test(N)};
const errText=C=>{const N=String(C||"");return t(TR.en["bl.e."+N]?"bl.e."+N:"bl.e.unknown")};
const omr=C=>CurrencyEngine.format(Number(C),"OMR");
const num=C=>{const v=(Math.round(Number(C)*1e3)/1e3).toFixed(3);return LANG==="fr"?v.replace(".",","):v};
const big=AmvOk.big;
const phoneOf=C=>{let N=String(C||"").replace(/[^0-9]/g,"");return/^00968[79][0-9]{7}$/.test(N)&&(N=N.slice(2)),/^[79][0-9]{7}$/.test(N)&&(N="968"+N),/^968[79][0-9]{7}$/.test(N)?N:""};
const fmtPh=C=>C?"+"+C.slice(0,3)+" "+C.slice(3,7)+" "+C.slice(7):"";
const local=C=>{const N=String(C||"").replace(/[^0-9]/g,"");return N.length>8&&N.startsWith("968")?N.slice(3):N};
const st=C=>t(C==="PAID"?"bl.paid":C==="CANCELLED"?"bl.cancelled":"bl.pending");
const acc=C=>{const N=String(C||"").replace(/\s+/g,"").toUpperCase();return/^[0-9A-Z-]{4,40}$/.test(N)?N:""};
const left=()=>{const C=Date.parse(a.quote&&a.quote.expires_at);return isNaN(C)?0:Math.max(0,Math.floor((C-Date.now())/1e3))};
const total=()=>{const C=Date.parse(a.quote&&a.quote.expires_at),N=Date.parse(a.quote&&a.quote.created_at);return!isNaN(C)&&!isNaN(N)&&C>N?Math.round((C-N)/1e3):300};
const mmss=C=>Math.floor(C/60)+":"+String(C%60).padStart(2,"0");
const day=C=>{if(!C)return"";const N=new Date(String(C)+"T00:00:00");if(isNaN(N.getTime()))return"";try{return N.toLocaleDateString(LANG==="ar"?"ar-OM-u-nu-latn":LANG==="fr"?"fr-FR":"en-GB",{day:"numeric",month:"long",year:"numeric"})}catch{return String(C)}};
const hm=C=>{const N=new Date(C);if(isNaN(N.getTime()))return"";return String(N.getHours()).padStart(2,"0")+":"+String(N.getMinutes()).padStart(2,"0")};
const code=C=>{const N=String(C&&C.message||C&&C.code||"");return(N.match(/[a-z]+(?:_[a-z]+)+/)||[])[0]||""};
const R_=2*Math.PI*30;
const ring=()=>{const w=left(),p=Math.max(0,Math.min(1,w/total()));return'<span class="bl-ring'+(w<=60?" low":"")+'" id="blq-ring" role="timer" aria-label="'+E(t("bl.q.validity"))+'"><svg viewBox="0 0 72 72" aria-hidden="true"><defs><linearGradient id="bl-rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F8BFF"/><stop offset="1" stop-color="#7B61FF"/></linearGradient></defs><circle class="bl-ring-t" cx="36" cy="36" r="30"/><circle class="bl-ring-p" cx="36" cy="36" r="30" stroke-dasharray="'+R_.toFixed(2)+'" stroke-dashoffset="'+(R_*(1-p)).toFixed(2)+'"/></svg><b class="ltr" dir="ltr" id="blq-left">'+E(mmss(w))+"</b></span>"};
/* le bloc de résultat de la consultation */
function res(){const o=opOf(a.op),q=a.quote;
if(a.phase==="looking")return'<section class="bl-card blq-card" aria-busy="true" aria-live="polite"><div class="blq-head">'+logo(o,"blq-logo")+"<span><b>"+E(o.name)+"</b><small>"+E(t("bl.q.looking"))+'</small></span></div><div class="blq-skel w1"></div><div class="blq-skel w2"></div><div class="blq-skel w3"></div></section>';
if((a.phase==="found"||a.phase==="expired")&&q){const w=left(),x=a.phase==="expired"||w<=0,tg=q.target_kind==="PHONE"?fmtPh(q.target):q.target;
return'<section class="bl-card blq-card bl-ticket" aria-live="polite"><div class="blq-head">'+logo(opOf(q.operator),"blq-logo")+'<span><b>'+E(opOf(q.operator).name)+'</b><small class="ltr" dir="ltr">'+E(tg)+"</small></span>"+(x?'<span class="bl-exp">'+E(t("bl.q.expiredS"))+"</span>":ring())+'</div><div class="bl-due"><span>'+E(t("bl.amtPay"))+"</span>"+big(q.amount)+'</div><div class="bl-cut" aria-hidden="true"></div><div class="blq-rows">'+
(q.customer?"<div><span>"+E(t("bl.q.customer"))+"</span><b>"+E(q.customer)+"</b></div>":"")+
(q.due_date?"<div><span>"+E(t("bl.q.dueDate"))+"</span><b>"+E(day(q.due_date))+"</b></div>":"")+
"<div><span>"+E(t("bl.q.fee"))+'</span><b class="bl-free">'+E(t("bl.free"))+"</b></div></div></section>"+
(x?'<p class="wd-err" role="alert">'+E(t("bl.q.expired"))+'</p><button type="button" class="bl-cta" data-bl-act="look">'+icon("swap",20)+"<span>"+E(t("bl.q.again"))+"</span></button>":SlideConfirm.html("bl-pay",tf("bl.slide",{a:omr(q.amount)}),t("bl.run")))+
'<button type="button" class="bl-link" data-bl-act="reset">'+PEN+"<span>"+E(t("bl.q.change"))+"</span></button>"}
const msg=w=>'<section class="bl-card blq-card" role="status"><div class="blq-msg">'+icon(w.icon||"info",22)+"<span><b>"+E(w.title)+"</b>"+E(w.text)+"</span></div>"+(w.retry?'<button type="button" class="bl-cta" data-bl-act="look"><span>'+E(t("bl.q.retry"))+"</span></button>":"")+(w.manual?'<button type="button" class="bl-link" data-bl-act="manual">'+PEN+"<span>"+E(t("bl.q.manual"))+"</span></button>":"")+"</section>";
if(a.phase==="no_due")return msg({icon:"check",title:t("bl.q.noDue"),text:t("bl.q.noDueD")});
if(a.phase==="not_found")return msg({icon:"info",title:t("bl.q.notFound"),text:t("bl.q.notFoundD")});
if(a.phase==="limited")return msg({icon:"info",title:t("bl.q.limited"),text:t("bl.q.limitedD")});
if(a.phase==="unavailable")return msg({icon:"info",title:t("bl.q.unavail"),text:t("bl.q.unavailD"),retry:!0,manual:!0});
return""}
/* champ du numéro, comme la maquette : préfixe +968, bouton d'effacement, aide sous le champ (Awasr : référence de compte, sans préfixe) */
function field(id,val,label,acct){const pre=!acct;return'<section class="bl-card bl-fld"><label for="'+id+'">'+E(label)+'</label><div class="bl-in ltr" dir="ltr">'+(pre?'<span class="bl-cc" aria-hidden="true">+968</span>':"")+'<input id="'+id+'" class="ltr" dir="ltr" type="'+(acct?"text":"tel")+'" inputmode="'+(acct?"text":"tel")+'" maxlength="'+(acct?40:18)+'" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="'+(acct?"400000000000":"9XXX XXXX")+'" value="'+E(val)+'"><button type="button" class="bl-x" data-bl-act="clear" data-for="'+id+'" aria-label="'+E(t("bl.clear"))+'"'+(val?"":" hidden")+">"+icon("close",18)+'</button></div><p class="bl-hint">'+E(t(acct?"bl.hintAcc":"bl.hint"))+'</p><p class="wd-err" id="'+(id==="bl-target"?"bl-e-target":"bl-e-phone")+'" role="alert"></p></section>'}
const info=()=>'<div class="bl-card bl-info" id="bl-delay" role="note">'+icon("clock",22)+"<p>"+E(t("bl.delay2"))+"</p></div>";
/* écran de succès (maquette 06) : uniquement après la réponse du serveur */
function done(){const d=a.done,o=opOf(d.operator),tg=d.phone?fmtPh(d.phone):String(d.account_ref||"");
return AmvOk.html({key:"bill",attr:"data-bl-act",act:"done",title:t("bl.done"),amount:d.amount,who:E(o.name)+' · <span class="ltr" dir="ltr">'+E(tg)+"</span>",idLabel:t("bl.ref"),idValue:d.reference||""})}
function view(){if(!isAdmin())return setTimeout(()=>R.go("home",{replace:!0}),0),"";
if(a.done)return done();
const acct=a.op==="AWASR",tiles=OPS.map(w=>'<button type="button" class="bl-op xp-tile'+(a.op===w.id?" on":"")+'" data-bl-op="'+w.id+'" aria-pressed="'+(a.op===w.id)+'">'+logo(w)+(a.op===w.id?'<i class="bl-chk" aria-hidden="true">'+icon("check",14)+"</i>":"")+"<b>"+E(w.name)+"</b></button>").join(""),
list=a.list===null?"":a.list.length?a.list.map(w=>'<li class="bl-row s-'+E(String(w.status||"").toLowerCase())+'">'+logo(opOf(w.operator))+'<span class="bl-rt"><b>'+E(opOf(w.operator).name)+'</b><small class="ltr" dir="ltr">'+E(w.phone?fmtPh(w.phone):String(w.account_ref||""))+'</small></span><span class="bl-re"><b class="ltr" dir="ltr">'+E(omr(w.amount))+"</b><em>"+E(st(w.status))+"</em></span></li>").join(""):'<li class="bl-empty">'+E(t("bl.none"))+" — "+E(t("bl.noneD"))+"</li>",
man=a.manual||a.down;
const body=man?field("bl-phone",a.phone,t("bl.phone"),!1)+'<section class="bl-card bl-fld bl-amtf"><label for="bl-amt">'+E(t("bl.amtPay"))+'</label><div class="bl-amt-in ltr" dir="ltr"><input id="bl-amt" inputmode="decimal" autocomplete="off" placeholder="0'+(LANG==="fr"?",":".")+'000" value="'+E(a.amount)+'"><small>OMR</small></div><p class="wd-err" id="bl-e-amt" role="alert"></p></section>'+SlideConfirm.html("bl-add",a.amount&&Number(String(a.amount).replace(",","."))>0?tf("bl.slide",{a:omr(String(a.amount).replace(",","."))}):t("bl.create"),t("bl.run"))+(a.down?'<p class="bl-hint bl-down" role="note">'+E(t("bl.q.downNote"))+"</p>":'<button type="button" class="bl-link" data-bl-act="auto">'+icon("search",18)+"<span>"+E(t("bl.q.auto"))+"</span></button>")
:field("bl-target",a.target,acct?t("bl.q.target"):t("bl.phone"),acct)+(a.phase==="idle"||a.phase==="looking"?'<button type="button" class="bl-cta" id="bl-look" data-bl-act="look"'+(a.phase==="looking"?' disabled aria-busy="true"':"")+">"+icon("search",22)+"<span>"+E(t(a.phase==="looking"?"bl.q.looking":"bl.q.look"))+"</span></button>":"")+'<div id="bl-res">'+res()+"</div>"+(a.phase==="idle"?'<button type="button" class="bl-link" data-bl-act="manual">'+PEN+"<span>"+E(t("bl.q.manual"))+"</span></button>":"");
return refTop(t("bl.title"))+'<div class="screen-body omx-page bl-page"><section class="bl-card bl-ops-c"><h2 class="bl-lbl">'+E(t("bl.operator"))+'</h2><div class="bl-ops" role="group" aria-label="'+E(t("bl.operator"))+'">'+tiles+'</div><p class="wd-err" id="bl-e-op" role="alert"></p></section>'+body+info()+(a.list&&a.list.length?'<h2 class="bl-sh">'+E(t("bl.short"))+'</h2><ul class="bl-list" id="bl-list">'+list+"</ul>":'<ul class="bl-list" id="bl-list" hidden>'+list+"</ul>")+"</div>"}
const draw=()=>R.go("admin-bills",{force:!0});
async function loadList(){try{const{data:C,error:N}=await sb.rpc("admin_bill_list",{p_status:null,p_limit:100});if(N)throw N;a.list=Array.isArray(C)?C:[]}catch{a.list=a.list||[]}R.current()==="admin-bills"&&!a.done&&draw()}
/* compte à rebours de la cotation : seuls l'anneau et le texte changent ; à zéro, l'écran passe à « expirée » */
function tick(){clearInterval(a.timer),a.timer=0;if(a.phase!=="found")return;a.timer=setInterval(()=>{if(R.current()!=="admin-bills"||a.phase!=="found"){clearInterval(a.timer),a.timer=0;return}const C=left();if(C<=0){clearInterval(a.timer),a.timer=0,a.phase="expired",a.busy||draw();return}const N=document.getElementById("blq-left"),G=document.getElementById("blq-ring");N&&(N.textContent=mmss(C));if(G){G.classList.toggle("low",C<=60);const P=G.querySelector(".bl-ring-p");P&&P.setAttribute("stroke-dashoffset",(R_*(1-Math.max(0,Math.min(1,C/total())))).toFixed(2))}},1e3)}
function clear(){clearInterval(a.timer),a.timer=0,a.phase="idle",a.quote=null,a.payKey=""}
/* état réel des SMS (sms_log) : relu toutes les 3 s pendant une minute ; s'arrête quand chaque SMS a un état final */
function smsPoll(){a.sms=0;AmvOk.poll("bill",a.done&&a.done.transaction_id,"admin-bills")}
function paid(w,extra){clear();a.done=Object.assign({},extra||{},w||{});a.sms=null;a.smsN=0;a.target="";a.phone="";a.amount="";a.idem="";a.list=null;try{navigator.vibrate&&navigator.vibrate([10,40,18])}catch{}draw();smsPoll();try{window.scrollTo(0,0)}catch{}}
/* 1. consultation */
async function look(){if(a.busy)return;const C=document.getElementById("bl-target");C&&(a.target=C.value);const N=phoneOf(a.target),w=N||acc(a.target),q=a.op?"":t("bl.e.invalid_operator"),o=w?"":t("bl.q.e.target");
[["bl-e-op",q],["bl-e-target",o]].forEach(([K,V])=>{const F=document.getElementById(K);F&&(F.textContent=V)});if(q||o)return;
if(navigator.onLine===!1){toast(t("px.offlineSend"),"error");return}
clear(),a.busy=!0,a.phase="looking",draw();let k=null,A=null;
try{const R1=await sb.functions.invoke("bill-lookup",{body:{operator:a.op,target:w,kind:N?"PHONE":"ACCOUNT"}});k=R1.data;if(R1.error){A={error:"bill_unavailable",status:0};try{const X=R1.error.context;X&&(A.status=X.status||0,typeof X.json=="function"&&(A=Object.assign(A,await X.json())))}catch{}}}catch{A={error:"bill_unavailable",status:0}}
a.busy=!1;
if(A){const K=String(A.error||"");if(K==="service_unavailable"||A.status===404&&!K||A.status===503){a.down=!0,a.phase="idle",N&&(a.phone=N.slice(3)),draw();setTimeout(()=>{const F=document.getElementById("bl-amt");F&&F.focus()},60);return}
a.phase=K==="account_not_found"?"not_found":K==="too_many_lookups"?"limited":K==="invalid_account"||K==="invalid_phone"||K==="invalid_operator"?"idle":"unavailable";
a.phase==="idle"&&toast(t(K==="invalid_operator"?"bl.e.invalid_operator":"bl.q.e.target"),"error");draw();return}
if(k&&k.ok&&k.status==="NO_DUE"){a.phase="no_due",draw();return}
if(k&&k.ok&&k.status==="FOUND"&&k.quote_id&&Number(k.amount)>0){a.quote=k,a.payKey=uuid(),a.phase="found",draw(),tick();try{navigator.vibrate&&navigator.vibrate(8)}catch{}return}
a.phase="unavailable",draw()}
/* 2. paiement de la cotation (glisser) : le navigateur n'envoie que l'identifiant et la clé ; l'écran de succès attend l'animation ET le serveur */
async function pay(el){if(a.busy||a.phase!=="found"||!a.quote){SlideConfirm.reset(el);return}if(left()<=0){a.phase="expired",draw();return}if(navigator.onLine===!1){SlideConfirm.reset(el);toast(t("px.offlineSend"),"error");return}
a.payKey||(a.payKey=uuid()),a.busy=!0;const anim=SlideConfirm.start(el);let N;try{N=await sb.rpc("admin_bill_pay_quote",{p_quote:a.quote.quote_id,p_idempotency_key:a.payKey})}catch(w){N={error:w}}
await anim;a.busy=!1;
if(N.error){SlideConfirm.reset(el);if(netErr(N.error)){toast(t("bl.e.uncertain"),"error");return}const w=code(N.error);
if(w==="quote_expired"||w==="quote_not_ready"||w==="quote_not_found"){a.phase="expired",toast(t("bl.q.expired"),"error"),draw();return}
toast(errText(w),"error");return}
const q=a.quote;try{AuthEngine.hydrateRuntime()}catch{}paid(N.data,{operator:q.operator,amount:q.amount,phone:q.target_kind==="PHONE"?q.target:"",account_ref:q.target_kind==="PHONE"?"":q.target})}
/* secours : saisie manuelle du montant (admin_bill_create, payée tout de suite), confirmée en glissant */
async function manualPay(el){if(a.busy){SlideConfirm.reset(el);return}const N=document.getElementById("bl-phone");N&&(a.phone=N.value);const w=document.getElementById("bl-amt");w&&(a.amount=w.value);const q=phoneOf(a.phone),o=String(a.amount||"").trim().replace(",","."),k=Number(o),A=a.op?"":t("bl.e.invalid_operator"),j=q?"":t("bl.e.invalid_phone"),T=!(k>0)||!/^\d+(\.\d{0,3})?$/.test(o)?t("bl.e.invalid_amount"):"";
[["bl-e-op",A],["bl-e-phone",j],["bl-e-amt",T]].forEach(([K,V])=>{const F=document.getElementById(K);F&&(F.textContent=V)});if(A||j||T){SlideConfirm.reset(el);return}
if(navigator.onLine===!1){SlideConfirm.reset(el);toast(t("px.offlineSend"),"error");return}
a.idem||(a.idem=uuid()),a.busy=!0;const anim=SlideConfirm.start(el);let B;try{B=await sb.rpc("admin_bill_create",{p_operator:a.op,p_phone:q,p_amount:Math.round(k*1e3)/1e3,p_idempotency_key:a.idem})}catch(K){B={error:K}}
await anim;a.busy=!1;
if(B.error){SlideConfirm.reset(el);if(netErr(B.error)){toast(t("bl.e.uncertain"),"error");return}toast(errText(code(B.error)),"error");return}
try{AuthEngine.hydrateRuntime()}catch{}paid(B.data,{operator:a.op,amount:Math.round(k*1e3)/1e3,phone:q})}
function wire(C){if(!C||C.id!=="admin-bills"){clearInterval(a.timer),a.timer=0,AmvOk.stop("bill");return}
if(a.done){a.sms===null&&smsPoll();return}
const xs=id=>{const F=document.getElementById(id),X=document.querySelector('#admin-bills .bl-x[data-for="'+id+'"]');X&&(X.hidden=!(F&&F.value))};
const N=document.getElementById("bl-phone");N&&(N.oninput=()=>{a.phone=N.value,a.idem="",xs("bl-phone")});
const w=document.getElementById("bl-amt");w&&(w.oninput=()=>{a.amount=w.value,a.idem="";const L=document.querySelector("#bl-add .sc-txt"),G=document.getElementById("bl-add"),v=Number(String(w.value).replace(",","."));if(G&&!G.classList.contains("sc-lock")){const s=v>0?tf("bl.slide",{a:omr(v)}):t("bl.create");G.setAttribute("aria-label",s);L&&(L.textContent=s)}});
const add=document.getElementById("bl-add");add&&SlideConfirm.bind(add,manualPay);
const pp=document.getElementById("bl-pay");pp&&SlideConfirm.bind(pp,pay);
const o=document.getElementById("bl-target");o&&(o.oninput=()=>{a.target=o.value;xs("bl-target");const K=document.getElementById("bl-e-target");K&&(K.textContent="");if(a.phase!=="idle"&&a.phase!=="looking"){clear();draw();const F=document.getElementById("bl-target");F&&(F.focus(),F.setSelectionRange&&F.setSelectionRange(F.value.length,F.value.length))}},o.onkeydown=K=>{K.key==="Enter"&&(K.preventDefault(),look())});
a.phase==="found"&&!a.timer&&tick();a.list===null&&loadList()}
document.addEventListener("click",C=>{const N=q=>C.target.closest&&C.target.closest(q),w=N("#admin-bills [data-bl-op]");if(w){const q=w.getAttribute("data-bl-op");q!==a.op&&(clear(),a.op=q),draw();return}
const q=N("#admin-bills [data-bl-act]");if(!q)return;const o=q.getAttribute("data-bl-act");
if(o==="look"){look();return}
if(o==="reset"){clear(),draw();const k=document.getElementById("bl-target");k&&k.focus();return}
if(o==="clear"){const id=q.getAttribute("data-for"),F=document.getElementById(id);if(F){F.value="";F.dispatchEvent(new Event("input"));F.focus()}q.hidden=!0;return}
if(o==="manual"){clear(),a.manual=!0;const k=phoneOf(a.target);k&&(a.phone=k.slice(3)),draw();return}
if(o==="auto"){a.manual=!1,clear(),draw();return}
if(o==="done"){AmvOk.stop("bill"),a.done=null,a.sms=null,draw();return}});
R.register({"admin-bills":view});R.on(C=>{try{wire(C)}catch(N){console.error("[admin-bills]",N)}});
return{phoneOf,state:a}})();
