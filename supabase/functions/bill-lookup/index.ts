import { createClient } from "npm:@supabase/supabase-js@2";
import { formatAmount, mapDbError, maskCustomer, normalizeBillOperator, parseBillProvider, providerUrl, type BillOutcome } from "./lib.ts";

// ============================================================
// bill-lookup — the amount of a bill, read from the provider BEFORE the payment (Omantel · Ooredoo · Vodafone · Awasr).
//  The signed-in person sends { operator, target, kind? } (a mobile number, or an account reference). The function:
//   1. opens a lookup in the database (_bill_quote_open: person active, operator and target valid, at most 15 lookups per 10 minutes) ;
//   2. asks the provider (contract in lib.ts) ;
//   3. stores the answer as a QUOTE valid 5 minutes (_bill_quote_fill) and returns { quote_id, amount, customer, due_date, expires_at }.
//  Nothing is debited here. The payment (admin_bill_pay_quote / service_request_create_quote) reads the amount from the quote, never from the browser.
//  No amount is ever shown unless the provider gave it: every doubt answers « bill_unavailable » and the screen keeps the manual amount.
// Secrets: BILL_PROVIDER_URL (https), BILL_PROVIDER_KEY. Without them the function answers 503 service_unavailable (manual amount, as before).
// ============================================================
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

type Quote = { id: string; operator: string; target: string; target_kind: string; status: string; amount: number | null; customer: string | null; due_date: string | null; expires_at: string | null; is_admin: boolean; cached?: boolean };

async function callProvider(url: string, key: string, q: Quote): Promise<BillOutcome> {
  try {
    const res = await fetch(url, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ operator: q.operator, account: q.target, account_type: q.target_kind, currency: "OMR" }),
    });
    return parseBillProvider(res.status, await res.json().catch(() => null));
  } catch (e) {
    return { kind: "unknown", reason: `provider_unreachable:${String((e as Error)?.name ?? "error").slice(0, 40)}` };
  }
}

/** what the screen receives: the holder's name is complete for the administrator only (the bill may belong to someone else) */
const ready = (q: Quote) => ({
  ok: true, status: "FOUND", quote_id: q.id, operator: q.operator, target: q.target, target_kind: q.target_kind,
  amount: formatAmount(q.amount), currency: "OMR", customer: q.is_admin ? q.customer : maskCustomer(q.customer), due_date: q.due_date, expires_at: q.expires_at,
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return json({ ok: false, error: "unauthenticated" }, 401);
  const { data: u } = await sb.auth.getUser(jwt);
  const uid = u?.user?.id;
  if (!uid) return json({ ok: false, error: "unauthenticated" }, 401);

  // the provider must be configured BEFORE anything is recorded: without it the screen keeps the manual amount
  const pUrl = providerUrl(Deno.env.get("BILL_PROVIDER_URL")), pKey = Deno.env.get("BILL_PROVIDER_KEY") ?? "";
  if (!pUrl || pKey.length < 8) return json({ ok: false, error: "service_unavailable" }, 503);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "bad_request" }, 400); }
  const operator = normalizeBillOperator(b?.operator), target = String(b?.target ?? "").trim(), kind = b?.kind == null ? null : String(b.kind);
  if (!operator) return json({ ok: false, error: "invalid_operator" }, 400);
  if (target.length < 4 || target.length > 60) return json({ ok: false, error: "invalid_account" }, 400);

  const { data: opened, error: oErr } = await sb.rpc("_bill_quote_open", { p_user: uid, p_operator: operator, p_target: target, p_kind: kind });
  if (oErr || !opened) {
    const code = mapDbError(oErr?.message);
    return json({ ok: false, error: code }, code === "too_many_lookups" ? 429 : code === "sender_inactive" ? 403 : code === "server_error" ? 500 : 400);
  }
  const q = opened as Quote;
  if (q.cached === true) return json(ready(q));                                     // the same lookup again within the minute: the provider is not asked twice

  const out = await callProvider(pUrl, pKey, q);

  if (out.kind === "found") {
    const { data: filled, error: fErr } = await sb.rpc("_bill_quote_fill", { p_id: q.id, p_amount: out.amount, p_customer: out.customer, p_due: out.due, p_source: "PROVIDER" });
    if (fErr || !filled) {
      await sb.rpc("_bill_quote_fail", { p_id: q.id, p_reason: `fill_failed:${mapDbError(fErr?.message)}` });
      return json({ ok: false, error: "bill_unavailable" }, 502);
    }
    return json(ready(filled as Quote));
  }
  if (out.kind === "no_due") {
    await sb.rpc("_bill_quote_fail", { p_id: q.id, p_reason: "no_due" });
    return json({ ok: true, status: "NO_DUE", operator: q.operator, target: q.target, target_kind: q.target_kind, amount: "0.000", currency: "OMR" });
  }
  if (out.kind === "not_found") {
    await sb.rpc("_bill_quote_fail", { p_id: q.id, p_reason: "not_found" });
    return json({ ok: false, error: "account_not_found" }, 404);
  }
  await sb.rpc("_bill_quote_fail", { p_id: q.id, p_reason: out.reason });
  return json({ ok: false, error: "bill_unavailable" }, 502);
});
