/* 20.1.1.105 — le trajet de l'argent : un faisceau de lignes qui part de l'expéditeur et arrive au destinataire. Sa forme vient de la référence de l'opération : chaque reçu a la sienne,
   toujours la même. Imprimé par js/receipt-pdf.js (t = 0).
   AmvFlow.of(ref) -> f(u, c, t) : u = place le long du trajet (0 à 1), c = ligne (-.5 à .5), t = temps ; réponse entre -1 et 1. */
(function (G) {
  'use strict';
  var STOPS = [[0, [139, 108, 255]], [.5, [76, 125, 255]], [1, [38, 208, 190]]], T = 2 * Math.PI;
  function color(v) { var i = v > .5 ? 1 : 0, a = STOPS[i], b = STOPS[i + 1], k = (v - a[0]) / (b[0] - a[0]); return a[1].map(function (x, j) { return x + (b[1][j] - x) * k; }); }
  function chance(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return function (from, by) { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return from + (h >>> 0) / 4294967296 * by; }; }
  function of(ref) {
    var r = chance(String(ref)), f1 = r(.8, .5), f2 = r(1.6, .8), p1 = r(0, 1), p2 = r(0, 1), s1 = r(2, 1.6), s2 = r(2.4, 2), a2 = r(.3, .3), d = r(0, 1) < .5 ? -1 : 1, top = 0;
    var f = function (u, c, t) { return Math.pow(Math.sin(Math.PI * u), .75) * (Math.sin(T * (f1 * u + p1) + c * s1 * d + t) + a2 * Math.sin(T * (f2 * u + p2) - c * s2 + t * 1.6)); };
    for (var i = 0; i <= 8; i++) for (var k = 1; k < 60; k++) top = Math.max(top, Math.abs(f(k / 60, i / 8 - .5, 0)));
    return function (u, c, t) { return u <= 0 || u >= 1 ? 0 : f(u, c, t || 0) / top; };
  }
  G.AmvFlow = { of: of, color: color, lines: 40 };
})(window);
