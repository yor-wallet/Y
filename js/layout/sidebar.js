'use strict';

/* ============================================================
   SIDEBAR
   ============================================================ */
function renderSidebar(){
  document.getElementById('sidebar-logo').innerHTML = logoLockup(48);
  /* 14.0.0 — same sections as the floating bar (no transfer entry), then withdrawals and the account pages */
  const items = [
    { nav:'home', icon:'home', key:'omx.home' },
    { nav:'wallet', icon:'crypto', key:'omx.crypto' },
    { nav:'markets', icon:'chart', key:'omx.markets' },
    { nav:'exchange', icon:'swap', key:'dyt.tabSwap' },
    { nav: Runtime.ctx && Runtime.ctx.role === 'admin' ? 'telecom' : 'svc', icon:'tabPhone', key:'om.tTel' },   /* 20.1.1.95 — tout ce que donne la barre d'onglets du téléphone est ici : elle ne s'affiche plus en double sur un ordinateur */
    { nav:'history', icon:'history', key:'omx.activity' },
    { nav:'withdraw', icon:'download', key:'omx.withdraw' },
    { nav:'notifications', icon:'bell', key:'ui.notifications' },
    { nav:'account', icon:'profile', key:'omx.account' },
    { nav:'settings', icon:'settings', key:'settings.title' }
  ];
  const nav = document.getElementById('side-nav');
  nav.innerHTML = items.filter(it => FEATURES.crypto || !CRYPTO_SCREEN_RE.test(it.nav)).map(it => '<a class="side-item" href="#/' + it.nav + '" data-nav="' + it.nav + '">' + icon(it.icon, 20) + '<span>' + t(it.key) + '</span></a>').join('');
  nav.querySelectorAll('[data-nav]').forEach(el => {
    el.onclick = ev => {
      if (ev && ev.preventDefault) ev.preventDefault();          /* the link has a real address (#/route: crawlable, openable in a new tab); the router does the navigation */
      R.go(el.getAttribute('data-nav'));
    };
  });
  const lb = document.getElementById('sidebar-layout');
  if (lb){
    lb.hidden = document.documentElement.getAttribute('data-layout') !== 'desktop';
    lb.innerHTML = icon('device', 20) + '<span>' + t('settings.mobileMode') + '</span>';
    lb.onclick = () => LayoutMode.set('mobile');
  }
  const container = document.getElementById('sidebar-profile');
  if (Runtime.ctx && Runtime.profile){
    const first = Runtime.profile.firstName || '';
    const last = Runtime.profile.lastName || '';
    const initials = ((first[0] || 'U') + (last[0] || 'S')).toUpperCase();
    const isAdmin = Runtime.ctx.role === 'admin';
    container.innerHTML = '<div style="display:flex;align-items:center;gap:calc(12px*var(--ui));padding:calc(12px*var(--ui));border-radius:calc(14px*var(--ui));background:var(--glass-1);border:1px solid var(--border)"><div style="width:calc(36px*var(--ui));height:calc(36px*var(--ui));border-radius:50%;background:linear-gradient(180deg,var(--accent),var(--accent-600));color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:calc(13px*var(--ui))">' + initials + '</div><div style="flex:1;min-width:0"><div style="font-size:calc(13px*var(--ui));font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escapeHtml((first + ' ' + last).trim() || dispId(Runtime.ctx.yorId || '')) + (isAdmin ? ' · ADMIN' : '') + '</div><div style="font-size:calc(11px*var(--ui));color:var(--text-3)">' + escapeHtml(dispId(Runtime.ctx.yorId || '')) + '</div></div></div>';
  } else {
    container.innerHTML = '';
  }
  container.onclick = () => R.go('profile');
}

