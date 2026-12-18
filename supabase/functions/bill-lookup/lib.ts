// Bill lookup (Omantel · Ooredoo · Vodafone · Awasr): pure rules, no network and no database here (tested under Node).
//
// PROVIDER CONTRACT (the owner's side — an authorised bill-inquiry API: operator, bank / payment aggregator, or the owner's own gateway).
// One POST per lookup, JSON:
//   request : { operator: "OMANTEL"|"OOREDOO"|"VODAFONE"|"AWASR", account: "96892198328" | "150000465766", account_type: "PHONE"|"ACCOUNT", currency: "OMR" }
//             headers: Authorization: Bearer <BILL_PROVIDER_KEY>
//   found   : HTTP 2xx + { status: "FOUND" | "SUCCESS" | "SUCCESSFUL" | "OK", amount_due | amount | outstanding | due_amount | total_due: "12.500",
//                          customer_name | customer | name?: "…", due_date | dueDate?: "2026-12-31" | "31/12/2026", currency?: "OMR" }
//   nothing : HTTP 2xx + { status: "NO_DUE" | "PAID" | "NO_BILL" | "NO_OUTSTANDING" }, or a « found » answer whose amount is 0
//   unknown account : HTTP 404, or HTTP 2xx + { status: "NOT_FOUND" | "INVALID_ACCOUNT" | "UNKNOWN_ACCOUNT" | "INVALID" }
//   anything else (network error, timeout, 5xx, other 4xx, unknown body, an amount that is not a plain OMR number, another currency) is
//   « unknown »: NO amount is shown, nothing can be paid from it, and the screen falls back to the manual amount (admin_bill_create, as before).
// An amount is never guessed, rounded up or converted here. If the real provider uses other field names, only parseBillProvider() changes.

export type BillOutcome =
  | { kind: "found"; amount: number; customer: string | null; due: string | null }
  | { kind: "no_due" }
  | { kind: "not_found" }
  | { kind: "unknown"; reason: string };

export const BILL_OPERATORS = ["OMANTEL", "OOREDOO", "VODAFONE", "AWASR"] as const;

export function normalizeBillOperator(v: unknown): string | null {
  const o = String(v ?? "").trim().toUpperCase();
  return (BILL_OPERATORS as readonly string[]).includes(o) ? o : null;
}

/** « 12.500 » — three decimals, as everywhere in the app */
export function formatAmount(n: unknown): string {
  const x = Number(n);
  if (!Number.isFinite(x) || x < 0) throw new Error("invalid_amount");
  return x.toFixed(3);
}

/** A provider amount: a plain number or « 12.500 » (at most 6 digits and 3 decimals). Anything else is refused: null. */
export function parseAmount(v: unknown): number | null {
  if (typeof v !== "number" && typeof v !== "string") return null;
  const s = String(v).trim();
  if (!/^[0-9]{1,6}(\.[0-9]{1,3})?$/.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}

/** « 2026-12-31 » from an ISO date / date-time or « 31/12/2026 »; null when it is not a real calendar date. */
export function parseDueDate(v: unknown): string | null {
  const s = String(v ?? "").trim();
  let y = 0, m = 0, d = 0;
  let r = /^([0-9]{4})-([0-9]{2})-([0-9]{2})(?:$|[T ])/.exec(s);
  if (r) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = /^([0-9]{2})[\/.-]([0-9]{2})[\/.-]([0-9]{4})$/.exec(s))) { d = +r[1]; m = +r[2]; y = +r[3]; }
  else return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (y < 2000 || y > 2100 || t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** A customer name as plain text (no control characters, no markup), 80 characters at most; null when empty. */
export function cleanCustomer(v: unknown): string | null {
  if (typeof v !== "string") return null;
  // deno-lint-ignore no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return s || null;
}

/** « A*** A*** B*** » — what a person who is not the administrator sees of the bill holder's name (the bill may be someone else's). */
export function maskCustomer(v: string | null): string | null {
  if (!v) return null;
  return v.split(" ").filter(Boolean).map((w) => Array.from(w)[0] + "***").join(" ");
}

const FOUND_WORDS = ["FOUND", "SUCCESS", "SUCCESSFUL", "OK"];
const NO_DUE_WORDS = ["NO_DUE", "PAID", "NO_BILL", "NO_OUTSTANDING"];
const NOT_FOUND_WORDS = ["NOT_FOUND", "INVALID_ACCOUNT", "UNKNOWN_ACCOUNT", "INVALID"];
const AMOUNT_KEYS = ["amount_due", "amountDue", "amount", "outstanding", "due_amount", "total_due"];
const NAME_KEYS = ["customer_name", "customerName", "customer", "name"];
const DUE_KEYS = ["due_date", "dueDate"];

export function parseBillProvider(http: number, body: unknown): BillOutcome {
  const o = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  const st = String(o.status ?? o.Status ?? o.result ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (http === 404) return { kind: "not_found" };
  if (http < 200 || http >= 300) return { kind: "unknown", reason: `provider_http_${http}` };
  if (NOT_FOUND_WORDS.includes(st)) return { kind: "not_found" };
  if (NO_DUE_WORDS.includes(st)) return { kind: "no_due" };
  if (!FOUND_WORDS.includes(st)) return { kind: "unknown", reason: "unrecognized_body" };
  const cur = o.currency ?? o.Currency;
  if (cur != null && String(cur).trim().toUpperCase() !== "OMR") return { kind: "unknown", reason: "unexpected_currency" };
  const key = AMOUNT_KEYS.find((k) => o[k] != null);
  if (!key) return { kind: "unknown", reason: "found_without_amount" };
  const amount = parseAmount(o[key]);
  if (amount == null) return { kind: "unknown", reason: "invalid_amount" };
  if (amount === 0) return { kind: "no_due" };
  const nameKey = NAME_KEYS.find((k) => typeof o[k] === "string"), dueKey = DUE_KEYS.find((k) => o[k] != null);
  return { kind: "found", amount, customer: nameKey ? cleanCustomer(o[nameKey]) : null, due: dueKey ? parseDueDate(o[dueKey]) : null };
}

/** Provider URL: https only, no credentials in the URL (the key travels in the Authorization header, never to a plain-http host). */
export function providerUrl(v: string | undefined | null): string | null {
  try {
    const u = new URL(String(v ?? ""));
    if (u.protocol !== "https:" || u.username || u.password || u.hash) return null;
    return u.toString();
  } catch { return null; }
}

/** Database error codes the app understands (everything else becomes a generic error: raw messages are never shown). */
const KNOWN = ["sender_inactive", "invalid_operator", "invalid_kind", "invalid_phone", "invalid_account", "too_many_lookups",
  "quote_not_found", "invalid_state", "invalid_amount", "amount_out_of_range"];
export function mapDbError(message: string | undefined | null): string {
  const m = String(message ?? "");
  return KNOWN.find((k) => m.includes(k)) ?? "server_error";
}
