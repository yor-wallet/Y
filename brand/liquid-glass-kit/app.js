(() => {
  const OPS = [
    { id:'ooredoo',  name:'Ooredoo',  brand:'#ed1c24', logo:'logos/ooredoo.svg',  num:'+968 9123 4567', plan:'prepaid',  balance:12.450, data:'18.2 GB', bill:0 },
    { id:'omantel',  name:'Omantel',  brand:'#283d90', logo:'logos/omantel.svg',  num:'+968 9987 6543', plan:'postpaid', balance:3.200,  data:'40 GB',   bill:18.750 },
    { id:'vodafone', name:'Vodafone', brand:'#e60000', logo:'logos/vodafone.svg', num:'+968 7712 3344', plan:'prepaid',  balance:7.800,  data:'9.6 GB',  bill:0 },
    { id:'orange',   name:'Orange',   brand:'#ff7900', logo:'logos/orange.svg',   num:'+968 7290 1188', plan:'postpaid', balance:5.125,  data:'25 GB',   bill:11.400 },
  ];
  const fmt = n => n.toFixed(3);
  const $ = s => document.querySelector(s);
  const ICON = {
    send:'<svg viewBox="0 0 24 24"><path d="M7 7h13l-4-4M17 17H4l4 4"/></svg>',
    bill:'<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrow:'<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    check:'<svg viewBox="0 0 48 48"><path d="M12 25l8 8 16-17"/></svg>',
  };
  const activity = [
    { op:'omantel', t:'Bill payment', s:'Today, 8:12 PM', a:-14.500, k:'bill' },
    { op:'ooredoo', t:'Credit sent to +968 9555 0101', s:'Yesterday', a:-2.000, k:'send' },
    { op:'orange',  t:'Bill payment', s:'28 Nov', a:-9.900, k:'bill' },
  ];

  // Chromium supports SVG filters inside backdrop-filter → true refraction
  const isChromium = !!window.chrome && /Chrome|Chromium|Edg/.test(navigator.userAgent) && !/iPhone|iPad/.test(navigator.userAgent);
  if (isChromium) document.documentElement.classList.add('refract');

  // clock
  const tick = () => { const d=new Date(); $('#clock').textContent = d.getHours()%12||12 + ''; $('#clock').textContent = `${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')}`; };
  tick(); setInterval(tick, 30000);

  /* ---------- render ---------- */
  function renderTotal(){
    const total = OPS.reduce((s,o)=>s+o.balance,0);
    animateNum($('#total'), total);
    $('#bars').innerHTML = OPS.map(o=>`<i style="flex-grow:${o.balance};background:${o.brand}"></i>`).join('');
  }
  function animateNum(el, to){
    const from = parseFloat(el.textContent)||0, t0=performance.now(), D=900;
    const step = t => { const p=Math.min(1,(t-t0)/D), e=1-Math.pow(1-p,4); el.textContent = fmt(from+(to-from)*e); if(p<1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function renderOps(){
    $('#ops').innerHTML = OPS.map((o,i)=>`
      <article class="glass op" data-light data-plan="${o.plan}" style="--brand:${o.brand};animation-delay:${i*70}ms" aria-label="${o.name}">
        <div class="op-head">
          <div class="logo ${o.id==='orange'?'orange':''}"><img src="${o.logo}" alt="${o.name} logo"></div>
          <div class="op-meta"><div class="op-name">${o.name}</div><div class="op-num">${o.num}</div></div>
          <span class="op-plan">${o.plan}</span>
        </div>
        <div class="op-stats">
          <div class="stat"><small>Credit balance</small><b>${fmt(o.balance)} <small>OMR</small></b></div>
          ${o.plan==='postpaid'
            ? `<div class="stat"><small>Bill due</small><b class="${o.bill?'due':''}">${o.bill?fmt(o.bill):'Paid'} ${o.bill?'<small>OMR</small>':''}</b></div>`
            : `<div class="stat"><small>Data left</small><b>${o.data}</b></div>`}
        </div>
        <div class="op-actions">
          <button class="act ghost" data-act="transfer" data-op="${o.id}">${ICON.send}Transfer</button>
          <button class="act primary" data-act="bill" data-op="${o.id}">${ICON.bill}Pay bill</button>
        </div>
      </article>`).join('');
    applyFilter(); bindLight();
  }
  function renderActivity(){
    $('#activity').innerHTML = activity.slice(0,4).map(r=>{
      const o = OPS.find(x=>x.id===r.op);
      return `<div class="row" style="--brand:${o.brand}"><span class="ri">${ICON[r.k]}</span>
        <span class="rt"><b>${r.t}</b><small>${o.name} · ${r.s}</small></span>
        <span class="ra">${fmt(r.a)}</span></div>`;
    }).join('');
  }

  /* ---------- filter segmented ---------- */
  let filter='all';
  function applyFilter(){
    document.querySelectorAll('.op').forEach(c=>c.classList.toggle('hide', filter!=='all' && c.dataset.plan!==filter));
  }
  document.querySelectorAll('.seg button').forEach((b,i)=>b.addEventListener('click',()=>{
    document.querySelectorAll('.seg button').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-selected','false')});
    b.classList.add('on'); b.setAttribute('aria-selected','true');
    $('#segPill').style.transform=`translateX(${i*100}%)`;
    filter=b.dataset.f; applyFilter();
  }));

  /* ---------- tab bar lens ---------- */
  const tabs=[...document.querySelectorAll('.tabbar button')];
  function setTab(i){ tabs.forEach(t=>t.classList.remove('on')); tabs[i].classList.add('on'); $('#tabLens').style.transform=`translateX(${i*100}%)`; }
  tabs.forEach((t,i)=>t.addEventListener('click',()=>{
    setTab(i);
    if(t.dataset.quick) openSheet(t.dataset.quick, OPS[0].id, true);
    if(i===3) toast('Profile is coming soon');
  }));

  /* ---------- sheet flows ---------- */
  const sheet=$('#sheet'), scrim=$('#scrim'), body=$('#sheetBody');
  let state={};
  function openSheet(kind, opId, picker=false){
    state={kind, opId, picker, amount:null};
    draw();
    sheet.classList.add('on'); scrim.classList.add('on');
    setTimeout(()=>sheet.querySelector('input')?.focus({preventScroll:true}),450);
  }
  function closeSheet(){ sheet.classList.remove('on'); scrim.classList.remove('on'); setTab(0); }
  scrim.addEventListener('click',closeSheet);
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeSheet(); });

  function draw(){
    const o=OPS.find(x=>x.id===state.opId);
    sheet.style.setProperty('--brand',o.brand);
    const picker = `<div class="op-pick" role="radiogroup" aria-label="Operator">${OPS.map(x=>`<button role="radio" aria-checked="${x.id===o.id}" class="${x.id===o.id?'on':''}" style="--brand:${x.brand}" data-pick="${x.id}">${x.name}</button>`).join('')}</div>`;
    const head = (title,sub)=>`<div class="sh-head"><div class="logo ${o.id==='orange'?'orange':''}" style="width:${o.id==='orange'?44:84}px;height:44px"><img src="${o.logo}" alt="${o.name} logo"></div>
      <div><h3 id="sheetTitle">${title}</h3><p>${sub}</p></div><button class="close" aria-label="Close" data-close>${ICON.x}</button></div>`;

    if(state.kind==='transfer'){
      body.innerHTML = head('Credit transfer', `${o.name} · balance ${fmt(o.balance)} OMR`) + picker + `
        <label class="field"><span>Recipient ${o.name} number</span><input id="rcpt" inputmode="tel" placeholder="+968 9XXX XXXX" autocomplete="tel"></label>
        <div class="field"><span>Amount (OMR)</span></div>
        <div class="amts">${[0.5,1,2,5].map(a=>`<button data-amt="${a}">${a}</button>`).join('')}</div>
        <p class="note">A 0.050 OMR service fee applies. Transfers are instant between ${o.name} lines.</p>
        <p class="err" id="err"></p>
        ${slider('Slide to send credit')}`;
    } else {
      const due = o.bill || +(4 + Math.random()*16).toFixed(3);
      state.due=due;
      body.innerHTML = head('Bill payment', `${o.name} · ${o.plan==='postpaid'?'postpaid account':'top-up or pay a bill'}`) + picker + `
        <label class="field"><span>Account / service number</span><input id="acct" inputmode="numeric" value="${o.num.replace(/\D/g,'').slice(3)}" placeholder="Account number"></label>
        <div class="bill">
          <div class="l"><span>Billing period</span><b>Nov 2026</b></div>
          <div class="l"><span>Plan charges</span><b>${fmt(due*0.95)}</b></div>
          <div class="l"><span>VAT 5%</span><b>${fmt(due*0.05)}</b></div>
          <div class="l tot"><span>Total due</span><b>${fmt(due)} OMR</b></div>
        </div>
        <p class="note">Paid from Apple Pay · Visa ···· 4821</p>
        <p class="err" id="err"></p>
        ${slider(`Slide to pay ${fmt(due)} OMR`)}`;
    }
    bindSheet();
  }
  const slider = label => `<div class="slider" id="slider"><span class="fill"></span><span class="txt">${label}</span><span class="knob" role="button" tabindex="0" aria-label="${label}">${ICON.arrow}</span></div>`;

  function bindSheet(){
    body.querySelector('[data-close]').onclick=closeSheet;
    body.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{ state.opId=b.dataset.pick; draw(); });
    body.querySelectorAll('[data-amt]').forEach(b=>b.onclick=()=>{
      body.querySelectorAll('[data-amt]').forEach(x=>x.classList.remove('on')); b.classList.add('on'); state.amount=+b.dataset.amt; $('#err').textContent='';
    });
    const s=$('#slider'), knob=s.querySelector('.knob'), fill=s.querySelector('.fill');
    let x0=0, dx=0, drag=false; const max=()=>s.clientWidth-62;
    const set=v=>{ knob.style.transform=`translateX(${v}px)`; fill.style.width=`${v+62}px`; };
    const reset=()=>{ knob.style.transition=fill.style.transition='all .45s cubic-bezier(.2,.9,.25,1.15)'; set(0); setTimeout(()=>knob.style.transition=fill.style.transition='',460); };
    knob.addEventListener('pointerdown',e=>{ if(!validate()) return; drag=true; x0=e.clientX; knob.setPointerCapture(e.pointerId); });
    knob.addEventListener('pointermove',e=>{ if(!drag) return; dx=Math.max(0,Math.min(max(),e.clientX-x0)); set(dx); });
    knob.addEventListener('pointerup',()=>{ if(!drag) return; drag=false; if(dx>max()*0.85){ set(max()); complete(); } else reset(); dx=0; });
    knob.addEventListener('keydown',e=>{ if((e.key==='Enter'||e.key===' ') && validate()){ e.preventDefault(); set(max()); complete(); }});
  }
  function validate(){
    const err=$('#err');
    if(state.kind==='transfer'){
      const n=($('#rcpt').value||'').replace(/\D/g,'');
      if(n.length<8){ err.textContent='Enter a valid 8-digit Omani mobile number.'; return false; }
      if(!state.amount){ err.textContent='Choose an amount to send.'; return false; }
      const o=OPS.find(x=>x.id===state.opId);
      if(state.amount+0.05>o.balance){ err.textContent='Insufficient balance for this transfer.'; return false; }
    } else {
      if(($('#acct').value||'').replace(/\D/g,'').length<6){ err.textContent='Enter a valid account number.'; return false; }
    }
    err.textContent=''; return true;
  }
  function complete(){
    const o=OPS.find(x=>x.id===state.opId);
    let title, msg;
    if(state.kind==='transfer'){
      const to=$('#rcpt').value.trim();
      o.balance -= state.amount+0.05;
      activity.unshift({op:o.id,t:`Credit sent to ${to}`,s:'Just now',a:-(state.amount),k:'send'});
      title='Credit sent'; msg=`${fmt(state.amount)} OMR sent to ${to} on ${o.name}.`;
    } else {
      o.bill=0;
      activity.unshift({op:o.id,t:'Bill payment',s:'Just now',a:-state.due,k:'bill'});
      title='Bill paid'; msg=`${fmt(state.due)} OMR paid to ${o.name}. Receipt sent to your email.`;
    }
    setTimeout(()=>{
      body.innerHTML=`<div class="done"><div class="ring">${ICON.check}</div><h3>${title}</h3><p>${msg}</p><button class="btn-wide" data-close>Done</button></div>`;
      body.querySelector('[data-close]').onclick=closeSheet;
      renderOps(); renderActivity(); renderTotal();
      toast(`${o.name} · ${title}`);
    },250);
  }

  $('#ops').addEventListener('click',e=>{ const b=e.target.closest('[data-act]'); if(b) openSheet(b.dataset.act,b.dataset.op); });

  let tt; function toast(m){ const t=$('#toast'); t.textContent=m; t.classList.add('on'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('on'),2200); }

  /* ---------- dynamic light reflections ---------- */
  let lightX=.3, lightY=-.1; // normalized light source position in viewport
  function paintLight(){
    document.querySelectorAll('[data-light]').forEach(el=>{
      const r=el.getBoundingClientRect(); if(r.bottom<0||r.top>innerHeight) return;
      const lx=lightX*innerWidth, ly=lightY*innerHeight;
      el.style.setProperty('--lx', `${lx-r.left}px`);
      el.style.setProperty('--ly', `${ly-r.top}px`);
      const ang=Math.atan2(ly-(r.top+r.height/2), lx-(r.left+r.width/2))*180/Math.PI+90;
      el.style.setProperty('--ang', ang.toFixed(1));
    });
  }
  let raf; const queue=()=>{ cancelAnimationFrame(raf); raf=requestAnimationFrame(paintLight); };
  function bindLight(){ queue(); }
  addEventListener('pointermove',e=>{ lightX=e.clientX/innerWidth; lightY=e.clientY/innerHeight; queue(); },{passive:true});
  addEventListener('deviceorientation',e=>{ if(e.gamma==null) return; lightX=.5+e.gamma/60; lightY=.1+(e.beta-45)/90; queue(); },{passive:true});
  $('#app').addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue);
  // idle drift so reflections stay alive without input
  let idle=true, t0=performance.now();
  addEventListener('pointermove',()=>{ idle=false; clearTimeout(window.__it); window.__it=setTimeout(()=>idle=true,3000); },{passive:true});
  (function drift(t){ if(idle){ const k=(t-t0)/4000; lightX=.5+Math.cos(k)*.45; lightY=.15+Math.sin(k*1.3)*.25; paintLight(); } requestAnimationFrame(drift); })(t0);

  renderOps(); renderActivity(); renderTotal();
})();
