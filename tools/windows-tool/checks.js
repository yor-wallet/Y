/* Contrôle des adresses et des IBAN, hors ligne. Rien n'est envoyé : tout est calculé ici.
   Réponse : 'ok' (somme de contrôle juste) | 'plain' (forme juste, sans somme de contrôle) | 'bad' | 'net' (juste, mais pour un autre réseau). */
const Checks = (() => {
  const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', XRP = 'rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz', B32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  const sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  function base58(s, abc){
    const out = [];
    for (const c of s){ let v = abc.indexOf(c); if (v < 0) return null; for (let i = 0; i < out.length; i++){ v += out[i] * 58; out[i] = v & 255; v >>= 8; } while (v){ out.push(v & 255); v >>= 8; } }
    for (const c of s){ if (c !== abc[0]) break; out.push(0); }
    return new Uint8Array(out.reverse());
  }
  /* base58 avec quatre octets de contrôle : la version de l'adresse, ou -1 */
  async function b58check(s, abc){
    const b = base58(s, abc); if (!b || b.length !== 25) return -1;
    const h = await sha(await sha(b.slice(0, 21)));
    return h[0] === b[21] && h[1] === b[22] && h[2] === b[23] && h[3] === b[24] ? b[0] : -1;
  }
  /* bech32 (témoin 0) et bech32m (témoins 1 à 16) */
  function bech(s, hrp){
    if (s !== s.toLowerCase() && s !== s.toUpperCase()) return false;
    s = s.toLowerCase(); const at = s.lastIndexOf('1'); if (s.slice(0, at) !== hrp || s.length > 90) return false;
    const d = [...s.slice(at + 1)].map(c => B32.indexOf(c)); if (d.length < 8 || d.includes(-1)) return false;
    let k = 1; const step = v => { const t = k >>> 25; k = (k & 0x1ffffff) << 5 ^ v; [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3].forEach((g, i) => { if (t >>> i & 1) k ^= g; }); };
    for (const c of hrp) step(c.charCodeAt(0) >> 5); step(0); for (const c of hrp) step(c.charCodeAt(0) & 31); d.forEach(step);
    if ((k >>> 0) !== (d[0] ? 0x2bc830a3 : 1) || d[0] > 16) return false;
    let acc = 0, bits = 0, n = 0; for (const v of d.slice(1, -6)){ acc = (acc << 5 | v) & 0xfff; bits += 5; if (bits >= 8){ bits -= 8; n++; } }
    return bits < 5 && !(acc & (1 << bits) - 1) && n >= 2 && n <= 40 && (d[0] || n === 20 || n === 32);
  }
  /* Keccak-256, pour les majuscules des adresses 0x (EIP-55) */
  function keccak(text){
    const M = (1n << 64n) - 1n, rot = (x, n) => n ? (x << n | x >> 64n - n) & M : x, S = Array(25).fill(0n), b = new Uint8Array(136);
    for (let i = 0; i < text.length; i++) b[i] = text.charCodeAt(i); b[text.length] = 1; b[135] |= 128;
    for (let i = 0; i < 17; i++){ let v = 0n; for (let j = 7; j >= 0; j--) v = v << 8n | BigInt(b[i * 8 + j]); S[i] ^= v; }
    let R = 1;
    for (let round = 0; round < 24; round++){
      const C = [0, 1, 2, 3, 4].map(x => S[x] ^ S[x + 5] ^ S[x + 10] ^ S[x + 15] ^ S[x + 20]);
      for (let x = 0; x < 5; x++){ const D = C[(x + 4) % 5] ^ rot(C[(x + 1) % 5], 1n); for (let y = 0; y < 25; y += 5) S[x + y] ^= D; }
      let x = 1, y = 0, cur = S[1]; for (let t = 0; t < 24; t++){ [x, y] = [y, (2 * x + 3 * y) % 5]; const next = S[x + 5 * y]; S[x + 5 * y] = rot(cur, BigInt((t + 1) * (t + 2) / 2 % 64)); cur = next; }
      for (let r = 0; r < 25; r += 5){ const T = S.slice(r, r + 5); for (let i = 0; i < 5; i++) S[r + i] = T[i] ^ (~T[(i + 1) % 5] & M & T[(i + 2) % 5]); }
      for (let j = 0; j < 7; j++){ if (R & 1) S[0] ^= 1n << BigInt((1 << j) - 1); R = R & 128 ? (R << 1 ^ 0x171) & 255 : R << 1; }
    }
    let out = ''; for (let i = 0; i < 4; i++) for (let j = 0n; j < 8n; j++) out += Number(S[i] >> 8n * j & 255n).toString(16).padStart(2, '0');
    return out;
  }
  function evm(a){
    if (!/^0x[0-9a-fA-F]{40}$/.test(a)) return 'bad';
    const h = a.slice(2); if (h === h.toLowerCase() || h === h.toUpperCase()) return 'plain';
    const k = keccak(h.toLowerCase()); return [...h].every((c, i) => !/[a-f]/i.test(c) || (parseInt(k[i], 16) > 7) === (c === c.toUpperCase())) ? 'ok' : 'bad';
  }
  const EVM = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'base', 'avalanche'];
  async function on(net, a){
    if (EVM.includes(net)) return evm(a);
    if (net === 'tron') return a[0] === 'T' && await b58check(a, B58) === 0x41 ? 'ok' : 'bad';
    if (net === 'bitcoin') return /^bc1/i.test(a) ? (bech(a, 'bc') ? 'ok' : 'bad') : [0, 5].includes(await b58check(a, B58)) ? 'ok' : 'bad';
    if (net === 'litecoin') return /^ltc1/i.test(a) ? (bech(a, 'ltc') ? 'ok' : 'bad') : [48, 50, 5].includes(await b58check(a, B58)) ? 'ok' : 'bad';
    if (net === 'xrp') return await b58check(a, XRP) === 0 ? 'ok' : 'bad';
    if (net === 'solana'){ const b = base58(a, B58); return b && b.length === 32 ? 'plain' : 'bad'; }
    return 'unknown';
  }
  async function address(net, a){
    a = String(a || ''); const r = await on(net, a); if (r !== 'bad') return { state: r };
    for (const n of ['tron', 'bitcoin', 'litecoin', 'xrp', 'ethereum', 'solana']) if (n !== net && !(EVM.includes(net) && n === 'ethereum') && ['ok', 'plain'].includes(await on(n, a))) return { state: 'net', other: n };
    return { state: 'bad' };
  }
  function iban(s){
    s = String(s || '').replace(/\s+/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s) || (s.slice(0, 2) === 'OM' && s.length !== 23)) return 'bad';
    let r = 0; for (const c of s.slice(4) + s.slice(0, 4)) for (const d of String(parseInt(c, 36))) r = (r * 10 + +d) % 97;
    return r === 1 ? 'ok' : 'bad';
  }
  return { address, iban, keccak };
})();
