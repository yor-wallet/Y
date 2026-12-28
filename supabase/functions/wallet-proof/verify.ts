// Amvora — vérifie qu'un message a été signé par la clé d'une adresse. Aucune clé privée ici : seulement l'adresse, le texte et la signature.
import { secp256k1 } from "npm:@noble/curves@1.8.1/secp256k1";
import { ed25519 } from "npm:@noble/curves@1.8.1/ed25519";
import { sha256 } from "npm:@noble/hashes@1.7.1/sha256";
import { ripemd160 } from "npm:@noble/hashes@1.7.1/ripemd160";
import { keccak_256 } from "npm:@noble/hashes@1.7.1/sha3";
import { bytesToHex, hexToBytes, concatBytes, utf8ToBytes } from "npm:@noble/hashes@1.7.1/utils";
import { bech32, base58, base64, createBase58check } from "npm:@scure/base@1.2.4";

const b58c = createBase58check(sha256);
const hash160 = (b: Uint8Array) => ripemd160(sha256(b));
const varint = (n: number) => n < 253 ? new Uint8Array([n]) : new Uint8Array([253, n & 255, n >> 8]);
const COIN = { bitcoin: { magic: "Bitcoin Signed Message:\n", p2pkh: 0, p2sh: [5], hrp: "bc" }, litecoin: { magic: "Litecoin Signed Message:\n", p2pkh: 48, p2sh: [50, 5], hrp: "ltc" } } as const;

function recover(hash: Uint8Array, rs: Uint8Array, rec: number) { return secp256k1.Signature.fromCompact(rs).addRecoveryBit(rec).recoverPublicKey(hash); }
const last20 = (pub: Uint8Array) => keccak_256(pub.slice(1)).slice(-20);

export function verify(network: string, address: string, message: string, signature: string): boolean {
  const sig = signature.trim(), msg = utf8ToBytes(message);
  if (!sig || sig.length > 400) return false;
  try {
    if (network === "ethereum" || network === "bsc" || network === "polygon" || network === "tron") {
      const s = hexToBytes(sig.replace(/^0x/i, "")); if (s.length !== 65) return false;
      const rec = s[64] >= 27 ? s[64] - 27 : s[64]; if (rec > 1) return false;
      const head = network === "tron" ? "\x19TRON Signed Message:\n" : "\x19Ethereum Signed Message:\n";
      const id = last20(recover(keccak_256(concatBytes(utf8ToBytes(head + msg.length), msg)), s.slice(0, 64), rec).toRawBytes(false));
      return network === "tron" ? b58c.encode(concatBytes(new Uint8Array([0x41]), id)) === address : "0x" + bytesToHex(id) === address.toLowerCase();
    }
    if (network === "solana") {
      const key = base58.decode(address);
      for (const dec of [base58.decode, base64.decode, hexToBytes]) { try { const s = dec(sig); if (s.length === 64 && ed25519.verify(s, msg, key, { zip215: false })) return true; } catch { /* autre écriture */ } }
      return false;
    }
    if (network === "bitcoin" || network === "litecoin") {
      const c = COIN[network], s = base64.decode(sig); if (s.length !== 65 || s[0] < 27 || s[0] > 42) return false;
      const m = utf8ToBytes(c.magic), h = sha256(sha256(concatBytes(varint(m.length), m, varint(msg.length), msg)));
      const p = recover(h, s.slice(1), (s[0] - 27) & 3), k = hash160(p.toRawBytes(true));
      const own = [bech32.encode(c.hrp, [0, ...bech32.toWords(k)]), b58c.encode(concatBytes(new Uint8Array([c.p2pkh]), k)), b58c.encode(concatBytes(new Uint8Array([c.p2pkh]), hash160(p.toRawBytes(false)))),
        ...c.p2sh.map((v) => b58c.encode(concatBytes(new Uint8Array([v]), hash160(concatBytes(new Uint8Array([0, 20]), k)))))];
      return own.includes(address);
    }
  } catch { /* signature illisible */ }
  return false;
}
