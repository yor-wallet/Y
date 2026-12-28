/* 20.1.1.81 — signature d'un cold wallet (vraies clés aléatoires) et sommes de contrôle SQL (PostgreSQL local, si présent).
   npm i && node --experimental-strip-types --no-warnings proof.mjs */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
import { secp256k1 } from '@noble/curves/secp256k1'; import { ed25519 } from '@noble/curves/ed25519'; import { sha256 } from '@noble/hashes/sha256'; import { ripemd160 } from '@noble/hashes/ripemd160'; import { keccak_256 } from '@noble/hashes/sha3';
import { bytesToHex, hexToBytes, concatBytes as cat, utf8ToBytes as u8, randomBytes } from '@noble/hashes/utils'; import { base58, base64, bech32, bech32m, createBase58check } from '@scure/base';
const here = path.dirname(fileURLToPath(import.meta.url)), tmp = [];
const load = async f => { const o = path.join(here, '.' + path.basename(f, '.ts') + '.gen.mts'); fs.writeFileSync(o, fs.readFileSync(path.join(here, '../../supabase/functions', f), 'utf8').replace(/"npm:(@[^/]+\/[^@"]+)@[0-9.]+(\/[^"]*)?"/g, '"$1$2"')); tmp.push(o); return import(o); };
const { verify } = await load('wallet-proof/verify.ts'), { derive } = await load('wallet-addresses/derive.ts');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const msg = 'Amvora YOR-TEST01 owns X code 0123456789abcdef', M = u8(msg), h160 = b => ripemd160(sha256(b)), b58c = createBase58check(sha256);
const rsv = (h, k) => { const s = secp256k1.sign(h, k); return [s.toCompactRawBytes(), s.recovery]; };
const evm = (k, head) => { const [s, r] = rsv(keccak_256(cat(u8(head + M.length), M)), k); return '0x' + bytesToHex(s) + (27 + r).toString(16); };
const btc = (k, magic, base) => { const g = u8(magic), [s, r] = rsv(sha256(sha256(cat(new Uint8Array([g.length]), g, new Uint8Array([M.length]), M))), k); return base64.encode(cat(new Uint8Array([base + r]), s)); };
const sign = (n, k) => n === 'solana' ? base58.encode(ed25519.sign(M, k)) : n === 'tron' ? evm(k, '\x19TRON Signed Message:\n') : n === 'bitcoin' ? btc(k, 'Bitcoin Signed Message:\n', 39) : n === 'litecoin' ? btc(k, 'Litecoin Signed Message:\n', 39) : evm(k, '\x19Ethereum Signed Message:\n');
for (const n of ['ethereum', 'bsc', 'polygon', 'tron', 'solana', 'bitcoin', 'litecoin']) {
  const a = derive(n), other = derive(n), s = sign(n, hexToBytes(a.privateKeyHex));
  ok(verify(n, a.address, msg, s), n + ' : la bonne clé est reconnue');
  ok(!verify(n, other.address, msg, s) && !verify(n, a.address, msg + 'x', s) && !verify(n, a.address, msg, sign(n, hexToBytes(other.privateKeyHex))), n + ' : autre adresse, autre texte, autre clé refusés');
}
const k = randomBytes(32), pub = secp256k1.getPublicKey(k, true);
ok(verify('bitcoin', b58c.encode(cat(new Uint8Array([0]), h160(pub))), msg, btc(k, 'Bitcoin Signed Message:\n', 31)), 'bitcoin : adresse en 1…');
ok(verify('bitcoin', b58c.encode(cat(new Uint8Array([5]), h160(cat(new Uint8Array([0, 20]), h160(pub))))), msg, btc(k, 'Bitcoin Signed Message:\n', 35)), 'bitcoin : adresse en 3… (segwit imbriqué)');
// exemples publiés : EIP-191 (web3.js, clé 0x4c08…2318, « Some data ») ; la signature vient d'une autre bibliothèque que la nôtre
ok(verify('ethereum', '0x2c7536E3605D9C16a7a3D7b1898e529396a65c23', 'Some data', '0xb91467e570a6466aa9e9876cbcd013baba02900b8979d43fe208a4a4f339f5fd6007e74cd82e037b800186422fc2da167c747ef045e5d18a5f5d4300f8e1a0291c'), 'ethereum : exemple public web3.js');
ok(['', '0x', 'zz', 'a'.repeat(500), '0x' + '00'.repeat(65)].every(x => ['ethereum', 'tron', 'solana', 'bitcoin', 'xrp'].every(n => !verify(n, '0x2c7536E3605D9C16a7a3D7b1898e529396a65c23', msg, x))), 'signature vide ou illisible : refusée sans erreur');
/* ---- sommes de contrôle SQL ---- */
const bin = '/usr/lib/postgresql/16/bin';
if (fs.existsSync(bin + '/postgres')) {
  const sql = fs.readFileSync(path.join(here, '../../supabase/migrations/20261228_cold_wallet_checks.sql'), 'utf8'), from = sql.indexOf('-- base58 -> octets'), to = sql.indexOf('-- preuve de propriété');
  const good = [], bad = [];
  for (let i = 0; i < 40; i++) for (const n of ['bitcoin', 'litecoin', 'ethereum', 'tron', 'solana', 'xrp']) { const a = derive(n).address; good.push([n, a]);
    if (n === 'solana') continue; const j = 5 + Math.floor(Math.random() * (a.length - 6)), c = a[j];
    if (n === 'ethereum') { const u = [...a.slice(2)].findIndex(x => /[a-z]/i.test(x)) + 2; const x = a[u]; bad.push([n, a.slice(0, u) + (x === x.toUpperCase() ? x.toLowerCase() : x.toUpperCase()) + a.slice(u + 1)]); }
    else { const al = n === 'bitcoin' || n === 'litecoin' ? 'qpzry9x8gf2tvdw0s3jn54khce6mua7l' : '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; bad.push([n, a.slice(0, j) + al[(al.indexOf(c) + 7) % al.length] + a.slice(j + 1)]); } }
  good.push(['bitcoin', '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'], ['bitcoin', '3P14159f73E4gFr7JterCCQh9QjiTjiZrG'], ['bitcoin', 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'], ['ethereum', '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed'], ['ethereum', '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'], ['litecoin', b58c.encode(cat(new Uint8Array([48]), h160(pub)))], ['tron', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'], ['xrp', 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh']);
  bad.push(['bitcoin', bech32.encode('bc', [1, ...bech32.toWords(randomBytes(32))])], ['bitcoin', bech32m.encode('bc', [0, ...bech32.toWords(randomBytes(20))])], ['tron', '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'], ['solana', '1'.repeat(33)], ['ethereum', 'x'], ['dogecoin', 'D']);
  const v = l => l.map(x => `('${x[0]}','${x[1]}')`).join(',');
  const dir = fs.mkdtempSync('/tmp/pgc-'); fs.chownSync(dir, +execFileSync('id', ['-u', 'postgres']), +execFileSync('id', ['-g', 'postgres']));
  const pg = (...a) => execFileSync('runuser', ['-u', 'postgres', '--', ...a], { cwd: '/tmp', encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  try { pg(bin + '/initdb', '-D', dir + '/d', '-A', 'trust'); pg(bin + '/pg_ctl', '-D', dir + '/d', '-o', `-k ${dir} -c listen_addresses=`, '-w', '-l', dir + '/log', 'start');
    const q = sql.slice(from, to) + `\nselect 'R', (select count(*) from (values ${v(good)}) g(n,a) where not public._crypto_address_ok(n,a)), (select count(*) from (values ${v(bad)}) g(n,a) where public._crypto_address_ok(n,a)), encode(public._keccak256(''),'hex'), (public._crypto_address_ok(null,null))::text;`;
    const out = execFileSync('runuser', ['-u', 'postgres', '--', 'psql', '-h', dir, '-At', '-v', 'ON_ERROR_STOP=1'], { cwd: '/tmp', input: q, encoding: 'utf8' }).split('\n').find(l => l.startsWith('R|')).split('|');
    ok(out[1] === '0', good.length + ' vraies adresses acceptées (refusées à tort : ' + out[1] + ')'); ok(out[2] === '0', bad.length + ' adresses avec une lettre fausse refusées (passées à tort : ' + out[2] + ')');
    ok(out[3] === 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470', 'Keccak-256 : valeur de référence'); ok(out[4] === 'false', 'vide : refusé');
  } finally { try { pg(bin + '/pg_ctl', '-D', dir + '/d', '-m', 'immediate', 'stop'); } catch { /* déjà arrêté */ } fs.rmSync(dir, { recursive: true, force: true }); }
} else console.log('SKIP sommes de contrôle SQL : PostgreSQL absent');
tmp.forEach(f => fs.unlinkSync(f)); console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
