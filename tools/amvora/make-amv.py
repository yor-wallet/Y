import sys
src=open('tools/amvora/maquette-app.js',encoding='utf-8').read()
def R(old,new,count=1):
    global src
    n=src.count(old)
    if n!=count: sys.exit(f'PATTERN x{n} (attendu {count}): {old[:90]!r}')
    src=src.replace(old,new)

R("/* Amvora v3 — prototype interactif. Données fictives. */","/* Amvora — application (écrans de la maquette « Amvora Pay », copiés à l'identique) branchée sur les VRAIES données du compte.\n   Généré depuis la maquette par /tmp scripts mkamv.py : seules les sources de données et les actions d'argent réel changent.\n   Les données viennent de la page parente (AMVBridge) ; aucune donnée d'exemple n'est affichée. */")
R("const A='assets/';","const A='../assets/amvora/';\nconst B=(()=>{try{return window.parent!==window&&window.parent.AMVBridge||null}catch(e){return null}})();\nif(!B){try{window.top.location.replace('../')}catch(e){location.replace('../')}}")
R("const CI=s=>A+'crypto/'+s.toLowerCase()+'.svg';","const CI0=['BTC','ETH','USDT','XRP','SOL','BNB'],CIK=['LTC','TRX','USDC'];\nconst CI=s=>CI0.includes(s)?A+'crypto/'+s.toLowerCase()+'.svg':CIK.includes(s)?'../assets/crypto/kit/light/'+s+'.svg':(B&&B.logo?B.logo(s):A+'crypto/usdt.svg');")
# self-test needs the demo prices: off
R("(function selfTest(){const ok=[];","(function selfTest(){return;const ok=[];")
# totals include the person's fiat accounts
R("const totalUsd=()=>Object.keys(COIN).reduce((s,c)=>s+valUsd(c),0n);","let FIATU=0n,REAL={name:'',initials:'',email:'',pct:null,admin:false,version:''};\nconst totalUsd=()=>Object.keys(COIN).reduce((s,c)=>s+valUsd(c),0n)+FIATU;")
# demo history -> real history
R("(function seed(){","(function seedDemo(){return;")
# no example contacts / bills
R("const CONTACTS=[{n:","const CONTACTS0=[{n:")
R("const ST={hide:false,","const CONTACTS=[];\nconst ST={hide:false,")
R("vodafone:{amt:dec('6.200',3),due:startToday+15*DAY,num:'7120 8841',plan:'Flex 6',paid:true,","vodafone:{amt:dec('6.200',3),due:startToday+15*DAY,num:'7120 8841',plan:'Flex 6',")
R("function pgHome(){\n  const due=Object.entries(BILLS).filter(([,b])=>!b.paid).sort((a,b)=>a[1].due-b[1].due);","function pgHome(){\n  const due=[];")
R('<span class="avatar">AT</span>','<span class="avatar">${REAL.initials}</span>')
R('<button class="ib lg press" aria-label="notifications" style="position:relative">${ic(\'bell\')}<i style="position:absolute;top:9px;inset-inline-end:10px;width:8px;height:8px;border-radius:50%;background:var(--down);box-shadow:0 0 0 2px var(--bg)"></i></button>',
  '<button class="ib lg press" data-act="notif" aria-label="notifications" style="position:relative">${ic(\'bell\')}${REAL.unread?\'<i style="position:absolute;top:9px;inset-inline-end:10px;width:8px;height:8px;border-radius:50%;background:var(--down);box-shadow:0 0 0 2px var(--bg)"></i>\':\'\'}</button>')
# real 24 h change
R("function pctTxt(){const tot=Number(totalUsd());if(BASE0===null)BASE0=tot/1.0241;const p=(tot/BASE0-1)*100;return(p>=0?'+':'−')+Math.abs(p).toFixed(2)+'%'}",
  "function pctTxt(){const p=REAL.pct==null?0:REAL.pct;return(p>=0?'+':'−')+Math.abs(p).toFixed(2)+'%'}")
R('<span class="chg" id="balchg">▲ ${N(pctTxt())}</span>','<span class="chg ${REAL.pct!=null&&REAL.pct<0?\'dn\':\'\'}" id="balchg">${REAL.pct!=null&&REAL.pct<0?\'▼\':\'▲\'} ${N(pctTxt())}</span>')
R('<div class="list lg">${TX.slice(0,3).map(itemHTML).join(\'\')}</div>`;','${TX.length?`<div class="list lg">${TX.slice(0,3).map(itemHTML).join(\'\')}</div>`:`<div class="empty"><img src="${A}mascot/mascot-head.webp" alt=""><b>${t(\'noresult\')}</b></div>`}`;')
# list rows: real operations
R("function itemHTML(x){const v=txVal(x);return`<button class=\"it press ${x.fresh?'new':''}\" data-act=\"rcpt\" data-id=\"${x.id}\">${txIcon(x)}<div><b>${txTitle(x)}</b><span class=\"s\">${fTime(x.ts)} · ${x.type==='recv'?x.net:x.type==='buy'||x.type==='sell'||x.type==='wd'?'USDT':mName(x.m)}</span></div><div class=\"v\"><b class=\"num ${v.c}\">${v.v}</b><span class=\"st\">${t('ok')}</span></div></button>`}",
  "function itemHTML(x){const v=txVal(x);return`<button class=\"it press ${x.fresh?'new':''}\" data-act=\"rcpt\" data-id=\"${x.id}\">${txIcon(x)}<div><b>${txTitle(x)}</b><span class=\"s\">${fTime(x.ts)} · ${x.type==='gen'?x.sub:x.type==='recv'?x.net:x.type==='buy'||x.type==='sell'||x.type==='wd'?'USDT':mName(x.m)}</span></div><div class=\"v\"><b class=\"num ${v.c}\">${v.v}</b><span class=\"st ${x.type==='gen'?'s-'+x.state:''}\">${x.type==='gen'?x.stLabel:t('ok')}</span></div></button>`}")
R('<div class="sec-t"><h3>${t(\'assets\')}</h3><span class="sub">${N(\'6\')}</span></div>','<div class="sec-t"><h3>${t(\'assets\')}</h3><span class="sub">${N(String(Object.keys(COIN).length))}</span></div>')
R("const m=COIN[c],up=!m.ch.startsWith('-'),z=m.ch==='0.00';","const m=COIN[c],up=!m.ch.startsWith('-'),z=m.ch==='0.00'||m.ch==='+0.00';")
# history: spent this month from real OMR debits; filters on real categories
R("const spent=TX.filter(x=>(x.type==='credit'||x.type==='bill')&&dayKey(x.ts).startsWith(month)).reduce((s,x)=>s+x.amt,0n);",
  "const spent=TX.filter(x=>x.type==='gen'&&x.omr&&dayKey(x.ts).startsWith(month)).reduce((s,x)=>s+x.omr,0n);")
R("const L2=TX.filter(x=>ST.filter==='all'||(ST.filter==='crypto'?['buy','sell','recv','wd'].includes(x.type):x.type===ST.filter))",
  "const L2=TX.filter(x=>ST.filter==='all'||x.cat===ST.filter)")
R("(txTitle(x)+(x.num||'')+x.ref+(x.op?t('n_'+x.op):'')+(x.c||''))","(txTitle(x)+(x.num||'')+x.ref+(x.sub||'')+(x.c||''))")
# profile: real person, real settings, sign out
R('<span class="avatar" style="width:54px;height:54px;font-size:18px">AT</span><div style="flex:1;min-width:0"><b style="display:block;font-size:16px">Adam M. Touré</b><span class="sub">${N(\'+968 9123 4567\')}</span></div><span class="st">✓ ${t(\'verified\')}</span>',
  '<span class="avatar" style="width:54px;height:54px;font-size:18px">${REAL.initials}</span><div style="flex:1;min-width:0"><b style="display:block;font-size:16px">${REAL.name}</b><span class="sub">${N(REAL.email)}</span></div>${REAL.verified?`<span class="st">✓ ${t(\'verified\')}</span>`:\'\'}')
R('<div class="r"><span class="ic">${ic(\'shield\')}</span><span class="x">${t(\'limits\')}<span>${N(\'500.000 OMR\')}</span></span></div>',
  '<button class="r" data-act="settings"><span class="ic">${ic(\'shield\')}</span><span class="x">${t(\'limits\')}<span>${t(\'set_s\')}</span></span>${ic(\'chev\',\'flip\')}</button>')
R('<div class="r"><span class="ic">${ic(\'globe\')}</span><span class="x">${t(\'about\')}<span>${N(\'v3.0 · Amvora Technologies\')}</span></span></div></div>`;',
  '<div class="r"><span class="ic">${ic(\'globe\')}</span><span class="x">${t(\'about\')}<span>${N(\'v\'+REAL.version+\' · Amvora\')}</span></span></div>\n<button class="r" data-act="logout"><span class="ic" style="color:var(--down)">${ic(\'back\')}</span><span class="x" style="color:var(--down)">${t(\'logout\')}</span></button></div>`;')
# Apple Pay source: no invented card number
R('<span class="sub">Visa ••4821</span></span></button></div>\n${keypad()}','<span class="sub">Apple Pay</span></span></button></div>\n${keypad()}')
# operations
R("function complete(tx,amountText){\n  processing(amountText,()=>{",
  "function complete(tx,amountText){\n  if(tx.type==='credit'||tx.type==='bill'||tx.type==='wd'){soon(tx.type);return}\n  processing(amountText,()=>{")
R("let toastT;","let toastT;\nfunction soon(k){popAll();openInfo(t('soon_t'),t(k==='bill'?'soon_bill':k==='wd'?'soon_wd':k==='buddy'?'soon_buddy':'soon_cr'))}\nfunction openInfo(title,body){bs.innerHTML=`<div class=\"grab\"></div><h4>${title}</h4><p class=\"sub\" style=\"margin:6px 2px 16px;font-size:14.5px;line-height:1.6\">${body}</p><button class=\"btn btn-p press\" data-act=\"bs-close\">${t('ok_got')}</button>`;bs.classList.add('open');bsbg.classList.add('open');vib(8)}")
R("    case'transfer':push(sheetTo(b.dataset.op));break;","    case'transfer':if(REAL.admin){B.go('topup');break}push(sheetTo(b.dataset.op));break;")
R("    case'swap':push(sheetSwap(b.dataset.c));break;\n    case'receive':push(sheetRecv());break;\n    case'withdraw':push(sheetWd());break;",
  "    case'swap':B.go('exchange');break;\n    case'receive':B.go('deposit');break;\n    case'withdraw':B.go('withdraw');break;\n    case'notif':B.notifications();break;\n    case'settings':B.go('settings');break;\n    case'logout':B.logout();break;")
R("    case'buddy':{b.classList.remove('jump');void b.offsetWidth;b.classList.add('jump');try{await navigator.clipboard.writeText('https://amvora.om/i/ADAM26')}catch(_){}toast(t('bd_ok'));vib([8,30,8]);break}",
  "    case'buddy':{b.classList.remove('jump');void b.offsetWidth;b.classList.add('jump');soon('buddy');break}")
R("    case'mail':push(sheetMail(sh.x));break;","    case'mail':if(sh.x.type==='gen'){B.viewTx(sh.x.id);break}push(sheetMail(sh.x));break;")
R("    case'again':{const x=sh.x;popAll();","    case'again':{const x=sh.x;if(x.type==='gen'){popAll();B.go(x.again||'home');break}popAll();")
R("const FUSER={name:'adam.toure',display:'Adam Mohamed Touré',rp:'Amvora'};","const FUSER={name:'amvora',display:'Amvora',rp:'Amvora'};")
# theme / language follow the app
R("function setTheme(v){","function setTheme(v){if(B&&!setTheme.q)B.setTheme(v);")
R("function setLang(l){L=l;","function setLang(l){L=l;if(B&&!setLang.q)B.setLang(l);")
R("function renderSite(){\n","function renderSite(){\n  if(!document.getElementById('svc')){renderLogos();return}\n")
# live data instead of random price moves
R("setInterval(()=>{if(document.hidden||STACK.length)return;['BTC','ETH','SOL','XRP','BNB'].forEach(c=>{const j2=BigInt(Math.round((Math.random()-.48)*60));COIN[c].px=COIN[c].px+md(COIN[c].px,j2,100000n,'half')});",
  "setInterval(()=>{if(document.hidden||STACK.length)return;loadReal();")
# app mode: full screen, the app's own lock protects it
R("const NATIVE=qs.get('app')==='1'||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;","const NATIVE=true;")
R("if(NATIVE){document.documentElement.classList.add('native');const ph=$('#phone');document.body.appendChild(ph);\n  showLock();\n  document.addEventListener('visibilitychange',()=>{if(document.hidden){document.documentElement.classList.add('priv');showLock()}else setTimeout(()=>document.documentElement.classList.remove('priv'),250)});\n}else if(qs.get('intro')!=='0')showOnb();",
  "document.documentElement.classList.add('native');")
R("window.__amv={","window.AMV={refresh(){loadReal();renderPages();STACK.forEach(s=>s.kind==='rcpt'||s.draw())},setTheme(v){setTheme.q=1;setTheme(v);setTheme.q=0},setLang(l){setLang.q=1;setLang(l);setLang.q=0},goTab,popAll};\nwindow.__amv={")
open('/tmp/amv-app.base.js','w',encoding='utf-8').write(src)
print('ok',len(src))
import sys
p='/tmp/amv-app.base.js'
src=open(p,encoding='utf-8').read()
def R(old,new,count=1):
    global src
    n=src.count(old)
    if n!=count: sys.exit(f'PATTERN x{n}: {old[:90]!r}')
    src=src.replace(old,new)
REAL_JS=r'''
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
'''
R("/* =====================================================\n   6. CONSTRUCTION DU TÉLÉPHONE", REAL_JS+"loadReal();\n/* =====================================================\n   6. CONSTRUCTION DU TÉLÉPHONE")
# generic real operation in the shared helpers
R("function txTitle(x){\n","function txTitle(x){\n  if(x.type==='gen')return x.title;\n")
R("function txIcon(x,cls=''){return x.op?","function txIcon(x,cls=''){if(x.type==='gen')return x.op?logo(x.op,'sq '+cls):`<span class=\"coin ${cls}\"><img src=\"${CI(x.c||'USDT')}\" alt=\"${x.c||''}\"></span>`;return x.op?")
R("function txVal(x){\n","function txVal(x){\n  if(x.type==='gen')return{v:(x.dir==='in'?'+':'−')+x.amtTxt,c:x.dir==='in'&&x.state==='ok'?'up':''};\n")
R("function rcptRows(x){const R=[]","function rcptRows(x){if(x.type==='gen'){const R2=(x.rows||[]).map(r=>[r[0],N(r[1])]);R2.push([t('r_date'),N(fDate(x.ts))],[t('r_ref'),`${N(x.ref)}<button class=\"cp\" data-act=\"copy\" data-v=\"${x.ref}\" aria-label=\"copy\">${ic('copy')}</button>`]);return R2}const R=[]")
R("function rcptMain(x){\n","function rcptMain(x){\n  if(x.type==='gen')return{big:x.big,cur:x.cur,eq:x.eq||''};\n")
R("const tcol=x=>x.op?","const tcol=x=>x.type==='gen'?(x.op?OPC[x.op]:CC[x.c]||'#E5141B'):x.op?")
# status pill on a receipt
R('<div style="flex:1;min-width:0"><b>${txTitle(x)}</b><span class="st">✓ ${t(\'ok\')}</span></div>','<div style="flex:1;min-width:0"><b>${txTitle(x)}</b><span class="st ${x.type===\'gen\'?\'s-\'+x.state:\'\'}">${x.type===\'gen\'&&x.state!==\'ok\'?x.stLabel:\'✓ \'+(x.type===\'gen\'?x.stLabel:t(\'ok\'))}</span></div>')
R("<span class=\"wmk\">${mark({})}</span>","<span class=\"wmk\">${mark({})}</span>")
open('amv/amv-app.js','w',encoding='utf-8').write(src)
print('ok')
src=open('amv/amv-app.js',encoding='utf-8').read()
def R2(old,new):
    global src
    if src.count(old)!=1: sys.exit('P2 '+old[:80])
    src=src.replace(old,new)
R2("function txIcon(x,cls=''){if(x.type==='gen')return x.op?logo(x.op,'sq '+cls):`<span class=\"coin ${cls}\"><img src=\"${CI(x.c||'USDT')}\" alt=\"${x.c||''}\"></span>`;",
   "function txIcon(x,cls=''){if(x.type==='gen')return x.op?logo(x.op,'sq '+cls):x.crypto?`<span class=\"coin ${cls}\"><img src=\"${CI(x.c||'USDT')}\" alt=\"${x.c||''}\"></span>`:`<span class=\"coin amv-ini ${cls}\"><span>${String(x.title||'A').trim().charAt(0).toUpperCase()}</span></span>`;")
R2("    case'bill':push(sheetBill(b.dataset.op));break;","    case'bill':if(REAL.admin){B.go('admin-bills');break}soon('bill');break;")
R2('<div class="okb"><svg class="i" viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10"/></svg></div>','${x.type===\'gen\'&&x.state!==\'ok\'?\'\':\'<div class="okb"><svg class="i" viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10"/></svg></div>\'}')
# ---- Achat / Vente crypto depuis la coque (écrans réels crypto-buy / crypto-sell / crypto-swap / crypto-receive) ----
# ligne crypto : un appui ouvre la feuille de services de la pièce (animations/textures de la maquette)
R2('<button class="it w press" data-act="swap" data-c="${c===\'USDT\'?\'BTC\':c}">',
   '<button class="it w press" data-act="coinsvc" data-c="${c}">')
# accueil : actions bien rangées (crypto puis compte), boutons identiques à la maquette
R2('<div class="qa"><button class="press" data-act="transfer"><span class="ic p">${ic(\'send\',\'flip\')}</span>${t(\'a_credit\')}</button><button class="press" data-act="tab" data-n="2"><span class="ic lg">${ic(\'bill\')}</span>${t(\'a_bills\')}</button><button class="press" data-act="swap" data-c="BTC"><span class="ic lg">${ic(\'swap\')}</span>${t(\'a_swap\')}</button><button class="press" data-act="withdraw"><span class="ic lg">${ic(\'up\')}</span>${t(\'a_wd\')}</button></div>',
   '<div class="qa"><button class="press" data-act="buy" data-c="BTC"><span class="ic p">${ic(\'down\')}</span>${t(\'a_buy\')}</button><button class="press" data-act="sell" data-c="BTC"><span class="ic lg">${ic(\'up\')}</span>${t(\'a_sell\')}</button><button class="press" data-act="swap" data-c="BTC"><span class="ic lg">${ic(\'swap\')}</span>${t(\'a_swap\')}</button><button class="press" data-act="receive"><span class="ic lg">${ic(\'wallet\')}</span>${t(\'a_recv\')}</button><button class="press" data-act="transfer"><span class="ic lg">${ic(\'send\',\'flip\')}</span>${t(\'a_credit\')}</button><button class="press" data-act="tab" data-n="2"><span class="ic lg">${ic(\'bill\')}</span>${t(\'a_bills\')}</button><button class="press" data-act="withdraw"><span class="ic lg">${ic(\'bank\')}</span>${t(\'a_wd\')}</button><button class="press" data-act="tab" data-n="3"><span class="ic lg">${ic(\'clock\')}</span>${t(\'a_hist\')}</button></div>')
# portefeuille : Acheter (principal) · Vendre · Échanger (Recevoir reste dans l'en-tête)
R2('<div style="display:flex;gap:8px;margin:14px 0 4px"><button class="btn btn-p press" style="height:48px;font-size:14.5px" data-act="swap" data-c="BTC">${ic(\'swap\')}${t(\'a_swap\')}</button><button class="btn lg press" style="height:48px;font-size:14.5px" data-act="receive">${ic(\'down\')}${t(\'a_recv\')}</button><button class="btn lg press" style="height:48px;font-size:14.5px" data-act="withdraw">${ic(\'up\')}${t(\'a_wd\')}</button></div>',
   '<div style="display:flex;gap:8px;margin:14px 0 4px"><button class="btn btn-p press" style="height:48px;font-size:14.5px" data-act="buy" data-c="BTC">${ic(\'down\')}${t(\'a_buy\')}</button><button class="btn lg press" style="height:48px;font-size:14.5px" data-act="sell" data-c="BTC">${ic(\'up\')}${t(\'a_sell\')}</button><button class="btn lg press" style="height:48px;font-size:14.5px" data-act="swap" data-c="BTC">${ic(\'swap\')}${t(\'a_swap\')}</button></div>')
# nouvelles actions du routeur
R2("    case'coin':sh.st.c=b.dataset.c;sh.st.a='';sh.draw();vib(6);break;",
   "    case'coin':sh.st.c=b.dataset.c;sh.st.a='';sh.draw();vib(6);break;\n    case'coinsvc':push(sheetCoin(b.dataset.c));vib(6);break;\n    case'buy':B.goAsset('buy',b.dataset.c);break;\n    case'sell':B.goAsset('sell',b.dataset.c);break;\n    case'cs-buy':popAll();B.goAsset('buy',b.dataset.c);break;\n    case'cs-sell':popAll();B.goAsset('sell',b.dataset.c);break;\n    case'cs-swap':popAll();B.goAsset('swap',b.dataset.c);break;\n    case'cs-recv':popAll();B.go('deposit');break;")
# feuille de services d'une crypto (texture « Réglages » de la maquette, services décrits)
R2("document.addEventListener('click',async e=>{\n  const th=e.target.closest('[data-theme-set]');",
   "function sheetCoin(c){const sh={kind:'coinsvc'};\n  sh.draw=()=>{const m=COIN[c],up=!m.ch.startsWith('-'),z=m.ch==='0.00'||m.ch==='+0.00';\n    const r=(act,icn,lab,desc)=>`<button class=\"r press\" data-act=\"${act}\" data-c=\"${c}\"><span class=\"ic\">${ic(icn)}</span><span class=\"x\">${t(lab)}<span>${t(desc)}</span></span>${ic('chev','flip')}</button>`;\n    sh.sc.innerHTML=`${back(m.n)}\n<div class=\"it\" style=\"margin:2px 0 16px\">${coin(c)}<div><b>${m.n}</b><span class=\"s num\">${fmt(H[c],m.sc,m.dp)} ${c}</span></div><div class=\"v\"><b class=\"num\">${USD(valUsd(c))}</b><span class=\"num ${z?'mut':up?'up':'dn'}\">${z?'0.00%':(up?'+':'−')+m.ch.replace(/^[-+]/,'')+'%'}</span></div></div>\n<div class=\"set lg\">${r('cs-buy','down','cs_buy','cs_buy_d')}${r('cs-sell','up','cs_sell','cs_sell_d')}${r('cs-swap','swap','cs_swap','cs_swap_d')}${r('cs-recv','wallet','cs_recv','cs_recv_d')}</div>`;\n  };\n  return sh;}\ndocument.addEventListener('click',async e=>{\n  const th=e.target.closest('[data-theme-set]');")
# ---- zéro vert dans les animations : hausse -> corail, succès -> rouge Amvora ----
R2("${ring(.999,'#12B76A')}","${ring(.999,'#FF8A80')}")
R2('<span style="color:#12B76A">✓</span>','<span style="color:#E5141B">✓</span>')
R2("'#FF2D55','#12B76A','#FDB022'","'#FF2D55','#FF8A80','#FDB022'")
R2("g.fillStyle='#12B76A';g.beginPath();g.arc(W/2,370,62,0,7)","g.fillStyle='#E5141B';g.beginPath();g.arc(W/2,370,62,0,7)")
R2("op:'vodafone',c:'#12B76A'","op:'vodafone',c:'#FF8A80'")
open('amv/amv-app.js','w',encoding='utf-8').write(src)
print('ok2')
# usage (depuis la racine du dépôt) : python3 -I tools/amvora/make-amv.py
