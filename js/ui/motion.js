'use strict';

/* ============================================================
   Amvora — MOTION (14.10.0): feedback you can feel, in real time.
   Presentation only: nothing here changes what an action does; ids, data-* and handlers are untouched.
   - segmented controls: a yellow pill glides to the chosen option (also when the screen re-renders)
   - live numbers: prices, percentages and the balance flash green / red when they move; the balance and the main price roll to the new value
   - live lists: market rows are patched in place when a tick arrives (no flicker, the sparklines are not redrawn)
   - live status: the « live » dot keeps pulsing across updates instead of restarting
   - alerts: the bell rings and its badge pops when a notification arrives; copy buttons confirm with a pop
   - pull to refresh (touch): the arch fills as you pull, the coin spins while the prices reload
   Under « reduce motion » everything is reduced to a short colour change; heavy effects are off on low-power phones (html.w-lite).
   ============================================================ */
const MOTION = (() => {
  const D = document, ROOT = D.documentElement;
  const reduced = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch(e){ return false; } };
  const fail = e => { try { console.error('[motion]', e); } catch(_){ /* rien */ } };
  const raf = f => requestAnimationFrame(f);
  const haptic = k => { try { if (typeof UIKit !== 'undefined' && UIKit.haptic) UIKit.haptic(k); } catch(e){ /* rien */ } };

  /* ---------------------------------------------------------- 1. segmented controls ---------------------------------------------------------- */
  const lastPill = new Map();
  function pillKey(g){
    const scr = g.closest('.screen'), all = scr ? [...scr.querySelectorAll('.chips')] : [g];
    return (scr ? scr.id : '') + ':' + all.indexOf(g) + ':' + g.querySelectorAll(':scope > .chip').length;
  }
  function place(g){
    const on = g.querySelectorAll(':scope > .chip[aria-pressed="true"]');
    if (on.length !== 1 || !g.offsetWidth){ g.removeAttribute('data-pill'); return; }
    let p = g.querySelector(':scope > .chip-pill');
    if (!p){ p = D.createElement('i'); p.className = 'chip-pill'; p.setAttribute('aria-hidden', 'true'); g.insertBefore(p, g.firstChild); }
    const chip = on[0], k = pillKey(g), l = chip.offsetLeft, w = chip.offsetWidth, prev = lastPill.get(k);
    if (!p.__ready){
      p.__ready = true;
      p.style.transition = 'none';
      if (prev && !reduced()){ p.style.width = prev.w + 'px'; p.style.transform = 'translateX(' + prev.l + 'px)'; void p.offsetWidth; }   /* the screen was re-rendered: start where the pill was */
      else { p.style.width = w + 'px'; p.style.transform = 'translateX(' + l + 'px)'; }
      void p.offsetWidth;
      p.style.transition = '';
    }
    g.setAttribute('data-pill', '1');
    p.style.width = w + 'px'; p.style.transform = 'translateX(' + l + 'px)';
    if (prev && (prev.l !== l || prev.w !== w) && p.__ready && !reduced()) haptic('tap');
    lastPill.set(k, { l, w });
  }
  function placeAll(root){ (root || D).querySelectorAll('.chips').forEach(g => { try { place(g); } catch(e){ fail(e); } }); }

  /* ---------------------------------------------------------- 2. live numbers ---------------------------------------------------------- */
  const LIVE_SEL = '[data-omx-v],[data-omx-p],[data-omx-total],.omx-ap';
  const prev = new Map(), prevTxt = new Map(), busy = new Set(), quiet = {}, masked = new Set();
  let lastScreen = '';
  /* 20.1.1.2 — the text the app wrote, without the digit overlay drawn above it */
  const isOdo = x => x.nodeType === 1 && x.classList.contains('m-odo');
  const own = el => { let s = ''; for (const x of el.childNodes) if (!isOdo(x)) s += x.textContent; return s; };
  /* the app writes a live figure through these: nothing is written when the figure did not change (a running roll is not cut),
     and a roll still on screen is stopped before new text replaces it (no frame with an invisible figure) */
  function setText(el, txt){ if (!el || own(el) === txt) return false; stopOdo(el); el.textContent = txt; return true; }
  function setHTML(el, html){ if (!el || el.__html === html) return false; stopOdo(el); el.innerHTML = html; el.__html = html; return true; }
  const num = s => { const m = String(s).replace(/[  \s,]/g, '').match(/[-+−]?\d+(?:\.\d+)?/); return m ? parseFloat(m[0].replace('−', '-')) : NaN; };
  function keyOf(el){
    const scr = el.closest('.screen'), id = scr ? scr.id : '';
    if (el.hasAttribute('data-omx-total')) return id + ':total';
    const v = el.getAttribute('data-omx-v'); if (v) return id + ':v:' + v + ':' + (el.getAttribute('data-omx-q') || '') + (el.classList.contains('omx-ap') ? ':ap' : '');
    const p = el.getAttribute('data-omx-p'); if (p) return id + ':p:' + p;
    return id + ':' + el.className;
  }
  /* 20.1.1.2: the cue restarts through the animation itself (no forced layout per figure: a batch of ticks reads the layout once) */
  function flash(el, dir){
    const on = dir > 0 ? 'lv-up' : 'lv-dn', name = dir > 0 ? 'lvUp' : 'lvDn';
    el.classList.remove(dir > 0 ? 'lv-dn' : 'lv-up');
    let again = false;
    if (el.classList.contains(on)){ try { el.getAnimations().forEach(a => { if (a.animationName === name){ a.currentTime = 0; a.play(); again = true; } }); } catch(e){ /* rien */ } }
    if (!again){ if (el.classList.contains(on)){ el.classList.remove(on); void el.offsetWidth; } el.classList.add(on); }
    clearTimeout(el.__lvT); el.__lvT = setTimeout(() => el.classList.remove('lv-up', 'lv-dn'), 1000);
  }
  /* the figure rolls to its new value: « $2,850.83 » (decimals in a lighter span) or any text with one number in it.
     A newer value arriving mid-roll starts from what is on screen (no jump back), and only one roll runs per element (token). */
  function roll(el, from, to){
    if (reduced() || !isFinite(from) || !isFinite(to) || Math.abs(to - from) < 1e-9) return;       /* text only: cheap, so also on low-power phones */
    const dec = el.querySelector(':scope > .lt-dec, :scope > small'), first = el.firstChild, structured = !!(dec && first && first.nodeType === 3);   /* 19.1.0: board 04 writes « .68 » in <small> */
    const finalText = el.textContent, finalInt = structured ? first.textContent : null, finalDec = structured ? dec.textContent : null;
    const nm = /[-+\u2212]?\d[\d,]*(?:\.\d+)?/.exec(structured ? finalInt + finalDec : finalText);
    if (!nm) return;
    const decimals = (nm[0].split('.')[1] || '').length;
    const fmt = v => v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    const t0 = performance.now(), dur = 600, ease = x => 1 - (1 + 7 * x) * Math.exp(-7 * x), token = el.__rt = (el.__rt || 0) + 1;   /* 16.0.0: critically damped, the physics of every other motion */
    busy.add(el); el.__w = null;                                          /* a stale marker from an aborted roll must not abort this one */
    const write = v => {
      el.__cur = v;
      if (structured){ const s = fmt(Math.abs(v)).split('.'); first.textContent = finalInt.replace(/[-+\u2212]?\d[\d,]*/, (v < 0 ? '-' : '') + s[0]); dec.textContent = s[1] ? '.' + s[1] : ''; el.__w = el.textContent; }
      else { el.textContent = finalText.replace(nm[0], fmt(v)); el.__w = el.textContent; }
    };
    const step = now => {
      if (el.__rt !== token || !el.isConnected){ if (el.__rt === token) busy.delete(el); return; }
      if (el.__w != null && el.textContent !== el.__w){ busy.delete(el); raf(() => check(el)); return; }       /* the app wrote a newer value meanwhile: let it win */
      const k = Math.max(0, Math.min(1, (now - t0) / dur));
      if (k < 1){ write(from + (to - from) * ease(k)); raf(step); return; }
      if (structured){ first.textContent = finalInt; dec.textContent = finalDec; } else el.textContent = finalText;
      el.__w = null; el.__cur = null; busy.delete(el);
    };
    raf(step);
  }
  /* 16.0.0 \u2014 the balance changes digit by digit, like Revolut or Stocks: each digit that changed slides out and its new value slides in
     (up when the balance grows, down when it falls), from the right, 22 ms apart, on the snappy spring. The text the app wrote stays in
     the element (screen readers read it, layout does not move); a light overlay draws the motion above it and is removed at the end. */
  function stopOdo(el){
    const s = el.__odo; if (!s) return;
    el.__odo = null; clearTimeout(s.t); s.anims.forEach(a => { try { a.cancel(); } catch(e){ /* rien */ } });
    if (s.ov.isConnected) s.ov.remove();
    el.classList.remove('m-odo-on');
  }
  /* 20.1.1.2 — physical alignment of a figure (the overlay is always laid out left to right, like the figure itself) */
  function alignOf(cs){
    const a = cs.textAlign, rtl = cs.direction === 'rtl';
    if (a === 'left' || a === 'right' || a === 'center') return a;
    if (/right/.test(a)) return 'right'; if (/left/.test(a)) return 'left'; if (/center/.test(a)) return 'center';
    if (a === 'end') return rtl ? 'left' : 'right';
    return rtl ? 'right' : 'left';                                   /* start, justify */
  }
  /* pre (20.1.1.2): { skip, align } read before any write of the batch (no style recalculation between two overlays).
     The overlay and its cells are custom tags (m-odo, m-od…): the rules of the screens that style every <span> of a row (display:block,
     a smaller size) do not reach them, so the digits stay on one line at the size of the figure. The figure keeps its colour (its own text
     is hidden with text-fill, which no screen sets): the overlay inherits it, the green / red cue of a tick included. */
  function odometer(el, fromStr, toStr, dir, pre){
    if (reduced() || !el.animate || !toStr || fromStr === toStr) return false;
    stopOdo(el);
    let p = pre;
    if (!p){ const cs = getComputedStyle(el); p = { skip: cs.display === 'none' || /text/.test(cs.backgroundClip || cs.webkitBackgroundClip || ''), align: alignOf(cs) }; }
    if (p.skip) return false;
    const dec = el.querySelector(':scope > .lt-dec, :scope > small'), decLen = dec ? dec.textContent.length : 0, dTag = dec && dec.tagName === 'SMALL' ? ['<small>', '</small>'] : ['<span class="lt-dec">', '</span>'];
    const n = toStr.length, m = fromStr ? fromStr.length : 0, cells = [];
    const esc = c => c === '<' ? '&lt;' : c === '&' ? '&amp;' : c === '>' ? '&gt;' : c;
    /* pieces: a run of fixed characters (m-ot) or one rolling digit (m-od), each marked with the place of its first character (data-i) */
    let html = '', run = '', runAt = 0, runDec = false;
    const put = (s, inDec) => { html += inDec ? dTag[0] + s + dTag[1] : s; };
    const flush = () => { if (run){ put('<m-ot class="m-ot" data-i="' + runAt + '">' + run + '</m-ot>', runDec); run = ''; } };
    for (let i = 0; i < n; i++){
      const ch = toStr[i], j = m - (n - i), old = fromStr && j >= 0 ? fromStr[j] : null, inDec = i >= n - decLen;
      const moves = /\d/.test(ch) && (fromStr == null || old !== ch);
      if (moves){
        flush(); cells.push(i);
        put('<m-od class="m-od" data-i="' + i + '"><m-on class="m-od-n">' + ch + '</m-on>' + (old && /\d/.test(old) ? '<m-oo class="m-od-o">' + old + '</m-oo>' : '') + '</m-od>', inDec);
      } else {
        if (run && runDec !== inDec) flush();
        if (!run){ runAt = i; runDec = inDec; }
        run += esc(ch);
      }
    }
    flush();
    if (!cells.length) return false;
    const ov = D.createElement('m-odo'); ov.className = 'm-odo'; ov.setAttribute('aria-hidden', 'true'); ov.style.setProperty('text-align', 'left', 'important'); ov.innerHTML = html;   /* placed by fit() */
    el.classList.add('m-odo-on'); el.appendChild(ov);
    const S = (typeof IOS !== 'undefined' && IOS.SPR) ? IOS.SPR.snappy : { css: 'cubic-bezier(.2,.8,.2,1)', ms: 360 };
    const up = dir >= 0 ? 1 : -1, anims = [];
    const order = cells.slice().reverse();                 /* from the right: cents first, like a counter */
    ov.querySelectorAll('.m-od').forEach(c => {
      const k = order.indexOf(+c.getAttribute('data-i')), delay = Math.max(0, k) * 22, nw = c.firstChild, od = c.querySelector('.m-od-o');
      anims.push(nw.animate([{ transform: 'translate3d(0,' + (up * 62) + '%,0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: S.ms, delay, easing: S.css, fill: 'backwards' }));
      if (od) anims.push(od.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate3d(0,' + (-up * 62) + '%,0)', opacity: 0 }], { duration: Math.round(S.ms * .8), delay, easing: S.css, fill: 'forwards' }));
    });
    const total = S.ms + (cells.length - 1) * 22 + 40;
    el.__odo = { el, ov, anims, n, align: p.align || 'left', t: setTimeout(() => { if (el.__odo && el.__odo.ov === ov) stopOdo(el); }, total) };
    toFit.push(el.__odo);
    return true;
  }
  /* 20.1.1.2 — each piece of the overlay is put on the same character of the figure, measured. A run of text ends on a layout unit
     (1/64 px) before the next box, while the figure's own run does not: unplaced, the pieces drifted by 1/64 px per piece (up to
     0.09 px on a price), and the glyphs changed when the overlay went. One read of the layout for all the overlays of a batch, then
     the margins. A figure on two lines, or drawn out of order, rolls no digits (it just takes its value). */
  const toFit = [];
  function fitRead(s){
    const { el, ov } = s;
    if (el.__odo !== s || !ov.isConnected) return null;
    const xs = [], rg = D.createRange(), tw = D.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let top = null, bot = null, oneLine = true;
    for (let t = tw.nextNode(); t; t = tw.nextNode()){
      if (ov.contains(t)) continue;
      for (let k = 0; k < t.length; k++){
        rg.setStart(t, k); rg.setEnd(t, k + 1); const q = rg.getBoundingClientRect(); xs.push(q.left);
        if (top == null){ top = q.top; bot = q.bottom; } else if (q.top >= bot || q.bottom <= top) oneLine = false;   /* smaller decimals overlap the line, a second line does not */
      }
    }
    const pieces = [...ov.querySelectorAll('.m-ot, .m-od')];
    if (xs.length !== s.n || !pieces.length) return () => { ov.style.setProperty('text-align', s.align, 'important'); };      /* not the expected text: aligned as before */
    if (!oneLine) return () => stopOdo(el);
    for (let i = 1; i < xs.length; i++) if (xs[i] < xs[i - 1] - 0.5) return () => stopOdo(el);
    const at = pieces.map(x => x.getBoundingClientRect().left);
    return () => {
      let moved = 0;
      pieces.forEach((x, k) => {
        const d = Math.round((xs[+x.getAttribute('data-i')] - at[k] - moved) * 64) / 64;            /* layout units: exact */
        if (d){ x.style.setProperty('margin-left', d + 'px', 'important'); moved += d; }      /* important: the screens zero every margin with !important */
      });
    };
  }
  function fitAll(){
    if (!toFit.length) return;
    const writes = toFit.splice(0).map(s => { try { return fitRead(s); } catch(e){ fail(e); return null; } });   /* all the reads… */
    writes.forEach(w => { if (w) try { w(); } catch(e){ fail(e); } });                                             /* …then the margins */
  }
  /* 20.1.1.2 \u2014 every live figure (balance, values and prices of the lists, percentages, price of an asset) changes digit by digit, in real time.
     plan() only READS (text, screen, place, colour) and returns the writes to make: a batch of figures costs one style and layout pass.
     Only what can be seen moves: a figure of a hidden screen, under the bottom of the screen or above its top just takes its new value. */
  function plan(el, vh){
    if (!el.isConnected) return null;
    const orphan = el.classList.contains('m-odo-on') && !el.querySelector(':scope > .m-odo');       /* the app replaced the text under a running roll */
    const done = orphan ? () => stopOdo(el) : null;
    const txt = own(el), k = keyOf(el), isTotal = el.hasAttribute('data-omx-total');
    if (el.hasAttribute('data-omx-mask') || /\u2022/.test(txt)){ if (isTotal){ masked.add(k); return () => stopOdo(el); } return done; }
    if (busy.has(el) && txt === el.__w) return null;                                            /* our own counting roll writing its in-between figures */
    const v = num(txt); if (!isFinite(v)) return done;
    const old = prev.get(k), was = el.__txt != null ? el.__txt : prevTxt.get(k);
    prev.set(k, v); prevTxt.set(k, txt); el.__txt = txt;
    const scr = el.closest('.screen'), shown = !scr || scr.classList.contains('active');
    if (masked.has(k)){ masked.delete(k); return isTotal && shown ? () => { stopOdo(el); odometer(el, null, txt, 1); } : done; }   /* the eye: the digits rise into view */
    if (old == null || old === v || was === txt) return done;
    if (!shown || (scr && quiet[scr.id] && Date.now() < quiet[scr.id])) return () => stopOdo(el);   /* hidden, or just arrived on this screen: no flash of every value */
    const r = el.getBoundingClientRect(); if (r.bottom <= 0 || r.top >= vh || !r.width) return () => stopOdo(el);
    const cs = getComputedStyle(el), pre = { skip: cs.display === 'none' || /text/.test(cs.backgroundClip || cs.webkitBackgroundClip || ''), align: alignOf(cs) };
    let mid = null;
    if (busy.has(el)){ mid = el.__cur; el.__rt = (el.__rt || 0) + 1; el.__w = null; busy.delete(el); }   /* a counting roll was running: chain from the figure shown */
    const dir = v > old ? 1 : -1;
    return () => {
      flash(el, dir);
      if (!odometer(el, was || null, txt, dir, pre) && (isTotal || el.classList.contains('omx-ap'))) roll(el, mid != null ? mid : old, v);
    };
  }
  function check(el){ const j = plan(el, window.innerHeight || 800); if (j) j(); fitAll(); }
  function checkAll(els){
    const vh = window.innerHeight || 800, jobs = [];
    els.forEach(el => { try { const j = plan(el, vh); if (j) jobs.push(j); } catch(e){ fail(e); } });     /* all the reads first\u2026 */
    jobs.forEach(j => { try { j(); } catch(e){ fail(e); } });                                              /* \u2026then all the writes */
    fitAll();                                                                                              /* the new overlays: one read, then their margins */
  }

  /* ---------------------------------------------------------- 3. live lists and status, patched in place ---------------------------------------------------------- */
  /* html = the freshly rendered rows. Same assets in the same order -> only the numbers change (flash, no flicker, sparklines kept). Otherwise -> replaced. */
  function patchList(host, html){
    const tpl = D.createElement('template'); tpl.innerHTML = html;
    const nu = [...tpl.content.querySelectorAll('[data-omx-asset]')], old = [...host.querySelectorAll('[data-omx-asset]')];
    const same = nu.length > 0 && nu.length === old.length && !tpl.content.querySelector('.omx-empty') && !host.querySelector('.omx-empty') &&
      nu.every((n, i) => n.getAttribute('data-omx-asset') === old[i].getAttribute('data-omx-asset'));
    if (!same){ host.innerHTML = html; return false; }
    nu.forEach((n, i) => {
      const o = old[i];
      for (const sel of ['[data-omx-v]', '[data-omx-p]']){
        const a = n.querySelector(sel), b = o.querySelector(sel);
        if (a && b){
          setText(b, a.textContent);                                                     /* 20.1.1.2: only a changed figure is written (a running roll is not cut) */
          const keep = ['lv-up', 'lv-dn', 'm-odo-on'].filter(c => b.classList.contains(c));
          if (b.className.replace(/\b(lv-up|lv-dn|m-odo-on)\b/g, '').replace(/\s+/g, ' ').trim() !== a.className.trim()) b.className = [a.className].concat(keep).join(' ');
        }
      }
      const p = n.querySelector('[data-omx-p]'), sp = o.querySelector('svg.omx-spark');
      if (p && sp){ const up = p.classList.contains('up'); sp.classList.toggle('up', up); sp.classList.toggle('down', !up && p.classList.contains('down')); }
    });
    return true;
  }
  function patchStatus(el, html){
    const tpl = D.createElement('template'); tpl.innerHTML = html;
    const nu = tpl.content.firstElementChild; if (!nu || nu.tagName !== el.tagName) return false;
    if (!!nu.querySelector('.omx-retry') !== !!el.querySelector('.omx-retry')) return false;
    if (el.className !== nu.className) el.className = nu.className;
    const a = nu.querySelector('span'), b = el.querySelector('span'); if (a && b && a.textContent !== b.textContent) b.textContent = a.textContent;
    const s1 = nu.querySelector('small'), s2 = el.querySelector('small');
    if (s1 && s2){ if (s1.textContent !== s2.textContent) s2.textContent = s1.textContent; } else if (!!s1 !== !!s2) return false;
    return true;
  }

  /* ---------------------------------------------------------- 4. alerts: bell + badge, copy ---------------------------------------------------------- */
  let badgeN = null;
  function badgeCheck(){
    const b = D.querySelector('.screen.active .lt-badge, .screen.active .mq-bell-dot') || D.querySelector('.lt-badge, .mq-bell-dot'), n = b ?   /* 20.1.1.36 : deux accueils (principal, crypto) gardés dans la page : celui qu'on voit d'abord */ parseInt(b.getAttribute('data-n') || b.textContent, 10) || 0 : 0;   /* 19.1.0: board 04 bell = a dot carrying the count */
    if (badgeN != null && n > badgeN){
      if (b && !reduced()){ b.classList.remove('lv-pop'); void b.offsetWidth; b.classList.add('lv-pop'); }
      const bell = D.querySelector('.screen.active [data-action="notifications"]') || D.querySelector('[data-action="notifications"]');
      if (bell && !reduced()){ bell.classList.remove('lv-ring'); void bell.offsetWidth; bell.classList.add('lv-ring'); setTimeout(() => bell.classList.remove('lv-ring'), 1000); }
      haptic('success');
    }
    badgeN = n;
  }
  function keypadFx(){
    D.addEventListener('click', e => {
      const key = e.target.closest && e.target.closest('[data-tr="key"]'); if (!key || reduced()) return;
      const amt = key.closest('.screen') && key.closest('.screen').querySelector('.tr-amt, .lt-amt, input[inputmode="none"], [data-amt]'); if (!amt) return;
      return;   /* 16.5.1 — the amount no longer pulses on each key (owner, 27/11): the digit simply appears */
    }, true);
  }
  function copyFx(){
    D.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-copy],[data-omx="dep-copy"],[data-action="copy"],.px-chip.id,[data-ch-act="copy"],[data-nwc-act="copy"]'); if (!b) return;
      b.classList.remove('lv-copied'); void b.offsetWidth; b.classList.add('lv-copied'); clearTimeout(b.__cp); b.__cp = setTimeout(() => b.classList.remove('lv-copied'), 1000);
    }, true);
  }

  /* ---------------------------------------------------------- 4b. navigation, depth (16.0.0) ---------------------------------------------------------- */
  /* the tab bar: the pill under the current tab moves like a drop of liquid — its leading edge goes first, the trailing edge follows,
     it stretches across the gap and settles on the new tab (compositor only: translate + scaleX from the left edge). v12.js still owns
     the pill's final place (it measures it); this only draws the travel between the two places. */
  let navCause = null;                   /* how the last navigation arrived (IOS.kindOf), set by the route hook below, read once by the pill */
  function navLiquid(){
    const nav = D.getElementById('bottom-nav'); if (!nav || nav.__liquid) return;
    nav.__liquid = true;
    let last = null;
    const measure = () => {
      const dock = nav.querySelector('.nav-dock'), a = nav.querySelector('.nav-item[aria-current="page"]:not(.nav-cta)');
      if (!dock || !a || nav.hidden || !dock.offsetWidth) return null;
      const d = dock.getBoundingClientRect(), r = a.getBoundingClientRect();
      return { x: r.left - d.left, w: r.width };
    };
    const move = () => {
      const ind = nav.querySelector('.nav-ind'), to = measure();
      if (!ind || !to){ last = null; return; }
      const from = last; last = to;
      const cause = navCause && performance.now() - navCause.t < 600 ? navCause.kind : null; navCause = null;
      if (!from || reduced() || !ind.animate || Math.abs(to.x - from.x) < 1) return;
      /* the page is already sliding (push / pop / sheet): a second sideways motion would compete with it — the pill just appears in place */
      if (cause && cause !== 'fade'){ ind.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); return; }
      const dx = to.x - from.x, w = to.w, lead = dx * .78, lag = dx * .16;
      const L = dx > 0 ? from.x + lag : from.x + lead, Rr = dx > 0 ? from.x + w + lead : from.x + w + lag;
      const S = (typeof IOS !== 'undefined' && IOS.SPR) ? IOS.SPR.smooth : { css: 'cubic-bezier(.2,.8,.2,1)', ms: 420 };
      ind.animate([
        { transform: 'translateX(' + from.x + 'px) scaleX(1)', opacity: 1 },
        { transform: 'translateX(' + L.toFixed(1) + 'px) scaleX(' + ((Rr - L) / w).toFixed(3) + ')', opacity: 1, offset: .4 },
        { transform: 'translateX(' + to.x + 'px) scaleX(1)', opacity: 1 }
      ], { duration: Math.max(380, S.ms), easing: S.css });
    };
    new MutationObserver(() => raf(move)).observe(nav, { attributes: true, subtree: true, attributeFilter: ['aria-current', 'hidden'] });
    window.addEventListener('resize', () => { last = null; raf(move); }, { passive: true });
    raf(move);
  }
  /* home: the balance block drifts slower than the page and steps back a little as you scroll (depth), compositor only */
  function heroDepth(scr){
    if (!scr || scr.__depth || reduced()) return; scr.__depth = true;
    let busy = false, lastY = -1, lastHero = null;
    scr.addEventListener('scroll', () => {
      if (busy) return; busy = true;
      raf(() => {
        busy = false;
        const y = Math.min(scr.scrollTop, 420), hero = scr.querySelector('.lt-hero'); if (!hero) return;
        if (y === lastY && hero === lastHero) return;            /* a redrawn home screen has a new hero: paint it even at the same scroll */
        lastY = y; lastHero = hero;
        const k = Math.min(1, y / 260);
        hero.style.transform = y > 0 ? 'translate3d(0,' + (y * .3).toFixed(1) + 'px,0) scale(' + (1 - k * .045).toFixed(4) + ')' : '';
        hero.style.opacity = y > 0 ? (1 - k * .6).toFixed(3) : '';
      });
    }, { passive: true });
  }

  /* ---------------------------------------------------------- 5. observer ---------------------------------------------------------- */
  function observe(){
    const mo = new MutationObserver(list => {
      const els = new Set(), groups = new Set(); let badge = false;
      for (const m of list){
        let n = m.target; if (n && n.nodeType === 3) n = n.parentElement; if (!n || !n.closest) continue;
        if (m.type === 'attributes'){ if (m.attributeName === 'data-n'){ badge = true; continue; } const g = n.closest('.chips'); if (g) groups.add(g); continue; }
        if (n.classList && n.classList.contains('chip-pill')) continue;
        const live = n.closest(LIVE_SEL); if (live) els.add(live);
        const g = n.closest('.chips'); if (g) groups.add(g);
        if (n.closest('.lt-badge, .mq-bell-dot') || n.querySelector && n.querySelector('.lt-badge, .mq-bell-dot')) badge = true;
        m.addedNodes && m.addedNodes.forEach(a => {
          if (a.nodeType !== 1 || (a.classList && a.classList.contains('chip-pill'))) return;
          if (a.matches(LIVE_SEL)) els.add(a); a.querySelectorAll(LIVE_SEL).forEach(x => els.add(x));
          if (a.matches('.chips')) groups.add(a); a.querySelectorAll('.chips').forEach(x => groups.add(x));
          if (a.matches('.lt-badge, .mq-bell-dot') || a.querySelector('.lt-badge, .mq-bell-dot')) badge = true;
        });
      }
      /* 20.1.1.2: the figures are handled right away, before the frame is painted: the new value never shows for one frame before its roll */
      if (els.size) checkAll(els);
      if (groups.size || badge) raf(() => { groups.forEach(g => { try { place(g); } catch(e){ fail(e); } }); if (badge) try { badgeCheck(); } catch(e){ fail(e); } });
    });
    mo.observe(D.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'data-n'] });
    window.addEventListener('resize', () => raf(() => placeAll()), { passive: true });
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(() => placeAll()).catch(() => {});
  }

  function init(){
    if (init._done) return; init._done = true;
    try { observe(); } catch(e){ fail(e); }
    try { copyFx(); } catch(e){ fail(e); }
    try { keypadFx(); } catch(e){ fail(e); }
    try { navLiquid(); } catch(e){ fail(e); }
    try {
      R.on(info => {
        try {
          /* only a real change of screen names the cause: a screen that redraws itself right after arriving (the asset screen does, 9 ms
             later) must not erase the « push » of the navigation that brought it */
          const kind = (typeof IOS !== 'undefined' && IOS.kindOf) ? IOS.kindOf(info) : null;
          if (kind) navCause = { kind, t: performance.now() };
          if (info.id === 'home') heroDepth(info.el);
          if (!D.getElementById('bottom-nav') || !D.getElementById('bottom-nav').__liquid) navLiquid();
          if (info.id !== lastScreen){ quiet[info.id] = Date.now() + 900; lastScreen = info.id; }     /* a screen change is not a price move */
          raf(() => { placeAll(info.el); badgeCheck(); });
          setTimeout(() => placeAll(info.el), 380);
        } catch(e){ fail(e); }
      });
    } catch(e){ fail(e); }
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
  return { init, patchList, patchStatus, placeAll, reduced, odometer: (...a) => { const r = odometer(...a); fitAll(); return r; }, setText, setHTML };
})();
