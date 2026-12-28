// Amvora — clé USB : lecture stricte d'une demande et vérification de sa signature Ed25519 (WebCrypto, aucune dépendance).
// Le texte signé est RECONSTRUIT ici à partir des champs et de l'identité du compte connecté : un texte fourni par l'appelant
// n'est jamais vérifié tel quel. Doit rester identique à UsbKeys.message() (js/features/usb-key.js).
export type UsbRequest = { public_key: string; op: "info" | "spend" | "restore"; asset: string; amount: string; to: string; nonce: number; exp: number; signature: string };

const HEX64 = /^[0-9a-f]{64}$/, ASSET = /^[A-Z0-9]{2,10}$/, AMOUNT = /^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$/, YOR = /^[A-Z0-9]{2,6}-[A-Z0-9]{4,12}$/, SIG = /^[A-Za-z0-9+/]{86}==$/;
export const MAX_TTL = 600;   // secondes : une demande signée ne vaut que 10 minutes

export function parseRequest(b: unknown): UsbRequest | null {
  const o = b as Record<string, unknown>;
  if (!o || typeof o !== "object") return null;
  const { public_key, op, asset, amount, to, nonce, exp, signature } = o;
  if (typeof public_key !== "string" || !HEX64.test(public_key)) return null;
  if (op !== "info" && op !== "spend" && op !== "restore") return null;
  if (typeof asset !== "string" || typeof amount !== "string" || typeof to !== "string" || typeof signature !== "string" || !SIG.test(signature)) return null;
  if (!Number.isSafeInteger(nonce) || (nonce as number) < 0 || !Number.isSafeInteger(exp) || (exp as number) <= 0) return null;
  if (op === "info") { if (asset !== "-" || amount !== "0" || to !== "-" || nonce !== 0) return null; }
  else {
    if (!ASSET.test(asset) || !AMOUNT.test(amount) || !(Number(amount) > 0) || (nonce as number) === 0) return null;
    if (op === "spend" ? !YOR.test(to) : to !== "-") return null;
  }
  return { public_key, op, asset, amount, to, nonce: nonce as number, exp: exp as number, signature };
}

export const message = (r: Omit<UsbRequest, "signature">, uid: string): string =>
  ["AMVORA-CLE", "1", r.op, r.public_key, uid, r.asset, r.amount, r.to, String(r.nonce), String(r.exp)].join("|");

export const fresh = (exp: number, nowSec: number): boolean => exp >= nowSec && exp <= nowSec + MAX_TTL;

const hex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)));
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function verifySignature(publicKeyHex: string, msg: string, signature: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey("raw", hex(publicKeyHex), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, b64(signature), new TextEncoder().encode(msg));
  } catch { return false; }
}

// niveau de double vérification du jeton (déjà vérifié par auth.getUser avant cette lecture)
export function aalOf(token: string): string {
  try {
    const p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(p + "=".repeat((4 - (p.length % 4)) % 4))).aal === "aal2" ? "aal2" : "aal1";
  } catch { return "aal1"; }
}
