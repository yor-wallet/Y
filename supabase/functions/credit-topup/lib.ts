// Credit transfer (Omantel · Ooredoo · Vodafone): pure rules, no network and no database here (tested under Node).
//
// PROVIDER CONTRACT (the owner's side — operator or recharge wholesaler). One POST per operation, JSON:
//   request : { reference, operator: "OMANTEL"|"OOREDOO"|"VODAFONE", msisdn: "96892888435", amount: "1.000", currency: "OMR" }
//             headers: Authorization: Bearer <TOPUP_PROVIDER_KEY>, Idempotency-Key: <reference>
//   success : HTTP 2xx + { status: "SUCCESS" | "SUCCESSFUL" | "COMPLETED" | "OK", tid | transaction_id | transactionId | txn_id: "<the operator's TID>" }
//   refused : HTTP 4xx (not 408 / 425 / 429), or HTTP 2xx + { status: "FAILED" | "REJECTED" | "DECLINED" | "INVALID" | "ERROR" }
//   anything else (network error, timeout, 5xx, 408 / 425 / 429, unknown body, success WITHOUT a TID) is "unknown": the operation stays « in
//   progress », the amount stays held, nothing is confirmed or sent by SMS, and nothing is sent again to the provider.
// If the real provider uses other field names, only parseProvider() below changes.

export type Outcome =
  | { kind: "success"; tid: string; ref: string }
  | { kind: "failed"; reason: string }
  | { kind: "unknown"; reason: string };

export const OPERATORS = ["OMANTEL", "OOREDOO", "VODAFONE"] as const;

export function normalizeOperator(v: unknown): string | null {
  const o = String(v ?? "").trim().toUpperCase();
  return (OPERATORS as readonly string[]).includes(o) ? o : null;
}

/** « 1.000 » — three decimals, as the owner's message shows */
export function formatAmount(n: unknown): string {
  const x = Number(n);
  if (!Number.isFinite(x) || x <= 0) throw new Error("invalid_amount");
  return x.toFixed(3);
}

/** One SMS = one part: 70 characters at most for an Arabic (UCS-2) text. A message in two parts is accepted and even
 *  reported delivered by Infobip, but never reaches the numbers starting with 7 (measured 18/12/2026). Each builder lists
 *  its wordings from the fullest to the shortest; the first one that fits is sent (the last one if none fits). */
export const SMS_ONE_PART = 70;
export function fitOnePart(variants: string[]): string {
  return variants.find((v) => v.length <= SMS_ONE_PART) ?? variants[variants.length - 1];
}
const RIAL = "ر.ع";

/** The sender's confirmation (owner's wording, shortened to one part), with the REAL amount, number and TID. */
export function buildSmsText(amount: unknown, phone: string, tid: string): string {
  if (!/^968[79][0-9]{7}$/.test(phone)) throw new Error("invalid_phone");
  if (!/^[0-9A-Za-z._-]{4,40}$/.test(tid)) throw new Error("invalid_tid");
  const a = formatAmount(amount);
  return fitOnePart([
    `تم تحويل ${a} ${RIAL} بنجاح إلى ${phone} (TID: ${tid})`,
    `تم تحويل ${a} ${RIAL} إلى ${phone} (TID: ${tid})`,
    `تحويل ${a} ${RIAL} إلى ${phone} TID:${tid}`,
  ]);
}

/** The credited number's SMS (owner's Omantel model): « تم استقبال مبلغ 5.000 ريال بنجاح من الرقم 96890952664 (TID: …). »
 *  The sender is the administrator's own number; without a valid one, the « from » part is left out. */
export function buildRecipientSmsText(amount: unknown, sender: string | null, tid: string): string {
  if (!/^[0-9A-Za-z._-]{4,40}$/.test(tid)) throw new Error("invalid_tid");
  const a = formatAmount(amount);
  const from = sender && /^968[79][0-9]{7}$/.test(sender) ? ` من ${sender}` : "";
  return fitOnePart([
    `تم استقبال ${a} ${RIAL} بنجاح${from} (TID: ${tid})`,
    `تم استقبال ${a} ${RIAL}${from} (TID: ${tid})`,
    `استقبال ${a} ${RIAL}${from} TID:${tid}`,
    `استقبال ${a} ${RIAL} TID:${tid}`,
  ]);
}

/** An Omani mobile number as 968XXXXXXXX (00968, +968 or 8 digits starting 7/9 accepted); null when it is not one. */
export function normalizeOmPhone(v: unknown): string | null {
  let d = String(v ?? "").replace(/[^0-9]/g, "");
  if (/^00968[79][0-9]{7}$/.test(d)) d = d.slice(2);
  if (/^[79][0-9]{7}$/.test(d)) d = "968" + d;
  return /^968[79][0-9]{7}$/.test(d) ? d : null;
}

/** « 30/11/2026 12:24 » in Muscat time (UTC+4), the date the owner's SMS shows. */
export function muscatDate(iso: unknown): string {
  const d = new Date(String(iso ?? ""));
  if (isNaN(d.getTime())) throw new Error("invalid_date");
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Muscat", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("day")}/${g("month")}/${g("year")} ${g("hour")}:${g("minute")}`;
}

/** The reference the bank (or the payment app) gave for a payment really made, typed by the administrator; null when it is not one.
 *  Same rule as `refOk` in js/screens/omx-transfer.js. */
export function bankReference(v: unknown): string | null {
  const s = String(v ?? "").replace(/\s+/g, "");
  return /^[0-9A-Za-z._-]{6,32}$/.test(s) && (s.match(/[0-9]/g) ?? []).length >= 4 && new Set(s).size >= 3 ? s : null;
}

/** SMS to the person who receives a transfer by number (owner's wording, 30/12/2026): « we would like to inform you » (نود إعلامكم), the amount, the
 *  sender's AND the recipient's numbers (8 digits: both are Omani) and the bank's delay. It announces money on its way, so it exists only with the
 *  reference of the payment: null = no SMS at all. 100.000 is written 100 (the two numbers take the room); a very precise amount drops the recipient's number. */
export function buildTransferNoticeText(a: { amount: unknown; recipient: string; sender: string | null; bankRef: unknown }): string | null {
  if (!bankReference(a.bankRef)) return null;
  const om = /^968[79][0-9]{7}$/;
  if (!om.test(a.recipient)) throw new Error("invalid_phone");
  const m = formatAmount(a.amount).replace(/\.000$/, ""), short = m.replace(/(\.[0-9]*?)0+$/, "$1"), to = a.recipient.slice(3);
  const start = (x: string) => `نود إعلامكم بتحويل ${x} ${RIAL}`;
  if (!a.sender || !om.test(a.sender)) return `${start(m)} إلى ${to}، وقد يتأخر إيداع البنك`;
  const from = a.sender.slice(3);
  return fitOnePart([
    `${start(m)} من ${from} إلى ${to}، وقد يتأخر البنك`,
    `${start(m)} من ${from} إلى ${to}، قد يتأخر البنك`,
    `${start(short)} من ${from} إلى ${to}، قد يتأخر البنك`,
    `${start(m)} من ${from}، وقد يتأخر إيداع البنك`,
  ]);
}

/** The administrator's own copy of a transfer by number: amount, number, date, reference. */
export function buildTransferSmsText(a: { amount: unknown; recipient: string; reference: string; date: string; sender: string | null }): string {
  if (!/^968[79][0-9]{7}$/.test(a.recipient)) throw new Error("invalid_phone");
  if (!/^[0-9A-Za-z-]{4,40}$/.test(a.reference)) throw new Error("invalid_reference");
  const m = formatAmount(a.amount), from = a.sender ? ` من ${a.sender}` : "";
  return fitOnePart([
    `تم تحويل ${m} ${RIAL} إلى ${a.recipient}${from} بتاريخ ${a.date}. المرجع ${a.reference}`,
    `تم تحويل ${m} ${RIAL} إلى ${a.recipient}${from}. المرجع ${a.reference}`,
    `تحويل ${m} ${RIAL} إلى ${a.recipient}${from} مرجع ${a.reference}`,
    `تحويل ${m} ${RIAL} إلى ${a.recipient} مرجع ${a.reference}`,
  ]);
}

/** Bill payment (Omantel / Ooredoo / Vodafone / Awasr): « bill paid » (not a transfer), amount, target (a number or an account reference), date, reference, sender number if any,
 *  and the explanation of the delivery time (up to 8 h after the local operator's validation). */
export const BILL_OPERATORS: Record<string, string> = { OMANTEL: "عُمانتل", OOREDOO: "أوريدو", VODAFONE: "فودافون", AWASR: "أواصر" };
export function buildBillSmsText(a: { operator: string; amount: unknown; target: { phone?: string | null; account?: string | null }; reference: string; date: string; sender: string | null }): string {
  if (!/^[0-9A-Za-z-]{4,40}$/.test(a.reference)) throw new Error("invalid_reference");
  let target = "", short = "";
  if (a.target.phone) { if (!/^968[79][0-9]{7}$/.test(a.target.phone)) throw new Error("invalid_phone"); target = ` للرقم ${a.target.phone}`; short = ` لـ${a.target.phone}`; }
  else if (a.target.account) { if (!/^[0-9A-Za-z-]{4,40}$/.test(a.target.account)) throw new Error("invalid_account"); target = ` للحساب ${a.target.account}`; short = ` حساب ${a.target.account}`; }
  const op = BILL_OPERATORS[String(a.operator || "").toUpperCase()] ?? "", o = op ? " " + op : "", m = formatAmount(a.amount);
  return fitOnePart([
    `تم دفع فاتورة${o} ${m} ${RIAL}${target} مرجع ${a.reference}. التنفيذ خلال 8 ساعات`,
    `دفع فاتورة${o} ${m} ${RIAL}${target} مرجع ${a.reference} خلال 8 ساعات`,
    `فاتورة${o} ${m} ${RIAL}${short} مرجع ${a.reference} خلال 8 ساعات`,
    `فاتورة${o} ${m} ${RIAL}${target} مرجع ${a.reference}`,
    `فاتورة${o} ${m} ${RIAL} مرجع ${a.reference}`,
  ]);
}

/** SMS sender name: the owner chooses it (Infobip registration). Default « TBAUTH » = the name the owner saw displayed on the phone (25/11/2026).
 *  Never « OM Wallet », and never the name of an operator or of Bank Muscat. */
const FORBIDDEN_SENDERS = ["omwallet", "omantel", "ooredoo", "vodafone", "bankmuscat", "bmct", "nawras", "omanmobile", "omanmobiletelecom"];
export const DEFAULT_SENDER = "TBAUTH";
export function senderName(v: string | undefined | null): string | null {
  const s = String(v ?? DEFAULT_SENDER).trim();
  if (!/^[A-Za-z0-9]{1,11}$/.test(s)) return null;
  if (FORBIDDEN_SENDERS.includes(s.toLowerCase())) return null;
  return s;
}

const OK_WORDS = ["SUCCESS", "SUCCESSFUL", "COMPLETED", "OK"];
const KO_WORDS = ["FAILED", "REJECTED", "DECLINED", "INVALID", "ERROR"];
const TID_KEYS = ["tid", "TID", "transaction_id", "transactionId", "txn_id"];

export function parseProvider(http: number, body: unknown): Outcome {
  const o = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const st = String(o.status ?? o.Status ?? o.result ?? "").trim().toUpperCase();
  if (http >= 200 && http < 300) {
    if (OK_WORDS.includes(st)) {
      for (const k of TID_KEYS) {
        const v = o[k];
        if ((typeof v === "string" || typeof v === "number") && /^[0-9A-Za-z._-]{4,40}$/.test(String(v))) {
          return { kind: "success", tid: String(v), ref: String(o.provider_ref ?? o.ref ?? "").slice(0, 120) };
        }
      }
      return { kind: "unknown", reason: "success_without_tid" };
    }
    if (KO_WORDS.includes(st)) return { kind: "failed", reason: `provider_${st.toLowerCase()}` };
    return { kind: "unknown", reason: "unrecognized_body" };
  }
  if (http >= 400 && http < 500 && ![408, 425, 429].includes(http)) return { kind: "failed", reason: `provider_http_${http}` };
  return { kind: "unknown", reason: `provider_http_${http}` };
}

/** Database error codes the app understands (everything else becomes a generic error: raw messages are never shown). */
const KNOWN = ["unauthenticated", "idempotency_key_required", "service_unavailable", "invalid_operator", "invalid_phone", "invalid_amount", "below_minimum",
  "limit_per_transaction", "limit_daily", "too_many_open", "insufficient_balance", "sender_inactive", "sender_account_missing", "pin_required"];
export function mapDbError(message: string | undefined | null): string {
  const m = String(message ?? "");
  return KNOWN.find((k) => m.includes(k)) ?? "server_error";
}

/** Infobip base URL: https, host « <id>.api.infobip.com » only (a secret must never be sent to another host). */
export function infobipUrl(base: string | undefined | null): string | null {
  try {
    const u = new URL(String(base ?? "").includes("://") ? String(base) : `https://${base}`);
    if (u.protocol !== "https:" || !/^[a-z0-9-]+\.api\.infobip\.com$/i.test(u.hostname) || u.port || u.username || u.password || u.search || u.hash || !["", "/"].includes(u.pathname)) return null;
    return `${u.origin}/sms/2/text/advanced`;
  } catch { return null; }
}

/** Infobip answer -> { status, id } (accepted only when the platform really accepted it) */
export function infobipResult(ok: boolean, data: unknown): { status: "accepted" | "delivered" | "failed" | "processing"; id: string | null } {
  const m = (data as { messages?: Array<{ messageId?: string; status?: { groupName?: string } }> })?.messages?.[0];
  const g = String(m?.status?.groupName ?? "").toUpperCase();
  const id = typeof m?.messageId === "string" ? m.messageId.slice(0, 200) : null;
  if (!ok || ["REJECTED", "UNDELIVERABLE", "EXPIRED"].includes(g)) return { status: "failed", id };
  if (!id || !["PENDING", "DELIVERED"].includes(g)) return { status: "processing", id };
  return { status: g === "DELIVERED" ? "delivered" : "accepted", id };
}

