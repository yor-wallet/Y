// Assistant de validation : règles pures (testées sous Node), sans réseau ni base.
// Le SMS ne contient NI nom, NI montant, NI numéro : seulement « une validation vous attend » et le lien. Un seul morceau (GSM-7, ≤ 160).

export const APP_DEFAULT = "https://y.amvora.workers.dev";

export function appUrl(v: string | undefined | null): string {
  try {
    const u = new URL(String(v ?? "").trim() || APP_DEFAULT);
    return u.protocol === "https:" && !u.username && !u.password ? u.origin : APP_DEFAULT;
  } catch { return APP_DEFAULT; }
}

export function buildValidationSms(app: string, code: string): string {
  if (!/^[A-Za-z0-9_-]{22}$/.test(code)) throw new Error("invalid_code");
  const text = `Amvora: une validation vous attend ${appUrl(app)}/#/v/${code}`;
  if (text.length > 160) throw new Error("too_long");
  return text;
}

/** « 9xxxxxxx » ou « 7xxxxxxx » → 968 + 8 chiffres ; un autre numéro garde son indicatif (8 à 15 chiffres) */
export function smsDigits(phone: unknown): string | null {
  let d = String(phone ?? "").replace(/[^0-9]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (/^[79][0-9]{7}$/.test(d)) d = "968" + d;
  return /^[1-9][0-9]{7,14}$/.test(d) ? d : null;
}

const FORBIDDEN_SENDERS = ["omwallet", "omantel", "ooredoo", "vodafone", "bankmuscat", "bmct", "nawras", "omanmobile", "omanmobiletelecom"];
export function senderName(v: string | undefined | null): string | null {
  const s = String(v ?? "TBAUTH").trim();
  if (!/^[A-Za-z0-9]{1,11}$/.test(s)) return null;
  return FORBIDDEN_SENDERS.includes(s.toLowerCase()) ? null : s;
}

/** Infobip base URL: https, host « <id>.api.infobip.com » only (a secret must never be sent to another host). */
export function infobipUrl(base: string | undefined | null): string | null {
  try {
    const u = new URL(String(base ?? "").includes("://") ? String(base) : `https://${base}`);
    if (u.protocol !== "https:" || !/^[a-z0-9-]+\.api\.infobip\.com$/i.test(u.hostname) || u.port || u.username || u.password || u.search || u.hash || !["", "/"].includes(u.pathname)) return null;
    return `${u.origin}/sms/2/text/advanced`;
  } catch { return null; }
}

export function infobipStatus(ok: boolean, data: unknown): string {
  const m = (data as { messages?: Array<{ messageId?: string; status?: { groupName?: string } }> })?.messages?.[0];
  const g = String(m?.status?.groupName ?? "").toUpperCase();
  if (!ok || ["REJECTED", "UNDELIVERABLE", "EXPIRED"].includes(g)) return "failed";
  if (g === "DELIVERED") return "delivered";
  return g === "PENDING" && typeof m?.messageId === "string" ? "accepted" : "processing";
}
