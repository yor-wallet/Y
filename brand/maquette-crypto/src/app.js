/* ===================== AMVORA — maquette interactive =====================
   Les cours, bougies, volumes et carnets sont ceux du marché, en direct. Sans réseau, la page montre les derniers cours enregistrés, avec leur date.
   Les soldes et les noms sont des exemples de la maquette. */
const $=s=>document.getElementById(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const ic=(n,z=20,c='')=>`<svg class="i ${c}" width="${z}" height="${z}" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- logos ---------- */
const BR={Ooredoo:'#ED1C24',Vodafone:'#E60000',Omantel:'#283D90',Awasr:'#8A2A8C','Orange Money':'#FF7900',OPay:'#12B886',PalmPay:'#8F00FF',Moniepoint:'#0357EE',Wave:'#1DC4FF'};
const SQ={'Orange Money':'fl',Wave:'fl',PalmPay:'sq',Moniepoint:'sq'};
const mark=(n,c)=>BR[n]?`<i class="${c} ${SQ[n]||''}" style="--b:${BR[n]}"><img src="${LOGO[n]}" alt="" draggable="false"></i>`:`<i class="${c} nm">${n}</i>`;
const coin=(s,z=42)=>`<img class="cl" src="${LOGO[s]}" width="${z}" height="${z}" alt="" draggable="false">`;
const svc=l=>`<div class="grid">${l.map(x=>`<div class="card">${mark(x[0],'bico')}${x[0]}<br><small class="mu">${x[1]}</small></div>`).join('')}</div>`;

/* ---------- marché ---------- */
const API='https://data-api.binance.vision/api/v3',WSS='wss://data-stream.binance.vision/stream?streams=';
const PAIR={BTC:'BTCUSDT',ETH:'ETHUSDT',USDC:'USDCUSDT',BNB:'BNBUSDT',XRP:'XRPUSDT'},SYM=Object.fromEntries(Object.entries(PAIR).map(a=>a.reverse())),QUOTED=Object.keys(PAIR);
const NAME={BTC:'Bitcoin',ETH:'Ethereum',USDT:'Tether',USDC:'USD Coin',BNB:'BNB',XRP:'XRP'},DP={BTC:2,ETH:2,BNB:2,USDC:5,XRP:4,USDT:4};
const BAL={BTC:.0036,USDT:250,ETH:.1,BNB:1,USDC:100,XRP:50};
const TF={'1m':['1m',6e4],'15m':['15m',9e5],'1H':['1h',36e5],'4H':['4h',144e5],'1J':['1d',864e5],'1S':['1w',6048e5]},STEP=Object.fromEntries(Object.values(TF));
const T={},K={},NET={s:'off',at:SNAP.at,ws:null,n:0,t:0};
for(const s in SNAP.tk){const [p,o,h,l,q]=SNAP.tk[s];T[s]={p,o,h,l,q}}
/* bougies enregistrées : écarts en base 36, dépliés à la demande */
function unpack(x){const n=x.d.split(' ').map(q=>parseInt(q,36)),r=[],g=new Map(x.g);let c=0,t=x.t;for(let i=0;i<n.length;i+=5){const o=c+n[i];t+=(g.get(i/5)||0)*x.s;c=o+n[i+1];r.push({t,o:o/x.e,h:(Math.max(o,c)+n[i+2])/x.e,l:(Math.min(o,c)-n[i+3])/x.e,c:c/x.e,v:n[i+4]*x.v});t+=x.s}return r}
const cached=(s,iv)=>{const k=s+'|'+iv;if(!K[k]){const x=SNAP.k[s]&&SNAP.k[s][iv];K[k]=x?unpack(x):[]}return K[k]};
async function J(u){const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);try{const r=await fetch(API+u,{signal:c.signal});if(!r.ok)throw new Error('http '+r.status);return await r.json()}finally{clearTimeout(t)}}
const pull=(s,iv,n,end)=>J(`/klines?symbol=${PAIR[s]}&interval=${iv}&limit=${n}${end?'&endTime='+end:''}`).then(a=>a.map(x=>({t:x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[5]})));
async function candles(s,iv,n=500){const b=await pull(s,iv,n),a=cached(s,iv),i=a.findIndex(x=>x.t>=b[0].t),z=a[a.length-1];return K[s+'|'+iv]=i>=0?a.slice(0,i).concat(b):z&&z.t+STEP[iv]>=b[0].t?a.concat(b):b}
const usdt=s=>s=='USDT'?1:T[s].p,price=s=>s=='USDT'?1/T.USDC.p:T[s].p,open24=s=>s=='USDT'?1/T.USDC.o:T[s].o,pct=s=>(price(s)/open24(s)-1)*100;
const total=(f=price)=>Object.keys(BAL).reduce((a,s)=>a+BAL[s]*f(s),0),totalPct=()=>(total()/total(open24)-1)*100;

/* ---------- écriture ---------- */
const nf=(v,d,m=d)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:m});
const usd=v=>(v<0?'−':'')+'$'+nf(Math.abs(v),2),px=(s,v)=>nf(v,DP[s]),pc=v=>(v>=0?'+':'−')+Math.abs(v).toFixed(2)+'%',qty=(v,s)=>nf(v,0,v>=1000?2:v>=1?4:6)+' '+s;
const big=v=>v>=1e9?nf(v/1e9,2)+' Md':v>=1e6?nf(v/1e6,2)+' M':v>=1e3?nf(v/1e3,1)+' k':nf(v,v<10?3:1);
const day=t=>new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),date=t=>new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'}),hm=t=>new Date(t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const live=()=>NET.s=='live'?['on','En direct']:NET.s=='late'?['','Dernier cours à '+hm(NET.at)]:['off',day(NET.at)];
const lv=()=>`<span class="lv ${live()[0]}" data-lv role="status">${live()[1]}</span>`;
function put(e,t,v){                                                  /* n'écrit que ce qui change ; bref éclat vert ou rouge selon le sens */
  if(e.textContent===t||e.dataset.busy)return;const o=parseFloat(e.dataset.o),n=performance.now();e.textContent=t;e.dataset.o=v;
  if(o&&o!==v&&!still()&&e.animate&&!(n-e.lit<700)&&(e.lit=n))e.animate([{color:v>o?'#16b87a':'#ef4466'},{}],{duration:700,easing:'ease-out'})}
function paint(){
  qa('[data-p]').forEach(e=>put(e,'$'+px(e.dataset.p,price(e.dataset.p)),price(e.dataset.p)));
  qa('[data-v]').forEach(e=>put(e,usd(BAL[e.dataset.v]*price(e.dataset.v)),price(e.dataset.v)));
  qa('[data-c]').forEach(e=>{const v=pct(e.dataset.c);e.textContent=pc(v);e.className=v>=0?'up':'dn'});
  qa('[data-tot]').forEach(e=>put(e,usd(total()),total()));
  qa('[data-totc]').forEach(e=>{const v=totalPct();e.textContent=pc(v);if(e.dataset.totc)e.style.cssText=v>=0?'':'background:rgba(239,68,102,.15);color:#ef4466'});
  qa('[data-lv]').forEach(e=>{const l=live();if(e.textContent!==l[1])e.textContent=l[1];e.className='lv '+l[0]});
  if(CUR=='crypto')pfTick();if(CUR=='assets')donut();if(CUR=='swap')sw();if(CUR=='spot')spotPaint()}
let soonT=0;const soon=()=>{if(!soonT)soonT=setTimeout(()=>{soonT=0;paint()},400)};
async function sync(){try{const a=await J('/ticker/24hr?symbols='+encodeURIComponent(JSON.stringify(QUOTED.map(s=>PAIR[s]))));a.forEach(x=>{T[SYM[x.symbol]]={p:+x.lastPrice,o:+x.openPrice,h:+x.highPrice,l:+x.lowPrice,q:+x.quoteVolume}});NET.at=Date.now();if(NET.s!='live')NET.s='late';soon();return true}catch(e){soon();return false}}
function stream(){
  if(NET.ws||document.hidden||typeof WebSocket=='undefined')return;let w;try{w=new WebSocket(WSS+QUOTED.map(s=>PAIR[s].toLowerCase()+'@miniTicker').join('/'))}catch(e){return}
  NET.ws=w;w.onmessage=e=>{let d;try{d=JSON.parse(e.data).data}catch(x){return}const s=d&&SYM[d.s];if(!s)return;T[s]={p:+d.c,o:+d.o,h:+d.h,l:+d.l,q:+d.q};NET.at=Date.now();NET.n=0;NET.s='live';soon()};
  w.onclose=()=>{if(NET.ws===w){NET.ws=null;if(NET.s=='live')NET.s='late';soon();if(!document.hidden)setTimeout(stream,Math.min(30000,1500*2**NET.n++))}}}
async function sparks(){const r=await Promise.allSettled(QUOTED.map(s=>candles(s,'1h',168)));if(r.some(x=>x.status=='fulfilled')){minis();if(CUR=='crypto')pfLoad()}}
/* écran masqué : plus de flux, plus de batterie ; au retour, cours frais puis direct */
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(NET.ws){const w=NET.ws;NET.ws=null;w.close();if(NET.s=='live')NET.s='late'}spotStop()}else{sync();stream();if(CUR=='spot')spotLoad(true)}});
addEventListener('online',()=>{sync();stream()});setInterval(()=>{if(!document.hidden&&NET.s!='live')sync()},20000);setInterval(()=>{if(!document.hidden)sparks()},300000);

/* petite courbe des 24 dernières heures */
function minis(){qa('.mini').forEach(e=>{const s=e.dataset.s,all=s=='*',a=(all?pfRows('1S'):cached(s=='USDT'?'USDC':s,'1h')).slice(-25).map(x=>s=='USDT'?1/x.c:x.c);if(a.length<2)return;
  const lo=Math.min(...a),hi=Math.max(...a),P=a.map((v,i)=>(i*68/(a.length-1)+1).toFixed(1)+' '+(27-(v-lo)/(hi-lo||1)*24).toFixed(1)),c=a[a.length-1]>=a[0]?'#16b87a':'#ef4466',id='m'+(all?'A':s);
  e.innerHTML=`<svg viewBox="0 0 70 30" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".24"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="M${P.join('L')}L69 30L1 30Z" fill="url(#${id})"/><path d="M${P.join('L')}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`})}
const keys=r=>qa('[onclick]',r).forEach(e=>{if(e.tagName!='BUTTON'){e.tabIndex=0;e.setAttribute('role','button')}});
const cells=(s,held)=>`${coin(s)}<div class="g"><b>${NAME[s]}</b><small>${held?qty(BAL[s],s):s}</small></div><span class="mini" data-s="${s}"></span><div class="rv"><b data-${held?'v':'p'}="${s}">${held?usd(BAL[s]*price(s)):'$'+px(s,price(s))}</b><small data-c="${s}">${pc(pct(s))}</small></div>`,coinRow=(s,held)=>`<div class="row cr" onclick="openSpot('${s}')">${cells(s,held)}</div>`;

/* ---------- écrans ---------- */
const UP={markets:'crypto',swap:'crypto',assets:'crypto',spot:'crypto',pay:'home',bills:'home',credit:'home',receive:'more',profile:'more',notifs:'home'};
const back=(t,r='')=>`<div class="hd"><button class="bk" onclick="go(UP[CUR]||'home')" aria-label="Retour">${ic('back',22)}</button><h2>${t}</h2>${r}</div>`;
const chips=(l,on=0)=>`<div class="chips">${l.map((x,i)=>`<div class="chip ${i==on?'on':''}">${x}</div>`).join('')}</div>`;
const S={
home:()=>`<div class="hd"><div class="av">AA</div><div class="g" style="flex:1"><small class="mu">Bonjour</small><h2 style="font-size:20px">Amira !</h2></div><button class="bk" onclick="go('notifs')" aria-label="Notifications">${ic('bell')}</button></div>
<div class="hero"><small>Solde</small><h1><span data-n>465,750</span> <span style="font-size:16px">OMR</span></h1><div class="acts"><button onclick="go('credit')">${ic('plus',16)}Recharger</button><button onclick="go('transfers')">${ic('up',16)}Envoyer</button><button onclick="go('receive')">${ic('down',16)}Recevoir</button></div></div>
<div class="card" onclick="go('crypto')" style="display:flex;justify-content:space-between;align-items:center;cursor:pointer"><div><small class="mu">Portefeuille crypto</small><div class="big" style="font-size:24px" data-tot>${usd(total())}</div></div><span class="mini" data-s="*"></span><span class="badge" data-totc="1">${pc(totalPct())}</span></div>
<div class="sec">Nouveautés <a onclick="go('pay')">Tout voir${ic('chev',15)}</a></div>${svc([['Ooredoo','Facture'],['Omantel','Facture'],['Awasr','Facture']])}
<div class="card" onclick="go('bills')" style="margin-top:14px;background:linear-gradient(135deg,#ffb347,#ff6b81);color:#fff;cursor:pointer"><small>À la une</small><h3 style="margin:4px 0">Payez vos factures</h3><small>Mobile, Internet et ligne</small></div>`,
transfers:()=>`${back('Transferts')}<div class="inp mu sr">${ic('search',18)}Rechercher par nom ou numéro</div><div class="lbl">NOUVEAU TRANSFERT</div><div class="two"><div class="card"><div class="big2">${ic('globe',28)}</div><b>International</b><br><small class="mu">Envoyer à l'étranger</small></div><div class="card"><div class="big2">${ic('bank',28)}</div><b>Local</b><br><small class="mu">Banques et portefeuilles d'Oman</small></div></div>
<div class="sec">Bénéficiaires · 2</div>${chips(['Tous · 2','Local · 2','International · 0'])}
<div class="card"><div class="row"><div class="av">SA</div><div class="g"><b>Sai###rthy</b><small>+96899112233</small></div>${ic('chev',18)}</div><div class="row"><div class="av">MA</div><div class="g"><b>Mar###hushi</b><small>+96898445566</small></div>${ic('chev',18)}</div></div><button class="btn">${ic('plus',19)}Ajouter un bénéficiaire</button>`,
pay:()=>`${back('Paiements')}<div class="lbl">SERVICES</div>${svc([['Ooredoo','Facture'],['Omantel','Facture'],['Awasr','Facture'],['Orange Money','Mobile money'],['Likecard','Carte cadeau'],['OPay','Mobile money'],['PalmPay','Mobile money'],['Moniepoint','Mobile money'],['Wave','Mobile money']])}<button class="btn" onclick="go('bills')">Payer</button>`,
activity:()=>`${back('Activité')}<div class="card"><div class="lbl" style="margin-top:0">BILAN DU MOIS</div>${chips(['Ce mois-ci','novembre','octobre'])}<div class="two"><div><small class="mu">Envoyé</small><div class="big dn" style="font-size:24px">40,500</div><small class="mu">2 opérations</small></div><div><small class="mu">Reçu</small><div class="big up" style="font-size:24px">465,750</div><small class="mu">3 opérations</small></div></div><svg class="bars" id="bars" viewBox="0 0 318 112" preserveAspectRatio="none" role="img" aria-label="Reçu et envoyé, jour par jour"></svg><small class="mu" id="bart">Transferts 40,500 · 100 %</small></div>
<div class="inp mu sr">${ic('search',18)}Rechercher <span style="margin-left:auto;display:flex;align-items:center;gap:4px">Toutes les dates${ic('chevd',16)}</span></div>${chips(['Tout','Reçus','Envoyés','En cours','Échouées'])}
<div class="lbl">AUJOURD'HUI</div><div class="card"><div class="row"><div class="av">SA</div><div class="g"><b>Sai###rthy</b><small>7 h · Transfert Wallet ID</small></div><b class="dn">-25,500</b></div></div><div class="lbl">HIER</div><div class="card"><div class="row"><div class="av" style="background:var(--ok)">FP</div><div class="g"><b>Fri###Pay</b><small>14 h · Dépôt</small></div><b class="up">+300,000</b></div></div>`,
more:()=>`<div class="hd"><h2>Plus</h2><button class="bk" onclick="go('notifs')" aria-label="Notifications">${ic('bell')}</button></div><div class="card" style="text-align:center"><div class="av" style="width:72px;height:72px;margin:0 auto 10px;font-size:24px;border-radius:24px">AA</div><b style="font-size:18px">Amira Al Said</b> <span class="badge">Vérifié</span> <span class="badge" style="background:rgba(91,75,255,.15);color:var(--pr)">ADMIN</span><br><small class="mu">amira.test@example.com<br>Amvora ID : FRD-A182C3</small></div>
<div class="lbl">COMPTE</div><div class="card">${[['user','Informations personnelles','','profile'],['shield','Vérification d\'identité','Vérifié','more'],['qr','Mon QR de réception','','receive'],['settings','Contrôle administrateur','','more']].map(r=>`<div class="row go" style="cursor:pointer" onclick="go('${r[3]}')">${ic(r[0],21)}<div class="g"><b>${r[1]}</b></div><small class="up">${r[2]}</small>${ic('chev',18)}</div>`).join('')}</div>
<div class="lbl">SÉCURITÉ</div><div class="card">${[['lock','Code à 6 chiffres','Activé'],['mobile','Double authentification','Désactivée'],['key','Mot de passe',''],['clock','Appareils et sessions','']].map(r=>`<div class="row">${ic(r[0],21)}<div class="g"><b>${r[1]}</b></div><small class="${r[2]=='Activé'?'up':'mu'}">${r[2]}</small>${ic('chev',18)}</div>`).join('')}</div>
<div class="lbl">APPARENCE</div><div class="card"><div class="row">${ic('moon',21)}<div class="g"><b>Thème sombre</b></div><button class="swt" role="switch" aria-checked="${dark()}" aria-label="Thème sombre" onclick="theme(this)"></button></div></div>`,
notifs:()=>`${back('Notifications')}<div class="card"><div class="row"><div class="av" style="background:var(--ok)">${ic('down',20)}</div><div class="g"><b>Argent reçu</b><small>Vous avez reçu 120,000 OMR de Khal###wahi</small></div><small class="mu">2 h</small></div><div class="row"><div class="av">${ic('up',20)}</div><div class="g"><b>Transfert envoyé</b><small>25,500 OMR envoyé à Sai###rthy</small></div><small class="mu">9 h</small></div></div>`,
receive:()=>`${back('Recevoir')}<div class="card" style="text-align:center"><b>Déposer des cryptos</b><br><small class="mu">Votre adresse de dépôt personnelle pour ce réseau appartient à votre compte seulement. Scannez le QR code ou copiez l'adresse.</small><div class="qr">${QR}</div><div class="inp mu">bc1q...x7k2 <span style="color:var(--pr);display:flex;align-items:center;gap:6px">${ic('copy',17)}Copier</span></div></div><div class="lbl">1 · CHOISISSEZ LA CRYPTO</div>${chips(['BTC','ETH','USDT','XRP'].map(s=>coin(s,20)+s))}`,
credit:()=>`${back('Transfert de crédit')}<div class="lbl">OPÉRATEUR</div>${chips(['Omantel','Vodafone','Ooredoo'].map(n=>mark(n,'mk')+n))}<div class="lbl">NUMÉRO DE TÉLÉPHONE</div><div class="inp mu">+968 ex. 9288 8435</div><div class="lbl">MONTANT (OMR)</div><div class="inp"><span class="big">0</span><span class="mu">OMR</span></div>${chips(['1 OMR','2 OMR','5 OMR','10 OMR'],-1)}<div class="lbl">TID DE L'OPÉRATEUR (FACULTATIF)</div><div class="inp mu">TID</div><div class="sw"><span>${ic('send',21)}</span><em>Glisser pour envoyer ${ic('chev',14)}${ic('chev',14)}</em></div>`,
bills:()=>`${back('Payer des factures')}<div class="lbl">OPÉRATEUR</div>${chips(['Omantel','Ooredoo','Vodafone','Awasr'].map(n=>mark(n,'mk')+n))}<div class="lbl">NUMÉRO DE MOBILE</div><div class="inp mu">+968</div><div class="lbl">MONTANT (OMR)</div><div class="inp"><span class="big">0</span><span class="mu">OMR</span></div><button class="btn">${ic('check',19)}Ajouter la facture</button><p class="mu" style="margin-top:12px;text-align:center">Délai : jusqu'à 8 h après la validation par l'opérateur local.</p>`,
profile:()=>`${back('Profil')}<div class="card" style="text-align:center"><div class="av" style="width:80px;height:80px;margin:0 auto 10px;font-size:28px;border-radius:28px">AA</div><b style="font-size:20px">Amira Al Said</b><br><span class="badge">Vérifié</span> <span class="badge" style="background:rgba(91,75,255,.15);color:var(--pr)">ADMIN</span><button class="btn" style="padding:12px">${ic('edit',18)}Modifier le profil</button></div><div class="lbl">INFORMATIONS PERSONNELLES</div><div class="card">${[['Prénom','Amira'],['Nom','Al Said'],['E-mail','a***@example.com'],['Pays','Oman'],['Identifiant du compte','FRD-A182C3']].map(r=>`<div class="row"><div class="g mu">${r[0]}</div><b>${r[1]}</b></div>`).join('')}</div>`,
crypto:()=>`${back('Accueil crypto',lv())}<div class="hero"><small>Solde total</small><h1><span data-tot data-up>${usd(total())}</span></h1><div class="acts"><button onclick="go('receive')">Déposer</button><button>Retirer</button><button>Envoyer</button><button onclick="go('swap')">Échanger</button></div></div>
<div class="tcard pf" style="padding:14px"><div class="pfh"><div><small id="pfl"></small><b id="pfv"></b></div><small id="pfd" style="text-align:right"></small></div><div class="cv"><canvas id="pfc" aria-label="Valeur du portefeuille"></canvas><i class="end" id="pfe"></i><div class="cvm"></div></div>
<div class="tfs">${Object.keys(PER).map(k=>`<button class="${k==ST.per?'on':''}" aria-pressed="${k==ST.per}" onclick="pick1(this);ST.per='${k}';pfLoad(1)">${k}</button>`).join('')}</div></div>
<div class="sec">Mes actifs <a onclick="go('assets')">Tout voir${ic('chev',15)}</a></div><div class="card">${['BTC','ETH','USDT','BNB'].map(s=>coinRow(s)).join('')}</div>`,
markets:()=>`${back('Marchés',lv())}<div class="seg"><div class="on">Spot</div><div onclick="go('spot')">Trading en direct</div><div>Réseaux</div></div>
<div class="srch">${ic('search',18)}<input class="inp" id="q" placeholder="Rechercher un actif" aria-label="Rechercher un actif" oninput="mk()"></div><div class="chips"><button class="chip ${ST.mf=='all'?'on':''}" onclick="ST.mf='all';pick1(this);mk()">Tous</button><button class="chip ${ST.mf=='fav'?'on':''}" onclick="ST.mf='fav';pick1(this);mk()">${ic('star',15)}Favoris</button></div>
<div class="tcard" style="margin-top:10px;padding:8px 14px" id="mk"></div>`,
swap:()=>{const f=ST.from,t=ST.to;return `${back('Échanger',lv())}<div class="tcard"><div class="kv"><span>Vous payez</span><span>Disponible : ${qty(BAL[f],f)}</span></div><div class="amt"><input id="sa" type="number" inputmode="decimal" placeholder="0.00" aria-label="Montant à payer" value="${ST.sa||''}" oninput="sw()"><button class="chip on" onclick="pick('from')">${coin(f,18)}${f}${ic('chevd',14)}</button><button class="chip" onclick="$('sa').value=BAL['${f}'];sw()">Max</button></div><small class="mu" id="sau">≈ $0.00</small></div>
<div style="text-align:center;margin:-30px 0 -30px;position:relative;z-index:2"><button class="flip" onclick="flipSwap(this)" aria-label="Inverser">${ic('flip',20)}</button></div>
<div class="tcard"><div class="kv"><span>Vous recevez</span></div><div class="amt"><input id="sb" readonly placeholder="0.00" aria-label="Montant reçu"><button class="chip on" onclick="pick('to')">${coin(t,18)}${t}${ic('chevd',14)}</button></div></div>
<div class="tcard sw-c" style="padding:14px"><div class="pfh"><div><small id="swl">Taux · 24 h</small><b id="swv" style="font-size:16px"></b></div><small id="swd"></small></div><div class="cv"><canvas id="swc" aria-label="Taux sur 24 heures"></canvas></div></div>
<div class="tcard"><div class="kv"><span>Taux</span><b id="sr"></b></div><div class="kv"><span>Frais</span><b>0.00 ${f}</b></div><div class="kv"><span>Minimum</span><b>1 USD</b></div><div class="kv"><span style="display:flex;align-items:center;gap:6px">${ic('clock',16)}Prix garanti</span><b id="cd">30 s</b></div><div class="timer"><i id="tbar" style="width:100%"></i></div></div><button class="cta buy" style="background:linear-gradient(90deg,var(--pr),var(--pr2));box-shadow:0 12px 26px rgba(91,75,255,.4)">${ic('check',19)}Vérifier l'échange</button>`},
assets:()=>`${back('Actifs',lv())}<div class="hero"><small>Total des actifs</small><h1><span data-tot data-up>${usd(total())}</span></h1><span class="badge" style="background:rgba(255,255,255,.25);color:#fff" data-totc="">${pc(totalPct())}</span><div class="acts" style="margin-top:14px"><button onclick="go('receive')">${ic('down',16)}Recevoir</button><button>${ic('up',16)}Envoyer</button><button onclick="go('swap')">${ic('swap',16)}Échanger</button></div></div>
<div class="tcard" style="display:flex;gap:14px;align-items:center;padding:16px 12px 16px 16px"><div class="don" id="don"></div><div class="lg" id="lg"></div></div>
<div class="sec">Mes actifs</div><div class="tcard" style="padding:6px 14px">${Object.keys(BAL).map(s=>coinRow(s,1)).join('')}</div>
<div class="tcard" style="display:flex;gap:12px;align-items:center"><div class="av">${ic('lock',21)}</div><div style="flex:1"><b>Coffre crypto</b><br><small class="mu">Mettre des cryptos de côté et les reprendre</small></div>${ic('chev',18)}</div>
<div class="sec">Activité récente <a onclick="go('activity')">Voir tout${ic('chev',15)}</a></div><div class="tcard"><div class="row"><div class="av">${ic('swap',20)}</div><div class="g"><b>Convertir 1,284.500 OMR en USDT</b></div></div></div>`,
spot:()=>`${back('Spot',lv())}
<div class="chips" style="flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -20px 12px;padding:0 20px">${QUOTED.map(x=>`<button class="chip ${x==ST.sym?'on':''}" style="flex:none" onclick="pick1(this);ST.sym='${x}';spotPair()">${coin(x,18)}${x}/USDT</button>`).join('')}</div>
<div class="tcard" id="sh"></div>
<div class="tcard ch" id="ch"><div class="mxh"><span id="mxl"></span><b id="mxn"></b><span class="p" id="mxp"></span><button class="ib" onclick="maxi()" aria-label="Réduire">${ic('shrink')}</button></div>
<div class="ch-top"><div class="tfs" role="group" aria-label="Durée d'une bougie">${Object.keys(TF).map(t=>`<button class="${t==ST.tf?'on':''}" aria-pressed="${t==ST.tf}" onclick="pick1(this);ST.tf='${t}';spotLoad()">${t}</button>`).join('')}</div><button class="ib" id="mxb" onclick="maxi()" aria-label="Agrandir">${ic('expand')}</button></div>
<div class="rd" id="rd" aria-live="off"><div><span id="rt">&nbsp;</span><b id="rp"></b><span id="rq"></span></div><div><span>O <b id="ro"></b></span><span>H <b id="rh"></b></span><span>B <b id="rl"></b></span><span>C <b id="rc2"></b></span></div></div>
<div class="cv"><canvas id="main"></canvas><button class="now" id="now" onclick="SP.C.toEnd()" aria-label="Revenir au dernier cours">${ic('last',18)}</button><div class="cvm" id="cvm" role="status"></div></div>
<div class="mas" id="mas">${MAS.map((m,i)=>`<button class="ma" style="--m:${m[1]}" aria-pressed="${ST.ma[i]}" onclick="maSet(${i},this)"><i></i>MM ${m[0]}<b id="m${i}">&nbsp;</b></button>`).join('')}</div>
<div class="ch-tools"><div class="tfs" role="group" aria-label="Type de graphique"><button class="${ST.type=='candle'?'on':''}" aria-pressed="${ST.type=='candle'}" aria-label="Bougies" onclick="pick1(this);ST.type='candle';SP.C.type('candle')">${ic('candles')}</button><button class="${ST.type=='line'?'on':''}" aria-pressed="${ST.type=='line'}" aria-label="Ligne" onclick="pick1(this);ST.type='line';SP.C.type('line')">${ic('line')}</button></div><span class="sp"></span><button class="ib" onclick="SP.C.zoom(1/1.45)" aria-label="Dézoomer">${ic('minus')}</button><button class="ib" onclick="SP.C.zoom(1.45)" aria-label="Zoomer">${ic('plus')}</button><button class="ib" onclick="SP.C.clear();SP.C.reset()" aria-label="Vue de départ">${ic('reset')}</button></div></div>
<div class="tcard"><div class="side"><div class="buy ${ST.side=='buy'?'on':''}" onclick="setSide('buy')">Acheter</div><div class="sell ${ST.side=='sell'?'on':''}" onclick="setSide('sell')">Vendre</div></div>
<div class="seg" style="margin-bottom:12px"><div class="on">Ordre au marché</div><div>Limite</div></div>
<div class="lbl" style="margin-top:0" id="alb"></div><div class="amt"><input id="am" type="number" inputmode="decimal" placeholder="0.00" aria-labelledby="alb" oninput="est()"><b id="au"></b></div>
<div class="pct">${[25,50,75,100].map(p=>`<div onclick="fill(${p})">${p===100?'Max':p+'%'}</div>`).join('')}</div>
<div class="kv"><span>Disponible</span><b id="av"></b></div><div class="kv"><span>Vous recevez ≈</span><b id="rc">0</b></div><div class="kv"><span>Frais</span><b>0.00 USDT</b></div><div style="height:8px"></div><button class="cta" id="cta"></button></div>
<div class="tcard"><div class="ch-top" style="margin-bottom:10px"><b style="flex:1">Carnet d'ordres</b><div class="tfs" style="flex:none" role="group" aria-label="Vue du carnet"><button class="${ST.bk=='list'?'on':''}" aria-pressed="${ST.bk=='list'}" onclick="pick1(this);ST.bk='list';bookView()">Liste</button><button class="${ST.bk=='deep'?'on':''}" aria-pressed="${ST.bk=='deep'}" style="padding:0 12px" onclick="pick1(this);ST.bk='deep';bookView()">Profondeur</button></div></div><div class="kv" id="bkh"></div><div id="ob"></div></div>`
};
const pages=[['home','Accueil'],['transfers','Transferts'],['pay','Paiements'],['bills','Factures'],['credit','Crédit'],['activity','Activité'],['more','Plus'],['profile','Profil'],['notifs','Notifications'],['receive','Recevoir'],['crypto','Crypto'],['markets','Marchés'],['swap','Échanger'],['assets','Actifs'],['spot','Spot']];
const ORD=['home','crypto','transfers','activity','more'],tabs=[['home','home','Accueil'],['crypto','crypto','Crypto'],['transfers','swap','Transferts'],['activity','history','Activité'],['more','menu','Plus']];
const PER={'1J':['15m',96,'24 heures'],'1S':['1h',168,'7 jours'],'1M':['4h',180,'30 jours'],'1A':['1d',365,'12 mois']};
const MAS=[[7,'#D97706'],[25,'#A855F7'],[99,'#0891B2']];
const ST={sym:'BTC',tf:'1H',type:'candle',ma:[true,true,false],per:'1S',side:'buy',mf:'all',from:'USDT',to:'BTC',sa:'',bk:'list',cut:null},FAV=new Set(['BTC','ETH']);
let CUR='home',TIMER=0,CH=[];

function pick1(b){qa('button',b.parentNode).forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});if(b.scrollIntoView&&b.parentNode.scrollWidth>b.parentNode.clientWidth)b.scrollIntoView({behavior:still()?'auto':'smooth',block:'nearest',inline:'center'})}
function go(p){
  if(!S[p])p='home';if($('ch')&&$('ch').classList.contains('max'))maxi();clearInterval(TIMER);spotStop();CH.forEach(c=>c.destroy());CH=[];SP.C=PF=SWC=null;
  const sc=$('scr'),i=ORD.indexOf(p),j=ORD.indexOf(CUR),dir=p==CUR?'':i>-1&&j>-1?(i>j?'fwd':'bck'):p=='home'||p=='crypto'?'bck':'fwd';CUR=p;
  sc.className='scr';void sc.offsetWidth;sc.className='scr '+dir;sc.innerHTML=S[p]();sc.scrollTop=0;
  $('nav').innerHTML=pages.map(x=>`<button class="${x[0]==p?'on':''}" onclick="go('${x[0]}')">${x[1]}</button>`).join('');
  const a=UP[p]||p;$('tab').innerHTML=tabs.map(t=>`<div class="${t[0]==a?'on':''}" onclick="go('${t[0]}')"><span>${ic(t[1],24)}</span>${t[2]}</div>`).join('');
  try{history.replaceState(null,'','#'+p)}catch(e){}
  countUp();minis();({crypto:pfInit,assets:donut,markets:mk,swap:swInit,spot:spotInit,activity:bars}[p]||(()=>{}))();paint();
  keys(document)}
document.addEventListener('keydown',e=>{const t=e.target;if((e.key=='Enter'||e.key==' ')&&t.getAttribute&&t.getAttribute('role')=='button'&&t.tagName!='BUTTON'){e.preventDefault();t.click()}if(e.key=='Escape'&&$('ch')&&$('ch').classList.contains('max'))maxi()});
function countUp(){if(still())return;qa('.hero h1 [data-n],.hero h1 [data-up]').forEach(e=>{const m=e.textContent.match(/^(\$?)([\d,]+(?:\.\d+)?)$/);if(!m)return;const d=(m[2].split('.')[1]||'').length,to=parseFloat(m[2].replace(/,/g,'')),t0=performance.now();e.dataset.busy=1;(function f(t){const k=Math.min(1,Math.max(0,t-t0)/900);e.textContent=m[1]+nf(to*(1-Math.pow(1-k,4)),d);if(k<1&&e.isConnected)requestAnimationFrame(f);else{delete e.dataset.busy;if('tot' in e.dataset)e.textContent=usd(total())}})(t0)})}
const dark=()=>document.body.classList.contains('dark');
function theme(b){const d=document.body.classList.toggle('dark');if(b&&b.setAttribute)b.setAttribute('aria-checked',d);document.querySelector('meta[name=theme-color]').content=d?'#0b0f1f':'#f4f6fb';PAL=null;CH.forEach(c=>c.redraw())}
/* couleurs des graphiques : lues une fois par thème */
let PAL=null;const pal=()=>PAL||(PAL=dark()?{pos:'#16b87a',neg:'#ef4466',ink:'#8b95b8',grid:'rgba(255,255,255,.06)',hair:'rgba(255,255,255,.45)',tag:'#fff',cross:'#e8ecff',crossInk:'#0b0f1f',surface:'#141a30',ma:MAS.map(m=>m[1])}:{pos:'#16b87a',neg:'#ef4466',ink:'#69748f',grid:'rgba(14,21,48,.07)',hair:'rgba(14,21,48,.42)',tag:'#fff',cross:'#0e1530',crossInk:'#fff',surface:'#fff',ma:MAS.map(m=>m[1])});
const brand=()=>Object.assign({},pal(),{line:dark()?'#8a6bff':'#5b4bff'});
const FONT='600 10.5px Inter,system-ui,"Segoe UI",sans-serif';
function graph(cv,o){const c=ProChart.create(cv,Object.assign({locale:'fr-FR',font:FONT,colors:pal},o));cv.setAttribute('role','application');cv.setAttribute('aria-roledescription','graphique');CH.push(c);return c}

/* ---------- portefeuille : quantités × cours de chaque bougie ---------- */
let PF=null;
function pfRows(per){const [iv,n]=PER[per],R=QUOTED.map(s=>cached(s,iv).slice(-n-3));if(!R[0].length)return[];const at=R.map(()=>0);
  return R[0].slice(-n).map(b=>{const c={};R.forEach((r,i)=>{while(at[i]<r.length-1&&r[at[i]+1].t<=b.t)at[i]++;c[QUOTED[i]]=r[at[i]].c});let v=BAL.USDT/c.USDC;QUOTED.forEach(s=>v+=BAL[s]*c[s]);return{t:b.t,o:v,h:v,l:v,c:v,v:0}})}
function pfInit(){PF=graph($('pfc'),{type:'line',fit:true,scrub:true,axisY:false,edge:7,dot:$('pfe'),colors:brand,fmt:usd,onHover:pfRead});pfLoad(1)}
function pfLoad(first){if(!PF)return;const per=ST.per,[iv,n]=PER[per],show=k=>{if(PF&&ST.per==per){PF.set_('step',STEP[iv]);PF.set(pfRows(per),k);pfTick();pfRead()}};show(!first);
  if(first)Promise.all(QUOTED.map(s=>candles(s,iv,n+3))).then(()=>show(true)).catch(()=>{})}
function pfTick(){if(!PF)return;const D=PF.data(),L=D[D.length-1];if(!L)return;const v=total(),s=STEP[PER[ST.per][0]],t=NET.s=='off'?L.t:Math.max(L.t,Math.floor(NET.at/s)*s);PF.tick({t,o:v,h:v,l:v,c:v,v:0});if(PF.view().hover==null)pfRead()}
function pfRead(k){if(!PF)return;const D=PF.data(),a=D[0],z=k||D[D.length-1];if(!z)return;const d=z.c-a.c,q=(z.c/a.c-1)*100,m=STEP[PER[ST.per][0]]>=864e5;
  $('pfl').textContent=k?(m?date(z.t):day(z.t)):PER[ST.per][2];$('pfv').textContent=usd(z.c);const e=$('pfd');e.textContent=(d>=0?'+':'')+usd(d)+' · '+pc(q);e.className=d>=0?'up':'dn'}

/* ---------- répartition ---------- */
const CUTS=[['BTC','#D97706',['BTC']],['USDT','#26A17B',['USDT']],['ETH','#627EEA',['ETH']],['BNB','#C48A00',['BNB']],['Autres','#8b95b8',['USDC','XRP']]];
function donut(){const h=$('don');if(!h)return;const t=total(),R=46,L=2*Math.PI*R;let a=0;const P=CUTS.map(c=>{const v=c[2].reduce((x,s)=>x+BAL[s]*price(s),0),p=v/t,o={n:c[0],k:c[1],v,p,a};a+=p;return o}),z=P[ST.cut];
  if(!h.firstChild){h.innerHTML=`<svg viewBox="0 0 120 120" aria-hidden="true">${P.map((x,i)=>`<circle cx="60" cy="60" r="${R}" stroke="${x.k}" onclick="cut(${i})"/>`).join('')}</svg><div></div>`;$('lg').innerHTML=P.map((x,i)=>`<button onclick="cut(${i})" style="--k:${x.k}"><i></i>${x.n}<b></b></button>`).join('')}
  h.classList.toggle('pick',!!z);qa('circle',h).forEach((c,i)=>{const x=P[i];c.setAttribute('stroke-dasharray',Math.max(.5,x.p*L-2.5)+' '+L);c.setAttribute('stroke-dashoffset',-(x.a*L+1.25));c.classList.toggle('on',i===ST.cut)});
  qa('button',$('lg')).forEach((b,i)=>{b.lastChild.textContent=(P[i].p*100).toFixed(1)+' %';b.classList.toggle('on',i===ST.cut);b.setAttribute('aria-pressed',i===ST.cut)});
  h.lastChild.innerHTML=z?`<small>${z.n}</small><b>${(z.p*100).toFixed(1)} %</b><small>${usd(z.v)}</small>`:`<b>${Object.keys(BAL).length}</b><small>actifs</small>`}
function cut(i){ST.cut=ST.cut===i?null:i;donut()}

/* ---------- marchés ---------- */
function mk(){const q=($('q')?$('q').value:'').toLowerCase(),l=['BTC','ETH','USDT','USDC','BNB','XRP'].filter(s=>(ST.mf=='all'||FAV.has(s))&&(s+NAME[s]).toLowerCase().includes(q));
  $('mk').innerHTML=l.length?l.map(s=>`<div class="row"><button class="star ${FAV.has(s)?'on':''}" aria-pressed="${FAV.has(s)}" aria-label="Favori ${s}" onclick="fav('${s}');mk()">${ic('star',18)}</button><div class="cr" onclick="openSpot('${s}')">${cells(s)}</div></div>`).join(''):'<p class="mu" style="padding:20px;text-align:center">Aucun actif</p>';keys($('mk'));minis();paint()}
const fav=s=>FAV.has(s)?FAV.delete(s):FAV.add(s);

/* ---------- échange ---------- */
let SWC=null;
function pick(k){const l=['USDT','BTC','ETH','USDC','BNB','XRP'],o=k=='from'?ST.to:ST.from;let i=l.indexOf(ST[k]);do{i=(i+1)%l.length}while(l[i]==o);ST[k]=l[i];ST.sa=$('sa').value;go('swap')}
function flipSwap(el){el.style.transform='rotate(180deg)';setTimeout(()=>{[ST.from,ST.to]=[ST.to,ST.from];ST.sa='';go('swap')},still()?0:260)}
const rate=()=>ST.fix||(ST.fix=usdt(ST.to)/usdt(ST.from)),rt=v=>nf(v,v>=1?2:4,v>=1?4:8);
function sw(){const f=ST.from,t=ST.to,r=rate(),v=parseFloat($('sa').value)||0;$('sb').value=v?nf(v/r,2,t=='BTC'?6:4):'';$('sau').textContent='≈ '+usd(v*price(f));$('sr').textContent=`1 ${t} = ${rt(r)} ${f}`;const D=SWC&&SWC.data(),z=D&&D[D.length-1];if(z&&z.c!==r){SWC.tick({...z,o:r,h:r,l:r,c:r});if(SWC.view().hover==null)swRead()}}
function swRows(){const one=s=>s=='USDT'?null:cached(s,'15m').slice(-96),a=one(ST.to),b=one(ST.from),x=a||b;if(!x)return[];const m=b&&a?new Map(b.map(k=>[k.t,k.c])):null;let last=b?b[0].c:1;return x.map(k=>{if(m)last=m.get(k.t)||last;const v=a?(b?k.c/last:k.c):1/k.c;return{t:k.t,o:v,h:v,l:v,c:v,v:0}})}
function swRead(k){const D=SWC.data(),a=D[0],z=k||D[D.length-1];if(!z)return;const q=(z.c/a.c-1)*100;$('swl').textContent=k?day(z.t):'Taux · 24 h';$('swv').textContent=`1 ${ST.to} = ${rt(z.c)} ${ST.from}`;$('swd').textContent=pc(q);$('swd').className=q>=0?'up':'dn'}
function swInit(){ST.fix=0;let s=30;SWC=graph($('swc'),{type:'line',step:9e5,fit:true,scrub:true,axisX:false,axisY:false,edge:4,marks:false,colors:brand,fmt:rt,onHover:swRead});SWC.set(swRows());sw();swRead();
  const f=ST.from,t=ST.to;Promise.all([f,t].filter(x=>x!='USDT').map(x=>candles(x,'15m',100))).then(()=>{if(SWC&&ST.from==f&&ST.to==t){SWC.set(swRows(),true);sw();swRead()}}).catch(()=>{});
  TIMER=setInterval(()=>{if(!$('cd'))return clearInterval(TIMER);s--;if(s<1){s=30;ST.fix=0;sw()}$('cd').textContent=s+' s';$('tbar').style.width=(s/30*100)+'%'},1000)}

/* ---------- Spot ---------- */
const SP={C:null,ws:null,tag:0,q:new Map(),bids:[],asks:[],deep:null,t:0,poll:0,D:null};
function openSpot(s){ST.sym=s=='USDT'?'USDC':s;go('spot')}
function spotInit(){
  const i=ST.sym;SP.C=graph($('main'),{type:ST.type,bars:56,vol:true,fmt:(v,d)=>nf(v,d==null?DP[ST.sym]:Math.min(d,DP[ST.sym])),onHover:(k,i)=>read(k,i),onEdge:e=>{const b=$('now');if(b)b.classList.toggle('on',!e)},
    onLong:()=>{try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}},more:t=>pull(ST.sym,TF[ST.tf][0],500,t-1)});maPaint();spotPair()}
function spotPair(){const s=ST.sym;$('sh').innerHTML=`<div class="tk">${coin(s,42)}<div style="flex:1"><b>${NAME[s]}</b><br><small class="mu">${s}/USDT</small></div><button class="star ${FAV.has(s)?'on':''}" aria-pressed="${FAV.has(s)}" aria-label="Favori" onclick="fav('${s}');this.classList.toggle('on');this.setAttribute('aria-pressed',FAV.has('${s}'))">${ic('star',22)}</button></div>
<div style="display:flex;align-items:center;gap:10px;margin-top:12px"><div class="pxbig" id="px"></div><span class="badge" id="chg"></span></div>
<div class="stats"><div><small>Haut 24 h</small><b id="hi"></b></div><div><small>Bas 24 h</small><b id="lo"></b></div><div><small>Vol 24 h</small><b id="vol"></b></div></div>`;
  $('mxl').innerHTML=coin(s,28);$('mxn').textContent=s+'/USDT';$('main').setAttribute('aria-label',`${s}/USDT`);SP.last=0;SP.bids=[];SP.asks=[];SP.deep=null;$('am').value='';est();bookView();spotLoad()}
function cvm(m){const e=$('cvm');if(!e)return;e.classList.toggle('on',!!m);e.innerHTML=m=='off'?`<span>Cours indisponibles</span><button class="chip" onclick="spotLoad()">Réessayer</button>`:m?'<span>Chargement</span>':''}
function spotLoad(again){
  spotStop();const s=ST.sym,[iv,st]=TF[ST.tf],tag=SP.tag,C=SP.C,a=again&&C.data().length?null:cached(s,iv);if(a){C.set_('step',st);C.set(a.map(k=>({...k})));read()}
  cvm(C.data().length?'':'wait');
  candles(s,iv).then(r=>{if(tag!==SP.tag)return;cvm('');C.set(r.map(k=>({...k})),C.data().length>0);read();spotStream(s,iv,tag)}).catch(()=>{if(tag!==SP.tag)return;if(!C.data().length)cvm('off');SP.poll=setTimeout(()=>{if(tag===SP.tag)spotLoad(true)},8000)});
  J(`/depth?symbol=${PAIR[s]}&limit=20`).then(d=>{if(tag===SP.tag&&!SP.bids.length)bookIn(d)}).catch(()=>{if(tag===SP.tag)bookPaint()});deepLoad()}
function spotStop(){SP.tag++;clearTimeout(SP.t);clearTimeout(SP.poll);clearTimeout(SP.dt);SP.t=SP.poll=0;SP.q.clear();if(SP.ws){const w=SP.ws;SP.ws=null;w.onclose=null;w.close()}}
function spotStream(s,iv,tag){
  if(document.hidden||typeof WebSocket=='undefined')return;const p=PAIR[s].toLowerCase();let w;try{w=new WebSocket(WSS+[p+'@kline_'+iv,p+'@aggTrade',p+'@depth20@1000ms'].join('/'))}catch(e){return}
  SP.ws=w;w.onmessage=e=>{if(tag!==SP.tag)return;let d;try{d=JSON.parse(e.data).data}catch(x){return}if(!d)return;const D=SP.C.data(),z=D[D.length-1];
    if(d.e=='kline'){const k=d.k;SP.q.set(k.t,{t:k.t,o:+k.o,h:+k.h,l:+k.l,c:+k.c,v:+k.v})}
    else if(d.e=='aggTrade'){const c=+d.p,b=z&&(SP.q.get(z.t)||z);if(b&&d.T<b.t+STEP[iv])SP.q.set(b.t,{...b,c,h:Math.max(b.h,c),l:Math.min(b.l,c)});T[s].p=c;NET.at=Date.now()}
    else if(d.bids)bookIn(d,1);feed()};
  w.onclose=()=>{if(tag===SP.tag)SP.poll=setTimeout(()=>{if(tag===SP.tag)spotLoad(true)},3000)}}
/* le marché envoie des dizaines de messages par seconde : tous comptent, l'écran se redessine au plus 5 fois par seconde */
function feed(){if(!SP.t)SP.t=setTimeout(()=>{SP.t=0;if(CUR!='spot'||!SP.C)return;[...SP.q.values()].sort((a,b)=>a.t-b.t).forEach(k=>SP.C.tick(k));SP.q.clear();spotPaint();if(SP.nb){SP.nb=0;bookPaint()}},200)}
function spotPaint(){const s=ST.sym,t=T[s];if(!$('px'))return;put($('px'),px(s,t.p),t.p);$('mxp').textContent=px(s,t.p);const q=pct(s),c=$('chg');c.textContent=pc(q);c.style.cssText=q>=0?'':'background:rgba(239,68,102,.15);color:#ef4466';
  $('hi').textContent=px(s,t.h);$('lo').textContent=px(s,t.l);$('vol').textContent=big(t.q);if(SP.C.view().hover==null)read();est()}
function read(k,i){const C=SP.C,D=C&&C.data();if(!D||!$('rt'))return;if(!k){i=D.length-1;k=D[i]}const s=ST.sym;if(!k){['rt','rp','rq','ro','rh','rl','rc2'].forEach(x=>$(x).textContent='');return}
  const q=(k.c/k.o-1)*100;$('rt').textContent=STEP[TF[ST.tf][0]]>=864e5?date(k.t):day(k.t);$('rp').textContent=pc(q);$('rp').className=q>=0?'up':'dn';$('rq').innerHTML=`Vol <b>${big(k.v)}</b> ${s}`;
  $('ro').textContent=px(s,k.o);$('rh').textContent=px(s,k.h);$('rl').textContent=px(s,k.l);$('rc2').textContent=px(s,k.c);let j=0;const m=C.maAt(i);MAS.forEach((x,n)=>{const e=$('m'+n);e.textContent=ST.ma[n]?(m[j]!=null?px(s,m[j]):'—'):'—';if(ST.ma[n])j++})}
function maPaint(){const l=MAS.map((m,i)=>i).filter(i=>ST.ma[i]);SP.C.ma(l.map(i=>MAS[i][0]),l)}
function maSet(i,b){ST.ma[i]=!ST.ma[i];b.setAttribute('aria-pressed',ST.ma[i]);maPaint();read()}
/* agrandir : la carte du graphique prend tout l'écran, puis retrouve sa place */
let hole=null;
function maxi(){const c=$('ch'),on=!c.classList.contains('max');if(on){hole=document.createElement('div');hole.style.height=c.offsetHeight+'px';c.replaceWith(hole);c.classList.add('max');document.querySelector('.phone').append(c);qa('.mxh .ib',c)[0].focus({preventScroll:true})}else{c.classList.remove('max');c.style.animation='none';hole.replaceWith(c);hole=null;$('mxb').focus({preventScroll:true})}}

/* ordre */
function setSide(s){ST.side=s;document.querySelector('.side .buy').classList.toggle('on',s=='buy');document.querySelector('.side .sell').classList.toggle('on',s=='sell');$('am').value='';est()}
function est(){const b=ST.side=='buy',s=ST.sym,p=T[s].p,v=parseFloat($('am').value)||0;$('alb').textContent=b?'MONTANT À DÉPENSER':'QUANTITÉ À VENDRE';$('au').textContent=b?'USDT':s;$('av').textContent=b?nf(BAL.USDT,2)+' USDT':qty(BAL[s],s);
  $('rc').textContent=b?nf(v/p,6)+' '+s:nf(v*p,2)+' USDT';const c=$('cta');c.className='cta '+ST.side;c.textContent=(b?'Acheter ':'Vendre ')+s}
function fill(p){const b=ST.side=='buy';$('am').value=+((b?BAL.USDT:BAL[ST.sym])*p/100).toFixed(8);est()}

/* carnet d'ordres : liste, ou profondeur cumulée */
function bookIn(d,later){SP.bids=d.bids.map(x=>[+x[0],+x[1]]);SP.asks=d.asks.map(x=>[+x[0],+x[1]]);if(later)SP.nb=1;else bookPaint()}
function bookView(){SP.D=null;$('ob').innerHTML='';bookPaint();if(ST.bk=='deep')deepLoad()}
function bookPaint(){const o=$('ob');if(!o)return;const s=ST.sym,B=SP.bids,A=SP.asks,sp=A[0]&&B[0]?`Écart ${px(s,A[0][0]-B[0][0])}`:'';
  if(ST.bk=='deep'){if(!SP.D){o.innerHTML='<div class="dp"><canvas id="dpc" role="img" aria-label="Profondeur du marché"></canvas></div>';SP.D=depth($('dpc'))}SP.D.draw();return}
  $('bkh').innerHTML='<span>Prix (USDT)</span><span>'+(sp||'')+'</span><span>Quantité ('+s+')</span>';
  if(!A.length){o.innerHTML='<p class="mu" style="padding:18px;text-align:center">Carnet indisponible</p>';return}
  const cum=l=>{let c=0;return l.slice(0,6).map(x=>[x[0],x[1],c+=x[1]])},a=cum(A),b=cum(B),m=Math.max(a[a.length-1][2],b[b.length-1][2]),d=T[s].p<100?1:4,
    row=(x,u)=>`<div class="bk2"><i style="background:${u?'#16b87a':'#ef4466'};transform:scaleX(${(x[2]/m).toFixed(3)})"></i><span class="${u?'up':'dn'}">${px(s,x[0])}</span><span>${nf(x[1],d)}</span></div>`;
  if(o.children.length!=13)o.innerHTML=a.map(x=>row(x)).reverse().join('')+'<div class="mid"></div>'+b.map(x=>row(x,1)).join('');
  else{const set=(e,x)=>{e.children[0].style.transform=`scaleX(${(x[2]/m).toFixed(3)})`;e.children[1].textContent=px(s,x[0]);e.children[2].textContent=nf(x[1],d)};a.forEach((x,i)=>set(o.children[5-i],x));b.forEach((x,i)=>set(o.children[7+i],x))}
  put(o.children[6],px(s,T[s].p),T[s].p)}
function deepLoad(){clearTimeout(SP.dt);if(ST.bk!='deep'||CUR!='spot'||document.hidden)return;const s=ST.sym,tag=SP.tag;J(`/depth?symbol=${PAIR[s]}&limit=1000`).then(d=>{if(tag!==SP.tag||ST.bk!='deep')return;const f=l=>{let c=0;return l.map(x=>[+x[0],c+=+x[1]])};SP.deep={b:f(d.bids),a:f(d.asks)};bookPaint()}).catch(()=>{}).then(()=>{if(tag===SP.tag)SP.dt=setTimeout(deepLoad,5000)})}
function depth(cv){const g=cv.getContext('2d');let hx=null;const W=()=>cv.clientWidth,H=()=>cv.clientHeight;
  const draw=()=>{const w=W(),h=H(),d=Math.min(3,devicePixelRatio||1),s=ST.sym,P=pal(),q=SP.deep;if(cv.width!=Math.round(w*d)||cv.height!=Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);g.font=FONT;g.textBaseline='middle';
    if(!q||!q.b.length){$('bkh').innerHTML='<span>&nbsp;</span>';g.fillStyle=P.ink;g.textAlign='center';g.fillText(NET.s=='off'?'Carnet indisponible':'Chargement',w/2,h/2);return}
    const m=(q.b[0][0]+q.a[0][0])/2,r=Math.min(m-q.b[q.b.length-1][0],q.a[q.a.length-1][0]-m),bt=h-22,X=p=>w/2+(p-m)/r*w/2,inn=l=>l.filter(x=>Math.abs(x[0]-m)<=r),B=inn(q.b),A=inn(q.a),mx=Math.max(B[B.length-1][1],A[A.length-1][1])*1.08,Y=v=>bt-v/mx*(bt-10);
    [[B,P.pos],[A,P.neg]].forEach(([l,c])=>{const tr=()=>{g.beginPath();g.moveTo(X(l[0][0]),bt);let y=bt;l.forEach(x=>{g.lineTo(X(x[0]),y);y=Y(x[1]);g.lineTo(X(x[0]),y)})};tr();g.lineTo(X(l[l.length-1][0]),bt);g.closePath();g.globalAlpha=.18;g.fillStyle=c;g.fill();g.globalAlpha=1;tr();g.strokeStyle=c;g.lineWidth=2;g.lineJoin='round';g.stroke()});
    g.fillStyle=P.ink;[[0,m-r],[1,m],[2,m+r]].forEach(([i,v])=>{const t=px(s,v);g.textAlign=['left','center','right'][i];g.fillText(t,[0,w/2,w][i],h-8)});g.textAlign='left';
    let t='<span>Écart '+px(s,q.a[0][0]-q.b[0][0])+'</span><span>'+big(B[B.length-1][1])+' / '+big(A[A.length-1][1])+' '+s+'</span>';
    if(hx!=null){const p=m+(hx-w/2)/(w/2)*r,l=p<m?B:A;let k=l[0];for(const x of l){if(p<m?x[0]>=p:x[0]<=p)k=x;else break}const cx=X(k[0]),cy=Y(k[1]);g.fillStyle=P.hair;for(let y=0;y<bt;y+=6)g.fillRect(cx,y,1,3);g.beginPath();g.arc(cx,cy,6,0,7);g.fillStyle=P.surface;g.fill();g.beginPath();g.arc(cx,cy,4,0,7);g.fillStyle=p<m?P.pos:P.neg;g.fill();t=`<span>${p<m?'Achats':'Ventes'} jusqu'à <b style="color:var(--tx)">${px(s,k[0])}</b></span><span><b style="color:var(--tx)">${big(k[1])}</b> ${s}</span>`}
    $('bkh').innerHTML=t};
  const mv=e=>{const r=cv.getBoundingClientRect();hx=Math.max(0,Math.min(r.width,e.clientX-r.left));draw()};cv.addEventListener('pointermove',mv);cv.addEventListener('pointerdown',mv);['pointerleave','pointerup','pointercancel'].forEach(k=>cv.addEventListener(k,e=>{if(k!='pointerup'||e.pointerType!='mouse'){hx=null;draw()}}));return{draw}}

/* ---------- activité : reçu et envoyé, jour par jour (opérations d'exemple) ---------- */
const OPS=(n=>[[4,45.75],[9,-15],[n-1,300],[n-1,0],[n,120],[n,-25.5]])(22);
function bars(){const e=$('bars'),n=22,w=318/n,by={};OPS.forEach(([d,v])=>{const o=by[d]=by[d]||{i:0,o:0};if(v>0)o.i+=v;else o.o-=v});const Y=v=>v?Math.max(4,Math.sqrt(v/300)*62):0;
  e.innerHTML=`<rect x="0" y="74" width="318" height="1" fill="var(--br)"/>`+Array.from({length:n},(_,i)=>{const o=by[i+1]||{i:0,o:0},x=i*w+w*.2,W=w*.6;return `<g data-d="${i+1}"><rect x="${i*w}" y="0" width="${w}" height="112" fill="transparent"/><rect x="${x}" y="${72-Y(o.i)}" width="${W}" height="${Y(o.i)}" rx="2.5" fill="var(--ok)"/><rect x="${x}" y="77" width="${W}" height="${Y(o.o)}" rx="2.5" fill="var(--ko)"/></g>`}).join('');
  const t0=$('bart').textContent,at=v=>{qa('g',e).forEach(g=>g.style.opacity=v&&g.dataset.d!=v?.35:1);const o=by[v];$('bart').textContent=v?`${v} déc. · reçu ${nf(o?o.i:0,3).replace('.',',')} · envoyé ${nf(o?o.o:0,3).replace('.',',')}`:t0},mv=x=>{const r=e.getBoundingClientRect();at(Math.max(1,Math.min(n,Math.ceil((x.clientX-r.left)/r.width*n))))};
  e.addEventListener('pointermove',mv);e.addEventListener('pointerdown',mv);['pointerleave','pointercancel'].forEach(k=>e.addEventListener(k,()=>at(0)))}

document.querySelector('.sb').innerHTML=SBAR;
addEventListener('hashchange',()=>{const p=location.hash.slice(1);if(S[p]&&p!=CUR)go(p)});
go(location.hash.slice(1)||'home');sync().then(ok=>{stream();if(ok)sparks()});
