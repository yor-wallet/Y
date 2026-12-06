/* Amvora — application (écrans de la maquette « Amvora Pay », copiés à l'identique) branchée sur les VRAIES données du compte.
   Généré depuis la maquette par /tmp scripts mkamv.py : seules les sources de données et les actions d'argent réel changent.
   Les données viennent de la page parente (AMVBridge) ; aucune donnée d'exemple n'est affichée. */
(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const A='../assets/amvora/';
const B=(()=>{try{return window.parent!==window&&window.parent.AMVBridge||null}catch(e){return null}})();
if(!B){try{window.top.location.replace('../')}catch(e){location.replace('../')}}
const OPS={ooredoo:A+'operateurs/ooredoo.svg',omantel:A+'operateurs/omantel.svg',vodafone:A+'operateurs/vodafone.svg',orange:A+'operateurs/orange.svg',awasr:A+'operateurs/awasr.png'};
const PAYL={apple:A+'pay/applepay.svg',google:A+'pay/googlepay.svg',visa:A+'pay/visa.svg',mc:A+'pay/mastercard.svg',bm:A+'pay/bankmuscat.png'};
const CI0=['BTC','ETH','USDT','XRP','SOL','BNB'],CIK=['LTC','TRX','USDC'];
const CI=s=>CI0.includes(s)?A+'crypto/'+s.toLowerCase()+'.svg':CIK.includes(s)?'../assets/crypto/kit/light/'+s+'.svg':(B&&B.logo?B.logo(s):A+'crypto/usdt.svg');
const MOBILE=['ooredoo','omantel','vodafone','orange'];

/* =====================================================
   1. CALCULS EXACTS (BigInt, unités minimales)
   OMR : 3 décimales (baisa) · USDT : 6 · cryptos : 8
   ===================================================== */
const P10=n=>10n**BigInt(n);
function dec(s,sc){s=String(s).trim();const neg=s[0]==='-';if(neg)s=s.slice(1);let[i,f='']=s.split('.');f=(f+'0'.repeat(sc)).slice(0,sc);const v=BigInt(i||'0')*P10(sc)+BigInt(f||'0');return neg?-v:v}
function md(a,b,c,mode){const n=a*b;let q=n/c;const r=n%c;if(mode==='ceil'){if(r>0n)q+=1n}else if(mode==='half'){if(r*2n>=c)q+=1n}return q}
function fmt(v,sc,dp=sc,grp=true){let neg=v<0n;if(neg)v=-v;if(dp<sc){const d=P10(sc-dp);v=(v+d/2n)/d}else if(dp>sc)v*=P10(dp-sc);const p=P10(dp);let i=(v/p).toString();const f=dp?(v%p).toString().padStart(dp,'0'):'';if(grp)i=i.replace(/\B(?=(\d{3})+(?!\d))/g,',');return(neg?'−':'')+i+(dp?'.'+f:'')}
const OMR_PER_USD=3845n, RATE_SC=10000n;            // 1 USD = 0.3845 OMR (ancrage officiel du rial)
const usdToOmr=u=>md(u,OMR_PER_USD,RATE_SC*1000n,'half');   // µUSDT -> baisa
const omrToUsdCeil=b=>md(b,RATE_SC*1000n,OMR_PER_USD,'ceil'); // baisa -> µUSDT (arrondi supérieur : jamais à découvert)
const FEE_BP=50n; // 0,50 % sur les échanges
const COIN={
  BTC:{n:'Bitcoin',sc:8,dp:8,px:dec('96420.00',6),ch:'+1.82'},
  ETH:{n:'Ethereum',sc:8,dp:6,px:dec('3300.24',6),ch:'+0.94'},
  USDT:{n:'Tether',sc:6,dp:2,px:dec('1',6),ch:'0.00'},
  XRP:{n:'XRP',sc:6,dp:2,px:dec('0.61',6),ch:'-1.20'},
  SOL:{n:'Solana',sc:8,dp:4,px:dec('143.50',6),ch:'+3.41'},
  BNB:{n:'BNB',sc:8,dp:4,px:dec('603.15',6),ch:'-0.62'}
};
const H={BTC:dec('0.0214',8),ETH:dec('0.42',8),USDT:dec('1240.50',6),XRP:dec('520',6),SOL:dec('1.8',8),BNB:dec('0.35',8)};
const valUsd=c=>md(H[c],COIN[c].px,P10(COIN[c].sc),'half');
let FIATU=0n,REAL={name:'',initials:'',email:'',pct:null,admin:false,version:''};
const totalUsd=()=>Object.keys(COIN).reduce((s,c)=>s+valUsd(c),0n)+FIATU;
function quoteBuy(usdtIn,c){const fee=md(usdtIn,FEE_BP,10000n,'half');const net=usdtIn-fee;const q=md(net,P10(COIN[c].sc),COIN[c].px,'floor');return{fee,out:q}}
function quoteSell(qty,c){const gross=md(qty,COIN[c].px,P10(COIN[c].sc),'floor');const fee=md(gross,FEE_BP,10000n,'half');return{fee,out:gross-fee}}
/* auto-tests */
(function selfTest(){return;const ok=[];
  ok.push(fmt(dec('18.75',3),3)==='18.750');
  ok.push(omrToUsdCeil(dec('18.750',3))===dec('48.764630',6));ok.push(omrToUsdCeil(dec('100.250',3))===dec('260.728219',6));ok.push(md(dec('37.333',3),1n,100n,'ceil')===dec('0.374',3));
  ok.push(usdToOmr(omrToUsdCeil(dec('18.750',3)))===dec('18.750',3));
  ok.push(usdToOmr(dec('1',6))===dec('0.385',3)); // 0.3845 -> arrondi 0.385
  ok.push(quoteBuy(dec('500',6),'BTC').out===dec('0.00515971',8));ok.push(quoteBuy(dec('500',6),'BTC').fee===dec('2.5',6));ok.push(quoteSell(dec('0.01',8),'BTC').out===dec('959.379',6));
  ok.push(fmt(dec('1234567.891',3),3)==='1,234,567.891');
  for(let i=1;i<=2000;i++){const b=BigInt(i*37);const u=omrToUsdCeil(b);if(md(u,OMR_PER_USD,RATE_SC*1000n,'floor')<b||md(u-1n,OMR_PER_USD,RATE_SC*1000n,'floor')>=b){ok.push(false);break}}
  const bad=ok.filter(x=>!x).length; console[bad?'error':'info']('[Amvora] tests de calcul : '+(ok.length-bad)+'/'+ok.length+' OK');
})();

/* =====================================================
   2. TEXTES (ar / fr / en)
   ===================================================== */
const D={
/* site */
n_svc:['الخدمات','Services','Services'],n_par:['الشركاء','Partenaires','Partners'],n_web:['لوحة الويب','Dashboard web','Web dashboard'],n_sec:['الأمان','Sécurité','Security'],n_get:['حمّل التطبيق','Télécharger','Get the app'],
h_eye:['متوفر الآن في سلطنة عُمان','Disponible au Sultanat d’Oman','Now live in the Sultanate of Oman'],
h_t:['ادفع، حوّل، واشحن<br><span class="grad">بلمسة واحدة.</span>','Paie, transfère, recharge.<br><span class="grad">D’un seul geste.</span>','Pay, send, top up.<br><span class="grad">In one touch.</span>'],
h_l:['محفظة عملات رقمية، تحويل رصيد، ودفع فواتير أوريدو وعمانتل وفودافون وأورنج وأوسار، في تطبيق واحد شفاف كالزجاج وسريع كالبرق.','Un wallet crypto, le transfert de crédit et les factures Ooredoo, Omantel, Vodafone, Orange et Awasr, dans une seule app, transparente comme le verre et rapide comme l’éclair.','A crypto wallet, airtime transfers and Ooredoo, Omantel, Vodafone, Orange and Awasr bills in one app, clear as glass and fast as lightning.'],
st_a:['حمّله من<b>App Store</b>','Télécharger sur<b>App Store</b>','Download on the<b>App Store</b>'],
st_g:['احصل عليه من<b>Google Play</b>','Disponible sur<b>Google Play</b>','Get it on<b>Google Play</b>'],
h_q:['مثلٌ عربي: أفضل المعروف أسرعه','Proverbe arabe : « le meilleur des bienfaits est le plus prompt »','Arabic proverb: “the best kindness is the swiftest”'],
s1:['مشغّلين للاتصالات','opérateurs télécom','telecom operators'],s2:['عملات رقمية','cryptomonnaies','cryptocurrencies'],s3:['متوسط وقت الدفع','temps moyen d’un paiement','average payment time'],s4:['رسوم تحويل الرصيد','frais de transfert de crédit','airtime transfer fees'],
sv_k:['الخدمات','Services','Services'],sv_t:['كل ما تحتاجه، <span class="grad">بلا انتظار.</span>','Tout ce qu’il te faut, <span class="grad">sans attendre.</span>','Everything you need, <span class="grad">no waiting.</span>'],
c1_t:['تحويل الرصيد','Transfert de crédit','Airtime transfer'],c1_p:['أرسل رصيدًا لأهلك وأصدقائك على أي مشغّل في عُمان، خلال ثوانٍ وبلا رسوم.','Envoie du crédit à tes proches sur n’importe quel opérateur d’Oman, en quelques secondes et sans frais.','Send airtime to family and friends on any Omani network, in seconds, fee‑free.'],
c1_q:['أفضل المعروف <span class="hl">أسرعه</span>','Le meilleur des bienfaits est le plus prompt.','The best kindness is the swiftest.'],
c2_t:['فواتير بلا تأخير','Factures sans retard','Bills, never late'],c2_p:['تذكير قبل الموعد، تفاصيل الاستهلاك، وسداد بلمسة. حتى ألياف أوسار.','Rappel avant l’échéance, détail de la consommation et paiement d’un geste. Même la fibre Awasr.','Reminders before the due date, usage details and one‑tap payment. Awasr fibre too.'],
c2_q:['لا تؤجّل <span class="hl2">عمل اليوم</span> إلى الغد','Ne remets pas à demain ce que tu peux faire aujourd’hui.','Never put off till tomorrow what you can do today.'],
c3_t:['محفظة العملات الرقمية','Wallet crypto','Crypto wallet'],c3_p:['بيتكوين، إيثريوم، تيثر، XRP، سولانا وBNB. بيع وشراء بسعر مضمون لمدة 30 ثانية.','Bitcoin, Ethereum, Tether, XRP, Solana et BNB. Achat et vente à un prix garanti 30 secondes.','Bitcoin, Ethereum, Tether, XRP, Solana and BNB. Buy and sell at a price locked for 30 seconds.'],
c3_q:['على خُطى <span class="hl3">طريق اللبان</span>… تجارةٌ بلا حدود','Sur les traces de la Route de l’encens : un commerce sans frontières.','In the footsteps of the Frankincense Route: trade without borders.'],
c4_t:['ادفع كما تحب','Paie comme tu veux','Pay your way'],c4_p:['Apple Pay وGoogle Pay وفيزا وماستركارد وبنك مسقط، أو رصيدك بالـ USDT. تحويل دقيق حتى آخر بيسة.','Apple Pay, Google Pay, Visa, Mastercard, Bank Muscat ou ton solde USDT. Conversion exacte jusqu’au dernier baisa.','Apple Pay, Google Pay, Visa, Mastercard, Bank Muscat or your USDT balance. Exact to the last baisa.'],
c4_q:['الوقتُ <span class="hl">كالسيف</span>','Le temps est comme un sabre.','Time is like a sword.'],
c5_t:['سجلّ وإيصالات ذكية','Historique et reçus intelligents','Smart history & receipts'],c5_p:['كل عملية محفوظة بإيصال برمز QR، قابل للمشاركة والحفظ كصورة، مع بحث وتصنيف فوري.','Chaque opération garde son reçu avec QR code, à partager ou enregistrer en image, avec recherche et filtres.','Every transaction keeps a QR receipt you can share or save as an image, with instant search and filters.'],
c5_q:['العلمُ صيدٌ و<span class="hl2">الكتابةُ قيدُه</span>','Le savoir est une proie, l’écrit est sa corde.','Knowledge is prey; writing is its tether.'],
q_src:['مثل عربي','Proverbe arabe','Arabic proverb'],q_shafii:['الإمام الشافعي','Imam al‑Shafi‘i','Imam al‑Shafi‘i'],q_oman:['من تراث عُمان','Patrimoine omanais','Omani heritage'],
pa_k:['الشركاء','Partenaires','Partners'],pa_t:['شبكة تثق بها','Un réseau de confiance','A network you can trust'],pa_l:['المشغّلون والبطاقات والبنوك والعملات الرقمية الأكثر استخدامًا في عُمان.','Les opérateurs, cartes, banques et cryptos les plus utilisés à Oman.','The networks, cards, banks and coins Oman uses most.'],
wb_k:['الويب','Web','Web'],wb_t:['حسابك كاملًا على الشاشة الكبيرة','Ton compte, en grand écran','Your account, on the big screen'],wb_l:['نفس الحساب ونفس الأرقام، متزامنة لحظيًا بين الهاتف والكمبيوتر.','Le même compte, les mêmes chiffres, synchronisés en temps réel entre mobile et ordinateur.','Same account, same numbers, synced live between phone and desktop.'],
se_k:['الأمان','Sécurité','Security'],se_t:['«درهمُ وقايةٍ <span class="hl">خيرٌ من قنطارِ علاج</span>»','<span lang="ar" dir="rtl">«درهمُ وقايةٍ <span class="hl">خيرٌ من قنطارِ علاج</span>»</span><br>Mieux vaut prévenir que guérir.','<span lang="ar" dir="rtl">«درهمُ وقايةٍ <span class="hl">خيرٌ من قنطارِ علاج</span>»</span><br>An ounce of prevention.'],
z1_t:['Face ID لكل دفعة','Face ID à chaque paiement','Face ID on every payment'],z1_p:['لا تخرج أي بيسة من حسابك دون تأكيدك.','Aucun baisa ne sort sans ta confirmation.','Not a single baisa leaves without your say.'],
z2_t:['حساب دقيق حتى آخر بيسة','Calcul exact au baisa près','Exact to the last baisa'],z2_p:['كل مبلغ يُحسب بأعداد صحيحة، بلا أخطاء تقريب، ويُعرض السعر قبل التأكيد.','Chaque montant est calculé en nombres entiers, sans erreur d’arrondi, et le taux est affiché avant de confirmer.','Every amount is computed in integers with no rounding drift, and the rate is shown before you confirm.'],
z3_t:['تنبيهات وحدود ذكية','Alertes et plafonds','Smart alerts & limits'],z3_p:['حدود يومية قابلة للتعديل وإشعار فوري بكل عملية.','Plafonds quotidiens réglables et notification instantanée à chaque opération.','Adjustable daily limits and an instant alert for every transaction.'],
fi_t:['جيبك صار بنكًا.','Ta poche devient une banque.','Your pocket just became a bank.'],fi_l:['حمّل أمفورا وابدأ خلال دقيقتين.','Télécharge Amvora et commence en deux minutes.','Download Amvora and get started in two minutes.'],
ft:['© 2026 Amvora Technologies · نموذج تجريبي ببيانات وهمية · الشعارات ملك أصحابها','© 2026 Amvora Technologies · prototype, données fictives · logos propriété de leurs détenteurs','© 2026 Amvora Technologies · prototype with fictional data · logos belong to their owners'],
/* app */
tag:['محفظتك بلا حدود','Ton portefeuille, sans limites','Your wallet, without limits'],
gm:['صباح الخير','Bonjour','Good morning'],ge:['مساء الخير','Bonsoir','Good evening'],name:['آدم','Adam','Adam'],
total:['الرصيد الإجمالي','Solde total','Total balance'],today_ch:['اليوم','aujourd’hui','today'],
a_credit:['تحويل رصيد','Crédit','Airtime'],a_bills:['الفواتير','Factures','Bills'],a_swap:['مبادلة','Échanger','Swap'],a_recv:['استلام','Recevoir','Receive'],
upcoming:['فواتير <span class="hl3">قادمة</span>','Factures <span class="hl3">à venir</span>','Upcoming <span class="hl3">bills</span>'],recent:['آخر <span class="hl">العمليات</span>','Activité <span class="hl">récente</span>','Recent <span class="hl">activity</span>'],seeall:['عرض الكل','Tout voir','See all'],
in_d:['خلال {n} أيام','dans {n} jours','in {n} days'],in_1:['غدًا','demain','tomorrow'],in_0:['اليوم','aujourd’hui','today'],
t_home:['الرئيسية','Accueil','Home'],t_wallet:['المحفظة','Wallet','Wallet'],t_tel:['الاتصالات','Télécom','Telecom'],t_hist:['السجل','Historique','History'],t_me:['حسابي','Profil','Profile'],
wallet:['المحفظة','Portefeuille','Wallet'],assets:['أصولك','Tes actifs','Your assets'],
telecom:['الاتصالات','Télécom','Telecom'],tel_l:['رصيد وفواتير لكل المشغّلين','Crédit et factures pour tous les opérateurs','Airtime and bills for every network'],
mobile:['جوال · 5G','Mobile · 5G','Mobile · 5G'],fibre:['ألياف · إنترنت منزلي','Fibre · Internet maison','Fibre · Home internet'],
credit:['رصيد','Crédit','Airtime'],bill:['فاتورة','Facture','Bill'],pay_bill:['ادفع الفاتورة','Payer la facture','Pay bill'],
n_ooredoo:['أوريدو','Ooredoo','Ooredoo'],n_omantel:['عمانتل','Omantel','Omantel'],n_vodafone:['فودافون','Vodafone','Vodafone'],n_orange:['أورنج','Orange','Orange'],n_awasr:['أوسار','Awasr','Awasr'],
hist:['السجل','Historique','History'],spent:['مصاريف {m}','Dépenses de {m}','Spent in {m}'],ops:['العمليات','Opérations','Transactions'],
search:['ابحث بالاسم أو الرقم أو المرجع','Nom, numéro ou référence','Name, number or reference'],
f_all:['الكل','Tout','All'],f_credit:['رصيد','Crédit','Airtime'],f_bill:['فواتير','Factures','Bills'],f_crypto:['كريبتو','Crypto','Crypto'],
today:['اليوم','Aujourd’hui','Today'],yest:['أمس','Hier','Yesterday'],noresult:['لا توجد نتائج','Aucun résultat','No results'],
ok:['ناجحة','Réussie','Completed'],
profile:['حسابي','Profil','Profile'],verified:['موثّق','Vérifié','Verified'],appearance:['المظهر','Apparence','Appearance'],light:['فاتح','Clair','Light'],dark:['داكن','Sombre','Dark'],auto:['تلقائي','Auto','Auto'],language:['اللغة','Langue','Language'],
faceid:['Face ID للدفع','Face ID pour payer','Face ID for payments'],faceid_s:['تأكيد كل عملية ببصمة الوجه','Confirmer chaque opération par le visage','Confirm every payment with your face'],
notif:['الإشعارات','Notifications','Notifications'],notif_s:['تذكير بالفواتير وتنبيهات الأسعار','Rappels de factures et alertes de prix','Bill reminders and price alerts'],
limits:['حدّ الدفع اليومي','Plafond quotidien','Daily limit'],about:['عن أمفورا','À propos d’Amvora','About Amvora'],
/* flux */
tr_t:['تحويل رصيد','Transfert de crédit','Send airtime'],operator:['المشغّل','Opérateur','Network'],number:['رقم المستفيد','Numéro du bénéficiaire','Recipient number'],
bad_num:['أدخل رقمًا عُمانيًا من 8 أرقام يبدأ بـ 9 أو 7','Entre un numéro omanais à 8 chiffres commençant par 9 ou 7','Enter an 8‑digit Omani number starting with 9 or 7'],
recents:['جهات حديثة','Contacts récents','Recent contacts'],next:['متابعة','Continuer','Continue'],change:['تغيير','Modifier','Change'],
from_usdt:['رصيد USDT','Solde USDT','USDT balance'],avail:['متاح {v}','dispo {v}','{v} available'],
review:['مراجعة','Vérifier','Review'],
e_bal:['الرصيد غير كافٍ','Solde insuffisant','Insufficient balance'],e_max:['الحد الأقصى {v} OMR للعملية','Maximum {v} OMR par opération','Max {v} OMR per transaction'],
fee:['الرسوم','Frais','Fee'],debit:['يُخصم','Débité','Debited'],free:['مجانًا','Gratuit','Free'],
cf_tr:['تأكيد التحويل','Confirmer le transfert','Confirm transfer'],cf_bill:['تأكيد الدفع','Confirmer le paiement','Confirm payment'],cf_sw:['تأكيد المبادلة','Confirmer l’échange','Confirm swap'],
slide:['اسحب للتأكيد','Glisse pour confirmer','Slide to confirm'],
fid:['انظر إلى الشاشة','Regarde l’écran','Look at the screen'],fid_ok:['تمّ التحقق','Vérifié','Verified'],
proc:['جارٍ تنفيذ العملية…','Opération en cours…','Processing…'],proc_s:['اتصال آمن ومشفّر','Connexion sécurisée et chiffrée','Secure, encrypted connection'],
bill_t:['فاتورة {o}','Facture {o}','{o} bill'],due_amt:['المبلغ المستحق','Montant dû','Amount due'],due_on:['تستحق في {d}','Échéance le {d}','Due {d}'],
paid:['مدفوعة','Payée','Paid'],paid_l:['لا يوجد مبلغ مستحق','Rien à payer','Nothing due'],
data:['البيانات','Données','Data'],mins:['الدقائق','Minutes','Minutes'],sms:['الرسائل','SMS','SMS'],speed:['السرعة','Débit','Speed'],uptime:['التوفّر','Disponibilité','Uptime'],unl:['غير محدود','Illimité','Unlimited'],
h6:['آخر 6 أشهر','6 derniers mois','Last 6 months'],avg:['المعدل','Moyenne','Average'],
pay_x:['ادفع {v}','Payer {v}','Pay {v}'],method:['طريقة الدفع','Moyen de paiement','Payment method'],
gp_s:['البطاقة الافتراضية','Carte par défaut','Default card'],visa_s:['بطاقة خصم','Carte de débit','Debit card'],mc_s:['بطاقة ائتمان','Carte de crédit','Credit card'],
bm:['بنك مسقط','Bank Muscat','Bank Muscat'],bm_s:['حساب جاري ••2210','Compte courant ••2210','Current account ••2210'],
need:['يلزم {v} USDT','{v} USDT nécessaires','{v} USDT needed'],
pay_with:['ادفع باستخدام','Payer avec','Pay with'],
sw_t:['مبادلة','Échange','Swap'],you_pay:['تدفع','Tu paies','You pay'],you_get:['تستلم','Tu reçois','You receive'],bal:['الرصيد','Solde','Balance'],
locked:['السعر مضمون','Prix garanti','Price locked'],requote:['تمّ تحديث السعر','Prix actualisé','Price refreshed'],
recv_t:['استلام USDT','Recevoir des USDT','Receive USDT'],recv_l:['شارك هذا العنوان أو رمز QR. أرسل USDT على شبكة TRON فقط.','Partage cette adresse ou ce QR. Envoie uniquement des USDT sur le réseau TRON.','Share this address or QR code. Send USDT on the TRON network only.'],copy:['نسخ','Copier','Copy'],copied:['تمّ النسخ','Copié','Copied'],
/* reçu */
r_ok:['تمّت العملية <span class="hl">بنجاح</span>','Opération <span class="hl">réussie</span>','Transaction <span class="hl">successful</span>'],r_view:['تفاصيل العملية','Détail de l’opération','Transaction details'],
r_benef:['المستفيد','Bénéficiaire','Recipient'],r_num:['الرقم','Numéro','Number'],r_acc:['رقم الحساب','N° de compte','Account'],r_op:['المشغّل','Opérateur','Network'],r_period:['الفترة','Période','Period'],
r_amt:['المبلغ','Montant','Amount'],r_paid:['وسيلة الدفع','Payé avec','Paid with'],r_date:['التاريخ','Date','Date'],r_ref:['المرجع','Référence','Reference'],r_tot:['الإجمالي','Total','Total'],
r_in:['دفعت','Payé','Paid'],r_out:['استلمت','Reçu','Received'],r_rate:['السعر','Taux','Rate'],r_from:['من','De','From'],r_net:['الشبكة','Réseau','Network'],
r_scan:['امسح الرمز للتحقق من صحة الإيصال','Scanne pour vérifier l’authenticité du reçu','Scan to verify this receipt'],
r_share:['مشاركة','Partager','Share'],r_png:['حفظ صورة','Image','Save image'],r_again:['تكرار','Refaire','Repeat'],done:['تم','Terminé','Done'],
saved:['تم حفظ الإيصال','Reçu enregistré','Receipt saved'],
k_cr:['تحويل رصيد {o}','Crédit {o}','{o} airtime'],k_bill:['فاتورة {o}','Facture {o}','{o} bill'],k_buy:['شراء {c}','Achat {c}','Bought {c}'],k_sell:['بيع {c}','Vente {c}','Sold {c}'],k_recv:['استلام {c}','{c} reçu','{c} received'],
nov:['نوفمبر 2026','novembre 2026','November 2026'],
/* retrait, reçus, e-mail */
a_wd:['سحب','Retirer','Withdraw'],wd_t:['سحب إلى حسابك','Retirer vers ton compte','Withdraw to your account'],
wd_bank_s:['تحويل بنكي · 0.250 OMR','Virement · 0.250 OMR','Bank transfer · 0.250 OMR'],wd_card_s:['فوري · رسوم 1%','Instantané · frais 1 %','Instant · 1% fee'],
e_min:['الحد الأدنى {v} OMR','Minimum {v} OMR','Minimum {v} OMR'],cf_wd:['تأكيد السحب','Confirmer le retrait','Confirm withdrawal'],
k_wd:['سحب إلى {d}','Retrait vers {d}','Withdrawal to {d}'],r_dest:['الوجهة','Destination','Destination'],r_recv:['تستلم','Tu reçois','You receive'],r_eta:['الوصول','Arrivée','Arrival'],eta_b:['خلال دقائق','En quelques minutes','Within minutes'],eta_c:['فوري','Instantané','Instant'],
st1:['تمّ الطلب','Demande reçue','Requested'],st2:['قيد المعالجة','En traitement','Processing'],st3:['تمّ الإيداع','Crédité','Credited'],
r_after:['الرصيد بعد العملية','Solde après','Balance after'],r_plan:['الباقة','Forfait','Plan'],stamp:['مدفوعة','PAYÉE','PAID'],r_mail:['بريد','E‑mail','Email'],
m_t:['إرسال الإيصال','Envoyer le reçu','Send receipt'],m_from:['من','De','From'],m_to:['إلى','À','To'],m_sub:['الموضوع','Objet','Subject'],
m_subj:['إيصالك من أمفورا · {t}','Ton reçu Amvora · {t}','Your Amvora receipt · {t}'],
m_hi:['مرحبًا <span class="hl">آدم</span>،','Bonjour <span class="hl">Adam</span>,','Hi <span class="hl">Adam</span>,'],
m_body:['تمّت عمليتك <span class="hl2">بنجاح</span>، وهذه تفاصيلها محفوظة لك دائمًا.','Ton opération a été effectuée <span class="hl2">avec succès</span>. Voici le détail, gardé pour toi.','Your transaction went through <span class="hl2">successfully</span>. Here are the details, kept for you.'],
m_cta:['عرض الإيصال','Voir le reçu','View receipt'],m_send:['إرسال','Envoyer','Send'],m_sent:['تمّ إرسال الإيصال','Reçu envoyé','Receipt sent'],
m_foot:['رسالة آلية من أمفورا · لا تشارك رمزك مع أحد','Message automatique d’Amvora · ne partage jamais ton code','Automated message from Amvora · never share your code'],
live:['مباشر','En direct','Live'],
bd_t:['ادعُ صديقًا… <span class="hl">واربحا معًا</span>','Invite un ami, <span class="hl">gagnez ensemble</span>','Invite a friend, <span class="hl">both win</span>'],bd_s:['1.000 OMR لك ولصديقك','1.000 OMR pour toi et ton ami','1.000 OMR for you and your friend'],bd_ok:['تم نسخ رابط الدعوة','Lien d’invitation copié','Invite link copied'],
e_hint:['جرّب اسمًا أو رقمًا آخر','Essaie un autre nom ou numéro','Try another name or number'],
m_hey:['أنا <span class="hl">أمفو</span>، رفيقك في أمفورا','Moi c’est <span class="hl">Amvo</span>, ton compagnon','I’m <span class="hl">Amvo</span>, your buddy'],m_hey_s:['أتابع فواتيرك وأنبّهك قبل موعدها','Je surveille tes factures et te préviens à temps','I watch your bills and remind you on time'],

/* web */
d_over:['نظرة عامة','Vue d’ensemble','Overview'],d_set:['الإعدادات','Paramètres','Settings'],d_hello:['أهلًا آدم، هذا ملخص شهرك','Bonjour Adam, voici ton mois','Hi Adam, here is your month'],
k1:['الرصيد الإجمالي','Solde total','Total balance'],k2:['مصاريف الاتصالات','Dépenses télécom','Telecom spend'],k3:['فواتير مدفوعة','Factures payées','Bills paid'],k4:['عائد المحفظة','Rendement crypto','Crypto return'],
vol:['حجم العمليات 2026','Volume 2026','Volume 2026'],byop:['حسب المشغّل','Par opérateur','By network'],tx:['آخر العمليات','Dernières opérations','Latest transactions'],
c_op:['العملية','Opération','Transaction'],c_m:['الوسيلة','Moyen','Method'],c_d:['التاريخ','Date','Date'],c_a:['المبلغ','Montant','Amount'],c_s:['الحالة','Statut','Status']
};
Object.assign(D,{
cur_t:['العملات','Devises','Currencies'],cur_s:['الدولار عملتك الرئيسية. أضف أي عملة لترى رصيدك بها فورًا.','Le dollar est ta devise principale. Ajoute une devise pour voir ton solde dedans.','The dollar is your main currency. Add any currency to see your balance in it.'],
cur_main:['الرئيسية','Principale','Main'],cur_add:['أضف','Ajouter','Add'],cur_on:['مضافة','Ajoutée','Added'],cur_ok:['أُضيفت {c} إلى رصيدك','{c} ajoutée à ton solde','{c} added to your balance'],cur_rm:['أُزيلت {c}','{c} retirée','{c} removed'],
cur_note:['أسعار استرشادية · تُحدَّث كل دقيقة','Taux indicatifs · mis à jour chaque minute','Indicative rates · updated every minute'],
c_USD:['دولار أمريكي','Dollar américain','US Dollar'],c_OMR:['ريال عُماني','Rial omanais','Omani Rial'],c_EUR:['يورو','Euro','Euro'],c_GBP:['جنيه إسترليني','Livre sterling','Pound sterling'],c_AED:['درهم إماراتي','Dirham émirien','UAE Dirham'],c_SAR:['ريال سعودي','Riyal saoudien','Saudi Riyal'],c_QAR:['ريال قطري','Riyal qatari','Qatari Riyal'],c_KWD:['دينار كويتي','Dinar koweïtien','Kuwaiti Dinar'],c_BHD:['دينار بحريني','Dinar bahreïni','Bahraini Dinar'],c_EGP:['جنيه مصري','Livre égyptienne','Egyptian Pound'],c_MAD:['درهم مغربي','Dirham marocain','Moroccan Dirham'],c_XOF:['فرنك أفريقي','Franc CFA','CFA Franc'],c_INR:['روبية هندية','Roupie indienne','Indian Rupee'],c_TRY:['ليرة تركية','Livre turque','Turkish Lira'],
o_skip:['تخطَّ','Passer','Skip'],o_next:['التالي','Suivant','Next'],o_start:['لنبدأ','C’est parti','Let’s go'],
o1_t:['مرحبًا، أنا <span class="hl">أمفو</span>','Salut, moi c’est <span class="hl">Amvo</span>','Hi, I’m <span class="hl">Amvo</span>'],o1_s:['رفيقك في أمفورا. خذ جولة سريعة معي في ثلاثين ثانية.','Ton compagnon dans Amvora. Je te fais visiter en trente secondes.','Your Amvora buddy. Let me show you around in thirty seconds.'],
o2_t:['رصيدك <span class="hl">بالدولار</span>، وبعملتك أيضًا','Ton solde <span class="hl">en dollar</span>, et dans ta devise','Your balance <span class="hl">in dollars</span>, and in your currency'],o2_s:['الدولار افتراضيًا، وأضف الريال أو اليورو أو الدرهم بلمسة.','Le dollar par défaut, et le rial, l’euro ou le dirham en une touche.','Dollars by default, plus rial, euro or dirham in one tap.'],
o3_t:['فواتيرك <span class="hl3">بلا مفاجآت</span>','Tes factures, <span class="hl3">sans surprise</span>','Your bills, <span class="hl3">no surprises</span>'],o3_s:['أوريدو وعمانتل وفودافون وأورنج وأوسار: كل التفاصيل قبل أن تدفع.','Ooredoo, Omantel, Vodafone, Orange, Awasr : tout le détail avant de payer.','Ooredoo, Omantel, Vodafone, Orange, Awasr: every detail before you pay.'],
o4_t:['رصيد وعملات رقمية <span class="hl2">في ثوانٍ</span>','Crédit et crypto <span class="hl2">en quelques secondes</span>','Airtime and crypto <span class="hl2">in seconds</span>'],o4_s:['حوّل رصيدًا لأي رقم، واشترِ أو بِع Bitcoin وEthereum بسعر مضمون.','Envoie du crédit à n’importe quel numéro, achète ou vends du Bitcoin à prix garanti.','Send airtime to any number, buy or sell Bitcoin at a locked price.'],
o5_t:['كل <span class="hl">بيسة</span> محسوبة','Chaque <span class="hl">baisa</span> compte','Every <span class="hl">baisa</span> counts'],o5_s:['حساب دقيق، وFace ID، وإيصال برمز QR لكل عملية.','Calcul exact, Face ID et un reçu avec QR code pour chaque opération.','Exact maths, Face ID and a QR receipt for every operation.'],
c1:['المس عملة لتغيير العرض، أو <b>+</b> لإضافة عملة جديدة.','Touche une devise pour changer l’affichage, ou <b>+</b> pour en ajouter une.','Tap a currency to switch, or <b>+</b> to add a new one.'],
c2:['المس العين: أضع نظارتي لأُخفي رصيدك.','Touche l’œil : je mets mes lunettes pour cacher ton solde.','Tap the eye: I put my shades on to hide your balance.'],
c3:['كل ما تحتاجه هنا: رصيد، فواتير، مبادلة، سحب.','Tout est là : crédit, factures, échange, retrait.','Everything is here: airtime, bills, swap, withdraw.'],
c4:['اسحب يمينًا أو يسارًا للتنقل بين الصفحات.','Glisse à droite ou à gauche pour changer de page.','Swipe left or right to move between pages.'],
c_done:['فهمت','Compris','Got it'],replay:['أعد الجولة التعريفية','Revoir la présentation','Replay the intro'],replay_s:['الشرائح والدليل خطوة بخطوة','Les écrans et le tutoriel pas à pas','Slides and step-by-step guide'],
bi_1:['جارٍ جلب فاتورتك','Récupération de ta facture','Fetching your bill'],bi_2:['التحقق من الاستهلاك','Vérification de la consommation','Checking your usage'],bi_3:['فاتورتك جاهزة','Ta facture est prête','Your bill is ready'],
inv:['تفاصيل الفاتورة','Détail de la facture','Bill breakdown'],inv_no:['رقم الفاتورة','N° de facture','Invoice no.'],period:['الفترة','Période','Period'],
l_plan:['الباقة','Forfait','Plan'],l_opt:['خدمات إضافية','Options et services','Add-ons and services'],l_sub:['المجموع قبل الضريبة','Sous-total HT','Subtotal'],l_vat:['ضريبة القيمة المضافة 5%','TVA 5 %','VAT 5%'],l_tot:['الإجمالي','Total à payer','Total due'],
left:['متبقٍّ','Reste','Left'],d_u:['ي','j','d'],paid_on:['دُفعت في الموعد','Payée à temps','Paid on time'],tap_skip:['المس للتخطي','Touche pour passer','Tap to skip']
});

Object.assign(D,{
c_JPY:['ين ياباني','Yen japonais','Japanese Yen'],c_CNY:['يوان صيني','Yuan chinois','Chinese Yuan'],c_CHF:['فرنك سويسري','Franc suisse','Swiss Franc'],c_CAD:['دولار كندي','Dollar canadien','Canadian Dollar'],c_AUD:['دولار أسترالي','Dollar australien','Australian Dollar'],c_SGD:['دولار سنغافوري','Dollar de Singapour','Singapore Dollar'],c_HKD:['دولار هونغ كونغ','Dollar de Hong Kong','Hong Kong Dollar'],c_ZAR:['راند جنوب أفريقي','Rand sud-africain','South African Rand'],c_NGN:['نايرا نيجيري','Naira nigérian','Nigerian Naira'],c_XAF:['فرنك وسط أفريقيا','Franc CFA (CEMAC)','Central African CFA'],c_GNF:['فرنك غيني','Franc guinéen','Guinean Franc'],c_DZD:['دينار جزائري','Dinar algérien','Algerian Dinar'],c_TND:['دينار تونسي','Dinar tunisien','Tunisian Dinar'],c_JOD:['دينار أردني','Dinar jordanien','Jordanian Dinar'],c_PKR:['روبية باكستانية','Roupie pakistanaise','Pakistani Rupee'],c_MRU:['أوقية موريتانية','Ouguiya mauritanien','Mauritanian Ouguiya'],
cur_q:['ابحث عن عملة…','Chercher une devise…','Search a currency…'],cur_n:['{n} عملة','{n} devises','{n} currencies'],cur_g1:['الخليج','Golfe','Gulf'],cur_g2:['أفريقيا','Afrique','Africa'],cur_g3:['العالم','Monde','World'],cur_all:['الكل','Toutes','All'],cur_mine:['عملاتي','Les miennes','Mine'],
fid_no:['لم يتم التعرّف','Non reconnu','Not recognised'],fid_retry:['إعادة','Réessayer','Try again'],fid_sys:['Face ID الخاص بجهازك','Face ID de ton iPhone','Your iPhone’s Face ID'],fid_on:['تم تفعيل Face ID على هذا الجهاز','Face ID activé sur cet appareil','Face ID enabled on this device'],
lk_hi:['مرحبًا آدم','Bonjour Adam','Hello Adam'],lk_t:['Amvora مقفل','Amvora est verrouillé','Amvora is locked'],lk_b:['افتح بـ Face ID','Déverrouiller avec Face ID','Unlock with Face ID'],lk_code:['استخدم الرمز','Utiliser le code','Use passcode'],lk_bad:['رمز غير صحيح','Code incorrect','Wrong passcode'],
open_app:['افتح التطبيق','Ouvrir l’app','Open the app'],inst:['أضِف إلى الشاشة الرئيسية','Ajouter à l’écran d’accueil','Add to Home Screen'],inst_s:['يفتح بملء الشاشة مع Face ID مثل أي تطبيق','S’ouvre en plein écran avec Face ID, comme une vraie app','Opens full screen with Face ID, like a real app'],inst_1:['اضغط على زر المشاركة','Touche le bouton Partager','Tap the Share button'],inst_2:['اختر «إضافة إلى الشاشة الرئيسية»','Choisis « Sur l’écran d’accueil »','Choose “Add to Home Screen”'],inst_3:['افتح Amvora من شاشتك','Ouvre Amvora depuis ton écran','Open Amvora from your screen']
});
let L='ar';
const LI={ar:0,fr:1,en:2};
function t(k,o){let s=(D[k]||[k,k,k])[LI[L]];if(o)for(const x in o)s=s.split('{'+x+'}').join(o[x]);return s}
const LOC=()=>({ar:'ar-OM-u-nu-latn',fr:'fr-FR',en:'en-GB'})[L];
const TZ='Asia/Muscat';
const dayKey=ts=>new Intl.DateTimeFormat('en-CA',{timeZone:TZ}).format(ts);
const fDate=ts=>new Intl.DateTimeFormat(LOC(),{timeZone:TZ,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(ts);
const fDay=ts=>new Intl.DateTimeFormat(LOC(),{timeZone:TZ,day:'numeric',month:'short'}).format(ts);
const fTime=ts=>new Intl.DateTimeFormat(LOC(),{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).format(ts);
const fMonth=ts=>new Intl.DateTimeFormat(LOC(),{timeZone:TZ,month:'long'}).format(ts);
const muscatHour=()=>+new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',hour12:false}).format(Date.now());

/* =====================================================
   3. ÉTAT
   ===================================================== */
const DAY=864e5, now0=Date.now();
const startToday=(()=>{const k=dayKey(now0);return Date.parse(k+'T00:00:00+04:00')})();
const BILLS={
  omantel:{amt:dec('18.750',3),due:startToday+4*DAY,num:'9123 4567',plan:'Postpaid 15',u:[[32,50,'GB'],[410,600,''],[85,200,'']],h:['16.200','17.950','14.800','19.300','16.600','18.750']},
  awasr:{amt:dec('24.000',3),due:startToday+7*DAY,num:'AW‑552190',plan:'Fibre 500 Mbps',fiber:true,h:['24.000','24.000','24.000','26.500','24.000','24.000']},
  ooredoo:{amt:dec('9.500',3),due:startToday+9*DAY,num:'9555 0142',plan:'Shahry 8',u:[[12,25,'GB'],[230,400,''],[40,100,'']],h:['8.900','9.500','9.100','10.200','9.500','9.500']},
  orange:{amt:dec('4.350',3),due:startToday+12*DAY,num:'7911 2034',plan:'Go 4',u:[[6,10,'GB'],[95,200,''],[12,50,'']],h:['4.350','4.100','4.350','4.800','4.350','4.350']},
  vodafone:{amt:dec('6.200',3),due:startToday+15*DAY,num:'7120 8841',plan:'Flex 6',u:[[18,30,'GB'],[300,500,''],[60,150,'']],h:['6.200','5.900','6.200','6.700','6.200','6.200']}
};
const CONTACTS0=[{n:['سالم','Salim','Salim'],num:'9123 4567',op:'ooredoo',c:'#F04438'},{n:['مريم','Mariam','Mariam'],num:'7234 1180',op:'omantel',c:'#FF2D55'},{n:['خالد','Khalid','Khalid'],num:'9988 2210',op:'vodafone',c:'#FF8A80'},{n:['ليلى','Layla','Layla'],num:'7911 2034',op:'orange',c:'#F79009'}];
const CONTACTS=[];
const ST={hide:false,cur:'USD',curs:['USD','OMR'],faceid:true,notif:true,filter:'all',q:'',themePref:'light',tab:0};
let TX=[], seq=48213;
const WD_FEE=dec('0.250',3), WD_MIN=dec('1.000',3), WD_MAX=dec('500.000',3);
function luhn(s){let sum=0,alt=true;for(let i=s.length-1;i>=0;i--){let d=+s[i];if(alt){d*=2;if(d>9)d-=9}sum+=d;alt=!alt}return(10-sum%10)%10}
function mkRef(ts){const d=dayKey(ts).replace(/-/g,'').slice(2);const n=String(seq++).padStart(5,'0');return'AMV‑'+d+'‑'+n+luhn(d+n)}
function addTx(o,fresh){o.id='t'+(seq);o.ref=mkRef(o.ts);o.fresh=!!fresh;TX.unshift(o);TX.sort((a,b)=>b.ts-a.ts);return o}
/* historique initial (calculé avec les mêmes fonctions) */
(function seedDemo(){return;
  const mk=(dt,o)=>addTx(Object.assign({ts:now0-dt},o));
  mk(26*DAY/4,{type:'credit',op:'omantel',num:'7234 1180',who:1,amt:dec('5.000',3),m:'apple'});
  mk(5*DAY,{type:'bill',op:'awasr',num:'AW‑552190',amt:dec('24.000',3),m:'visa',period:'oct'});
  mk(3*DAY+2*36e5,{type:'recv',c:'USDT',qty:dec('250',6),net:'TRC‑20'});
  mk(DAY+3*36e5,{type:'bill',op:'vodafone',num:'7120 8841',amt:dec('6.200',3),m:'mc'});
  {const q=quoteBuy(dec('250',6),'BTC');mk(DAY,{type:'buy',c:'BTC',inAmt:dec('250',6),out:q.out,fee:q.fee,px:COIN.BTC.px});}
  mk(2*DAY+5*36e5,{type:'wd',d:'bm',amt:dec('50.000',3),fee:WD_FEE,usdt:omrToUsdCeil(dec('50.250',3))});
  {const u=omrToUsdCeil(dec('2.000',3));mk(2*36e5,{type:'credit',op:'ooredoo',num:'9123 4567',who:0,amt:dec('2.000',3),m:'usdt',usdt:u});}
})();

/* =====================================================
   4. LOGO
   ===================================================== */
let uid=0;
function mark(o={}){
  const id='m'+(++uid),tone=o.tone||'cur';
  const aFill=tone==='cur'?'currentColor':`url(#${id}a)`;
  const aS={light:['#2B303B','#050506'],dark:['#FFFFFF','#AEB6C4'],blue:['#FFFFFF','#FFE3E3']}[tone]||['#000','#000'];
  const oS=tone==='blue'?['#FFFFFF','#FFB3B3']:['#FF6B6B','#E5141B'];
  const px=tone==='blue'?'#FFFFFF':'#E5141B';
  const ell='M6 58 A54 18 0 1 1 114 58 A54 18 0 1 1 6 58';
  const dot=o.anim?`<circle class="amv-dot" r="6" fill="url(#${id}d)"><animateMotion dur="6s" repeatCount="indefinite" path="${ell}"/></circle>`:`<circle r="6" cx="94.7" cy="44.2" fill="url(#${id}d)"/>`;
  return `<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" class="${o.anim?'amv-anim':''}" aria-hidden="true">
<defs><linearGradient id="${id}a" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${aS[0]}"/><stop offset="1" stop-color="${aS[1]}"/></linearGradient>
<linearGradient id="${id}o" x1="0" x2="1"><stop offset="0" stop-color="${oS[0]}"/><stop offset="1" stop-color="${oS[1]}"/></linearGradient>
<radialGradient id="${id}d" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#FFD6D6"/><stop offset=".5" stop-color="#FF3B3B"/><stop offset="1" stop-color="#A30008"/></radialGradient></defs>
<g transform="rotate(-16 60 58)"><path class="amv-o" d="M6 58 A54 18 0 0 1 114 58" fill="none" stroke="url(#${id}o)" stroke-width="3.2" opacity=".55" stroke-linecap="round"/></g>
<path class="amv-A" d="M20 90 L52 12 H68 L100 90 H81 L60 36 L39 90 Z" fill="${aFill}"/>
<g fill="${px}"><rect class="amv-px" x="14" y="60" width="6" height="6" rx="1"/><rect class="amv-px" x="6" y="70" width="5" height="5" rx="1"/><rect class="amv-px" x="15" y="73" width="4" height="4" rx=".8"/></g>
<g transform="rotate(-16 60 58)"><path class="amv-o" d="M114 58 A54 18 0 0 1 6 58" fill="none" stroke="url(#${id}o)" stroke-width="5.5" stroke-linecap="round"/>${dot}</g></svg>`;
}
const themeTone=()=>document.documentElement.dataset.theme==='dark'?'dark':'light';
function renderLogos(){
  $$('[data-logo]').forEach(el=>{const k=el.dataset.logo;
    if(k==='lockup')el.innerHTML=`${mark({})}<span class="wm">AMVORA</span>`;
    else if(k==='mark-anim')el.innerHTML=mark({tone:themeTone(),anim:true});
  });
}

/* =====================================================
   5. AIDES UI
   ===================================================== */
const ic=(n,c='')=>`<svg class="i ${c}"><use href="#i-${n}"/></svg>`;
const N=v=>`<span class="num">${v}</span>`;
const logo=(k,cls='')=>`<span class="logo ${k==='orange'?'orange':''} ${cls}"><img src="${OPS[k]}" alt="${t('n_'+k)}"></span>`;
const plogo=(k,cls='')=>k==='usdt'?`<span class="logo ${cls}"><img src="${CI('USDT')}" alt="USDT"></span>`:`<span class="logo ${cls}"><img src="${PAYL[k]}" alt=""></span>`;
const coin=(c,cls='')=>`<span class="coin ${cls}"><img src="${CI(c)}" alt="${COIN[c].n}"></span>`;
const OMR=v=>fmt(v,3,3)+' OMR';
const USD=v=>'$'+fmt(v,6,2);
const back=(title,act='back')=>`<div class="hdr"><button class="ib lg press" data-act="${act}" aria-label="back">${ic('back','flip')}</button><h2 style="text-align:center">${title}</h2><span class="ib"></span></div>`;
function rnd(seed){let s=seed;return()=>((s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5|0)>>>0)%1000/1000}
function spark(seed,up){const r=rnd(seed);let y=12,p=[];for(let i=0;i<11;i++){y+=(r()-.5)*7+(up?-.55:.55);y=Math.max(3,Math.min(21,y));p.push((i*5.5).toFixed(1)+','+y.toFixed(1))}return`<svg class="spark" viewBox="0 0 56 24"><path d="M${p.join(' L')}" stroke="${up?'var(--up)':'var(--down)'}"/></svg>`}
function ring(p,col){const c=2*Math.PI*21;return`<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="21" fill="none" stroke="var(--line-2)" stroke-width="6"/><circle class="p" cx="26" cy="26" r="21" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c*p).toFixed(1)} 200" transform="rotate(-90 26 26)"/></svg>`}
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const daysLeft=ts=>Math.round((ts-startToday)/DAY);
const inDays=n=>n<=0?t('in_0'):n===1?t('in_1'):t('in_d',{n});
function txTitle(x){
  if(x.type==='gen')return x.title;
  if(x.type==='credit')return t('k_cr',{o:t('n_'+x.op)});
  if(x.type==='bill')return t('k_bill',{o:t('n_'+x.op)});
  if(x.type==='buy')return t('k_buy',{c:COIN[x.c].n});
  if(x.type==='sell')return t('k_sell',{c:COIN[x.c].n});
  if(x.type==='wd')return t('k_wd',{d:x.d==='bm'?t('bm'):'Visa'});
  return t('k_recv',{c:x.c});
}
function txIcon(x,cls=''){if(x.type==='gen')return x.op?logo(x.op,'sq '+cls):x.crypto?`<span class="coin ${cls}"><img src="${CI(x.c||'USDT')}" alt="${x.c||''}"></span>`:`<span class="coin amv-ini ${cls}"><span>${String(x.title||'A').trim().charAt(0).toUpperCase()}</span></span>`;return x.op?logo(x.op,'sq '+cls):x.type==='wd'?plogo(x.d,'sq '+cls):coin(x.c,cls)}
function txVal(x){
  if(x.type==='gen')return{v:(x.dir==='in'?'+':'−')+x.amtTxt,c:x.dir==='in'&&x.state==='ok'?'up':''};
  if(x.type==='credit'||x.type==='bill')return{v:'−'+OMR(x.amt),c:''};
  if(x.type==='buy')return{v:'+'+fmt(x.out,8,COIN[x.c].dp)+' '+x.c,c:'up'};
  if(x.type==='sell')return{v:'+'+fmt(x.out,6,2)+' USDT',c:'up'};
  if(x.type==='wd')return{v:'−'+OMR(x.amt+x.fee),c:''};
  return{v:'+'+fmt(x.qty,6,2)+' '+x.c,c:'up'};
}
const mName=m=>({apple:'Apple Pay',google:'Google Pay',visa:'Visa ••4821',mc:'Mastercard ••9930',bm:t('bm'),usdt:'USDT'})[m]||m;


/* ---------- VRAIES DONNÉES (page parente) ---------- */
const SC=c=>['USDT','USDC'].includes(c)?6:8, DPC=c=>['OMR','BHD','KWD'].includes(c)?3:['XOF','XAF','GNF'].includes(c)?0:['AED','USD','EUR','GBP','SAR','QAR','EGP','SDG'].includes(c)?2:c==='BTC'?8:c==='ETH'?6:['USDT','USDC'].includes(c)?2:4;
const dnum=(v,sc)=>{v=Number(v);if(!isFinite(v))v=0;return dec(v.toFixed(sc),sc)};
D.soon_t=['قريباً','Bientôt disponible','Coming soon'];
D.soon_cr=['خدمة تحويل الرصيد غير مفتوحة بعد لحسابك. لم يُخصم أي مبلغ.','Le transfert de crédit n’est pas encore ouvert pour votre compte. Aucun montant n’a été débité.','Credit transfer is not open for your account yet. Nothing was charged.'];
D.soon_bill=['دفع الفواتير سيتوفر قريباً. لم يُخصم أي مبلغ.','Le paiement des factures arrive bientôt. Aucun montant n’a été débité.','Bill payment is coming soon. Nothing was charged.'];
D.soon_wd=['السحب إلى البنك أو البطاقة سيتوفر قريباً. لم يُخصم أي مبلغ.','Le retrait vers la banque ou la carte arrive bientôt. Aucun montant n’a été débité.','Withdrawal to a bank or card is coming soon. Nothing was charged.'];
D.soon_buddy=['برنامج الدعوة سيتوفر قريباً.','Le parrainage arrive bientôt.','Referrals are coming soon.'];
D.ok_got=['حسناً','Compris','Got it'];
D.set_s=['الرمز، التحقق بخطوتين، الأجهزة','Code, double vérification, appareils','Code, two-step check, devices'];
D.logout=['تسجيل الخروج','Se déconnecter','Sign out'];
D.a_buy=['شراء','Acheter','Buy'];D.a_sell=['بيع','Vendre','Sell'];D.a_hist=['السجل','Historique','History'];
D.cs_buy=['شراء','Acheter','Buy'];D.cs_buy_d=['ادفع من رصيد حسابك','Payer avec le solde de votre compte','Pay with your account balance'];
D.cs_sell=['بيع','Vendre','Sell'];D.cs_sell_d=['استلم على رصيد حسابك','Recevoir sur le solde de votre compte','Receive to your account balance'];
D.cs_swap=['مبادلة','Échanger','Swap'];D.cs_swap_d=['حوّل بين العملات الرقمية','Convertir entre cryptos','Convert between cryptos'];
D.cs_recv=['استلام','Recevoir','Receive'];D.cs_recv_d=['إيداع من محفظة أخرى','Déposer depuis une autre adresse','Deposit from another address'];
function loadReal(){
  if(!B)return;let s;try{s=B.snapshot()}catch(e){return}if(!s)return;
  REAL=Object.assign(REAL,s.profile||{});
  const nm=REAL.name||'';D.name=[nm,nm,nm];
  Object.keys(COIN).forEach(k=>delete COIN[k]);Object.keys(H).forEach(k=>delete H[k]);
  (s.assets||[]).forEach(a=>{const sc=SC(a.sym);COIN[a.sym]={n:a.name||a.sym,sc,dp:DPC(a.sym),px:dnum(a.price||0,6),ch:(a.pct==null?'0.00':(a.pct>=0?'+':'-')+Math.abs(a.pct).toFixed(2))};H[a.sym]=dnum(a.qty||0,sc)});
  if(!COIN.USDT){COIN.USDT={n:'Tether',sc:6,dp:2,px:dec('1',6),ch:'0.00'};H.USDT=0n}
  FIATU=dnum(s.fiatUsd||0,6);
  TX.length=0;(s.tx||[]).forEach(x=>{const o=Object.assign({type:'gen'},x);o.ts=Number(o.ts)||Date.now();o.omr=o.omr!=null?dnum(o.omr,3):0n;TX.push(o)});
  TX.sort((a,b)=>b.ts-a.ts);
}
loadReal();
/* =====================================================
   6. CONSTRUCTION DU TÉLÉPHONE
   ===================================================== */
const screen=$('#screen');
screen.innerHTML=`<canvas class="gx" id="gxm" aria-hidden="true"></canvas>
<div class="status"><span id="clock">9:41</span><span class="r"><span class="sig"><i style="height:4px"></i><i style="height:7px"></i><i style="height:10px"></i><i style="height:13px"></i></span>${ic('wifi')}<span class="batt"></span></span></div>
<div class="island" id="island"><span class="il" id="il1"></span><span class="il" id="il2"></span></div>
<div class="app" id="app"><div class="pager" id="pager">${'<section class="pg"></section>'.repeat(5)}</div>
<nav class="tabbar lg rf" id="tabbar"><span class="ind" id="ind"></span></nav></div>
<div id="stack"></div>
<div class="bs-bg" id="bsbg"></div><div class="bs lg rf" id="bs"></div>
<div class="proc" id="proc"></div>
<div class="toast lg" id="toast"></div>
<div class="splash" id="splash"><img class="smc" src="${A}mascot/mascot-head.webp" alt=""><span class="mk">${mark({tone:themeTone(),anim:true})}</span><span class="wm">AMVORA</span></div>
<div class="homebar"></div>`;
const pager=$('#pager'),pages=$$('.pg',pager),tabbar=$('#tabbar'),ind=$('#ind'),appEl=$('#app'),stackEl=$('#stack');
function tick(){$('#clock').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'numeric',minute:'2-digit',hour12:false}).format(Date.now())}
tick();setInterval(tick,20000);
setTimeout(()=>$('#splash').classList.add('out'),1900);
setTimeout(()=>$('#splash')&&$('#splash').remove(),2700);

/* ---------- devises (USD par défaut) ---------- */
const CUR={USD:{r:'1',dp:2,s:'$',pre:1},OMR:{r:'0.3845',dp:3,s:'ر.ع.'},EUR:{r:'0.9240',dp:2,s:'€',pre:1},GBP:{r:'0.7890',dp:2,s:'£',pre:1},AED:{r:'3.6725',dp:2,s:'د.إ'},SAR:{r:'3.7500',dp:2,s:'﷼'},QAR:{r:'3.6400',dp:2,s:'ر.ق'},KWD:{r:'0.3075',dp:3,s:'د.ك'},BHD:{r:'0.3760',dp:3,s:'د.ب'},EGP:{r:'48.5000',dp:2,s:'E£'},MAD:{r:'9.8500',dp:2,s:'DH'},XOF:{r:'606.0000',dp:0,s:'CFA'},INR:{r:'84.2000',dp:2,s:'₹'},TRY:{r:'34.5000',dp:2,s:'₺'},JPY:{r:'151.2000',dp:0,s:'¥',pre:1},CNY:{r:'7.2400',dp:2,s:'CN¥',pre:1},CHF:{r:'0.8820',dp:2,s:'CHF'},CAD:{r:'1.3950',dp:2,s:'C$',pre:1},AUD:{r:'1.5350',dp:2,s:'A$',pre:1},SGD:{r:'1.3420',dp:2,s:'S$',pre:1},HKD:{r:'7.7800',dp:2,s:'HK$',pre:1},ZAR:{r:'18.1000',dp:2,s:'R',pre:1},NGN:{r:'1545.0000',dp:2,s:'₦',pre:1},XAF:{r:'606.0000',dp:0,s:'FCFA'},GNF:{r:'8620.0000',dp:0,s:'FG'},DZD:{r:'134.5000',dp:2,s:'دج'},TND:{r:'3.1200',dp:3,s:'د.ت'},JOD:{r:'0.7090',dp:3,s:'د.أ'},PKR:{r:'278.5000',dp:2,s:'₨'},MRU:{r:'39.8000',dp:2,s:'UM'}};
const CURC={USD:'#0B0B0D',OMR:'#E5141B',EUR:'#2E5BFF',GBP:'#5A2A82',AED:'#00843D',SAR:'#006C35',QAR:'#8A1538',KWD:'#007A3D',BHD:'#CE1126',EGP:'#C09300',MAD:'#C1272D',XOF:'#F77F00',INR:'#FF9933',TRY:'#E30A17',JPY:'#BC002D',CNY:'#DE2910',CHF:'#D52B1E',CAD:'#D80621',AUD:'#00247D',SGD:'#EF3340',HKD:'#DE2910',ZAR:'#007749',NGN:'#008751',XAF:'#0B6E4F',GNF:'#CE1126',DZD:'#006233',TND:'#E70013',JOD:'#007A3D',PKR:'#01411C',MRU:'#00A95C'};
function curVal(usd,c){if(c==='USD')return usd;if(c==='OMR')return usdToOmr(usd)*1000n;return md(usd,dec(CUR[c].r,6),1000000n,'half')} // -> échelle 6
function curStr(usd,c){const m=CUR[c];return fmt(curVal(usd,c),6,m.dp)}
function curFull(usd,c){const m=CUR[c],s=curStr(usd,c);return m.pre?m.s+s:s+' '+c}
function curBadge(c,cls=''){return`<span class="cbadge ${cls}" style="--cc:${CURC[c]}"><b>${CUR[c].s}</b></span>`}
function sheetCur(){const sh={kind:'cur'};
  sh.draw=()=>{const tot=totalUsd();sh.sc.innerHTML=`${back(t('cur_t'))}<p class="sub" style="margin:-4px 2px 12px;line-height:1.55">${t('cur_s')}</p>
<label class="fld lg cq has"><svg viewBox="0 0 24 24" class="i"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="cq" placeholder="${t('cur_q')}" value="${ST.cq||''}" autocomplete="off"><span class="cn num" id="cn">${N(t('cur_n',{n:Object.keys(CUR).length}))}</span></label>
<div class="cgr">${['all','mine','g1','g2','g3'].map(g=>`<button data-act="cg" data-g="${g}" class="${(ST.cg||'all')===g?'on':''}">${t(g==='all'?'cur_all':g==='mine'?'cur_mine':'cur_'+g)}</button>`).join('')}</div>
<div class="list lg curl">${Object.keys(CUR).map((c,i)=>{const on=ST.curs.includes(c);return`<button class="it press ${on?'on':''} ${curHid(c)?'hid':''}" data-act="curtog" data-c="${c}" style="animation-delay:${i*.03}s">${curBadge(c)}<div><b>${t('c_'+c)}</b><span class="s num">${c==='USD'?c:N('1 USD = '+CUR[c].r.replace(/\.?0+$/,'')+' '+c)}</span></div><div class="v"><b class="num">${N(curFull(tot,c))}</b><span class="tg ${c==='USD'?'main':on?'on':''}">${c==='USD'?t('cur_main'):on?'✓ '+t('cur_on'):'+ '+t('cur_add')}</span></div></button>`}).join('')}</div>
<p class="sub" style="text-align:center;margin:14px 0 4px;font-size:12px">${t('cur_note')}</p>`};
  return sh}
const CGRP={g1:['OMR','AED','SAR','QAR','KWD','BHD','JOD'],g2:['MAD','XOF','XAF','GNF','NGN','ZAR','EGP','DZD','TND','MRU']};
function curHid(c){const g=ST.cg||'all',q=(ST.cq||'').trim().toLowerCase();
  if(g==='mine'&&!ST.curs.includes(c)&&c!=='USD')return true;
  if(g==='g1'&&!CGRP.g1.includes(c))return true;if(g==='g2'&&!CGRP.g2.includes(c))return true;if(g==='g3'&&(CGRP.g1.includes(c)||CGRP.g2.includes(c)))return true;
  if(q&&!(c.toLowerCase().includes(q)||D['c_'+c].some(x=>x.toLowerCase().includes(q))))return true;return false}
function curFilter(){const s=top();if(!s||s.kind!=='cur')return;let n=0;s.sc.querySelectorAll('.curl .it').forEach(b=>{const h=curHid(b.dataset.c);b.classList.toggle('hid',h);if(!h)n++});const cn=$('#cn',s.sc);if(cn)cn.innerHTML=N(t('cur_n',{n}))}
document.addEventListener('input',e=>{if(e.target&&e.target.id==='cq'){ST.cq=e.target.value;curFilter()}});
function sheetInst(){const sh={kind:'inst'};sh.draw=()=>{sh.sc.innerHTML=`${back(t('inst'))}<div class="instv"><div class="iph"><img src="${A}amvora-icon.svg" alt=""><i class="tapf"></i></div><p class="sub" style="text-align:center;margin:12px 6px 18px;line-height:1.6">${t('inst_s')}</p>
<div class="list lg">${[['share','inst_1'],['plus','inst_2'],['face','inst_3']].map(([i,k],n)=>`<div class="it" style="animation:rv2 .5s ${.1+n*.12}s var(--out) both"><span class="ic stp">${N(String(n+1))}</span><div><b>${t(k)}</b></div></div>`).join('')}</div>
<button class="btn pri" style="margin-top:16px;width:100%" data-act="openapp">${t('open_app')}</button></div>`};return sh}
function curTog(c,btn){if(c==='USD'){ST.cur='USD'}else if(ST.curs.includes(c)){ST.curs=ST.curs.filter(x=>x!==c);if(ST.cur===c)ST.cur='USD';toast(t('cur_rm',{c}))}else{ST.curs.push(c);ST.cur=c;toast(t('cur_ok',{c}));vib([6,20,6]);if(btn){const r=btn.getBoundingClientRect();burst(r.left+r.width-40,r.top+r.height/2)}}
  const s=top();if(s&&s.kind==='cur'){const y=s.sc.scrollTop;s.draw();s.sc.scrollTop=y}pages[0].innerHTML=pgHome();pages[1].innerHTML=pgWallet()}
function burst(x,y){const sr=screen.getBoundingClientRect();for(let i=0;i<14;i++){const p=document.createElement('i');p.className='spark';const a=Math.PI*2*i/14,d=40+Math.random()*30;p.style.cssText=`left:${x-sr.left}px;top:${y-sr.top}px;--dx:${Math.cos(a)*d}px;--dy:${Math.sin(a)*d}px;background:${i%3?'#E5141B':'#fff'}`;screen.appendChild(p);setTimeout(()=>p.remove(),900)}}

/* ---------- présentation (onboarding) + tutoriel ---------- */
function onbVis(i){const coins=['OMR','EUR','GBP','AED','SAR','KWD'];
  if(i===0)return`<div class="ov ov1"><span class="orb"></span><span class="orb o2"></span><img class="om" src="${A}mascot/mascot.webp" alt="Amvo"><i class="st s1"></i><i class="st s2"></i><i class="st s3"></i><span class="patch"></span></div>`;
  if(i===1)return`<div class="ov ov2"><div class="ring">${coins.map((c,k)=>`<span class="rc" style="--k:${k}">${curBadge(c)}</span>`).join('')}</div><div class="cen"><small>${t('total')}</small><b class="num">$<span data-cnt="${fmt(totalUsd(),6,2)}">0.00</span></b><span class="cf"><span>≈ ${N(curFull(totalUsd(),'OMR'))}</span><span>≈ ${N(curFull(totalUsd(),'EUR'))}</span><span>≈ ${N(curFull(totalUsd(),'AED'))}</span></span></div></div>`;
  if(i===2)return`<div class="ov ov3"><div class="paper"><div class="ph">${['ooredoo','omantel','vodafone','orange','awasr'].map((o,k)=>`<span class="lgc" style="--k:${k}">${logo(o)}</span>`).join('')}</div><i class="ln w1"></i><i class="ln w2"></i><i class="ln w3"></i><div class="pt"><span>${t('l_tot')}</span><b class="num">9.500 OMR</b></div><span class="laser"></span><span class="stamp">${L==='ar'?'مدفوعة':L==='fr'?'PAYÉE':'PAID'}</span></div></div>`;
  if(i===3)return`<div class="ov ov4">${['BTC','ETH','USDT','SOL','XRP','BNB'].map((c,k)=>`<span class="fc" style="--k:${k}">${coin(c)}</span>`).join('')}<div class="ph2 a">${logo('ooredoo','sq')}<b class="num">+2.000</b></div><span class="flow"><i></i><i></i><i></i></span><div class="ph2 b">${logo('omantel','sq')}<b class="num">OMR</b></div></div>`;
  return`<div class="ov ov5"><div class="tk"><span class="ck">${ic('check')}</span><i class="ln w1"></i><i class="ln w2"></i><div class="q">${qrSVG('https://amvora.om/r/AMV-ONBOARD','H')}<span class="qe">${EMB()}</span></div></div><img class="pk" src="${A}mascot/mascot-head.webp" alt=""></div>`}
function showOnb(){if($('#onb'))return;const el=document.createElement('div');el.className='onb';el.id='onb';
  el.innerHTML=`<canvas class="gx" aria-hidden="true"></canvas><button class="skip press" data-act="onb-skip">${t('o_skip')}</button><div class="otr" id="otr">${[0,1,2,3,4].map(i=>`<section class="os ${i===0?'on':''}"><div class="vis">${onbVis(i)}</div><h2>${t('o'+(i+1)+'_t')}</h2><p>${t('o'+(i+1)+'_s')}</p></section>`).join('')}</div>
<div class="ofoot"><div class="dots">${[0,1,2,3,4].map(i=>`<i class="${i===0?'on':''}"></i>`).join('')}</div><button class="onx press" data-act="onb-next"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" class="bgc"/><circle cx="30" cy="30" r="27" class="pr" id="opr"/></svg><span class="ar">${ic('arrow','flip')}</span><span class="go">${t('o_start')}</span></button></div>`;
  screen.insertBefore(el,$('#splash')||null);if($('#splash')){el.classList.add('wait');setTimeout(()=>el.classList.remove('wait'),1900)}gxAdd(el.firstChild);const tr=$('#otr',el);let cur=0;
  const set=i=>{cur=i;$$('.os',el).forEach((s,k)=>s.classList.toggle('on',k===i));$$('.dots i',el).forEach((d,k)=>d.classList.toggle('on',k===i));$('#opr',el).style.strokeDashoffset=String(170*(1-(i+1)/5));el.classList.toggle('last',i===4);
    if(i===1){const c=$('[data-cnt]',el);if(c&&!c.dataset.done){c.dataset.done=1;countTo(c,c.dataset.cnt)}}vib(4)};
  el._set=set;el._go=i=>{tr.scrollTo({left:(isRTL()?-1:1)*i*tr.clientWidth,behavior:'smooth'})};el._cur=()=>cur;
  tr.addEventListener('scroll',()=>{const i=Math.round(Math.abs(tr.scrollLeft)/tr.clientWidth);if(i!==cur)set(i)},{passive:true});
  set(0)}
function closeOnb(coach){const el=$('#onb');if(!el)return;el.classList.add('out');setTimeout(()=>{GXT.delete(el.firstChild);el.remove()},700);if(coach)setTimeout(startCoach,750)}
const COACH=[['#bal .pillsw','c1'],['#bal [data-act=hide]','c2'],['.qa','c3'],['#tabbar','c4']];
function startCoach(){if(STACK.length)popAll();goTab(0,false);let i=0;const el=document.createElement('div');el.className='coach';el.innerHTML=`<span class="hole"></span><div class="tip lg"><img src="${A}mascot/mascot-head.webp" alt=""><div><p id="ctx"></p><div class="cb"><span class="num" id="cst"></span><button class="press" data-act="coach-skip">${t('o_skip')}</button><button class="press p" data-act="coach-next" id="cnx">${t('o_next')}</button></div></div></div><span class="hand" aria-hidden="true"></span>`;screen.appendChild(el);el.addEventListener('click',e=>{if(!e.target.closest('button'))el._next()});window.addEventListener('resize',()=>el.isConnected&&place());
  const place=()=>{const [sel,k]=COACH[i],tg=$(sel,screen);if(!tg)return;const sr=screen.getBoundingClientRect(),r=tg.getBoundingClientRect(),pad=8,h=$('.hole',el),tp=$('.tip',el);
    h.style.cssText=`left:${r.left-sr.left-pad}px;top:${r.top-sr.top-pad}px;width:${r.width+pad*2}px;height:${r.height+pad*2}px`;
    $('#ctx',el).innerHTML=t(k);$('#cst',el).textContent=(i+1)+' / '+COACH.length;$('#cnx',el).textContent=i===COACH.length-1?t('c_done'):t('o_next');
    const below=r.top-sr.top<sr.height*.55;tp.style.top=below?(r.bottom-sr.top+pad+14)+'px':'auto';tp.style.bottom=below?'auto':(sr.bottom-r.top+pad+14)+'px';tp.classList.remove('pop');void tp.offsetWidth;tp.classList.add('pop');el.classList.toggle('swipe',k==='c4');
    const hd=$('.hand',el);hd.style.left=(r.left-sr.left+r.width/2-18)+'px';hd.style.top=(r.top-sr.top+r.height/2-10)+'px'};
  el._next=()=>{i++;if(i>=COACH.length){el.classList.add('out');setTimeout(()=>el.remove(),400);return}place()};el._skip=()=>{el.classList.add('out');setTimeout(()=>el.remove(),400)};
  requestAnimationFrame(()=>{el.classList.add('in');place()})}

/* ---------- facture : cinématique avant l'affichage ---------- */
function billSplit(b){const vat=md(b.amt,5n,105n,'half'),base=b.amt-vat;let opt=b.fiber?dec('2.000',3):dec('0.750',3);if(opt*2n>base)opt=base/4n;return{plan:base-opt,opt,base,vat,tot:b.amt}}
function billIntro(sh){const op=sh.op,b=BILLS[op],el=document.createElement('div');el.className='bintro';el.style.setProperty('--tc',OPC[op]);
  const parts=[...Array(18)].map((_,k)=>{const a=k/18*Math.PI*2,d=150+(k%3)*30;return`<i class="dp" style="--x:${Math.cos(a)*d}px;--y:${Math.sin(a)*d}px;--d:${(k%6)*.07}s">${['0','1','.','5','OMR','7','3','9'][k%8]}</i>`}).join('');
  el.innerHTML=`<div class="bi-core"><span class="rg"></span><span class="rg r2"></span><span class="rg r3"></span>${parts}<span class="lgw">${logo(op)}</span></div>
<p class="bi-l"><span class="a">${t('bi_1')}</span><span class="b">${t('bi_2')}</span><span class="c">${t('bi_3')}</span><i class="dt"><b></b><b></b><b></b></i></p>
<div class="slot"><span class="mouth"></span><div class="pp"><div class="pp-h">${logo(op)}<span class="num">${b.num}</span></div><div class="rw"><span>${t('l_plan')}</span><b>${b.plan}</b></div><div class="rw"><span>${t('period')}</span><b>${fDay(b.due-30*DAY)} – ${fDay(b.due-DAY)}</b></div><div class="rw"><span>${t('l_vat')}</span><b class="num">${fmt(billSplit(b).vat,3,3)}</b></div><div class="rw tot"><span>${t('l_tot')}</span><b class="num" data-cnt="${fmt(b.amt,3,3)}">0.000</b></div><span class="scan"></span>${b.paid?`<span class="stp">${L==='ar'?'مدفوعة':L==='fr'?'PAYÉE':'PAID'}</span>`:''}</div></div>
<span class="bi-skip">${t('tap_skip')}</span>`;
  sh.el.appendChild(el);sh.el.classList.add('intro');let done=false;
  setTimeout(()=>{const c=$('[data-cnt]',el);c&&countTo(c,c.dataset.cnt)},1350);[900,1500,2050].forEach((ms,k)=>setTimeout(()=>{if(!done)vib(k===2?[8,30,8]:5)},ms));
  const end=()=>{if(done)return;done=true;el.classList.add('out');sh.el.classList.remove('intro');sh.el.classList.add('reveal');const a=$('#bamt',sh.sc);a&&countTo(a,a.dataset.v);setTimeout(()=>el.remove(),700);setTimeout(()=>sh.el.classList.remove('reveal'),2200)};
  el.addEventListener('click',end);setTimeout(end,GRM?300:2900)}
function cdTxt(due){const ms=Math.max(0,due+DAY-1-Date.now()),d=Math.floor(ms/DAY),h=Math.floor(ms%DAY/36e5),m=Math.floor(ms%36e5/6e4),s=Math.floor(ms%6e4/1e3),p=v=>String(v).padStart(2,'0');return`${d}${t('d_u')} ${p(h)}:${p(m)}:${p(s)}`}

/* ---------- pages ---------- */
const WAVE='M0 35 Q50 15 100 35 T200 35 T300 35 T400 35 T500 35 T600 35 T700 35 T800 35 V70 H0Z';
let BASE0=null;
const SHADES='<svg viewBox="0 0 132 46"><path d="M16 16 4 8M116 16l12-8" stroke="#E5141B" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M50 21q16-10 32 0" stroke="#E5141B" stroke-width="5" fill="none"/><circle cx="32" cy="25" r="18" fill="#0B0B0D" stroke="#E5141B" stroke-width="5"/><circle cx="100" cy="25" r="18" fill="#0B0B0D" stroke="#E5141B" stroke-width="5"/><path d="M22 20a11 11 0 0 1 8-6M90 20a11 11 0 0 1 8-6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".85"/></svg>';
const EMB=()=>'<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#0B0B0D" stroke="#fff" stroke-width="4"/><g fill="#fff"><circle cx="28" cy="33" r="11"/><circle cx="72" cy="33" r="11"/><ellipse cx="50" cy="56" rx="29" ry="25"/></g><g fill="#0B0B0D"><circle cx="28" cy="33" r="5"/><circle cx="72" cy="33" r="5"/><circle cx="40" cy="50" r="4"/><circle cx="60" cy="50" r="4"/><ellipse cx="50" cy="66" rx="9" ry="7.5"/></g><ellipse cx="50" cy="68" rx="4.5" ry="3" fill="#E5141B"/></svg>';
function balHTML(){const tot=totalUsd(),c=ST.cur,m=CUR[c],s=curStr(tot,c);const [i,f]=s.split('.');return `${m.pre?`<small class="pre">${m.s}</small>`:''}<span class="int">${i}</span>${f?`<span class="dc">.${f}</span>`:''}${m.pre?'':`<small>${c}</small>`}`}
function pctTxt(){const p=REAL.pct==null?0:REAL.pct;return(p>=0?'+':'−')+Math.abs(p).toFixed(2)+'%'}
function pgHome(){
  const due=[];
  return `<div class="hdr"><span class="avatar">${REAL.initials}</span><div style="flex:1"><span class="sub">${muscatHour()<12?t('gm'):t('ge')}</span><b style="display:block;font-size:17px;line-height:1.3" class="hl">${t('name')}</b></div><button class="ib lg press" data-act="notif" aria-label="notifications" style="position:relative">${ic('bell')}${REAL.unread?'<i style="position:absolute;top:9px;inset-inline-end:10px;width:8px;height:8px;border-radius:50%;background:var(--down);box-shadow:0 0 0 2px var(--bg)"></i>':''}</button></div>
<div class="bal2 ${ST.hide?'hide':''}" id="bal"><div class="r1"><span class="lb"><i class="live"></i>${t('total')}</span><button class="ib" data-act="hide" aria-label="hide">${ic('eye')}</button></div>
<div class="amtw"><div class="amt" id="balamt">${balHTML()}</div><span class="shades" aria-hidden="true">${SHADES}</span></div>
<div class="r2"><span class="chg ${REAL.pct!=null&&REAL.pct<0?'dn':''}" id="balchg">${REAL.pct!=null&&REAL.pct<0?'▼':'▲'} ${N(pctTxt())}</span><div class="pillsw">${ST.curs.map(c=>`<button data-act="cur" data-c="${c}" class="${ST.cur===c?'on':''}">${c}</button>`).join('')}<button class="addc" data-act="addcur" aria-label="+">+</button></div></div></div>
<div class="qa"><button class="press" data-act="buy" data-c="BTC"><span class="ic p">${ic('down')}</span>${t('a_buy')}</button><button class="press" data-act="sell" data-c="BTC"><span class="ic lg">${ic('up')}</span>${t('a_sell')}</button><button class="press" data-act="swap" data-c="BTC"><span class="ic lg">${ic('swap')}</span>${t('a_swap')}</button><button class="press" data-act="receive"><span class="ic lg">${ic('wallet')}</span>${t('a_recv')}</button><button class="press" data-act="transfer"><span class="ic lg">${ic('send','flip')}</span>${t('a_credit')}</button><button class="press" data-act="tab" data-n="2"><span class="ic lg">${ic('bill')}</span>${t('a_bills')}</button><button class="press" data-act="withdraw"><span class="ic lg">${ic('bank')}</span>${t('a_wd')}</button><button class="press" data-act="tab" data-n="3"><span class="ic lg">${ic('clock')}</span>${t('a_hist')}</button></div>
<button class="buddy lg press" data-act="buddy"><span class="bimg"><img src="${A}mascot/mascot-head.webp" alt="Amvo"><i class="glint"></i></span><span class="bt"><b>${t('bd_t')}</b><span class="sub">${t('bd_s')}</span></span><span class="patch"></span><span class="go">${ic('arrow','flip')}</span></button>
${due.length?`<div class="sec-t"><h3>${t('upcoming')}</h3></div><div class="hscroll">${due.map(([k,b])=>{const d=daysLeft(b.due);return`<button class="duec lg press" data-act="bill" data-op="${k}"><span class="t">${logo(k,'sq')}<span style="flex:1"><b>${t('n_'+k)}</b><span class="sub">${inDays(d)}</span></span></span><span class="am">${N(OMR(b.amt))}</span><span class="prog"><i style="width:${Math.max(8,100-d/30*100)}%"></i></span></button>`}).join('')}</div>`:''}
<div class="sec-t"><h3>${t('recent')}</h3><button data-act="tab" data-n="3">${t('seeall')}</button></div>
${TX.length?`<div class="list lg">${TX.slice(0,3).map(itemHTML).join('')}</div>`:`<div class="empty"><img src="${A}mascot/mascot-head.webp" alt=""><b>${t('noresult')}</b></div>`}`;
}
function itemHTML(x){const v=txVal(x);return`<button class="it press ${x.fresh?'new':''}" data-act="rcpt" data-id="${x.id}">${txIcon(x)}<div><b>${txTitle(x)}</b><span class="s">${fTime(x.ts)} · ${x.type==='gen'?x.sub:x.type==='recv'?x.net:x.type==='buy'||x.type==='sell'||x.type==='wd'?'USDT':mName(x.m)}</span></div><div class="v"><b class="num ${v.c}">${v.v}</b><span class="st ${x.type==='gen'?'s-'+x.state:''}">${x.type==='gen'?x.stLabel:t('ok')}</span></div></button>`}
function pgWallet(){
  const tot=totalUsd();
  return `<div class="hdr"><h2>${t('wallet')}</h2><button class="ib lg press" data-act="receive" aria-label="receive">${ic('down')}</button></div>
<span class="sub">${t('total')}</span><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><b style="font-size:36px;font-weight:700;letter-spacing:-.02em">${N(USD(tot))}</b><span class="sub">${N('≈ '+curFull(tot,ST.cur==='USD'?'OMR':ST.cur))}</span></div>
<div style="display:flex;gap:8px;margin:14px 0 4px"><button class="btn btn-p press" style="height:48px;font-size:14.5px" data-act="buy" data-c="BTC">${ic('down')}${t('a_buy')}</button><button class="btn lg press" style="height:48px;font-size:14.5px" data-act="sell" data-c="BTC">${ic('up')}${t('a_sell')}</button><button class="btn lg press" style="height:48px;font-size:14.5px" data-act="swap" data-c="BTC">${ic('swap')}${t('a_swap')}</button></div>
<div class="sec-t"><h3>${t('assets')}</h3><span class="sub">${N(String(Object.keys(COIN).length))}</span></div>
<div class="list lg">${Object.keys(COIN).map((c,i)=>{const m=COIN[c],up=!m.ch.startsWith('-'),z=m.ch==='0.00'||m.ch==='+0.00';return`<button class="it w press" data-act="coinsvc" data-c="${c}">${coin(c)}<div><b>${m.n}</b><span class="s num">${fmt(H[c],m.sc,m.dp)} ${c}</span></div>${spark(i*97+13,up)}<div class="v"><b class="num">${USD(valUsd(c))}</b><span class="num ${z?'mut':up?'up':'dn'}">${z?'0.00%':(up?'+':'−')+m.ch.replace(/^[-+]/,'')+'%'}</span></div></button>`}).join('')}</div>`;
}
function pgTel(){
  const tile=k=>{const b=BILLS[k];return`<div class="opt lg">${logo(k)}<div><b>${t('n_'+k)}</b><span class="s">${t('mobile')}</span></div><div class="duo"><button class="press p" data-act="transfer" data-op="${k}">${t('credit')}</button><button class="press" data-act="bill" data-op="${k}">${b.paid?'✓ ':''}${t('bill')}</button></div></div>`};
  return `<div class="hdr"><h2>${t('telecom')}</h2></div><p class="sub" style="margin:-6px 2px 14px;font-size:14px">${t('tel_l')}</p>
<div class="opg">${MOBILE.map(tile).join('')}<div class="opt lg wide">${logo('awasr')}<div><b>${t('n_awasr')}</b><span class="s">${t('fibre')}</span></div><div class="duo" style="grid-template-columns:1fr"><button class="press p" data-act="bill" data-op="awasr">${t('pay_bill')}</button></div></div></div>`;
}
function pgHist(){
  const month=dayKey(Date.now()).slice(0,7);
  const spent=TX.filter(x=>x.type==='gen'&&x.omr&&dayKey(x.ts).startsWith(month)).reduce((s,x)=>s+x.omr,0n);
  const cnt=TX.filter(x=>dayKey(x.ts).startsWith(month)).length;
  return `<div class="hdr"><h2>${t('hist')}</h2></div>
<div class="sumcard"><div class="lg"><span class="sub">${t('spent',{m:fMonth(Date.now())})}</span><b>${N(OMR(spent))}</b></div><div class="lg"><span class="sub">${t('ops')}</span><b>${N(cnt)}</b></div></div>
<label class="search lg">${ic('search')}<input id="hq" type="search" value="${ST.q.replace(/"/g,'&quot;')}" placeholder="${t('search')}" autocomplete="off"></label>
<div class="chips">${['all','credit','bill','crypto'].map(f=>`<button class="${ST.filter===f?'on':''}" data-act="filter" data-f="${f}">${t('f_'+f)}</button>`).join('')}</div>
<div id="hl">${histList()}</div>`;
}
function histList(){
  const q=ST.q.trim().toLowerCase().replace(/\s/g,'');
  const L2=TX.filter(x=>ST.filter==='all'||x.cat===ST.filter)
    .filter(x=>!q||(txTitle(x)+(x.num||'')+x.ref+(x.sub||'')+(x.c||'')).toLowerCase().replace(/[\s‑-]/g,'').includes(q.replace(/[‑-]/g,'')));
  if(!L2.length)return`<div class="empty"><img src="${A}mascot/mascot-head.webp" alt=""><b>${t('noresult')}</b><small>${t('e_hint')}</small></div>`;
  const g={};L2.forEach(x=>{(g[dayKey(x.ts)]=g[dayKey(x.ts)]||[]).push(x)});
  const tk=dayKey(Date.now()),yk=dayKey(Date.now()-DAY);
  return Object.entries(g).map(([k,a])=>`<p class="day">${k===tk?t('today'):k===yk?t('yest'):fDay(a[0].ts)}</p><div class="list lg">${a.map(itemHTML).join('')}</div>`).join('');
}
function pgMe(){
  const pref=ST.themePref;
  return `<div class="hdr"><h2>${t('profile')}</h2></div>
<div class="lg" style="display:flex;align-items:center;gap:12px;padding:14px;border-radius:22px;margin-bottom:16px"><span class="avatar" style="width:54px;height:54px;font-size:18px">${REAL.initials}</span><div style="flex:1;min-width:0"><b style="display:block;font-size:16px">${REAL.name}</b><span class="sub">${N(REAL.email)}</span></div>${REAL.verified?`<span class="st">✓ ${t('verified')}</span>`:''}</div>
<div class="amvo lg"><img src="${A}mascot/mascot-head.webp" alt="Amvo"><div><b>${t('m_hey')}</b><span class="sub">${t('m_hey_s')}</span></div><span class="patch"></span></div>
<span class="lbl">${t('appearance')}</span>
<div class="mseg">${[['light','sun'],['dark','moon'],['auto','']].map(([k,i])=>`<button data-theme-set="${k}" aria-pressed="${pref===k}">${i?ic(i):''}${t(k)}</button>`).join('')}</div>
<span class="lbl">${t('language')}</span>
<div class="mseg">${[['ar','العربية'],['fr','Français'],['en','English']].map(([k,n])=>`<button data-lang="${k}" aria-pressed="${L===k}">${n}</button>`).join('')}</div>
<div class="set lg"><button class="r" data-act="sw" data-k="faceid"><span class="ic">${ic('face')}</span><span class="x">${t('faceid')}<span>${t('faceid_s')}</span></span><span class="sw ${ST.faceid?'on':''}"></span></button>
<button class="r" data-act="sw" data-k="notif"><span class="ic">${ic('bell')}</span><span class="x">${t('notif')}<span>${t('notif_s')}</span></span><span class="sw ${ST.notif?'on':''}"></span></button>
<button class="r" data-act="settings"><span class="ic">${ic('shield')}</span><span class="x">${t('limits')}<span>${t('set_s')}</span></span>${ic('chev','flip')}</button>
<button class="r" data-act="inst"><span class="ic">${ic('phone')}</span><span class="x">${t('inst')}<span>${t('inst_s')}</span></span>${ic('chev','flip')}</button>
<button class="r" data-act="intro"><span class="ic">${ic('bolt')}</span><span class="x">${t('replay')}<span>${t('replay_s')}</span></span>${ic('chev','flip')}</button>
<div class="r"><span class="ic">${ic('globe')}</span><span class="x">${t('about')}<span>${N('v'+REAL.version+' · Amvora')}</span></span></div>
<button class="r" data-act="logout"><span class="ic" style="color:var(--down)">${ic('back')}</span><span class="x" style="color:var(--down)">${t('logout')}</span></button></div>`;
}
const PG=[pgHome,pgWallet,pgTel,pgHist,pgMe];
function renderPages(){
  pages.forEach((p,i)=>{const s=p.scrollTop;p.innerHTML=PG[i]();p.scrollTop=s});
  TX.forEach(x=>x.fresh=false);
  tabbar.innerHTML='<span class="ind" id="ind"></span>'+[['home','t_home'],['wallet','t_wallet'],['phone','t_tel'],['clock','t_hist'],['user','t_me']].map(([i,k],n)=>`<button data-act="tab" data-n="${n}" class="${n===ST.tab?'on':''}">${ic(i)}<span>${t(k)}</span></button>`).join('');
  placeInd();
}
function renderHistOnly(){const el=$('#hl');if(el)el.innerHTML=histList()}
/* 20.9.9 — mise à jour EN PLACE (prix en direct, retour dans l'application) : avant, chaque rafraîchissement réécrivait les cinq
   pages (innerHTML) toutes les 4 s ; chaque élément était recréé et ses animations repartaient de zéro (la mascotte sautait,
   les reflets et les dégradés recommençaient) — « l'écran bouge bizarrement ». Ici le nouveau rendu est comparé à l'ancien :
   seuls les textes et attributs qui ont changé sont écrits, les éléments restent, leurs animations aussi. Les écouteurs des pages
   sont délégués (document), rien n'est perdu. Le changement de langue ou de thème garde le rendu complet (renderPages).
   Les lignes portent leur identité (data-id = opération, data-c = actif) : quand les prix changent l'ordre des actifs, chaque
   ligne est DÉPLACÉE avec son contenu, au lieu d'être réécrite dans la ligne voisine (sa courbe se redessinait). */
function morphKids(a,b){
  const K=n=>n.nodeType===1?(n.getAttribute('data-id')||n.getAttribute('data-c')||''):'';
  const pool=new Map();
  for(const c of a.childNodes){const k=K(c);if(k&&!pool.has(c.nodeName+'|'+k))pool.set(c.nodeName+'|'+k,c)}
  let cur=a.firstChild;
  for(const y of [...b.childNodes]){
    const k=K(y);let x=null;
    if(k){x=pool.get(y.nodeName+'|'+k)||null;if(x)pool.delete(y.nodeName+'|'+k)}
    else if(cur&&!K(cur))x=cur;
    if(!x){a.insertBefore(y,cur);continue}
    if(x===cur)cur=cur.nextSibling;else a.insertBefore(x,cur);
    if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName||x.namespaceURI!==y.namespaceURI){a.replaceChild(y,x);continue}
    if(x.nodeType!==1){if(x.nodeValue!==y.nodeValue)x.nodeValue=y.nodeValue;continue}
    if(x.isEqualNode(y))continue;
    const ya=[...y.attributes];
    if(ya.some(at=>at.namespaceURI&&x.getAttributeNS(at.namespaceURI,at.localName)!==at.value)){a.replaceChild(y,x);continue}
    [...x.attributes].forEach(at=>{if(!at.namespaceURI&&!y.hasAttribute(at.name))x.removeAttribute(at.name)});
    ya.forEach(at=>{if(!at.namespaceURI&&x.getAttribute(at.name)!==at.value)x.setAttribute(at.name,at.value)});
    morphKids(x,y);
  }
  while(cur){const n=cur.nextSibling;a.removeChild(cur);cur=n}
}
function patchPages(){
  pages.forEach((p,i)=>{const s=p.scrollTop,tmp=document.createElement('div');tmp.innerHTML=PG[i]();morphKids(p,tmp);if(p.scrollTop!==s)p.scrollTop=s});
  TX.forEach(x=>x.fresh=false);
}

/* ---------- pager + indicateur liquide ---------- */
const isRTL=()=>document.documentElement.dir==='rtl';
const pw=()=>pager.clientWidth;
function prog(){return Math.abs(pager.scrollLeft)/pw()}
function placeInd(){
  const el=$('#ind');if(!el)return;
  const W=tabbar.clientWidth-12,w=W/5,p=Math.max(0,Math.min(4,prog()));
  const fr=p-Math.floor(p),st=Math.sin(fr*Math.PI)*w*.55;
  const pos=isRTL()?(4-p):p;
  el.style.width=(w+st)+'px';el.style.transform=`translateX(${6+pos*w-st/2}px)`;
  const n=Math.round(p);if(n!==ST.tab){ST.tab=n;$$('button',tabbar).forEach((b,i)=>b.classList.toggle('on',i===n));vib(6)}
}
pager.addEventListener('scroll',()=>{requestAnimationFrame(placeInd);const c=$('#gxm');if(c)c._ox=(isRTL()?1:-1)*Math.abs(pager.scrollLeft)/pw()*16},{passive:true});
function goTab(n,smooth=true){pager.scrollTo({left:(isRTL()?-1:1)*n*pw(),behavior:smooth?'smooth':'auto'})}
/* glisser à la souris (le tactile utilise le défilement natif) */
(function mouseDrag(){let d=null,moved=false;
  pager.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('input,.hscroll,.chips'))return;d={x:e.clientX,y:e.clientY,s:pager.scrollLeft,t:performance.now()};moved=false});
  window.addEventListener('pointermove',e=>{if(!d)return;const dx=e.clientX-d.x;if(!moved&&Math.abs(dx)>6&&Math.abs(dx)>Math.abs(e.clientY-d.y)){moved=true;pager.classList.add('drag')}if(moved)pager.scrollLeft=d.s-dx});
  window.addEventListener('pointerup',e=>{if(!d)return;if(moved){const dx=e.clientX-d.x,v=dx/(performance.now()-d.t);let n=Math.round(prog());const dir=isRTL()?-1:1;if(Math.abs(v)>.35){n=ST.tab+(dx*dir<0?1:-1)}n=Math.max(0,Math.min(4,n));pager.classList.remove('drag');goTab(n);const k=ev=>{ev.stopPropagation();ev.preventDefault()};window.addEventListener('click',k,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',k,{capture:true}),50)}d=null});
})();
window.addEventListener('resize',()=>{goTab(ST.tab,false);placeInd()});

/* =====================================================
   7. PILE DE PAGES (push / pop + glisser pour revenir)
   ===================================================== */
const STACK=[];
function push(sh){
  const el=document.createElement('div');el.className='sheet';el.innerHTML='<canvas class="gx" aria-hidden="true"></canvas><div class="sc"></div>';
  sh.el=el;sh.sc=el.lastChild;stackEl.appendChild(el);gxAdd(el.firstChild);sh.draw();if(sh.intro)sh.intro(sh);
  const prev=STACK[STACK.length-1];STACK.push(sh);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{el.classList.add('open');(prev?prev.el:appEl).classList.add('under')}));
  bindBackSwipe(sh);
}
function pop(){
  const sh=STACK.pop();if(!sh)return;sh.el.style.transform='';sh.el.classList.remove('open','drag');
  const prev=STACK[STACK.length-1];(prev?prev.el:appEl).classList.remove('under');(prev?prev.el:appEl).style.transform='';
  sh.onClose&&sh.onClose();setTimeout(()=>sh.el.remove(),600);
}
function popAll(){while(STACK.length>1){const s=STACK.shift();s.onClose&&s.onClose();s.el.remove()}if(STACK.length){appEl.classList.add('under');pop()}}
const top=()=>STACK[STACK.length-1];
function bindBackSwipe(sh){const el=sh.el;let d=null,on=false;
  el.addEventListener('pointerdown',e=>{if(e.target.closest('.kp,.slide,input,.hscroll,.coinsel,.opsel'))return;d={x:e.clientX,y:e.clientY,t:performance.now()};on=false});
  el.addEventListener('pointermove',e=>{if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y,b=isRTL()?-dx:dx;
    if(!on){if(b>12&&Math.abs(dx)>Math.abs(dy)*1.4){on=true;el.classList.add('drag');try{el.setPointerCapture(e.pointerId)}catch(_){}}else if(Math.abs(dy)>12){d=null;return}}
    if(on){const x=Math.max(0,b);el.style.transform=`translateX(${isRTL()?-x:x}px)`;}});
  const end=e=>{if(!d)return;if(on){const dx=e.clientX-d.x,b=isRTL()?-dx:dx,v=b/(performance.now()-d.t);el.classList.remove('drag');if(b>el.clientWidth*.33||v>.5){if(sh.kind==='rcpt'&&sh.mode==='new')popAll();else pop()}else el.style.transform='';const k=ev=>{ev.stopPropagation()};el.addEventListener('click',k,{capture:true,once:true});setTimeout(()=>el.removeEventListener('click',k,{capture:true}),60)}d=null;on=false};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
}

/* ---------- clavier numérique ---------- */
const keypad=()=>`<div class="kp">${['1','2','3','4','5','6','7','8','9','.','0','del'].map(k=>`<button class="lg" data-k="${k}" aria-label="${k}">${k==='del'?ic('del'):k==='.'?'<b style="font-size:28px">.</b>':k}</button>`).join('')}</div>`;
function typeKey(s,k,maxDp,maxInt=6){
  if(k==='del')return s.slice(0,-1);
  if(k==='.'){if(maxDp===0||s.includes('.'))return null;return(s||'0')+'.'}
  const [i,f]=s.split('.');
  if(f!==undefined){if(f.length>=maxDp)return null;return s+k}
  if(i==='0')return k==='0'?null:k;
  if((i||'').length>=maxInt)return null;
  return s+k;
}
function bigDigits(s,cur,lastNew){if(!s)return`<span class="ph">0</span><span class="cur">${cur}</span>`;const ch=[...s];return ch.map((c,i)=>`<span class="${i===ch.length-1&&lastNew?'d':''}">${c}</span>`).join('')+`<span class="cur">${cur}</span>`}
function shake(el,msg){if(!el)return;el.classList.remove('shake');void el.offsetWidth;el.classList.add('shake');vib([20,40,20]);if(msg)toast(msg,'warn')}
function ripple(btn,e){const r=btn.getBoundingClientRect(),s=document.createElement('i');s.className='rip';const z=Math.max(r.width,r.height);s.style.cssText=`width:${z}px;height:${z}px;left:${(e?e.clientX-r.left:r.width/2)-z/2}px;top:${(e?e.clientY-r.top:r.height/2)-z/2}px`;btn.appendChild(s);setTimeout(()=>s.remove(),520)}

/* ---------- transfert : étape 1 ---------- */
function sheetTo(op){const sh={kind:'to',st:{op:op||'ooredoo',num:''}};
  sh.valid=()=>/^[79]\d{7}$/.test(sh.st.num);
  sh.draw=()=>{const s=sh.st;sh.sc.innerHTML=`${back(t('tr_t'))}
<span class="lbl">${t('operator')}</span>
<div class="opsel">${MOBILE.map(k=>`<button class="${k===s.op?'on':''} ${k==='orange'?'orange':''}" data-act="opsel" data-op="${k}"><img src="${OPS[k]}" alt="${t('n_'+k)}"></button>`).join('')}</div>
<span class="lbl" style="margin-top:18px">${t('number')}</span>
<label class="fld lg ${s.num?'has':''} ${sh.valid()?'valid':''}" id="fnum">${ic('phone')}<label>${t('number')}</label><span class="num" style="font-weight:600;padding-top:16px;color:var(--muted)">+968</span><input id="num" inputmode="numeric" autocomplete="tel" maxlength="9" value="${fmtNum(s.num)}" aria-label="${t('number')}"><span class="ok">${ic('check')}</span></label>
<p class="hint" id="hint"></p>
<span class="lbl" style="margin-top:6px">${t('recents')}</span>
<div class="recent">${CONTACTS.map((c,i)=>`<button class="press" data-act="contact" data-i="${i}"><span class="avatar" style="background:linear-gradient(150deg,${c.c},var(--blue))">${c.n[LI[L]].slice(0,1)}</span>${c.n[LI[L]]}</button>`).join('')}</div>
<div class="grow"></div>
<button class="btn btn-p press" data-act="to-next" id="go" ${sh.valid()?'':'disabled'}>${t('next')} ${ic('arrow','flip')}</button>`;
    const inp=$('#num',sh.sc);
    inp.addEventListener('input',()=>{const v=inp.value.replace(/\D/g,'').slice(0,8);s.num=v;inp.value=fmtNum(v);sh.upd()});
    inp.addEventListener('blur',()=>{if(s.num&&!sh.valid()){$('#fnum',sh.sc).classList.add('err');$('#hint',sh.sc).textContent=t('bad_num')}});
  };
  sh.upd=()=>{const f=$('#fnum',sh.sc);f.classList.toggle('has',!!sh.st.num);f.classList.toggle('valid',sh.valid());if(sh.valid()){f.classList.remove('err');$('#hint',sh.sc).textContent='';vib(8)}$('#go',sh.sc).disabled=!sh.valid()};
  return sh;}
const fmtNum=v=>v.length>4?v.slice(0,4)+' '+v.slice(4):v;

/* ---------- transfert : étape 2 (montant + clavier) ---------- */
const MAX_TR=dec('50.000',3);
function sheetAmt(o){const sh={kind:'amt',st:Object.assign({a:'',src:'usdt'},o),last:false};
  sh.val=()=>dec(sh.st.a||'0',3);
  sh.need=()=>omrToUsdCeil(sh.val());
  sh.draw=()=>{const s=sh.st,c=CONTACTS.find(x=>x.num===fmtNum(s.num));sh.sc.innerHTML=`${back(t('tr_t'))}
<div class="lg" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:20px">${logo(s.op,'sq')}<div style="flex:1;min-width:0"><b style="display:block;font-size:15px">${c?c.n[LI[L]]:t('n_'+s.op)}</b><span class="sub num">+968 ${fmtNum(s.num)}</span></div><button class="sub" data-act="back" style="color:var(--accent);font-weight:600">${t('change')}</button></div>
<div class="amtbox" id="ab"></div>
<div class="quick">${['1','2','5','10'].map(v=>`<button class="press" data-act="quick" data-v="${v}">${N(v)}</button>`).join('')}</div>
<div class="srcsel"><button class="lg ${s.src==='usdt'?'on':''}" data-act="src" data-s="usdt">${coin('USDT','sm')}<span><b>${t('from_usdt')}</b><span class="sub num">${fmt(H.USDT,6,2)}</span></span></button><button class="lg ${s.src==='apple'?'on':''}" data-act="src" data-s="apple"><span class="logo" style="height:26px;padding:3px 6px;border-radius:8px"><img src="${PAYL.apple}" alt="Apple Pay"></span><span><b>Apple Pay</b><span class="sub">Apple Pay</span></span></button></div>
${keypad()}
<button class="btn btn-p press" data-act="amt-review" id="go" style="margin-top:12px"></button>`;sh.upd()};
  sh.upd=()=>{const s=sh.st,v=sh.val();$('#ab',sh.sc).innerHTML=`<div class="big">${bigDigits(s.a,'OMR',sh.last)}</div><div class="eq">${v>0n?(s.src==='usdt'?`${t('debit')} ${N('≈ '+fmt(sh.need(),6,6)+' USDT')}`:`${t('fee')}: ${t('free')}`):`${t('fee')}: ${t('free')}`}</div>`;
    const g=$('#go',sh.sc);g.disabled=v<=0n;g.innerHTML=`${t('review')}${v>0n?' · '+N(OMR(v)):''}`};
  sh.check=(a)=>{const v=dec(a||'0',3);if(v>MAX_TR)return t('e_max',{v:'50.000'});if(sh.st.src==='usdt'&&omrToUsdCeil(v)>H.USDT)return t('e_bal');return''};
  sh.onKey=(k)=>{const n=typeKey(sh.st.a,k,3,2);if(n===null){shake($('#ab',sh.sc));return}const e=sh.check(n);if(e){shake($('#ab',sh.sc),e);return}sh.st.a=n;sh.last=k!=='del';sh.upd()};
  return sh;}

/* ---------- facture ---------- */
function sheetBill(op){const sh={kind:'bill',op,intro:billIntro};const B0=BILLS[op];sh.iv=setInterval(()=>{const c=sh.sc&&$('#bcd',sh.sc);if(c)c.textContent=cdTxt(B0.due)},1000);sh.onClose=()=>clearInterval(sh.iv);
  sh.draw=()=>{const b=BILLS[op],d=daysLeft(b.due),avg=b.h.reduce((s,x)=>s+dec(x,3),0n)/6n,mx=b.h.reduce((m,x)=>{const v=dec(x,3);return v>m?v:m},0n);
    const months=[...Array(6)].map((_,i)=>new Intl.DateTimeFormat(LOC(),{month:'short',timeZone:TZ}).format(new Date(Date.UTC(2026,5+i,15))));
    const use=b.fiber?`<div class="lg">${ring(1,'#E5141B')}<b class="num">1.2 TB</b><span>${t('data')} · ${t('unl')}</span></div><div class="lg">${ring(.92,'#FF8A80')}<b class="num">500 Mbps</b><span>${t('speed')}</span></div><div class="lg">${ring(.999,'#FF8A80')}<b class="num">99.9%</b><span>${t('uptime')}</span></div>`
      :b.u.map((u,i)=>`<div class="lg">${ring(u[0]/u[1],['#E5141B','#FF8A80','#FF2D55'][i])}<b class="num">${u[0]}/${u[1]}${u[2]?' '+u[2]:''}</b><span>${t(['data','mins','sms'][i])}</span></div>`).join('');
    const sp=billSplit(b),invNo='FAC‑'+op.slice(0,2).toUpperCase()+'‑'+dayKey(b.due).slice(2,7).replace('-','')+'‑'+b.num.replace(/\D/g,'').slice(-4);sh.el.style.setProperty('--tc',OPC[op]);
    const PAID=L==='ar'?'مدفوعة':L==='fr'?'PAYÉE':'PAID';
    const rows=[[t('period'),`${fDay(b.due-30*DAY)} – ${fDay(b.due-DAY)}`],[t('l_plan')+' · '+b.plan,N(OMR(sp.plan))],[t('l_opt'),N(OMR(sp.opt))],[t('l_sub'),N(OMR(sp.base))],[t('l_vat'),N(OMR(sp.vat))]];
    sh.sc.innerHTML=`${back(t('bill_t',{o:t('n_'+op)}))}
<div class="billc2 rv2" style="--i:0"><span class="glow"></span><div class="bh"><span class="lgw">${logo(op)}</span><span class="chg">${b.paid?'✓ '+t('paid'):inDays(d)}</span></div>
<b class="pl">${t('n_'+op)} · ${b.plan}</b><span class="sub num">${b.num}</span>
<span class="lb">${b.paid?t('paid_l'):t('due_amt')}</span><div class="am"><span class="num" id="bamt" data-v="${fmt(b.paid?0n:b.amt,3,3)}">${fmt(b.paid?0n:b.amt,3,3)}</span><small>OMR</small></div>
${b.paid?`<span class="stp2">${PAID}</span><span class="pd">✓ ${t('paid_on')}</span>`:`<div class="cd"><span>${t('left')}</span><b class="num" id="bcd">${cdTxt(b.due)}</b></div>`}
<div class="bar2"><i style="width:${b.paid?100:Math.max(6,100-d/30*100)}%"></i></div>
<div class="bf sub"><span>${t('due_on',{d:fDay(b.due)})}</span><span class="num">≈ ${fmt(omrToUsdCeil(b.amt),6,2)} USDT</span></div></div>
<div class="inv lg rv2" style="--i:1"><div class="ih"><b>${t('inv')}</b><span class="num">${invNo}</span></div>${rows.map((r,k)=>`<div class="ir" style="--j:${k}"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}<div class="ir tot"><span>${t('l_tot')}</span><b>${N(OMR(sp.tot))}</b></div></div>
<div class="use rv2" style="--i:2">${use}</div>
<div class="hist lg rv2" style="--i:3"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:14.5px">${t('h6')}</b><span class="sub">${t('avg')} ${N(OMR(avg))}</span></div>
<div class="bars">${b.h.map((x,i)=>{const v=dec(x,3);return`<div><i class="${i===5?'c':''}" style="height:${Number(v*1000n/mx)/1000*66}px;animation-delay:${.15+i*.07}s" title="${x}"></i><span>${months[i]}</span></div>`}).join('')}</div></div>
<div class="grow" style="min-height:14px"></div>
<button class="btn btn-p press rv2" style="--i:4" data-act="bill-pay" ${b.paid?'disabled':''}>${b.paid?'✓ '+t('paid'):t('pay_x',{v:N(OMR(b.amt))})}</button>`};
  return sh;}
function sheetMethod(op){const sh={kind:'method',op,m:'apple'};
  sh.draw=()=>{const b=BILLS[op],need=omrToUsdCeil(b.amt),okU=need<=H.USDT;
    const it=(k,name,sub,dis)=>`<button class="pmi lg ${sh.m===k?'on':''} ${dis?'off':''}" data-act="pm" data-m="${k}" ${dis?'disabled':''}>${plogo(k)}<div><b>${name}</b><span class="s">${sub}</span></div><span class="rad"></span></button>`;
    sh.sc.innerHTML=`${back(t('method'))}
<div class="lg" style="display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:20px;margin-bottom:12px">${logo(op,'sq')}<div style="flex:1"><b style="display:block;font-size:15px">${t('bill_t',{o:t('n_'+op)})}</b><span class="sub num">${b.num}</span></div><b style="font-size:17px">${N(OMR(b.amt))}</b></div>
<div class="pm">${it('apple','Apple Pay','Visa ••4821')}${it('google','Google Pay',t('gp_s'))}${it('visa','Visa '+N('••4821'),t('visa_s'))}${it('mc','Mastercard '+N('••9930'),t('mc_s'))}${it('bm',t('bm'),t('bm_s'))}${it('usdt',t('from_usdt'),N(t('need',{v:fmt(need,6,6)})),!okU)}</div>
<div class="grow" style="min-height:14px"></div>
${sh.m==='apple'?`<button class="btn btn-k press" data-act="method-go">${t('pay_with')} <img src="${PAYL.apple}" alt="Apple Pay"></button>`:`<button class="btn btn-p press" data-act="method-go">${t('pay_x',{v:N(OMR(b.amt))})}</button>`}`};
  return sh;}

/* ---------- retrait ---------- */
function sheetWd(){const sh={kind:'wd',st:{a:'',d:'bm'},last:false};
  sh.val=()=>dec(sh.st.a||'0',3);
  sh.fee=(v=sh.val())=>v<=0n?0n:sh.st.d==='bm'?WD_FEE:md(v,1n,100n,'ceil');
  sh.need=(v=sh.val())=>v<=0n?0n:omrToUsdCeil(v+sh.fee(v));
  sh.draw=()=>{const s=sh.st;sh.sc.innerHTML=`${back(t('wd_t'))}
<div class="srcsel wdsel">${[['bm',t('bm')+' '+N('••2210'),t('wd_bank_s')],['visa','Visa '+N('••4821'),t('wd_card_s')]].map(([k,n,sub])=>`<button class="lg ${s.d===k?'on':''}" data-act="wdd" data-d="${k}">${plogo(k)}<span><b>${n}</b><span class="sub">${sub}</span></span></button>`).join('')}</div>
<div class="amtbox" id="ab"></div>
<div class="quick">${['10','50','100','250'].map(v=>`<button class="press" data-act="quick" data-v="${v}">${N(v)}</button>`).join('')}</div>
${keypad()}
<button class="btn btn-p press" data-act="wd-review" id="go" style="margin-top:12px"></button>`;sh.upd()};
  sh.upd=()=>{const v=sh.val();$('#ab',sh.sc).innerHTML=`<div class="big">${bigDigits(sh.st.a,'OMR',sh.last)}</div><div class="eq">${v>0n?`${t('fee')} ${N(OMR(sh.fee()))} · ${t('debit')} ${N(fmt(sh.need(),6,6)+' USDT')}`:t('avail',{v:N(fmt(H.USDT,6,2)+' USDT')})}</div>`;
    const g=$('#go',sh.sc);g.disabled=v<WD_MIN;g.innerHTML=`${t('review')}${v>0n?' · '+N(OMR(v)):''}`};
  sh.check=a=>{const v=dec(a||'0',3);if(v>WD_MAX)return t('e_max',{v:'500.000'});if(sh.need(v)>H.USDT)return t('e_bal');return''};
  sh.onKey=k=>{const n=typeKey(sh.st.a,k,3,3);if(n===null){shake($('#ab',sh.sc));return}const e=sh.check(n);if(e){shake($('#ab',sh.sc),e);return}sh.st.a=n;sh.last=k!=='del';sh.upd()};
  return sh;}
function startWd(sh){const s=sh.st,v=sh.val();if(v<WD_MIN){shake($('#ab',sh.sc),t('e_min',{v:'1.000'}));return}
  const tx={type:'wd',d:s.d,amt:v,fee:sh.fee(),usdt:sh.need()};
  openBS({title:t('cf_wd'),amount:OMR(v),rows:[[t('r_dest'),plogo(s.d)+(s.d==='bm'?t('bm'):'Visa')],[t('fee'),N(OMR(tx.fee))],[t('debit'),N(fmt(tx.usdt,6,6)+' USDT')]],done:()=>complete(tx,OMR(v))});
}

/* ---------- échange ---------- */
function sheetSwap(c){const sh={kind:'swap',st:{c:c||'BTC',a:'',dir:'buy',left:30},last:false};
  sh.from=()=>sh.st.dir==='buy'?'USDT':sh.st.c;
  sh.dp=()=>sh.st.dir==='buy'?2:COIN[sh.st.c].dp;
  sh.inVal=()=>dec(sh.st.a||'0',COIN[sh.from()].sc);
  sh.q=()=>sh.st.dir==='buy'?quoteBuy(sh.inVal(),sh.st.c):quoteSell(sh.inVal(),sh.st.c);
  sh.draw=()=>{const s=sh.st;sh.sc.innerHTML=`${back(t('sw_t'))}
<div class="swapc lg"><div class="t"><span>${t('you_pay')}</span><span>${t('bal')}: ${N(fmt(H[sh.from()],COIN[sh.from()].sc,sh.dp()))}</span></div><div class="m"><span class="big num" id="sin"></span><span class="token"><img src="${CI(sh.from())}" alt="">${sh.from()}</span></div></div>
<div class="swmid"><button data-act="flip" id="flip" aria-label="flip">${ic('swap')}</button></div>
<div class="swapc lg" style="margin-top:6px"><div class="t"><span>${t('you_get')}</span><span>${t('bal')}: ${N(fmt(H[s.dir==='buy'?s.c:'USDT'],COIN[s.dir==='buy'?s.c:'USDT'].sc,s.dir==='buy'?COIN[s.c].dp:2))}</span></div><div class="m"><span class="big num" id="sout" style="color:var(--accent)"></span><span class="token"><img src="${CI(s.dir==='buy'?s.c:'USDT')}" alt="">${s.dir==='buy'?s.c:'USDT'}</span></div></div>
<div class="coinsel">${['BTC','ETH','XRP','SOL','BNB'].map(k=>`<button class="lg ${k===s.c?'on':''}" data-act="coin" data-c="${k}" aria-label="${COIN[k].n}"><img src="${CI(k)}" alt=""></button>`).join('')}</div>
<div class="timer lg"><svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="none" stroke="var(--line-2)" stroke-width="3"/><circle id="tr" cx="17" cy="17" r="14" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="88 88" transform="rotate(-90 17 17)" style="transition:stroke-dashoffset 1s linear"/><text x="17" y="21" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" id="tl">30</text></svg><span style="flex:1;line-height:1.35"><b style="display:block;font-size:13px">${t('locked')}</b><span class="sub num" id="rate"></span></span></div>
${keypad()}
<button class="btn btn-p press" data-act="swap-review" id="go" style="margin-top:12px">${t('review')}</button>`;sh.upd();sh.timer()};
  sh.upd=()=>{const s=sh.st,q=sh.q();$('#sin',sh.sc).innerHTML=bigDigits(s.a,'',sh.last).replace('<span class="cur"></span>','');
    $('#sout',sh.sc).textContent=sh.inVal()>0n?(s.dir==='buy'?fmt(q.out,8,COIN[s.c].dp):fmt(q.out,6,2)):'0';
    $('#rate',sh.sc).textContent=`1 ${s.c} = ${fmt(COIN[s.c].px,6,2)} USDT · ${t('fee')} 0.5%${sh.inVal()>0n?' = '+fmt(q.fee,6,2)+' USDT':''}`;
    $('#go',sh.sc).disabled=sh.inVal()<=0n||q.out<=0n};
  sh.timer=()=>{clearInterval(sh.iv);sh.st.left=30;const tick=()=>{const r=$('#tr',sh.sc),l=$('#tl',sh.sc);if(!r)return;r.style.strokeDashoffset=String(88-88*sh.st.left/30);l.textContent=sh.st.left;if(sh.st.left<=0){const c=COIN[sh.st.c],j=BigInt(Math.round((Math.random()-.5)*10));c.px=c.px+md(c.px,j,10000n,'half');sh.st.left=30;sh.upd();toast(t('requote'))}else sh.st.left--};tick();sh.iv=setInterval(tick,1000)};
  sh.onClose=()=>clearInterval(sh.iv);
  sh.onKey=(k)=>{const n=typeKey(sh.st.a,k,sh.dp(),sh.st.dir==='buy'?6:4);if(n===null){shake($('#sin',sh.sc).parentNode.parentNode);return}if(dec(n||'0',COIN[sh.from()].sc)>H[sh.from()]){shake($('#sin',sh.sc).parentNode.parentNode,t('e_bal'));return}sh.st.a=n;sh.last=k!=='del';sh.upd()};
  return sh;}

/* ---------- recevoir ---------- */
const ADDR='TQ7rA9mvP3xKAmVoRa9x2026u8sQeZ1bnR';
function sheetRecv(){const sh={kind:'recv'};sh.draw=()=>{sh.sc.innerHTML=`${back(t('recv_t'))}
<div class="lg" style="padding:22px;border-radius:28px;text-align:center;margin-top:10px">${coin('USDT')}<div style="width:220px;height:220px;margin:16px auto;background:#fff;border-radius:22px;padding:14px">${qrSVG('tron:'+ADDR+'?token=USDT')}</div>
<span class="st" style="background:var(--chip);color:var(--accent)">TRON · TRC‑20</span>
<p class="num" style="font-size:13px;word-break:break-all;margin-top:12px;font-weight:600">${ADDR}</p></div>
<p class="sub" style="text-align:center;margin:14px 10px;font-size:13.5px">${t('recv_l')}</p><div class="grow"></div>
<button class="btn btn-p press" data-act="copy" data-v="${ADDR}">${ic('copy')}${t('copy')}</button>`};return sh}

/* ---------- QR ---------- */
function qrSVG(txt,lv){try{const q=qrcode(0,lv||'M');q.addData(txt);q.make();const n=q.getModuleCount();let d='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+=`M${c} ${r}h1v1h-1z`;return`<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}" fill="#0B0B0D"/></svg>`}catch(e){return''}}

/* =====================================================
   8. CONFIRMATION (feuille du bas, glisser, Face ID)
   ===================================================== */
const bs=$('#bs'),bsbg=$('#bsbg');
function openBS(o){
  bs.innerHTML=`<div class="grab"></div>${o.apple?`<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><span class="logo" style="height:30px;box-shadow:none;background:transparent;padding:0"><img src="${PAYL.apple}" alt="Apple Pay" style="${themeTone()==='dark'?'filter:invert(1)':''}"></span><button class="sub" data-act="bs-close">✕</button></div>`:`<h4>${o.title}</h4>`}
<div class="tt">${N(o.amount)}</div><div class="kv lg">${o.rows.map(r=>`<div><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}</div>
<div id="bsact">${o.apple||(!o.forceSlide&&false)?faceHTML():`<div class="slide lg idle" id="sl"><span class="fill"></span><span class="txt">${t('slide')}</span><span class="knob">${ic('arrow')}</span></div>`}</div>`;
  bs.classList.add('open');bsbg.classList.add('open');
  bs._done=o.done;
  if(o.apple){setTimeout(()=>runFace(()=>finishBS()),500)}else bindSlide($('#sl',bs),()=>{if(ST.faceid){$('#bsact',bs).innerHTML=faceHTML();runFace(()=>finishBS())}else finishBS()});
}
function closeBS(){bs.classList.remove('open');bsbg.classList.remove('open')}
function finishBS(){closeBS();const f=bs._done;bs._done=null;setTimeout(()=>f&&f(),250)}
const faceHTML=()=>`<div class="faceid" id="fid"><svg viewBox="0 0 84 84" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"><circle class="scan" cx="42" cy="42" r="38" stroke-width="2.5"/><g class="face"><path d="M22 30v-6a4 4 0 0 1 4-4h6M52 20h6a4 4 0 0 1 4 4v6M62 54v6a4 4 0 0 1-4 4h-6M32 64h-6a4 4 0 0 1-4-4v-6M33 34v3M51 34v3M42 34v10h-3M34 52c4.5 3.5 11.5 3.5 16 0"/></g><path class="chk" d="M28 43l9 9 19-20" stroke="var(--up)" stroke-width="4.5"/></svg><b id="fidt" style="font-size:14px">${t('fid')}</b></div>`;
const FUSER={name:'amvora',display:'Amvora',rp:'Amvora'};
function runFace(cb,ctx){ctx=ctx||bs;vib(10);const t0=performance.now();const A0=window.AmvFace;
  const ok=()=>{const f=$('#fid',ctx);if(!f)return cb();f.classList.remove('fail');f.classList.add('ok');$('#fidt',ctx).textContent=t('fid_ok');vib([10,30,10]);setTimeout(cb,650)};
  if(!A0)return setTimeout(ok,1100);
  A0.auth(FUSER).then(r=>{const f=$('#fid',ctx);if(f&&r.mode==='real')f.classList.add('sys');
    if(r.ok)setTimeout(ok,r.mode==='real'?0:Math.max(0,1100-(performance.now()-t0)));
    else if(f){f.classList.add('fail');vib([30,40,30]);$('#fidt',ctx).innerHTML=`${t('fid_no')} <button class="fidr" data-act="fidretry">${t('fid_retry')}</button>`;ctx._retry=()=>{f.classList.remove('fail');$('#fidt',ctx).textContent=t('fid');runFace(cb,ctx)}}})}
function bindSlide(sl,cb){if(!sl)return;const kn=$('.knob',sl),fl=$('.fill',sl);let d=null;
  const max=()=>sl.clientWidth-kn.offsetWidth-12;
  const set=x=>{kn.style.transform=`translateX(${isRTL()?-x:x}px)`;fl.style.width=(x+64)+'px'};
  kn.addEventListener('pointerdown',e=>{d={x:e.clientX};sl.classList.remove('idle');kn.setPointerCapture(e.pointerId);kn.style.transition='none';fl.style.transition='none'});
  kn.addEventListener('pointermove',e=>{if(!d)return;let x=(e.clientX-d.x)*(isRTL()?-1:1);x=Math.max(0,Math.min(max(),x));set(x);if(x>=max()-2&&!d.hit){d.hit=1;vib(12)}});
  const up=()=>{if(!d)return;const x=Math.abs(parseFloat((kn.style.transform.match(/-?[\d.]+/)||[0])[0]));kn.style.transition='transform .4s var(--pop)';fl.style.transition='width .4s var(--pop)';
    if(x>max()*.86){set(max());kn.innerHTML=ic('check');d=null;setTimeout(cb,280)}else{set(0);sl.classList.add('idle');d=null}};
  kn.addEventListener('pointerup',up);kn.addEventListener('pointercancel',up);
  sl.addEventListener('keydown',e=>{if(e.key==='Enter'){set(max());setTimeout(cb,200)}});
}
bsbg.addEventListener('click',closeBS);

/* traitement + île dynamique */
const proc=$('#proc'),island=$('#island');
function processing(amountText,cb){
  proc.innerHTML=`<div class="orb"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="var(--line-2)" stroke-width="4"/><g class="rot" style="transform-origin:60px 60px"><circle cx="60" cy="60" r="54" fill="none" stroke="url(#gpr)" stroke-width="4" stroke-linecap="round" stroke-dasharray="90 260"/></g><defs><linearGradient id="gpr"><stop offset="0" stop-color="#FF6B6B"/><stop offset="1" stop-color="#E5141B"/></linearGradient></defs></svg><div class="emb" style="position:absolute;inset:24px">${EMB()}</div></div><div><p>${t('proc')}</p><small>${ic('lock')} ${t('proc_s')}</small></div>`;
  proc.classList.add('open');
  $('#il1').innerHTML=`<span style="width:18px;display:block">${mark({tone:'dark'})}</span>Amvora`;$('#il2').innerHTML=`<span class="num">${amountText}</span>`;island.classList.add('live');
  setTimeout(()=>{proc.classList.remove('open');$('#il2').innerHTML=`<span style="color:#E5141B">✓</span> <span class="num">${amountText}</span>`;vib([15,50,25]);cb();setTimeout(()=>island.classList.remove('live'),2600)},1500);
}

/* =====================================================
   9. REÇU
   ===================================================== */
function rcptRows(x){if(x.type==='gen'){const R2=(x.rows||[]).map(r=>[r[0],N(r[1])]);R2.push([t('r_date'),N(fDate(x.ts))],[t('r_ref'),`${N(x.ref)}<button class="cp" data-act="copy" data-v="${x.ref}" aria-label="copy">${ic('copy')}</button>`]);return R2}const R=[],op=x.op?`${logo(x.op)}${t('n_'+x.op)}`:'';
  const pay=m=>m==='usdt'?`${coin('USDT','sm')}${N(fmt(x.usdt,6,6))} USDT`:`${plogo(m)}${mName(m)}`;
  if(x.type==='credit'){const c=CONTACTS.find(k=>k.num===x.num);R.push([t('r_benef'),c?c.n[LI[L]]:'—'],[t('r_num'),N('+968 '+x.num)],[t('r_op'),op],[t('r_amt'),N(OMR(x.amt))],[t('fee'),N('0.000 OMR')],[t('r_paid'),pay(x.m)])}
  else if(x.type==='bill'){R.push([BILLS[x.op].fiber?t('r_acc'):t('r_num'),N(x.num)],[t('r_op'),op],[t('r_period'),t('nov')],[t('r_amt'),N(OMR(x.amt))],[t('fee'),N('0.000 OMR')],[t('r_paid'),pay(x.m)])}
  else if(x.type==='buy'){R.push([t('r_in'),`${coin('USDT','sm')}${N(fmt(x.inAmt,6,2)+' USDT')}`],[t('r_out'),`${coin(x.c,'sm')}${N(fmt(x.out,8,COIN[x.c].dp)+' '+x.c)}`],[t('r_rate'),N('1 '+x.c+' = '+fmt(x.px,6,2)+' USDT')],[t('fee'),N('0.5% · '+fmt(x.fee,6,2)+' USDT')])}
  else if(x.type==='sell'){R.push([t('r_in'),`${coin(x.c,'sm')}${N(fmt(x.inAmt,COIN[x.c].sc,COIN[x.c].dp)+' '+x.c)}`],[t('r_out'),`${coin('USDT','sm')}${N(fmt(x.out,6,2)+' USDT')}`],[t('r_rate'),N('1 '+x.c+' = '+fmt(x.px,6,2)+' USDT')],[t('fee'),N('0.5% · '+fmt(x.fee,6,2)+' USDT')])}
  else if(x.type==='wd'){R.push([t('r_dest'),`${plogo(x.d)}${x.d==='bm'?t('bm')+' '+N('••2210'):'Visa '+N('••4821')}`],[t('r_recv'),N(OMR(x.amt))],[t('fee'),N(OMR(x.fee))],[t('debit'),`${coin('USDT','sm')}${N(fmt(x.usdt,6,6)+' USDT')}`],[t('r_rate'),N('1 USD = 0.3845 OMR')],[t('r_eta'),x.d==='bm'?t('eta_b'):t('eta_c')])}
  else{R.push([t('r_out'),`${coin(x.c,'sm')}${N(fmt(x.qty,6,2)+' '+x.c)}`],[t('r_net'),N(x.net)],[t('r_from'),N('TXk4…9fQ2')])}
  if(x.after)R.push([t('r_after'),N(fmt(x.after.v,COIN[x.after.c].sc,x.after.c==='USDT'?2:COIN[x.after.c].dp)+' '+x.after.c)]);
  R.push([t('r_date'),N(fDate(x.ts))],[t('r_ref'),`${N(x.ref)}<button class="cp" data-act="copy" data-v="${x.ref}" aria-label="copy">${ic('copy')}</button>`]);
  return R;}
function rcptMain(x){
  if(x.type==='gen')return{big:x.big,cur:x.cur,eq:x.eq||''};
  if(x.type==='credit'||x.type==='bill')return{big:fmt(x.amt,3,3),cur:'OMR',eq:x.m==='usdt'?'≈ '+fmt(x.usdt,6,2)+' USDT':'≈ $'+fmt(md(x.amt,RATE_SC*1000n,OMR_PER_USD,'half'),6,2)};
  if(x.type==='buy')return{big:fmt(x.out,8,COIN[x.c].dp),cur:x.c,eq:'≈ $'+fmt(x.inAmt-x.fee,6,2)};
  if(x.type==='sell')return{big:fmt(x.out,6,2),cur:'USDT',eq:'≈ '+OMR(usdToOmr(x.out))};
  if(x.type==='wd')return{big:fmt(x.amt,3,3),cur:'OMR',eq:'− '+fmt(x.usdt,6,6)+' USDT'};
  return{big:fmt(x.qty,6,2),cur:x.c,eq:'≈ '+OMR(usdToOmr(x.qty))};
}
const OPC={ooredoo:'#ED1C24',omantel:'#0090D0',vodafone:'#E60000',orange:'#FF7900',awasr:'#A23C9E'};
const CC={BTC:'#F7931A',ETH:'#627EEA',USDT:'#26A17B',XRP:'#00AAE4',SOL:'#9945FF',BNB:'#F3BA2F'};
const tcol=x=>x.type==='gen'?(x.op?OPC[x.op]:CC[x.c]||'#E5141B'):x.op?OPC[x.op]:x.type==='wd'?'#FF2D55':CC[x.c]||'#E5141B';
function rExtra(x){
  if(x.type==='bill'){const b=BILLS[x.op];const rowsU=b.fiber?[[t('speed'),'500 Mbps',.92],[t('data'),t('unl'),1],[t('uptime'),'99.9%',.999]]:b.u.map((u,i)=>[t(['data','mins','sms'][i]),u[0]+'/'+u[1]+(u[2]?' '+u[2]:''),u[0]/u[1]]);
    return`<div class="xb"><div class="xh"><span>${t('r_plan')}</span><b>${b.plan}</b></div>${rowsU.map((r,i)=>`<div class="xu"><span>${r[0]}</span><span class="tr"><i style="--w:${(r[2]*100).toFixed(1)}%;animation-delay:${1.5+i*.12}s"></i></span><b class="num">${N(r[1])}</b></div>`).join('')}</div>`}
  if(x.type==='buy'||x.type==='sell'){const a=x.type==='buy'?'USDT':x.c,b2=x.type==='buy'?x.c:'USDT';
    return`<div class="xc"><span class="cA">${coin(a)}<b class="num">${N(x.type==='buy'?fmt(x.inAmt,6,2):fmt(x.inAmt,COIN[x.c].sc,COIN[x.c].dp))}</b></span><span class="flow"><i></i><i></i><i></i></span><span class="cB">${coin(b2)}<b class="num">${N(x.type==='buy'?fmt(x.out,8,COIN[x.c].dp):fmt(x.out,6,2))}</b></span></div>`}
  if(x.type==='wd')return`<div class="tl">${['st1','st2','st3'].map((k,i)=>`<div class="s" style="--i:${i}"><i>${ic('check')}</i><span>${t(k)}</span></div>`).join('')}</div>`;
  if(x.type==='credit')return`<div class="xr">${ic('phone')}<span class="tr"><i></i></span><b class="num">+${N(OMR(x.amt))}</b></div>`;
  return'';
}
function sheetRcpt(x,mode){const sh={kind:'rcpt',x,mode};
  sh.draw=()=>{const m=rcptMain(x),rows=rcptRows(x),last=rows.length;sh.el.style.setProperty('--tc',tcol(x));
    const conf=mode==='new'?[...Array(26)].map((_,i)=>{const a=i/26*Math.PI*2+Math.random()*.3,r=110+Math.random()*90;return`<span style="--x:${(Math.cos(a)*r).toFixed(0)}px;--y:${(Math.sin(a)*r).toFixed(0)}px;--r:${(Math.random()*540-270).toFixed(0)}deg;background:${['#E5141B','#FF6B6B','#FF8A80','#FF2D55','#FF8A80','#FDB022','#FF4D6D'][i%7]};animation-delay:${.35+Math.random()*.15}s;${i%3?'':'border-radius:50%;'}"></span>`}).join(''):'';
    sh.sc.innerHTML=`${mode==='view'?back(t('r_view')):'<div style="height:6px"></div>'}
${mode==='new'?'<div class="burst"><i></i><i></i><i></i></div><div class="conf">'+conf+'</div>':''}
${mode==='new'?`<img class="peek" src="${A}mascot/mascot-head.webp" alt="">`:''}
${x.type==='gen'&&x.state!=='ok'?'':'<div class="okb"><svg class="i" viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10"/></svg></div>'}
<p class="ttl">${mode==='new'?t('r_ok'):txTitle(x)}</p>
<p class="amt"><span class="num" id="rcam">${mode==='new'?'0':m.big}</span><small>${m.cur}</small></p>
<p class="eqv num">${m.eq}</p>
<div class="ticket lg">${x.type==='bill'?`<span class="stamp">${t('stamp')}</span>`:''}<span class="wmk">${mark({})}</span>
<div class="th">${txIcon(x)}<div style="flex:1;min-width:0"><b>${txTitle(x)}</b><span class="st ${x.type==='gen'?'s-'+x.state:''}">${x.type==='gen'&&x.state!=='ok'?x.stLabel:'✓ '+(x.type==='gen'?x.stLabel:t('ok'))}</span></div><span style="width:46px;flex:none;color:var(--text);opacity:.9">${mark({tone:themeTone()})}</span></div>
<div class="perf"></div>
<div class="rows">${rows.map((r,i)=>`<div style="animation-delay:${1.05+i*.06}s"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}<div class="tot" style="animation-delay:${1.05+last*.06}s"><span>${t('r_tot')}</span><span class="num">${m.big} ${m.cur}</span></div></div>
${rExtra(x)}
<div class="qr"><span class="q">${qrSVG('AMVORA|'+x.ref+'|'+m.big+' '+m.cur+'|'+new Date(x.ts).toISOString(),'H')}<span class="qe">${EMB()}</span></span><div><b>${t('r_scan')}</b><small class="num">${x.ref}</small><small>amvora.om/r</small></div></div></div>
<div class="acts"><button class="lg press" data-act="share">${ic('share')}${t('r_share')}</button><button class="lg press" data-act="mail">${ic('mail')}${t('r_mail')}</button><button class="lg press" data-act="png">${ic('img')}${t('r_png')}</button><button class="lg press" data-act="again">${ic('swap')}${t('r_again')}</button></div>
${mode==='new'?`<button class="btn btn-p press done" data-act="done">${t('done')}</button>`:''}<div style="height:12px;flex:none"></div>`;
    sh.el.classList.add('rc','rc-'+x.type);requestAnimationFrame(()=>sh.el.classList.add(mode==='new'?'go':'go','view'===mode?'view':'x'));
    if(mode==='new'){setTimeout(()=>countTo($('#rcam',sh.sc),m.big),800)}
  };
  return sh;}
function countTo(el,target){if(!el)return;const dp=(target.split('.')[1]||'').length,clean=target.replace(/,/g,''),T=dec(clean,dp),t0=performance.now(),D0=900;
  (function f(n){const k=Math.min(1,(n-t0)/D0),e=1-Math.pow(1-k,4);const v=k>=1?T:T*BigInt(Math.round(e*10000))/10000n;el.textContent=fmt(v,dp,dp);if(k<1)requestAnimationFrame(f)})(t0)}

/* ---------- e-mail du reçu ---------- */
function sheetMail(x){const sh={kind:'mail',x};
  sh.draw=()=>{const m=rcptMain(x),rows=rcptRows(x).filter(r=>r[0]!==t('r_ref'));sh.el.style.setProperty('--tc',tcol(x));
    sh.sc.innerHTML=`${back(t('m_t'))}
<div class="mhd lg"><div><span>${t('m_from')}</span><b>Amvora</b><small class="num">receipts@amvora.om</small></div><div><span>${t('m_to')}</span><b class="num">adam.toure@mail.om</b></div><div><span>${t('m_sub')}</span><b>${t('m_subj',{t:txTitle(x)})}</b></div></div>
<div class="mail"><div class="mtop"><span class="mk">${mark({tone:'blue'})}</span><span class="wm">AMVORA</span><svg class="wv" viewBox="0 0 400 70" preserveAspectRatio="none"><path class="w1" d="${WAVE}"/><path class="w2" d="${WAVE}"/></svg></div>
<div class="mb"><p class="hi">${t('m_hi')}</p><p class="tx">${t('m_body')}</p>
<div class="mamt"><span class="ok">${ic('check')}</span><div><span class="num">${m.big}</span><small>${m.cur}</small><em class="num">${m.eq}</em></div></div>
<div class="mtab">${rows.map(r=>`<div><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}<div><span>${t('r_ref')}</span><span class="num">${x.ref}</span></div></div>
<span class="mcta">${t('m_cta')}</span>
<p class="mq" lang="ar">العلمُ صيدٌ و<span class="hl2">الكتابةُ قيدُه</span></p>
<p class="mf">${t('m_foot')}<br><span class="num">© 2026 Amvora Technologies · Muscat</span></p></div></div>
<div style="height:12px;flex:none"></div>
<button class="btn btn-p press" data-act="mail-send" id="msend"><span class="pl">${ic('send','flip')}</span><span class="lbl2">${t('m_send')}</span></button><div style="height:8px;flex:none"></div>`};
  return sh;}

/* export PNG du reçu */
async function receiptPNG(x){
  const W=1080,Hh=1720,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d');
  const dark=themeTone()==='dark',fg=dark?'#F4F6FB':'#0B0B0D',mu=dark?'#A9B1C2':'#55555E';
  const bgG=g.createLinearGradient(0,0,W,Hh);bgG.addColorStop(0,dark?'#1A0507':'#FFE8E8');bgG.addColorStop(1,dark?'#050506':'#F4F7FD');g.fillStyle=bgG;g.fillRect(0,0,W,Hh);
  const blob=(x0,y0,r,col)=>{const rg=g.createRadialGradient(x0,y0,0,x0,y0,r);rg.addColorStop(0,col);rg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=rg;g.fillRect(0,0,W,Hh)};
  blob(900,160,520,'rgba(229,20,27,.35)');blob(120,900,480,'rgba(255,138,128,.25)');blob(800,1500,420,'rgba(255,45,85,.22)');
  const rr=(x0,y0,w,h,r)=>{g.beginPath();g.roundRect(x0,y0,w,h,r)};
  g.fillStyle=dark?'rgba(255,255,255,.07)':'rgba(255,255,255,.82)';rr(70,250,W-140,1330,56);g.fill();g.strokeStyle=dark?'rgba(255,255,255,.18)':'rgba(255,255,255,1)';g.lineWidth=3;g.stroke();
  const img=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});
  const mk=await img('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(mark({tone:themeTone()})));if(mk)g.drawImage(mk,W/2-90,70,180,150);
  g.textAlign='center';g.fillStyle=fg;g.font='700 34px "Readex Pro"';g.direction='ltr';g.fillText('AMVORA',W/2,240);
  g.fillStyle='#E5141B';g.beginPath();g.arc(W/2,370,62,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=12;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(W/2-28,372);g.lineTo(W/2-6,394);g.lineTo(W/2+32,350);g.stroke();
  const rtl=L==='ar';g.direction=rtl?'rtl':'ltr';g.fillStyle=fg;g.font='700 44px "Readex Pro"';g.fillText(txTitle(x),W/2,500);
  const m=rcptMain(x);g.direction='ltr';g.font='700 92px "Readex Pro"';g.fillText(m.big+' '+m.cur,W/2,610);g.fillStyle=mu;g.font='500 32px "Readex Pro"';g.fillText(m.eq,W/2,660);
  g.setLineDash([14,12]);g.strokeStyle=dark?'rgba(255,255,255,.2)':'rgba(10,13,20,.15)';g.lineWidth=3;g.beginPath();g.moveTo(120,710);g.lineTo(W-120,710);g.stroke();g.setLineDash([]);
  const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  let y=780;rcptRows(x).forEach(r=>{g.direction=rtl?'rtl':'ltr';g.textAlign=rtl?'right':'left';g.fillStyle=mu;g.font='400 32px "Readex Pro"';g.fillText(r[0],rtl?W-130:130,y);g.textAlign=rtl?'left':'right';g.fillStyle=fg;g.font='600 32px "Readex Pro"';g.fillText(strip(r[1]),rtl?130:W-130,y);y+=70});
  try{const q=qrcode(0,'M');q.addData('AMVORA|'+x.ref+'|'+m.big+' '+m.cur);q.make();const n=q.getModuleCount(),s=Math.floor(230/n),qx=W/2-n*s/2,qy=y+20;g.fillStyle='#fff';rr(qx-22,qy-22,n*s+44,n*s+44,26);g.fill();g.fillStyle='#0B0B0D';for(let r=0;r<n;r++)for(let cc=0;cc<n;cc++)if(q.isDark(r,cc))g.fillRect(qx+cc*s,qy+r*s,s,s);y=qy+n*s+70}catch(e){}
  g.textAlign='center';g.direction='ltr';g.fillStyle=mu;g.font='500 28px "Readex Pro"';g.fillText(x.ref,W/2,y);g.font='400 24px "Readex Pro"';g.fillText('DEMO · amvora.om',W/2,1660);
  return c;
}

/* =====================================================
   10. FINALISATION DES OPÉRATIONS
   ===================================================== */
function complete(tx,amountText){
  if(tx.type==='credit'||tx.type==='bill'||tx.type==='wd'){soon(tx.type);return}
  processing(amountText,()=>{
    tx.ts=Date.now();
    if(tx.type==='credit'&&tx.m==='usdt')H.USDT-=tx.usdt;
    if(tx.type==='bill'){if(tx.m==='usdt')H.USDT-=tx.usdt;BILLS[tx.op].paid=true}
    if(tx.type==='buy'){H.USDT-=tx.inAmt;H[tx.c]+=tx.out}
    if(tx.type==='sell'){H[tx.c]-=tx.inAmt;H.USDT+=tx.out}
    if(tx.type==='wd')H.USDT-=tx.usdt;
    tx.after=tx.type==='buy'?{c:tx.c,v:H[tx.c]}:(tx.type==='sell'||tx.type==='wd'||tx.m==='usdt')?{c:'USDT',v:H.USDT}:null;
    addTx(tx,true);renderPages();renderDesk();
    push(sheetRcpt(tx,'new'));
  });
}
function startTransfer(sh){const s=sh.st,v=sh.val(),c=CONTACTS.find(x=>x.num===fmtNum(s.num));
  const tx={type:'credit',op:s.op,num:fmtNum(s.num),amt:v,m:s.src,usdt:s.src==='usdt'?sh.need():0n};
  openBS({title:t('cf_tr'),amount:OMR(v),rows:[[t('r_benef'),(c?c.n[LI[L]]+' · ':'')+N(fmtNum(s.num))],[t('r_op'),logo(s.op)],[t('fee'),t('free')],[t('debit'),s.src==='usdt'?N(fmt(tx.usdt,6,6)+' USDT'):'Apple Pay']],apple:s.src==='apple',done:()=>complete(tx,OMR(v))});
}
function startBill(sh){const b=BILLS[sh.op],m=sh.m,tx={type:'bill',op:sh.op,num:b.num,amt:b.amt,m,usdt:m==='usdt'?omrToUsdCeil(b.amt):0n};
  openBS({title:t('cf_bill'),amount:OMR(b.amt),rows:[[t('r_op'),logo(sh.op)],[BILLS[sh.op].fiber?t('r_acc'):t('r_num'),N(b.num)],[t('r_paid'),m==='usdt'?N(fmt(tx.usdt,6,6)+' USDT'):mName(m)]],apple:m==='apple',done:()=>complete(tx,OMR(b.amt))});
}
function startSwap(sh){const s=sh.st,q=sh.q(),inV=sh.inVal(),c=s.c;
  const tx=s.dir==='buy'?{type:'buy',c,inAmt:inV,out:q.out,fee:q.fee,px:COIN[c].px}:{type:'sell',c,inAmt:inV,out:q.out,fee:q.fee,px:COIN[c].px};
  const outTxt=s.dir==='buy'?fmt(q.out,8,COIN[c].dp)+' '+c:fmt(q.out,6,2)+' USDT';
  openBS({title:t('cf_sw'),amount:outTxt,rows:[[t('r_in'),N(fmt(inV,COIN[sh.from()].sc,sh.dp())+' '+sh.from())],[t('r_rate'),N('1 '+c+' = '+fmt(COIN[c].px,6,2))],[t('fee'),N(fmt(q.fee,6,2)+' USDT')]],done:()=>{clearInterval(sh.iv);complete(tx,outTxt)}});
}

/* =====================================================
   11. ÉVÉNEMENTS
   ===================================================== */
let toastT;
function soon(k){popAll();openInfo(t('soon_t'),t(k==='bill'?'soon_bill':k==='wd'?'soon_wd':k==='buddy'?'soon_buddy':'soon_cr'))}
function openInfo(title,body){bs.innerHTML=`<div class="grab"></div><h4>${title}</h4><p class="sub" style="margin:6px 2px 16px;font-size:14.5px;line-height:1.6">${body}</p><button class="btn btn-p press" data-act="bs-close">${t('ok_got')}</button>`;bs.classList.add('open');bsbg.classList.add('open');vib(8)}
function toast(msg,kind){const el=$('#toast');el.innerHTML=(kind==='warn'?'<span style="color:var(--down)">●</span>':'<span style="color:var(--up)">●</span>')+msg;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),1800)}
async function copy(v){try{await navigator.clipboard.writeText(v)}catch(e){const ta=document.createElement('textarea');ta.value=v;document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(_){}ta.remove()}toast(t('copied'));vib(8)}
function sheetCoin(c){const sh={kind:'coinsvc'};
  sh.draw=()=>{const m=COIN[c],up=!m.ch.startsWith('-'),z=m.ch==='0.00'||m.ch==='+0.00';
    const r=(act,icn,lab,desc)=>`<button class="r press" data-act="${act}" data-c="${c}"><span class="ic">${ic(icn)}</span><span class="x">${t(lab)}<span>${t(desc)}</span></span>${ic('chev','flip')}</button>`;
    sh.sc.innerHTML=`${back(m.n)}
<div class="it" style="margin:2px 0 16px">${coin(c)}<div><b>${m.n}</b><span class="s num">${fmt(H[c],m.sc,m.dp)} ${c}</span></div><div class="v"><b class="num">${USD(valUsd(c))}</b><span class="num ${z?'mut':up?'up':'dn'}">${z?'0.00%':(up?'+':'−')+m.ch.replace(/^[-+]/,'')+'%'}</span></div></div>
<div class="set lg">${r('cs-buy','down','cs_buy','cs_buy_d')}${r('cs-sell','up','cs_sell','cs_sell_d')}${r('cs-swap','swap','cs_swap','cs_swap_d')}${r('cs-recv','wallet','cs_recv','cs_recv_d')}</div>`;
  };
  return sh;}
document.addEventListener('click',async e=>{
  const th=e.target.closest('[data-theme-set]');if(th){setTheme(th.dataset.themeSet);return}
  const lg=e.target.closest('[data-lang]');if(lg){setLang(lg.dataset.lang);return}
  const k=e.target.closest('[data-k]');if(k&&top()&&top().onKey){ripple(k,e);vib(5);top().onKey(k.dataset.k);return}
  const b=e.target.closest('[data-act]');if(!b||!screen.contains(b))return;
  const a=b.dataset.act,sh=top();
  switch(a){
    case'tab':if(STACK.length)popAll();goTab(+b.dataset.n);break;
    case'back':pop();break;
    case'transfer':if(REAL.admin){B.go('topup');break}push(sheetTo(b.dataset.op));break;
    case'bill':if(REAL.admin){B.go('admin-bills');break}soon('bill');break;
    case'swap':B.go('exchange');break;
    case'receive':B.go('deposit');break;
    case'withdraw':B.go('withdraw');break;
    case'notif':B.notifications();break;
    case'settings':B.go('settings');break;
    case'logout':B.logout();break;
    case'buddy':{b.classList.remove('jump');void b.offsetWidth;b.classList.add('jump');soon('buddy');break}
    case'wdd':sh.st.d=b.dataset.d;$$('.srcsel button',sh.sc).forEach(x=>x.classList.toggle('on',x===b));if(sh.check(sh.st.a))sh.st.a='';sh.upd();vib(6);break;
    case'wd-review':startWd(sh);break;
    case'mail':if(sh.x.type==='gen'){B.viewTx(sh.x.id);break}push(sheetMail(sh.x));break;
    case'mail-send':{if(b.classList.contains('sent'))break;b.classList.add('sent');vib([10,40,10]);setTimeout(()=>{toast(t('m_sent'));pop()},1100);break}
    case'rcpt':{const x=TX.find(y=>y.id===b.dataset.id);if(x)push(sheetRcpt(x,'view'));break}
    case'hide':ST.hide=!ST.hide;$('#bal',pages[0]).classList.toggle('hide',ST.hide);vib(6);break;
    case'cur':ST.cur=b.dataset.c;pages[0].innerHTML=pgHome();pages[1].innerHTML=pgWallet();break;
    case'addcur':push(sheetCur());break;
    case'cg':ST.cg=b.dataset.g;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));curFilter();vib(6);break;
    case'curtog':curTog(b.dataset.c,b);break;
    case'onb-skip':closeOnb(false);break;
    case'onb-next':{const o=$('#onb');const i=o._cur();if(i>=4)closeOnb(true);else o._go(i+1);break}
    case'coach-next':$('.coach')._next();break;
    case'coach-skip':$('.coach')._skip();break;
    case'intro':showOnb();break;
    case'unlock':unlock();break;
    case'lkcode':$('#lock').classList.add('pin');break;
    case'lkk':lkKey(b.dataset.k);break;
    case'openapp':location.href='index.html?app=1&lang='+L+'&theme='+ST.themePref;break;
    case'inst':push(sheetInst());break;
    case'filter':ST.filter=b.dataset.f;$$('.chips button',pages[3]).forEach(x=>x.classList.toggle('on',x===b));renderHistOnly();break;
    case'fidretry':{const c=b.closest('#bs')||b.closest('#lock');c&&c._retry&&c._retry();break}
    case'sw':if(b.dataset.k==='faceid'&&!ST.faceid&&window.AmvFace){AmvFace.available().then(a=>a&&AmvFace.enroll(FUSER).then(()=>toast(t('fid_on'))).catch(()=>{}))}ST[b.dataset.k]=!ST[b.dataset.k];$('.sw',b).classList.toggle('on',ST[b.dataset.k]);vib(8);break;
    case'opsel':sh.st.op=b.dataset.op;$$('.opsel button',sh.sc).forEach(x=>x.classList.toggle('on',x===b));vib(6);break;
    case'contact':{const c=CONTACTS[+b.dataset.i];sh.st.op=c.op;sh.st.num=c.num.replace(/\s/g,'');sh.draw();vib(8);break}
    case'to-next':if(sh.valid())push(sheetAmt({op:sh.st.op,num:sh.st.num}));break;
    case'quick':{const e2=sh.check(b.dataset.v);if(e2){shake($('#ab',sh.sc),e2);break}sh.st.a=b.dataset.v;sh.last=true;sh.upd();vib(6);break}
    case'src':sh.st.src=b.dataset.s;$$('.srcsel button',sh.sc).forEach(x=>x.classList.toggle('on',x===b));if(sh.check(sh.st.a)){sh.st.a='';}sh.upd();break;
    case'amt-review':startTransfer(sh);break;
    case'bill-pay':push(sheetMethod(sh.op));break;
    case'pm':sh.m=b.dataset.m;sh.draw();vib(6);break;
    case'method-go':startBill(sh);break;
    case'coin':sh.st.c=b.dataset.c;sh.st.a='';sh.draw();vib(6);break;
    case'coinsvc':push(sheetCoin(b.dataset.c));vib(6);break;
    case'buy':B.goAsset('buy',b.dataset.c);break;
    case'sell':B.goAsset('sell',b.dataset.c);break;
    case'cs-buy':popAll();B.goAsset('buy',b.dataset.c);break;
    case'cs-sell':popAll();B.goAsset('sell',b.dataset.c);break;
    case'cs-swap':popAll();B.goAsset('swap',b.dataset.c);break;
    case'cs-recv':popAll();B.go('deposit');break;
    case'flip':sh.st.dir=sh.st.dir==='buy'?'sell':'buy';sh.st.a='';const r=($('#flip',sh.sc).dataset.r|0)+180;sh.draw();const f=$('#flip',sh.sc);f.style.transform=`rotate(${r-180}deg)`;requestAnimationFrame(()=>{f.style.transform=`rotate(${r}deg)`;f.dataset.r=r});vib(8);break;
    case'swap-review':startSwap(sh);break;
    case'bs-close':closeBS();break;
    case'copy':copy(b.dataset.v);break;
    case'done':popAll();goTab(0);break;
    case'share':{const x=sh.x,m=rcptMain(x),txt=`Amvora · ${txTitle(x)}\n${m.big} ${m.cur}\n${t('r_ref')}: ${x.ref}\n${fDate(x.ts)}`;if(navigator.share){try{await navigator.share({title:'Amvora',text:txt})}catch(_){}}else copy(txt);break}
    case'png':{const cv=await receiptPNG(sh.x);const a2=document.createElement('a');a2.download='Amvora-'+sh.x.ref+'.png';a2.href=cv.toDataURL('image/png');document.body.appendChild(a2);a2.click();a2.remove();toast(t('saved'));break}
    case'again':{const x=sh.x;if(x.type==='gen'){popAll();B.go(x.again||'home');break}popAll();setTimeout(()=>{if(x.type==='credit'){const s1=sheetTo(x.op);s1.st.num=x.num.replace(/\s/g,'');push(s1)}else if(x.type==='bill')push(sheetBill(x.op));else if(x.type==='wd')push(sheetWd());else push(sheetSwap(x.c==='USDT'?'BTC':x.c))},380);break}
  }
});
document.addEventListener('input',e=>{if(e.target.id==='hq'){ST.q=e.target.value;renderHistOnly()}});
/* clavier physique */
let hover=false;$('#phone').addEventListener('pointerenter',()=>hover=true);$('#phone').addEventListener('pointerleave',()=>hover=false);
document.addEventListener('keydown',e=>{const sh=top();if(!sh||!sh.onKey||!hover||e.target.tagName==='INPUT')return;let k=null;if(/^[0-9]$/.test(e.key))k=e.key;else if(e.key==='.'||e.key===',')k='.';else if(e.key==='Backspace')k='del';else if(e.key==='Escape'){pop();return}if(k){e.preventDefault();const btn=$(`[data-k="${k}"]`,sh.sc);if(btn){btn.classList.add('hit');setTimeout(()=>btn.classList.remove('hit'),120);ripple(btn)}sh.onKey(k)}});

/* lumière dynamique : pointeur + inclinaison */
let lt=0;
function light(cx,cy){const now=performance.now();if(now-lt<30)return;lt=now;const scope=top()?top().el:pages[ST.tab];
  [...$$('.lg',scope),tabbar].forEach(g=>{const r=g.getBoundingClientRect();if(!r.width)return;g.style.setProperty('--lx',((cx-r.left)/r.width*100).toFixed(1)+'%');g.style.setProperty('--ly',((cy-r.top)/r.height*100).toFixed(1)+'%')})}
screen.addEventListener('pointermove',e=>light(e.clientX,e.clientY));
document.addEventListener('pointermove',e=>{if(e.target.closest&&e.target.closest('#screen'))return;const g=e.target.closest&&e.target.closest('.lg');if(g){const r=g.getBoundingClientRect();g.style.setProperty('--lx',((e.clientX-r.left)/r.width*100).toFixed(1)+'%');g.style.setProperty('--ly',((e.clientY-r.top)/r.height*100).toFixed(1)+'%')}});
window.addEventListener('deviceorientation',e=>{if(e.gamma==null)return;const r=screen.getBoundingClientRect();light(r.left+r.width*(.5+e.gamma/60),r.top+r.height*(.3+(e.beta-40)/120))});
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){let ang=200,lastA=0;(function rot(n){if(n-lastA>50){ang=(ang+.9)%360;document.documentElement.style.setProperty('--ang',ang.toFixed(1));lastA=n}requestAnimationFrame(rot)})(0)}
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(window.chrome&&!isIOS)document.documentElement.classList.add('refract');

/* =====================================================
   12. SITE
   ===================================================== */
function renderSite(){
  if(!document.getElementById('svc')){renderLogos();return}
  $$('[data-i]').forEach(el=>el.innerHTML=t(el.dataset.i));
  const q=(k,src)=>`<blockquote><q lang="ar">${D[k][0]}</q>${L!=='ar'?`<small>${t(k)}</small>`:''}<small>${t(src)}</small></blockquote>`;
  $('#svc').innerHTML=[
    ['send','c1',`<div class="vis">${MOBILE.map(k=>logo(k)).join('')}</div>`,'q_src',''],
    ['bill','c2',`<div class="vis">${logo('omantel')}${logo('awasr')}</div>`,'q_src',''],
    ['wallet','c3',`<div class="vis">${Object.keys(COIN).map(c=>coin(c)).join('')}</div>`,'q_oman',''],
    ['bolt','c4',`<div class="vis">${['apple','google','visa','mc','bm'].map(k=>plogo(k)).join('')}</div>`,'q_src','wide'],
    ['clock','c5',`<div class="vis"><span class="logo" style="width:60px;height:60px;padding:6px">${qrSVG('AMVORA')}</span></div>`,'q_shafii','wide']
  ].map(([i,k,vis,src,w],n)=>`<article class="lg rv d${n%3} ${w}"><span class="ico">${ic(i,'flip')}</span><h3>${t(k+'_t')}</h3><p>${t(k+'_p')}</p>${vis}${q(k+'_q',src)}</article>`).join('');
  $('#secg').innerHTML=[['face','z1'],['cpu','z2'],['shield','z3']].map(([i,k],n)=>`<div class="lg rv d${n}"><span class="ico">${ic(i)}</span><h3>${t(k+'_t')}</h3><p>${t(k+'_p')}</p></div>`).join('');
  const items=[...Object.keys(OPS).map(k=>logo(k)),...['apple','google','visa','mc','bm'].map(k=>plogo(k)),...Object.keys(COIN).map(c=>`<span class="coinb"><img src="${CI(c)}" alt="${COIN[c].n}"></span>`)].join('');
  $('#marq').innerHTML=items+items;
  renderDesk();renderLogos();observe();
}
function renderDesk(){
  const el=$('#desk');if(!el)return;const months=['J','F','M','A','M','J','J','A','S','O','N','D'];
  const y1=[150,132,140,118,124,104,110,92,98,74,66,40],y0=[170,165,160,158,150,146,140,138,130,128,122,118],X=i=>40+i*50;
  const ln=y1.map((y,i)=>(i?'L':'M')+X(i)+' '+y).join(' '),ln2=y0.map((y,i)=>(i?'L':'M')+X(i)+' '+y).join(' ');
  const month=dayKey(Date.now()).slice(0,7);
  const byop={};TX.filter(x=>x.op&&dayKey(x.ts).startsWith(month)).forEach(x=>byop[x.op]=(byop[x.op]||0n)+x.amt);
  Object.keys(BILLS).forEach(k=>{if(!byop[k])byop[k]=0n});
  const ent=Object.entries(byop).sort((a,b)=>b[1]>a[1]?1:-1),mx=ent[0][1]||1n,tele=ent.reduce((s,e)=>s+e[1],0n);
  const paid=Object.values(BILLS).filter(b=>b.paid).length;
  el.innerHTML=`<div class="desk-bar"><i></i><i></i><i></i><span class="url">${ic('lock')}app.amvora.om</span></div>
<div class="desk-in"><aside class="side"><span class="lockup">${mark({})}<span class="wm">AMVORA</span></span>${[['grid','d_over',1],['wallet','t_wallet'],['swap','a_swap'],['phone','t_tel'],['clock','t_hist'],['gear','d_set']].map(([i,k,on])=>`<a href="#web" class="${on?'on':''}">${ic(i)}${t(k)}</a>`).join('')}</aside>
<div class="main"><div class="main-h"><h3>${t('d_hello')}</h3><a class="cta" href="#top">${ic('bill')}${t('pay_bill')}</a></div>
<div class="kpis"><div class="kpi lg"><span>${t('k1')}</span><b class="num">${USD(totalUsd())}</b><em class="up">▲ +2.41%</em></div><div class="kpi lg"><span>${t('k2')}</span><b class="num">${OMR(tele)}</b><em class="mut">${fMonth(Date.now())}</em></div><div class="kpi lg"><span>${t('k3')}</span><b class="num">${paid} / ${Object.keys(BILLS).length}</b><em class="up">✓</em></div><div class="kpi lg"><span>${t('k4')}</span><b class="num">+12.8%</b><em class="up">2026</em></div></div>
<div class="grid2"><div class="panel lg"><h4>${t('vol')}<span class="sub num">2026 · 2025</span></h4><svg class="bigc" viewBox="0 0 620 220" preserveAspectRatio="none" style="direction:ltr">${[40,80,120,160].map(y=>`<line x1="30" x2="610" y1="${y}" y2="${y}"/>`).join('')}<path class="ar" d="${ln} L${X(11)} 190 L40 190Z"/><path class="ln2" d="${ln2}"/><path class="ln" d="${ln}"/><circle cx="${X(11)}" cy="40" r="6" fill="var(--blue)" stroke="#fff" stroke-width="3"/>${months.map((m,i)=>`<text x="${X(i)}" y="212" text-anchor="middle">${m}</text>`).join('')}</svg></div>
<div class="panel lg"><h4>${t('byop')}<span class="sub num">${OMR(tele)}</span></h4><div class="opb">${ent.map(([k,v],i)=>`<div>${logo(k)}<span class="tk"><i style="width:${Number(v*1000n/mx)/10}%;background:${['#E5141B','#FF3B3B','#FF6B6B','#FF8A80','#FF2D55'][i]}"></i></span><b class="num">${fmt(v,3,3)}</b></div>`).join('')}</div></div></div>
<div class="panel lg"><h4>${t('tx')}</h4><div style="overflow-x:auto"><table class="tx"><thead><tr><th>${t('c_op')}</th><th>${t('c_m')}</th><th>${t('c_d')}</th><th>${t('c_a')}</th><th>${t('c_s')}</th></tr></thead><tbody>${TX.slice(0,6).map(x=>{const v=txVal(x);return`<tr><td><span class="who">${txIcon(x)}${txTitle(x)}</span></td><td>${x.m?mName(x.m):x.type==='wd'?mName(x.d):x.net||'USDT'}</td><td>${N(fDate(x.ts))}</td><td><b class="num ${v.c}">${v.v}</b></td><td><span class="st">${t('ok')}</span></td></tr>`}).join('')}</tbody></table></div></div></div></div>`;
}
let io;
function observe(){if(io)io.disconnect();io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('in');$$('[data-count]',en.target).forEach(countStat);io.unobserve(en.target)}}),{threshold:.12});$$('.rv:not(.in)').forEach(el=>io.observe(el))}
function countStat(el){const T=parseFloat(el.dataset.count),dp=+el.dataset.dec||0,suf=el.dataset.suf||'',t0=performance.now();(function f(n){const k=Math.min(1,(n-t0)/1200),e=1-Math.pow(1-k,4);el.textContent=(T*e).toFixed(dp)+suf;if(k<1)requestAnimationFrame(f)})(t0)}

/* thème + langue */
function setTheme(v){if(B&&!setTheme.q)B.setTheme(v);setTimeout(()=>GXT.forEach(c=>gxDraw(c,performance.now())),0);ST.themePref=v;const real=v==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):v;document.documentElement.dataset.theme=real;sync();renderLogos();renderPages();STACK.forEach(s=>s.draw());renderDesk()}
function setLang(l){L=l;if(B&&!setLang.q)B.setLang(l);document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';const tab=ST.tab;renderSite();renderPages();STACK.forEach(s=>{s.draw()});requestAnimationFrame(()=>{goTab(tab,false);placeInd()});sync()}
function sync(){$$('.nav [data-theme-set]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeSet===document.documentElement.dataset.theme)));$$('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===L)));$$('.mseg [data-theme-set]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeSet===ST.themePref)))}

/* init */
const qs=new URLSearchParams(location.search);
if(['ar','fr','en'].includes(qs.get('lang')))L=qs.get('lang');
document.documentElement.lang=L;document.documentElement.dir=L==='ar'?'rtl':'ltr';
const th0=qs.get('theme');if(th0){ST.themePref=th0;document.documentElement.dataset.theme=th0==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):th0}
renderSite();renderPages();sync();
requestAnimationFrame(()=>{goTab(+(qs.get('tab')||0),false);placeInd()});
document.addEventListener('click',e=>{const m=e.target.closest('.hero-msc,.ftmsc,.fmsc');if(!m)return;m.classList.remove('hop');void m.offsetWidth;m.classList.add('hop')});
/* galaxie vivante (canvas) */
var GXT=new Set();
function gxAdd(c){if(!c)return;GXT.add(c);requestAnimationFrame(()=>gxDraw(c,performance.now()))}
const GXR=(()=>{let s=20261203;return()=>{s=(s*16807)%2147483647;return s/2147483647}})();
const GXS=[...Array(190)].map(()=>({x:GXR(),y:GXR(),r:.3+GXR()*1.15,p:GXR()*6.28,s:.5+GXR()*1.8,c:GXR()}));
const GXA=[...Array(620)].map((_,i)=>{const arm=i%2,d=Math.pow(GXR(),.72),sp=(1-d)*.2+.05;return{d,a:arm*Math.PI+d*4.8+(GXR()-.5)*sp*6,o:(GXR()-.5)*sp*1.6,r:.4+GXR()*1.5*(1-d*.5),c:GXR(),p:GXR()*6.28}});
let gxShoot=null,gxNext=2500,gxPX=0,gxPY=0,gxLast=0;
const GRM=matchMedia('(prefers-reduced-motion: reduce)').matches;
function gxDraw(cv,t){const site=cv.id==='gxs',dpr=site?1:Math.min(1.6,devicePixelRatio||1),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);const dark=themeTone()==='dark';
  g.globalAlpha=1;g.globalCompositeOperation='source-over';g.fillStyle=dark?'#050506':'#F5F5F7';g.fillRect(0,0,w,h);
  const cx=(site?(isRTL()?w*.3:w*.7):w*.5)+gxPX*(site?26:12)+(cv._ox||0),cy=(site?h*.42:h*.235)+gxPY*(site?18:10),R=site?Math.max(w,h)*.5:w*.95;
  const neb=(x,y,r,col)=>{const rg=g.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,col);rg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=rg;g.fillRect(0,0,w,h)};
  const k=t*.00006;
  if(dark){neb(cx+Math.cos(k)*R*.25,cy+Math.sin(k*1.3)*R*.1,R*.85,'rgba(229,20,27,.20)');neb(cx-R*.55,cy+R*.75,R*.75,'rgba(130,0,12,.26)');neb(cx+R*.5,cy+R*1.2,R*.55,'rgba(255,255,255,.035)')}
  else{neb(cx+Math.cos(k)*R*.25,cy,R*.85,'rgba(229,20,27,.09)');neb(cx-R*.5,cy+R*.85,R*.6,'rgba(11,11,13,.045)')}
  GXS.forEach(s=>{const a=.2+.8*Math.abs(Math.sin(t*.0011*s.s+s.p));g.globalAlpha=a*(dark?.95:.45);g.fillStyle=dark?(s.c>.86?'#FFB3B3':'#FFFFFF'):(s.c>.72?'#E5141B':'#2E2E34');g.beginPath();g.arc(s.x*w,s.y*h,s.r*(site?1.15:.95),0,6.283);g.fill();
    if(s.c>.965&&dark){g.globalAlpha=a*.5;g.fillRect(s.x*w-4,s.y*h-.3,8,.6);g.fillRect(s.x*w-.3,s.y*h-4,.6,8)}});
  g.save();g.translate(cx,cy);g.rotate(-.42);if(dark)g.globalCompositeOperation='lighter';
  GXA.forEach(p=>{const a=p.a+t*.000028/(p.d+.22),rr=p.d*R*(1+p.o),x=Math.cos(a)*rr,y=Math.sin(a)*rr*.36;
    g.globalAlpha=(1-p.d*.72)*(.5+.5*Math.sin(t*.0021+p.p))*(dark?.85:.5);
    g.fillStyle=dark?(p.d<.16?'#FFFFFF':p.c>.55?'#FF3B3B':p.c>.25?'#FF8A80':'#FFFFFF'):(p.d<.14?'#E5141B':p.c>.5?'#E5141B':p.c>.22?'#1A1A1F':'#FF6B6B');
    g.fillRect(x,y,p.r,p.r)});
  g.restore();g.globalCompositeOperation='source-over';g.globalAlpha=1;
  const cg=g.createRadialGradient(cx,cy,0,cx,cy,R*.26);
  if(dark){cg.addColorStop(0,'rgba(255,236,236,.5)');cg.addColorStop(.22,'rgba(255,59,59,.24)');cg.addColorStop(1,'rgba(229,20,27,0)')}else{cg.addColorStop(0,'rgba(255,255,255,.9)');cg.addColorStop(.3,'rgba(255,107,107,.18)');cg.addColorStop(1,'rgba(229,20,27,0)')}
  g.fillStyle=cg;g.beginPath();g.ellipse(cx,cy,R*.26,R*.14,-.42,0,6.283);g.fill();
  if(gxShoot&&gxShoot.cv===cv){const q=(t-gxShoot.t0)/950;if(q>1)gxShoot=null;else{const x=gxShoot.x+q*gxShoot.dx,y=gxShoot.y+q*gxShoot.dy,tx=x-gxShoot.dx*.28,ty=y-gxShoot.dy*.28,lg=g.createLinearGradient(x,y,tx,ty);
    lg.addColorStop(0,dark?'rgba(255,255,255,.95)':'rgba(229,20,27,.85)');lg.addColorStop(1,'rgba(255,255,255,0)');g.strokeStyle=lg;g.lineWidth=1.7;g.lineCap='round';g.globalAlpha=Math.sin(q*Math.PI);g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty);g.stroke();g.globalAlpha=1}}
}
function gxVisible(cv){if(!cv.isConnected||!cv.clientWidth)return false;const sh=cv.closest('.sheet');if(sh)return sh.classList.contains('open')&&!sh.classList.contains('under');
  if(cv.id==='gxm'){const tp=STACK[STACK.length-1];return!(tp&&tp.el.classList.contains('open')&&!tp.el.classList.contains('drag'))}
  if(cv.id==='gxs')return true;return true}
function gxLoop(t){requestAnimationFrame(gxLoop);if(document.hidden||t-gxLast<(GRM?3000:33))return;gxLast=t;
  if(!gxShoot&&t>gxNext&&!GRM){const arr=[...GXT].filter(c=>c.id!=='gxs'&&gxVisible(c));const cv=arr[arr.length-1]||$('#gxs');if(cv){const w=cv.clientWidth,h=cv.clientHeight,dir=Math.random()>.5?1:-1;gxShoot={cv,t0:t,x:w*(dir>0?.1+Math.random()*.4:.5+Math.random()*.4),y:h*(.04+Math.random()*.25),dx:dir*w*.5,dy:h*.2}}gxNext=t+3200+Math.random()*4800}
  GXT.forEach(cv=>{if(!cv.isConnected){GXT.delete(cv);return}if(gxVisible(cv))gxDraw(cv,t)})}
gxAdd($('#gxm'));gxAdd($('#gxs'));requestAnimationFrame(gxLoop);
document.addEventListener('pointermove',e=>{gxPX=e.clientX/innerWidth-.5;gxPY=e.clientY/innerHeight-.5},{passive:true});
addEventListener('resize',()=>GXT.forEach(c=>gxDraw(c,performance.now())));

/* prix en direct : le solde respire */
setInterval(()=>{if(document.hidden||STACK.length)return;loadReal();
  const a=$('#balamt'),c2=$('#balchg');if(a){const before=a.textContent;a.innerHTML=balHTML();if(a.textContent!==before){const up=a.textContent>before;a.classList.remove('tk-up','tk-dn');void a.offsetWidth;a.classList.add(a.textContent.replace(/[^\d]/g,'')*1>=before.replace(/[^\d]/g,'')*1?'tk-up':'tk-dn')}}
  if(c2){const p=pctTxt();c2.textContent=(p[0]==='+'?'▲ ':'▼ ')+p}if(ST.tab!==1){const s=pages[1].scrollTop,tmp=document.createElement('div');tmp.innerHTML=pgWallet();morphKids(pages[1],tmp);if(pages[1].scrollTop!==s)pages[1].scrollTop=s}},4000);   /* 20.9.9 : en place (morphKids), plus de page recréée toutes les 4 s */
/* accès test */
/* ---------- mode application native (plein écran + verrouillage Face ID) ---------- */
const NATIVE=true;
function lockHTML(){const d=new Date();return`<div class="lock" id="lock"><canvas class="gx" aria-hidden="true"></canvas>
<div class="lk-t"><b class="num">${N(String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'))}</b><span>${new Intl.DateTimeFormat(L==='ar'?'ar-OM':L,{weekday:'long',day:'numeric',month:'long'}).format(d)}</span></div>
<div class="lk-c"><img class="lk-m" src="${A}mascot/mascot-head.webp" alt=""><span class="lk-mk">${mark({tone:'dark',anim:true})}</span><h3>${t('lk_hi')}</h3><p>${t('lk_t')}</p></div>
<div class="lk-b"><button class="lk-f press" data-act="unlock" aria-label="${t('lk_b')}">${faceHTML()}</button><span class="lk-l">${t('lk_b')}</span>
<div class="lk-pin" id="lkpin"><div class="dots">${'<i></i>'.repeat(6)}</div><div class="kp">${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(k=>k===''?'<span></span>':`<button data-act="lkk" data-k="${k}">${N(String(k))}</button>`).join('')}</div></div>
<button class="lk-code" data-act="lkcode">${t('lk_code')}</button></div></div>`}
function showLock(){if($('#lock'))return;screen.insertAdjacentHTML('beforeend',lockHTML());const el=$('#lock');gxAdd($('canvas',el));el._pin='';
  el._retry=()=>{const f=$('#fid',el);f&&f.classList.remove('fail','ok');$('#fidt',el).textContent=t('fid');unlock()};}
function unlock(){const el=$('#lock');if(!el||el._busy)return;el._busy=1;el.classList.add('busy');runFace(()=>{el.classList.add('out');vib([8,20,8]);setTimeout(()=>{el.remove();if(qs.get('intro')==='1')showOnb()},700)},el);setTimeout(()=>{el._busy=0;el.classList.remove('busy')},1500)}
function lkKey(k){const el=$('#lock');if(!el)return;if(k==='⌫')el._pin=el._pin.slice(0,-1);else if(el._pin.length<6)el._pin+=k;vib(5);
  [...document.querySelectorAll('#lkpin .dots i')].forEach((d,i)=>d.classList.toggle('on',i<el._pin.length));
  if(el._pin.length===6){if(el._pin==='650650'){el.classList.add('out');setTimeout(()=>el.remove(),700)}else{const p=$('#lkpin');p.classList.remove('bad');void p.offsetWidth;p.classList.add('bad');vib([30,40,30]);toast(t('lk_bad'),'warn');setTimeout(()=>{el._pin='';[...document.querySelectorAll('#lkpin .dots i')].forEach(d=>d.classList.remove('on'))},450)}}}
document.documentElement.classList.add('native');
window.AMV={refresh(){loadReal();patchPages();STACK.forEach(s=>s.kind==='rcpt'||s.draw())},tick(){loadReal();patchPages()},setTheme(v){setTheme.q=1;setTheme(v);setTheme.q=0},setLang(l){setLang.q=1;setLang(l);setLang.q=0},goTab,popAll};
window.__amv={sheetCur,showOnb,push,sheetWd,sheetMail,BILLS,sheetTo,sheetAmt,sheetBill,sheetMethod,sheetSwap,sheetRcpt,TX,H,goTab,complete,popAll,top};
})();
