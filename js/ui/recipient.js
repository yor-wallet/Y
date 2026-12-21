'use strict';

/* ============================================================
   Amvora 20.1.1.21 — BÉNÉFICIAIRE RECONNU AU NUMÉRO (transfert d'argent, transfert de crédit)
   Consigne du propriétaire (09/12/2026) : le champ sert seulement à écrire le numéro. Dès que le numéro est reconnu dans les
   bénéficiaires enregistrés, le nom exact s'affiche tout de suite ; un numéro complet sans nom affiche « Compte introuvable ».
   Un bénéficiaire inconnu peut être ajouté sur place (nom + Enregistrer) : il est alors reconnu et le transfert devient possible.
   Rien n'est inventé : le nom vient uniquement du carnet de bénéficiaires du compte (ContactsEngine).
   ============================================================ */
Object.assign(TR.en, { 'rc.to':'Recipient','rc.nf':'Account not found','rc.nfD':'This number is not in your beneficiaries.','rc.nfA':'This account is not in your beneficiaries.',
  'rc.add':'Add this beneficiary','rc.nameL':'Beneficiary name','rc.save':'Save','rc.short':'Enter the name (2 letters at least).','rc.saved':'Beneficiary saved','rc.need':'Account not found. Add the beneficiary first.' });
Object.assign(TR.fr, { 'rc.to':'Bénéficiaire','rc.nf':'Compte introuvable','rc.nfD':'Ce numéro n’est pas dans vos bénéficiaires.','rc.nfA':'Ce compte n’est pas dans vos bénéficiaires.',
  'rc.add':'Ajouter ce bénéficiaire','rc.nameL':'Nom du bénéficiaire','rc.save':'Enregistrer','rc.short':'Saisissez le nom (2 lettres au moins).','rc.saved':'Bénéficiaire enregistré','rc.need':'Compte introuvable. Ajoutez d’abord le bénéficiaire.' });
Object.assign(TR.ar, { 'rc.to':'المستفيد','rc.nf':'الحساب غير موجود','rc.nfD':'هذا الرقم ليس ضمن المستفيدين.','rc.nfA':'هذا الحساب ليس ضمن المستفيدين.',
  'rc.add':'إضافة هذا المستفيد','rc.nameL':'اسم المستفيد','rc.save':'حفظ','rc.short':'أدخل الاسم (حرفان على الأقل).','rc.saved':'تم حفظ المستفيد','rc.need':'الحساب غير موجود. أضف المستفيد أولاً.' });

const Recipient = (() => {
  /* initials of a saved name; masked letters (#) are skipped */
  function initials(name) {
    const w = String(name || '').replace(/#+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
    return ((w[0] || '')[0] || '').concat(w.length > 1 ? (w[w.length - 1][0] || '') : ((w[0] || '')[1] || '')).toUpperCase() || '·';
  }
  /* box: the container under the field. o = { key, show, find(key) -> contact|null, add(name) -> Promise, prefix, account }
     Returns 'empty' (number not complete), 'found' (o.name filled) or 'missing'. Redraws only when the state changes. */
  function paint(box, o) {
    if (!box) return 'empty';
    const st = box.__rc || (box.__rc = { sig: '', name: '' });
    const key = o.key || '';
    if (!key) { if (st.sig) { st.sig = ''; st.name = ''; box.innerHTML = ''; } return 'empty'; }
    let c = null; try { c = o.find(key); } catch (e) { c = null; }
    const name = c ? String(c.name || c.fullName || '').trim() : '';
    if (name) {
      const sig = 'ok|' + key + '|' + name; st.name = name;
      if (st.sig !== sig) {
        st.sig = sig;
        box.innerHTML = '<div class="rc-card rc-ok" role="group" aria-label="' + escapeHtml(t('rc.to') + ' ' + maskName(name)) + '">' +
          '<span class="rc-av" aria-hidden="true">' + escapeHtml(initials(name)) + '</span>' +
          '<span class="rc-tx"><span class="rc-lbl tp-lbl">' + escapeHtml(t('rc.to')) + '</span><b class="rc-name tp-name" dir="ltr" style="--nl:' + maskName(name).length + '">' + escapeHtml(maskName(name)) + '</b>' +
          '<span class="rc-num tp-num ltr" dir="ltr">' + escapeHtml(o.show || key) + '</span></span>' +
          '<span class="rc-ic" aria-hidden="true">' + icon('check', 16) + '</span></div>';
      }
      return 'found';
    }
    st.name = '';
    const sig = 'nf|' + key;
    if (st.sig !== sig) {
      st.sig = sig;
      const p = o.prefix || 'rc';
      box.innerHTML = '<div class="rc-card rc-ko" role="alert"><span class="rc-av" aria-hidden="true">' + icon('warn', 18) + '</span>' +
        '<span class="rc-tx"><b class="rc-err">' + escapeHtml(t('rc.nf')) + '</b><span class="rc-num ltr" dir="ltr">' + escapeHtml(o.show || key) + '</span>' +
        '<small class="rc-d">' + escapeHtml(t(o.account ? 'rc.nfA' : 'rc.nfD')) + '</small></span></div>' +
        '<button type="button" class="rc-add" data-rc-add>' + icon('plus', 16) + '<span>' + escapeHtml(t('rc.add')) + '</span></button>' +
        '<div class="rc-new" hidden><label for="' + p + '-name">' + escapeHtml(t('rc.nameL')) + '</label><div class="tp-namerow">' +
        '<input id="' + p + '-name" class="input" maxlength="80" autocomplete="off"><button type="button" class="btn btn-primary" id="' + p + '-save">' + escapeHtml(t('rc.save')) + '</button></div></div>';
      const add = box.querySelector('[data-rc-add]'), nw = box.querySelector('.rc-new'), inp = box.querySelector('.rc-new input'), sv = box.querySelector('.rc-new .btn');
      add.onclick = () => { add.hidden = true; nw.hidden = false; try { inp.focus({ preventScroll: true }); } catch (e) {} };
      const save = async () => {
        const nm = String(inp.value || '').trim().replace(/\s+/g, ' ');
        if (nm.length < 2) { toast(t('rc.short'), 'error'); return; }
        UIKit.loading(sv, true);
        try { await o.add(nm); toast(t('rc.saved'), 'success'); st.sig = ''; if (o.onChange) o.onChange(); }
        catch (e) { toast(t('errors.UNKNOWN_ERROR'), 'error'); }
        finally { if (sv.isConnected) UIKit.loading(sv, false); }
      };
      sv.onclick = save;
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); save(); } };
    }
    return 'missing';
  }
  const nameIn = box => (box && box.__rc && box.__rc.name) || '';
  /* Omani number typed: grouped « 9290 7955 » as it is typed (only when the caret is at the end, so editing in the middle never jumps) */
  function groupInput(inp) {
    const v = inp.value, end = inp.selectionStart === v.length;
    if (!end || /[^0-9 +]/.test(v)) return;
    let d = v.replace(/\D/g, ''), pre = '';
    if (/^\+/.test(v.trim()) || /^00968/.test(d) || (/^968/.test(d) && d.length > 8)) { const m = d.match(/^(00968|968)/); if (m) { pre = '+968 '; d = d.slice(m[0].length); } }
    if (d.length > 8) return;
    const out = pre + (d.length > 4 ? d.slice(0, 4) + ' ' + d.slice(4) : d);
    if (out !== v) inp.value = out;
  }
  /* amount typed: digits, one separator (comma becomes a point), 3 decimals at most */
  function amountInput(inp) {
    const v = inp.value;
    let o = v.replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const i = o.indexOf('.'); if (i >= 0) o = o.slice(0, i + 1) + o.slice(i + 1).replace(/\./g, '').slice(0, 3);
    o = o.replace(/^0+(?=\d)/, '');
    if (o.length > 10) o = o.slice(0, 10);
    if (o !== v) inp.value = o;
  }
  return { paint, nameIn, initials, groupInput, amountInput };
})();
