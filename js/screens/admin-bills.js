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
const AdminBills=(()=>{
/* Amvora — écran Factures (administrateur) : consultation automatique du montant, puis paiement de la cotation.
 * 1. opérateur + numéro de mobile ou référence de compte → « Consulter le montant » (fonction Edge bill-lookup) ;
 * 2. le montant trouvé s'affiche (client, échéance, compte à rebours de 5 min) → « Payer » (admin_bill_pay_quote : le montant est lu sur le serveur) ;
 * 3. paiement fait : le reçu de l'opération s'ouvre.
 * Si la consultation n'est pas disponible (fournisseur non configuré, injoignable), l'écran garde la saisie manuelle d'avant (admin_bill_create). */
const e=[{id:"OMANTEL",name:"Omantel",logo:"om-omantel",color:"#1B2E8F"},{id:"OOREDOO",name:"Ooredoo",logo:"om-ooredoo",color:"#E4002B"},{id:"VODAFONE",name:"Vodafone",logo:"om-vodafone",color:"#E60000"},{id:"AWASR",name:"Awasr",logo:"om-awasr",ext:"png",color:"#4B5563"}],
n=C=>e.find(N=>N.id===C)||{id:C,name:String(C||""),logo:"",color:"#4B5563"},
r=(C,big)=>'<span class="xp-logo bl-logo'+(big?" blq-logo":"")+'" style="--xp:'+escapeHtml(C.color)+'"><i class="xp-mono" aria-hidden="true">'+escapeHtml(C.name.slice(0,2).toUpperCase())+"</i>"+(C.logo?'<img src="assets/logos/'+escapeHtml(C.logo)+"."+(C.ext||"svg")+'" alt="" loading="lazy" decoding="async"'+(C.ext?"":` onerror="this.onerror=null;this.src='assets/logos/`+escapeHtml(C.logo)+`.png'"`)+">":"")+"</span>",
/* phase : idle | looking | found | expired | no_due | not_found | limited | unavailable
 * manual : saisie manuelle du montant (secours) ; down : la consultation a répondu « service non configuré » (on ne la redemande pas pendant la session) */
a={op:"",target:"",phone:"",amount:"",busy:!1,idem:"",list:null,err:"",okMsg:"",phase:"idle",quote:null,payKey:"",manual:!1,down:!1,timer:0},
s=C=>refTop(C),
i=()=>{try{return!!(Runtime&&Runtime.ctx&&Runtime.ctx.role==="admin")}catch{return!1}},
h=C=>{const N=String(C&&C.message||C||"");return/Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(N)&&!/[a-z]+_[a-z_]+/.test(N)},
p=C=>{const N=String(C||"");return t(TR.en["bl.e."+N]?"bl.e."+N:"bl.e.unknown")},
c=C=>CurrencyEngine.format(Number(C),"OMR"),
f=C=>{let N=String(C||"").replace(/[^0-9]/g,"");return/^00968[79][0-9]{7}$/.test(N)&&(N=N.slice(2)),/^[79][0-9]{7}$/.test(N)&&(N="968"+N),/^968[79][0-9]{7}$/.test(N)?N:""},
x=C=>C?"+"+C.slice(0,3)+" "+C.slice(3,7)+" "+C.slice(7):"",
P=C=>t(C==="PAID"?"bl.paid":C==="CANCELLED"?"bl.cancelled":"bl.pending"),
/* une référence de compte : lettres, chiffres et tirets (les espaces saisis sont retirés) */
acc=C=>{const N=String(C||"").replace(/\s+/g,"").toUpperCase();return/^[0-9A-Z-]{4,40}$/.test(N)?N:""},
left=()=>{const C=Date.parse(a.quote&&a.quote.expires_at);return isNaN(C)?0:Math.max(0,Math.floor((C-Date.now())/1e3))},
mmss=C=>Math.floor(C/60)+":"+String(C%60).padStart(2,"0"),
day=C=>{if(!C)return"";const N=new Date(String(C)+"T00:00:00");if(isNaN(N.getTime()))return"";try{return N.toLocaleDateString(LANG==="ar"?"ar-OM-u-nu-latn":LANG==="fr"?"fr-FR":"en-GB",{day:"2-digit",month:"long",year:"numeric"})}catch{return String(C)}},
code=C=>{const N=String(C&&C.message||C&&C.code||"");return(N.match(/[a-z]+(?:_[a-z]+)+/)||[])[0]||""};
/* styles propres à la consultation (une seule fois ; la CSP autorise les styles en ligne) */
function css(){if(document.getElementById("blq-css"))return;const C=document.createElement("style");C.id="blq-css",C.textContent=
".blq-card{position:relative;overflow:hidden;animation:blq-in .28s cubic-bezier(.2,.8,.2,1) both}"+
".blq-head{display:flex;align-items:center;gap:12px;margin-bottom:14px}.blq-head b{display:block;font-size:15px}.blq-head small{display:block;opacity:.7;font-size:12.5px}"+
".blq-logo{width:44px;height:44px;flex:none}"+
".blq-amt{font-size:32px;font-weight:800;letter-spacing:-.02em;margin:2px 0 4px;font-variant-numeric:tabular-nums}"+
".blq-lbl{font-size:12.5px;opacity:.7}"+
".blq-rows{display:grid;gap:8px;margin:14px 0 4px;padding:12px 0 0;border-top:1px dashed color-mix(in srgb,currentColor 18%,transparent)}"+
".blq-rows div{display:flex;justify-content:space-between;gap:12px;font-size:14px}.blq-rows span{opacity:.7}.blq-rows b{text-align:end}"+
".blq-time{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,currentColor 8%,transparent);font-variant-numeric:tabular-nums}"+
".blq-time.low{color:#C2410C;background:rgba(234,88,12,.12)}"+
".blq-msg{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.55}.blq-msg b{display:block;margin-bottom:2px}"+
".blq-acts{display:grid;gap:10px;margin-top:14px}"+
".blq-link{background:none;border:0;padding:6px 0;font:inherit;font-size:13.5px;font-weight:700;color:var(--accent,#6D28D9);cursor:pointer;text-decoration:underline;text-underline-offset:3px}"+
".blq-skel{height:14px;border-radius:7px;background:linear-gradient(90deg,color-mix(in srgb,currentColor 7%,transparent),color-mix(in srgb,currentColor 14%,transparent),color-mix(in srgb,currentColor 7%,transparent));background-size:200% 100%;animation:blq-sh 1.1s linear infinite;margin:10px 0}"+
".blq-skel.w1{width:55%;height:30px}.blq-skel.w2{width:80%}.blq-skel.w3{width:40%}"+
"@keyframes blq-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes blq-sh{to{background-position:-200% 0}}"+
"@media (prefers-reduced-motion:reduce){.blq-card,.blq-skel{animation:none}}",document.head.appendChild(C)}
/* le bloc de résultat de la consultation */
function res(){const C=n(a.op),N=a.quote;
if(a.phase==="looking")return'<section class="omx-card blq-card" aria-busy="true" aria-live="polite"><div class="blq-head">'+r(C,!0)+"<span><b>"+escapeHtml(C.name)+"</b><small>"+escapeHtml(t("bl.q.looking"))+'</small></span></div><div class="blq-skel w1"></div><div class="blq-skel w2"></div><div class="blq-skel w3"></div></section>';
if((a.phase==="found"||a.phase==="expired")&&N){const w=left(),q=a.phase==="expired"||w<=0,o=N.target_kind==="PHONE"?x(N.target):N.target;
return'<section class="omx-card blq-card" aria-live="polite"><div class="blq-head">'+r(n(N.operator),!0)+"<span><b>"+escapeHtml(n(N.operator).name)+'</b><small class="ltr" dir="ltr">'+escapeHtml(o)+'</small></span></div><div class="blq-lbl">'+escapeHtml(t("bl.q.due"))+'</div><div class="blq-amt ltr" dir="ltr">'+escapeHtml(c(N.amount))+'</div><div class="blq-rows">'+
(N.customer?"<div><span>"+escapeHtml(t("bl.q.customer"))+"</span><b>"+escapeHtml(N.customer)+"</b></div>":"")+
(N.due_date?"<div><span>"+escapeHtml(t("bl.q.dueDate"))+"</span><b>"+escapeHtml(day(N.due_date))+"</b></div>":"")+
"<div><span>"+escapeHtml(t("bl.q.fee"))+'</span><b class="ltr" dir="ltr">'+escapeHtml(c(0))+"</b></div><div><span>"+escapeHtml(t("bl.q.validity"))+'</span><b><span class="blq-time'+(w<=60?" low":"")+'" id="blq-left">'+escapeHtml(q?t("bl.q.expiredS"):mmss(w))+"</span></b></div></div>"+
'<div class="blq-acts">'+(q?'<p class="wd-err" role="alert">'+escapeHtml(t("bl.q.expired"))+'</p><button type="button" class="btn btn-primary btn-block" data-bl-act="look">'+icon("refresh",18)+"<span>"+escapeHtml(t("bl.q.again"))+"</span></button>":
'<button type="button" class="btn btn-primary btn-block" id="bl-pay" data-bl-act="pay">'+icon("send",18)+"<span>"+escapeHtml(tf("bl.q.pay",{a:c(N.amount)}))+"</span></button>")+
'<button type="button" class="blq-link" data-bl-act="reset">'+escapeHtml(t("bl.q.change"))+"</button></div></section>"}
const k=w=>'<section class="omx-card blq-card" role="status"><div class="blq-msg">'+icon(w.icon||"info",20)+"<span><b>"+escapeHtml(w.title)+"</b>"+escapeHtml(w.text)+'</span></div><div class="blq-acts">'+(w.retry?'<button type="button" class="btn btn-primary btn-block" data-bl-act="look"><span>'+escapeHtml(t("bl.q.retry"))+"</span></button>":"")+(w.manual?'<button type="button" class="blq-link" data-bl-act="manual">'+escapeHtml(t("bl.q.manual"))+"</button>":"")+"</div></section>";
if(a.phase==="no_due")return k({icon:"check",title:t("bl.q.noDue"),text:t("bl.q.noDueD")});
if(a.phase==="not_found")return k({icon:"info",title:t("bl.q.notFound"),text:t("bl.q.notFoundD")});
if(a.phase==="limited")return k({icon:"info",title:t("bl.q.limited"),text:t("bl.q.limitedD")});
if(a.phase==="unavailable")return k({icon:"info",title:t("bl.q.unavail"),text:t("bl.q.unavailD"),retry:!0,manual:!0});
return""}
function b(){if(!i())return setTimeout(()=>R.go("home",{replace:!0}),0),"";css();
const C=e.map(w=>'<button type="button" class="omx-pick xp-tile'+(a.op===w.id?" on":"")+'" data-bl-op="'+w.id+'" aria-pressed="'+(a.op===w.id)+'">'+r(w)+"<b>"+escapeHtml(w.name)+"</b></button>").join(""),
N=a.list===null?"":a.list.length?a.list.map(w=>'<li class="bl-row s-'+escapeHtml(String(w.status||"").toLowerCase())+'"><div class="bl-top"><span class="bl-who">'+r(n(w.operator))+"<b>"+escapeHtml(n(w.operator).name)+'</b></span><span class="ltr" dir="ltr">'+escapeHtml(w.phone?x(w.phone):String(w.account_ref||""))+'</span></div><div class="bl-mid"><span class="ltr" dir="ltr">'+escapeHtml(c(w.amount))+"</span><em>"+escapeHtml(P(w.status))+"</em></div></li>").join(""):'<li class="bl-empty">'+escapeHtml(t("bl.none"))+" — "+escapeHtml(t("bl.noneD"))+"</li>",
m=a.manual||a.down,
F=m?'<section class="omx-card wd-fields"><label for="bl-phone">'+escapeHtml(t("bl.phone"))+'</label><div class="tp-ph ltr" dir="ltr"><span aria-hidden="true">+968</span><input id="bl-phone" class="input ltr" dir="ltr" type="tel" inputmode="tel" maxlength="18" autocomplete="off" value="'+escapeHtml(a.phone)+'"></div><p class="wd-err" id="bl-e-phone" role="alert"></p></section><section class="omx-card wd-amt"><label for="bl-amt">'+escapeHtml(t("bl.amount"))+'</label><div class="wd-amt-in"><input id="bl-amt" inputmode="decimal" autocomplete="off" placeholder="0" value="'+escapeHtml(a.amount)+'"></div><p class="wd-err" id="bl-e-amt" role="alert"></p></section><button class="btn btn-primary btn-block" id="bl-add">'+icon("send",18)+"<span>"+escapeHtml(t("bl.create"))+"</span></button>"+(a.down?'<p class="bl-note" role="note">'+escapeHtml(t("bl.q.downNote"))+"</p>":'<button type="button" class="blq-link" data-bl-act="auto">'+escapeHtml(t("bl.q.auto"))+"</button>")
:'<section class="omx-card wd-fields"><label for="bl-target">'+escapeHtml(t("bl.q.target"))+'</label><input id="bl-target" class="input ltr" dir="ltr" type="text" inputmode="text" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="9XXXXXXX" value="'+escapeHtml(a.target)+'"><p class="wd-err" id="bl-e-target" role="alert"></p></section>'+(a.phase==="idle"||a.phase==="looking"?'<button type="button" class="btn btn-primary btn-block" id="bl-look" data-bl-act="look"'+(a.phase==="looking"?' disabled aria-busy="true"':"")+">"+icon("search",18)+"<span>"+escapeHtml(t(a.phase==="looking"?"bl.q.looking":"bl.q.look"))+"</span></button>":"")+'<div id="bl-res">'+res()+"</div>"+(a.phase==="idle"?'<button type="button" class="blq-link" data-bl-act="manual">'+escapeHtml(t("bl.q.manual"))+"</button>":"");
return s(t("bl.title"))+'<div class="screen-body omx-page wd-form"><section class="omx-card omx-sec"><div class="omx-sh"><h2>'+escapeHtml(t("bl.operator"))+'</h2></div><div class="xp-grid bl-ops" role="group" aria-label="'+escapeHtml(t("bl.operator"))+'">'+C+'</div><p class="wd-err" id="bl-e-op" role="alert"></p></section>'+F+'<p class="bl-delay" id="bl-delay">'+escapeHtml(t("bl.delay"))+'</p><p class="bl-note" id="bl-note" role="note">'+escapeHtml(t("bl.note"))+"</p>"+(a.okMsg?'<p class="wd-msg" role="status">'+escapeHtml(a.okMsg)+"</p>":"")+'<section class="omx-card omx-sec"><div class="omx-sh"><h2>'+escapeHtml(t("bl.short"))+'</h2></div><ul class="bl-list" id="bl-list">'+N+"</ul></section></div>"}
const draw=()=>R.go("admin-bills",{force:!0});
async function M(){try{const{data:C,error:N}=await sb.rpc("admin_bill_list",{p_status:null,p_limit:100});if(N)throw N;a.list=Array.isArray(C)?C:[]}catch{a.list=a.list||[]}R.current()==="admin-bills"&&draw()}
/* compte à rebours de la cotation : seul le texte change ; à zéro, l'écran passe à « expirée » */
function tick(){clearInterval(a.timer),a.timer=0;if(a.phase!=="found")return;a.timer=setInterval(()=>{if(R.current()!=="admin-bills"||a.phase!=="found"){clearInterval(a.timer),a.timer=0;return}const C=left(),N=document.getElementById("blq-left");if(C<=0){clearInterval(a.timer),a.timer=0,a.phase="expired",a.busy||draw();return}N&&(N.textContent=mmss(C),N.classList.toggle("low",C<=60))},1e3)}
function clear(){clearInterval(a.timer),a.timer=0,a.phase="idle",a.quote=null,a.payKey=""}
/* 1. consultation */
async function look(){if(a.busy)return;const C=document.getElementById("bl-target");C&&(a.target=C.value);const N=f(a.target),w=N||acc(a.target),q=a.op?"":t("bl.e.invalid_operator"),o=w?"":t("bl.q.e.target");
[["bl-e-op",q],["bl-e-target",o]].forEach(([E,_])=>{const F=document.getElementById(E);F&&(F.textContent=_)});if(q||o)return;
if(navigator.onLine===!1){toast(t("px.offlineSend"),"error");return}
clear(),a.okMsg="",a.busy=!0,a.phase="looking",draw();let k=null,A=null;
try{const E=await sb.functions.invoke("bill-lookup",{body:{operator:a.op,target:w,kind:N?"PHONE":"ACCOUNT"}});k=E.data;if(E.error){A={error:"bill_unavailable",status:0};try{const _=E.error.context;_&&(A.status=_.status||0,typeof _.json=="function"&&(A=Object.assign(A,await _.json())))}catch{}}}catch{A={error:"bill_unavailable",status:0}}
a.busy=!1;
if(A){const E=String(A.error||"");if(E==="service_unavailable"||A.status===404&&!E||A.status===503){a.down=!0,a.phase="idle",N&&(a.phone=N.slice(3)),toast(t("bl.q.downNote"),"info"),draw();return}
a.phase=E==="account_not_found"?"not_found":E==="too_many_lookups"?"limited":E==="invalid_account"||E==="invalid_phone"?"idle":E==="invalid_operator"?"idle":"unavailable";
a.phase==="idle"&&toast(t(E==="invalid_operator"?"bl.e.invalid_operator":"bl.q.e.target"),"error");draw();return}
if(k&&k.ok&&k.status==="NO_DUE"){a.phase="no_due",draw();return}
if(k&&k.ok&&k.status==="FOUND"&&k.quote_id&&Number(k.amount)>0){a.quote=k,a.payKey=uuid(),a.phase="found",draw(),tick();try{navigator.vibrate&&navigator.vibrate(8)}catch{}return}
a.phase="unavailable",draw()}
/* 2. paiement de la cotation : le navigateur n'envoie que l'identifiant et la clé ; la même clé est gardée tant que le même paiement est réessayé */
async function pay(C){if(a.busy||a.phase!=="found"||!a.quote)return;if(left()<=0){a.phase="expired",draw();return}if(navigator.onLine===!1){toast(t("px.offlineSend"),"error");return}
a.payKey||(a.payKey=uuid()),a.busy=!0,UIKit.loading(C,!0);let N;try{N=await sb.rpc("admin_bill_pay_quote",{p_quote:a.quote.quote_id,p_idempotency_key:a.payKey})}catch(w){N={error:w}}
a.busy=!1,UIKit.loading(C,!1);
if(N.error){if(h(N.error)){toast(t("bl.e.uncertain"),"error");return}const w=code(N.error);
if(w==="quote_expired"||w==="quote_not_ready"||w==="quote_not_found"){a.phase="expired",toast(t("bl.q.expired"),"error"),draw();return}
toast(p(w),"error");return}
const w=N.data||{};clear(),a.target="",a.okMsg=t("bl.paidOk");try{navigator.vibrate&&navigator.vibrate([10,40,18])}catch{}
try{await AuthEngine.hydrateRuntime()}catch{}
/* le reçu de l'opération (référence de la transaction, pas de la facture) ; sinon la liste montre la facture payée */
const q=w.transaction_id&&(Runtime.transactions||[]).find(o=>o&&o.id===w.transaction_id);
if(q&&q.reference&&typeof ReceiptView!="undefined"){a.list=null,toast(t("bl.paidOk"),"success"),ReceiptView.openRef(q.reference);return}
toast(t("bl.paidOk"),"success"),await M()}
/* secours : saisie manuelle du montant (le circuit d'avant, inchangé) */
async function D(C){if(a.busy)return;const N=document.getElementById("bl-phone");N&&(a.phone=N.value);const w=document.getElementById("bl-amt");w&&(a.amount=w.value);const q=f(a.phone),o=String(a.amount||"").trim().replace(",","."),k=Number(o),A=a.op?"":t("bl.e.invalid_operator"),j=q?"":t("bl.e.invalid_phone"),T=!(k>0)||!/^\d+(\.\d{0,3})?$/.test(o)?t("bl.e.invalid_amount"):"";if([["bl-e-op",A],["bl-e-phone",j],["bl-e-amt",T]].forEach(([E,_])=>{const F=document.getElementById(E);F&&(F.textContent=_)}),A||j||T)return;if(navigator.onLine===!1){toast(t("px.offlineSend"),"error");return}a.idem||(a.idem=uuid()),a.busy=!0,UIKit.loading(C,!0);let B;try{B=await sb.rpc("admin_bill_create",{p_operator:a.op,p_phone:q,p_amount:Math.round(k*1e3)/1e3,p_idempotency_key:a.idem})}catch(E){B={error:E}}if(a.busy=!1,UIKit.loading(C,!1),B.error){if(h(B.error)){toast(t("bl.e.uncertain"),"error");return}const E=code(B.error);a.okMsg="",a.err=p(E),toast(a.err,"error");return}a.idem="",a.phone="",a.amount="",a.okMsg=t("bl.paidOk");try{await AuthEngine.hydrateRuntime()}catch{}await M()}
function I(C){if(!C||C.id!=="admin-bills"){clearInterval(a.timer),a.timer=0;return}
const N=document.getElementById("bl-phone");N&&(N.oninput=()=>{a.phone=N.value,a.idem=""});const w=document.getElementById("bl-amt");w&&(w.oninput=()=>{a.amount=w.value,a.idem=""});const q=document.getElementById("bl-add");q&&(q.onclick=()=>D(q));
const o=document.getElementById("bl-target");o&&(o.oninput=()=>{a.target=o.value;const E=document.getElementById("bl-e-target");E&&(E.textContent="");if(a.phase!=="idle"&&a.phase!=="looking"){clear();const _=document.getElementById("bl-res");_&&(_.innerHTML="");draw();const F=document.getElementById("bl-target");F&&(F.focus(),F.setSelectionRange&&F.setSelectionRange(F.value.length,F.value.length))}},o.onkeydown=E=>{E.key==="Enter"&&(E.preventDefault(),look())});
a.phase==="found"&&!a.timer&&tick();a.list===null&&M()}
return document.addEventListener("click",C=>{const N=q=>C.target.closest&&C.target.closest(q),w=N("#admin-bills [data-bl-op]");if(w){const q=w.getAttribute("data-bl-op");q!==a.op&&(clear(),a.op=q),a.okMsg="",draw();return}
const q=N("#admin-bills [data-bl-act]");if(!q)return;const o=q.getAttribute("data-bl-act");
if(o==="look"){look();return}if(o==="pay"){pay(q);return}
if(o==="reset"){clear(),draw();const k=document.getElementById("bl-target");k&&k.focus();return}
if(o==="manual"){clear(),a.manual=!0;const k=f(a.target);k&&(a.phone=k.slice(3)),draw();return}
if(o==="auto"){a.manual=!1,clear(),draw();return}}),R.register({"admin-bills":b}),R.on(C=>{try{I(C)}catch(N){console.error("[admin-bills]",N)}}),{phoneOf:f,state:a}})();
