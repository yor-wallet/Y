'use strict';

/* ============================================================
   OPENING ART (13.0.0) — splash + the four illustrations of the introduction.
   Amvora (13.2.0): the OM monogram on a translucent glass tile, sky-blue gradients on white.
   No external image. Animations live in css/ui.css (section 13); with "reduce motion" every drawing is already in its final state.
   API (unchanged): OpeningArt.splash(lang), OpeningArt.hero(i), OpeningArt.DEFS, OpeningArt.count.
   ============================================================ */
const OpeningArt = (() => {
  const esc = s => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s));
  const SPLASH_TXT = { en: 'Your money, simple and secure.', fr: 'Votre argent, simple et sécurisé.', ar: 'أموالك، بسيطة وآمنة.' };
  /* gradients are inlined in each drawing; the prefix keeps ids unique (the hidden splash must never shadow the ones of the introduction).
     20.8.0 — Amvora : le bleu ciel de l'ancienne identité OM est remplacé par le rouge et le corail. */
  const defs = p => '<defs><linearGradient id="' + p + '-bg" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#1A1A1F"/><stop offset=".52" stop-color="#0C0C0F"/><stop offset="1" stop-color="#050506"/></linearGradient>' +
    '<radialGradient id="' + p + '-glow" cx=".26" cy=".16" r=".95"><stop offset="0" stop-color="#E5141B" stop-opacity=".34"/><stop offset=".72" stop-color="#A30008" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="' + p + '-ink" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF8A80"/><stop offset=".45" stop-color="#FF3B3B"/><stop offset="1" stop-color="#E5141B"/></linearGradient>' +
    '<linearGradient id="' + p + '-letter" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".58" stop-color="#F2F4F8"/><stop offset="1" stop-color="#C8CFDC"/></linearGradient>' +
    '<radialGradient id="' + p + '-dot" cx=".34" cy=".32" r=".72"><stop offset="0" stop-color="#FFE7E7"/><stop offset=".46" stop-color="#FF5252"/><stop offset="1" stop-color="#A30008"/></radialGradient>' +
    '<linearGradient id="' + p + '-coin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD6D6"/><stop offset="1" stop-color="#FF8A80"/></linearGradient></defs>';
  /* the Amvora mark on its dark tile (512 grid): the SAME drawing as the app icon (brand/amvora-kit/) and as the splash.
     oa-ring stays on the orbit so the existing draw-in animation (css/ui.css, css/glass.css) keeps working. */
  const mark = (cls, p) => '<g class="' + (cls || '') + '"><rect width="512" height="512" rx="114" fill="url(#' + p + '-bg)"/><rect width="512" height="512" rx="114" fill="url(#' + p + '-glow)"/>' +
    '<g transform="translate(88 116) scale(2.8)">' +
      '<g transform="rotate(-16 60 58)"><path d="M6 58A54 18 0 0 1 114 58" fill="none" stroke="url(#' + p + '-ink)" stroke-width="3.2" stroke-opacity=".5" stroke-linecap="round"/></g>' +
      '<path class="oa-m" d="M20 90 52 12H68l32 78H81L60 36 39 90Z" fill="url(#' + p + '-letter)"/>' +
      '<g transform="rotate(-16 60 58)">' +
        '<path class="oa-ring" pathLength="1" d="M114 58A54 18 0 0 1 6 58" fill="none" stroke="url(#' + p + '-ink)" stroke-width="5.5" stroke-linecap="round"/>' +
        '<circle cx="94.7" cy="44.2" r="6" fill="url(#' + p + '-dot)"/>' +
      '</g>' +
    '</g>' +
    '<rect x="3" y="3" width="506" height="506" rx="111" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="6"/></g>';

  function splash(lang){
    lang = lang || (typeof LANG === 'string' ? LANG : 'en');
    /* 20.8.0 (demande du propriétaire, 05/12/2026) — « Allumage » : l'ouverture dessine la marque Amvora,
       exactement la même géométrie que l'icône de l'application (brand/amvora-kit/) et que assets/brand/amvora-mark.svg.
       Chorégraphie (css/dyt-maquette.css, bloc #splash .amv) : le halo respire, l'orbite arrière se trace, le A s'écrit
       au trait puis se remplit, l'orbite avant balaie, le point se pose avec son onde, AMVORA monte lettre par lettre,
       un filet rouge souligne. Tout est joué à 1,40 s, dans le budget de 1,9 s de boot.js ; « mouvement réduit » fige
       l'ensemble à son état final. Le mot reste en latin, même en arabe : c'est le logotype. */
    const A = 'M20 90 52 12H68l32 78H81L60 36 39 90Z';
    const ARC_BACK = 'M6 58A54 18 0 0 1 114 58', ARC_FRONT = 'M114 58A54 18 0 0 1 6 58';
    const letters = ['A', 'M', 'V', 'O', 'R', 'A']
      .map((c, i) => '<b style="--i:' + i + '">' + c + '</b>').join('');
    return '<div class="sp2 sp3 amv" role="img" aria-label="Amvora">' +
      '<div class="amv-stage">' +
        '<span class="amv-bloom" aria-hidden="true"></span>' +
        '<svg class="amv-mark" viewBox="0 0 120 100" width="208" height="173" aria-hidden="true" focusable="false">' +
          '<defs>' +
            '<linearGradient id="amvL" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".58" stop-color="#F2F4F8"/><stop offset="1" stop-color="#C8CFDC"/></linearGradient>' +
            '<linearGradient id="amvO" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF8A80"/><stop offset=".45" stop-color="#FF3B3B"/><stop offset="1" stop-color="#E5141B"/></linearGradient>' +
            '<radialGradient id="amvD" cx=".34" cy=".32" r=".72"><stop offset="0" stop-color="#FFE7E7"/><stop offset=".46" stop-color="#FF5252"/><stop offset="1" stop-color="#A30008"/></radialGradient>' +
          '</defs>' +
          '<g transform="rotate(-16 60 58)">' +
            '<path class="amv-arc-b" pathLength="1" d="' + ARC_BACK + '" fill="none" stroke="url(#amvO)" stroke-width="3.2" stroke-opacity=".5" stroke-linecap="round"/>' +
          '</g>' +
          '<path class="amv-ink" pathLength="1" d="' + A + '" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path class="amv-fill" d="' + A + '" fill="url(#amvL)"/>' +
          '<g transform="rotate(-16 60 58)">' +
            '<path class="amv-arc-f" pathLength="1" d="' + ARC_FRONT + '" fill="none" stroke="url(#amvO)" stroke-width="5.5" stroke-linecap="round"/>' +
            '<circle class="amv-wave" cx="94.7" cy="44.2" r="6" fill="none" stroke="#FF8A80" stroke-width="1.4"/>' +
            '<circle class="amv-dot" cx="94.7" cy="44.2" r="6" fill="url(#amvD)"/>' +
          '</g>' +
        '</svg>' +
        '<div class="amv-word" aria-hidden="true">' + letters + '</div>' +
        '<span class="amv-rule" aria-hidden="true"></span>' +
      '</div></div>';
  }

  /* ---------- the four illustrations (viewBox 320 x 260) ---------- */
  const INNER_DEFS = defs('oa');
  const wrap = (inner, cls) => '<svg class="oa2 ' + cls + '" viewBox="0 0 320 260" role="presentation" focusable="false" aria-hidden="true">' + INNER_DEFS + inner + '</svg>';
  function heroWelcome(){
    return wrap(
      '<circle class="oa2-ring" cx="160" cy="130" r="104" fill="none" stroke="var(--ink-4)" stroke-width="1.5" stroke-dasharray="2 8" stroke-linecap="round"/>' +
      '<g class="oa2-orbit"><circle cx="160" cy="26" r="7" fill="var(--tint)"/><circle cx="264" cy="130" r="5" fill="var(--ink)"/><circle cx="56" cy="130" r="5" fill="#FF8A80"/></g>' +
      '<g transform="translate(88 58) scale(.28)" class="oa2-float">' + mark('', 'oa') + '</g>', 'oa2-welcome');
  }
  function heroSend(){
    const phone = x => '<rect x="' + x + '" y="92" width="56" height="104" rx="12" fill="var(--cell)" stroke="var(--ink)" stroke-width="3"/><rect x="' + (x + 20) + '" y="102" width="16" height="4" rx="2" fill="var(--ink)"/>';
    return wrap(
      '<path d="M84 80Q160 4 236 80" fill="none" stroke="var(--ink-4)" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>' +
      '<path class="oa2-trail" pathLength="1" d="M84 80Q160 4 236 80" fill="none" stroke="var(--tint)" stroke-width="4" stroke-linecap="round"/>' +
      phone(36) + phone(228) +
      '<circle class="oa2-coin" r="14" fill="url(#oa-coin)"/>' +
      '<g class="oa2-ok"><circle cx="256" cy="144" r="13" fill="var(--pos)"/><path d="M249 144l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      '<rect x="48" y="150" width="32" height="6" rx="3" fill="var(--tint)"/><rect x="48" y="164" width="20" height="6" rx="3" fill="var(--ink-4)"/>', 'oa2-send');
  }
  function heroCards(){
    const chip = '<rect x="22" y="34" width="30" height="22" rx="5" fill="rgba(255,255,255,.85)"/>';
    return wrap(
      '<g class="oa2-c2" transform="translate(70 46) rotate(-8 90 56)"><rect width="180" height="112" rx="16" fill="var(--tint)"/>' + chip + '<rect x="22" y="84" width="60" height="7" rx="3.5" fill="rgba(255,255,255,.55)"/></g>' +
      '<g class="oa2-c1" transform="translate(70 92) rotate(5 90 56)"><rect width="180" height="112" rx="16" fill="var(--ink)"/>' + chip + '<circle cx="146" cy="84" r="11" fill="#FF8A80"/><circle cx="132" cy="84" r="11" fill="rgba(255,255,255,.4)"/><rect x="22" y="84" width="60" height="7" rx="3.5" fill="rgba(255,255,255,.45)"/></g>', 'oa2-cards');
  }
  function heroSecure(){
    const dot = (x, i) => '<circle class="oa2-pin" style="--i:' + i + '" cx="' + x + '" cy="218" r="7"/>';
    return wrap(
      '<path class="oa2-shield" d="M160 34 232 62v52c0 46-30 76-72 90-42-14-72-44-72-90V62z" fill="var(--tint)"/>' +
      '<path class="oa2-check" pathLength="1" d="M128 120l22 22 44-46" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>' +
      dot(118, 0) + dot(139, 1) + dot(160, 2) + dot(181, 3) + dot(202, 4), 'oa2-secure');
  }
  const HEROES = [heroWelcome, heroSend, heroCards, heroSecure];
  const hero = i => (HEROES[i] || HEROES[0])();
  return { splash, hero, DEFS: '', count: HEROES.length };   /* gradients are inlined in each drawing (a shared <defs> in a hidden svg would not resolve) */
})();
