'use strict';
/* 20.1.1.83 — onglet « Télécom » de l'administrateur, d'après ses captures (28/12/2026) : une carte par opérateur réel. Chaque bouton ouvre une
   fonction qui existe (Crédit → transfert de crédit, Facture → « Payer une facture », opérateur déjà choisi). Orange n'y est pas : ni crédit ni
   facture Orange dans l'application. Les autres personnes ont l'onglet « Services » (demandes) à la même place. */
Object.assign(TR.fr, { 'tc.t':'Télécom', 'tc.sub':'Crédit et factures pour tous les opérateurs', 'tc.mob':'Mobile · 5G', 'tc.fib':'Fibre · Internet maison', 'tc.cr':'Crédit', 'tc.bill':'Facture', 'tc.pay':'Payer la facture' });
Object.assign(TR.en, { 'tc.t':'Telecom', 'tc.sub':'Credit and bills for every operator', 'tc.mob':'Mobile · 5G', 'tc.fib':'Fibre · Home internet', 'tc.cr':'Credit', 'tc.bill':'Bill', 'tc.pay':'Pay the bill' });
Object.assign(TR.ar, { 'tc.t':'الاتصالات', 'tc.sub':'رصيد وفواتير لكل المشغّلين', 'tc.mob':'هاتف محمول · الجيل الخامس', 'tc.fib':'ألياف · إنترنت منزلي', 'tc.cr':'رصيد', 'tc.bill':'فاتورة', 'tc.pay':'ادفع الفاتورة' });

(() => {
  const E = escapeHtml, NAMES = { OOREDOO: 'Ooredoo', OMANTEL: 'Omantel', VODAFONE: 'Vodafone', AWASR: 'Awasr' };
  const isAdmin = () => !!(typeof Runtime !== 'undefined' && Runtime.ctx && Runtime.ctx.role === 'admin');
  const btn = (kind, op, cls, lbl) => '<button type="button" class="btn ' + cls + '" data-tc-' + kind + '="' + op + '">' + E(t(lbl)) + '</button>';
  const head = (op, sub) => '<span class="tc-h">' + BrandMarks.plate(op, 'tc-logo') + '<span class="tc-n"><b>' + NAMES[op] + '</b><small>' + E(t(sub)) + '</small></span></span>';
  const card = op => '<article class="tc-card" data-tc="' + op + '">' + head(op, 'tc.mob') + '<div class="tc-acts">' + btn('credit', op, 'btn-primary', 'tc.cr') + btn('bill', op, 'btn-secondary', 'tc.bill') + '</div></article>';
  function render(){
    if (!isAdmin()){ setTimeout(() => R.go('svc', { replace: true }), 0); return ''; }
    return '<div class="om-ttl"><h1>' + E(t('tc.t')) + '</h1></div><div class="screen-body tc"><p class="tc-sub">' + E(t('tc.sub')) + '</p><div class="tc-grid">' +
      ['OOREDOO', 'OMANTEL', 'VODAFONE'].map(card).join('') +
      '<article class="tc-card tc-wide" data-tc="AWASR">' + head('AWASR', 'tc.fib') + btn('bill', 'AWASR', 'btn-primary btn-block', 'tc.pay') + '</article></div></div>';
  }
  /* « Payer une facture » avec l'opérateur choisi, sur un formulaire vide */
  function bill(op){
    const s = AdminBills.state; clearInterval(s.timer);
    Object.assign(s, { op, target: '', phone: '', amount: '', phase: 'idle', quote: null, payKey: '', done: null, manual: false, timer: 0 });
    R.go('admin-bills');
  }
  document.addEventListener('click', e => {
    const q = a => e.target.closest && e.target.closest('#telecom [' + a + ']'), c = q('data-tc-credit'), b = q('data-tc-bill');
    if (c){ OMXTopup.state.f.op = c.getAttribute('data-tc-credit'); R.go('topup'); }
    else if (b) bill(b.getAttribute('data-tc-bill'));
  });
  R.register({ telecom: render });
})();
