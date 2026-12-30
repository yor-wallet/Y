import { createClient } from "npm:@supabase/supabase-js@2";
import { bankReference, buildBillSmsText, buildRecipientSmsText, buildSmsText, TRANSFER_DELAY_TEXT, buildTransferSmsText, formatAmount, infobipResult, infobipUrl, mapDbError, muscatDate, normalizeOmPhone, normalizeOperator, parseProvider, senderName, type Outcome } from "./lib.ts";

// ============================================================
// credit-topup (15.1.0 — SMS aussi au numéro crédité ; 20.1.1.43 — accusés de livraison Infobip + copie à l'expéditeur des transferts par numéro)
//  A. MODE SMS (circuit retenu par le propriétaire) : seul l'administrateur fait le transfert de crédit ; dès qu'il valide, l'opération est
//     CONFIRMÉE (admin_tx_confirm / admin_topup_confirm) et la base appelle cette fonction (x-webhook-secret + { tx_id }) : le SMS part UNE fois
//     à l'expéditeur, avec le vrai montant, le vrai numéro et le TID de l'opération :
//     « تمت عملية تحويل مبلغ 1.000 ريال بنجاح إلى الرقم 96892888435. (TID: ...). »  Jamais de SMS pour une opération non confirmée.
//  B. MODE FOURNISSEUR (facultatif, inactif sans secrets TOPUP_PROVIDER_URL / TOPUP_PROVIDER_KEY) : transfert automatique par une API de recharge.
// Infobip : INFOBIP_API_KEY, INFOBIP_BASE_URL ; nom d'expéditeur : TOPUP_SMS_SENDER (défaut TBAUTH, le nom affiché sur le téléphone du propriétaire ; jamais OM Wallet ni un opérateur / Bank Muscat).
// ============================================================
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** where Infobip reports what really happened to each SMS (function sms-dlr). The address carries an HMAC of the database webhook secret, never the secret itself ;
 *  without it the SMS still leaves (the report is a bonus, never a condition). */
async function dlrUrl(): Promise<string | null> {
  try {
    const { data: secret } = await sb.rpc("get_webhook_secret");
    const base = Deno.env.get("SUPABASE_URL");
    if (!secret || !base) return null;
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("sms-dlr")));
    return `${base}/functions/v1/sms-dlr?t=${Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40)}`;
  } catch { return null; }
}

/** one SMS through Infobip -> { status, id, detail } (nothing is thrown: a failure is a status) */
async function deliverSms(to: string, text: string, messageId: string = crypto.randomUUID()): Promise<{ status: string; id: string | null; detail: Record<string, unknown> }> {
  const key = Deno.env.get("INFOBIP_API_KEY"), url = infobipUrl(Deno.env.get("INFOBIP_BASE_URL")), from = senderName(Deno.env.get("TOPUP_SMS_SENDER"));
  const digits = String(to ?? "").replace(/[^0-9]/g, "");
  if (!key || !url || !from) return { status: "failed", id: null, detail: { error: "sms_not_configured" } };
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) return { status: "failed", id: null, detail: { error: "sender_phone_missing" } };
  try {
    const notify = await dlrUrl();
    const res = await fetch(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
      headers: { Authorization: `App ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ messages: [{ from, destinations: [{ to: digits, messageId }], text, ...(notify ? { notifyUrl: notify, notifyContentType: "application/json", intermediateReport: true } : {}) }] }) });
    const j = await res.json().catch(() => null);
    const r = infobipResult(res.ok, j);
    const st = (j as { messages?: Array<{ status?: { groupName?: string; name?: string } }> } | null)?.messages?.[0]?.status;
    return { status: r.status, id: r.id, detail: { http: res.status, group: st?.groupName ?? null, name: st?.name ?? null } };
  } catch {
    return { status: "processing", id: null, detail: { error: "delivery_unknown" } };   // the platform may have accepted it: never sent twice
  }
}

const maskPhone = (p: string) => String(p ?? "").replace(/^(.{4}).*(.{3})$/, "$1****$2");

/** A. the administrator confirmed a credit transfer: ONE SMS to the sender */
async function smsForConfirmed(req: Request): Promise<Response> {
  const { data: secret } = await sb.rpc("get_webhook_secret");
  if (!secret || !safeEqual(String(req.headers.get("x-webhook-secret") ?? ""), String(secret))) return json({ error: "unauthorized" }, 401);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const txId = String(b.tx_id ?? "");
  if (!UUID.test(txId)) return json({ error: "invalid_input" }, 400);
  if (String(b.kind ?? "") === "transfer") return await smsForTransfer(txId);            // A2. transfer by number (administrator), from the database trigger
  const { data: tx } = await sb.from("transactions").select("id, kind, status, amount, sender_id, meta").eq("id", txId).maybeSingle();
  if (!tx || tx.kind !== "CREDIT_TOPUP") return json({ ok: false, skip: "not_a_credit_transfer" }, 200);
  if (tx.status !== "CONFIRMED") return json({ ok: false, skip: "not_confirmed" }, 200);      // never an SMS before the confirmation
  const top = (tx.meta ?? {}).topup ?? {};
  const phone = String(top.phone ?? ""), tid = String(top.tid ?? "");
  let text: string;
  try { text = buildSmsText(tx.amount, phone, tid); } catch { return json({ ok: false, skip: "invalid_event" }, 200); }
  const { data: prof } = await sb.from("profiles").select("phone").eq("id", tx.sender_id).maybeSingle();
  const to = String(prof?.phone ?? ""), adminPhone = normalizeOmPhone(prof?.phone);
  // 15.1.0 — the two SMS leave together: the administrator's (unchanged) and the credited number's (owner's Omantel model).
  // Each has its own sms_log event_id (« already sent » guard): a second call sends neither again; one failing never blocks the other.
  const toRecipient = phone !== adminPhone;
  const [mine, theirs] = await Promise.all([
    sendOnce(`topup:${txId}`, to, text, "topup_confirmed"),
    toRecipient ? sendOnce(`topup-to:${txId}`, phone, buildRecipientSmsText(tx.amount, adminPhone, tid), "topup_received") : Promise.resolve(null),
  ]);
  if (!mine && !theirs) return json({ ok: true, duplicate: true }, 200);
  if (mine) await sb.rpc("topup_note_sms", { p_tx: txId, p_status: mine.status });
  const okS = (r: { status: string } | null) => !!r && ["accepted", "delivered"].includes(r.status);
  return json({ ok: okS(mine) || okS(theirs), status: mine?.status ?? "duplicate", recipient: toRecipient ? (theirs?.status ?? "duplicate") : "same_as_sender" }, 200);
}

/** A2. the administrator's transfer by number, or a bill he paid: SMS with amount, date, reference.
 *  A transfer: two SMS to the receiving number (the normal message with its identifier, then a short word on the delay, 20.1.1.107) AND a copy to the administrator's own number.
 *  A BILL (« bill paid », not a transfer): the same text plus the explanation of the delivery time,
 *  to the number of the bill when there is one AND to the administrator's own number (his main number in his profile); a bill by account reference goes to the administrator only.
 *  The recorded status is what the provider said (accepted / delivered / failed / processing); never « sent » without its acknowledgement. */
async function sendOnce(key: string, to: string, text: string, template: string): Promise<{ status: string; id: string | null; detail: Record<string, unknown> } | null> {
  // the unique event_id of sms_log is the « already sent » guard: a second call for the same operation sends nothing.
  // The message id is written BEFORE the send, so a fast delivery report (sms-dlr) always finds its row.
  const mid = crypto.randomUUID();
  const { error: claimErr } = await sb.from("sms_log").insert({ event_id: key, to_masked: maskPhone(to), template, lang: "ar", status: "processing", provider_message_id: mid, provider_response: {} });
  if (claimErr) return null;
  const r = await deliverSms(to, text, mid);
  // a delivery report that already arrived (delivered / failed) is never overwritten by the acknowledgement of the submission
  const { data: cur } = await sb.from("sms_log").select("status, provider_response").eq("event_id", key).maybeSingle();
  const final = cur?.status === "delivered" || cur?.status === "failed";
  await sb.from("sms_log").update({ ...(final && r.status !== "failed" ? {} : { status: r.status }), provider_message_id: r.id ?? (r.status === "processing" ? mid : null),
    provider_response: { ...((cur?.provider_response as Record<string, unknown> | null) ?? {}), ...r.detail }, updated_at: new Date().toISOString() }).eq("event_id", key);
  return r;
}
async function smsForTransfer(txId: string): Promise<Response> {
  const { data: tx } = await sb.from("transactions").select("id, kind, status, amount, sender_id, reference, confirmed_at, meta").eq("id", txId).maybeSingle();
  if (!tx || tx.kind !== "FIAT_EXTERNAL") return json({ ok: false, skip: "not_a_transfer" }, 200);
  const m = ((tx.meta ?? {}) as Record<string, unknown>);
  const isBill = m.flow === "ADMIN_BILL" || !!m.billReference;
  if (tx.status !== "CONFIRMED" || !(isBill || (m.flow === "ADMIN_DIRECT" && m.channel === "NUMBER"))) return json({ ok: false, skip: "not_sms_transfer" }, 200);
  const { data: prof } = await sb.from("profiles").select("phone").eq("id", tx.sender_id).maybeSingle();
  const adminPhone = normalizeOmPhone(prof?.phone), date = muscatDate(m.confirmedAt ?? tx.confirmed_at), reference = String(tx.reference ?? "");
  const to = normalizeOmPhone(m.phone);
  let main: { status: string; id: string | null; detail: Record<string, unknown> } | null = null, adminCopy: typeof main = null, target = to ?? adminPhone ?? "";
  if (!isBill) {
    if (!to) return json({ ok: false, skip: "invalid_recipient" }, 200);
    const known = bankReference(m.tid);                                  // la référence de la banque si elle est déjà connue et tient dans un SMS, sinon celle de l'application
    const notice = buildTransferSmsText({ amount: tx.amount, recipient: to, reference: known && /^[0-9A-Za-z-]{4,24}$/.test(known) ? known : reference });
    // « SMS pour les deux » (demande du propriétaire) : le destinataire (avec le numéro de l'expéditeur) ET l'expéditeur lui-même, sur son numéro principal (sa copie : numéro, date, référence)
    const [toMain, toAdmin] = await Promise.all([
      // deux messages au destinataire, dans l'ordre : l'annonce, puis l'explication du délai (rien de plus si l'annonce a échoué ou était déjà partie)
      sendOnce(`transfer:${txId}`, to, notice, "transfer_sent").then(async r => { if (r && r.status !== "failed") await sendOnce(`transfer-delay:${txId}`, to, TRANSFER_DELAY_TEXT, "transfer_delay"); return r; }),
      adminPhone && adminPhone !== to ? sendOnce(`transfer-admin:${txId}`, adminPhone, buildTransferSmsText({ amount: tx.amount, recipient: to, reference }), "transfer_sent_admin") : Promise.resolve(null),
    ]);
    main = toMain; adminCopy = toAdmin;
  } else {
    const op = String(m.operator ?? ""), account = String(m.accountRef ?? "");
    if (to) main = await sendOnce(`transfer:${txId}`, to, buildBillSmsText({ operator: op, amount: tx.amount, target: { phone: to }, reference, date, sender: adminPhone }), "bill_paid");
    if (adminPhone && adminPhone !== to) adminCopy = await sendOnce(`transfer-admin:${txId}`, adminPhone, buildBillSmsText({ operator: op, amount: tx.amount, target: to ? { phone: to } : { account }, reference, date, sender: null }), "bill_paid_admin");
    target = to ?? adminPhone ?? "";
    if (!to && !adminPhone) return json({ ok: false, skip: "no_recipient" }, 200);
  }
  const r = main ?? adminCopy; if (!r) return json({ ok: true, duplicate: true }, 200);
  await sb.rpc("_transfer_sms_done", { p_tx: txId, p_patch: { status: r.status, at: new Date().toISOString(), to: maskPhone(target), id: r.id, detail: r.detail, ...(adminCopy && main ? { admin: adminCopy.status } : {}) } });
  return json({ ok: ["accepted", "delivered"].includes(r.status), status: r.status, admin: adminCopy ? adminCopy.status : undefined }, 200);
}

// ---------- B. provider mode (optional) ----------
async function callProvider(url: string, key: string, tx: { reference: string; operator: string; phone: string; amount: number }): Promise<Outcome> {
  try {
    const res = await fetch(url, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(25000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json", "Idempotency-Key": tx.reference },
      body: JSON.stringify({ reference: tx.reference, operator: tx.operator, msisdn: tx.phone, amount: formatAmount(tx.amount), currency: "OMR" }),
    });
    return parseProvider(res.status, await res.json().catch(() => null));
  } catch (e) {
    return { kind: "unknown", reason: `provider_unreachable:${String((e as Error)?.name ?? "error").slice(0, 40)}` };
  }
}

async function sendSms(txId: string, to: string, text: string): Promise<string> {
  const r = await deliverSms(to, text);
  const digits = String(to ?? "").replace(/[^0-9]/g, "");
  await sb.rpc("topup_record_sms", { p_tx: txId, p_to: digits ? `+${digits}` : "", p_status: r.status, p_provider_id: r.id, p_detail: r.detail });
  return r.status;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  if (req.headers.has("x-webhook-secret")) return await smsForConfirmed(req);            // A. called by the database, never by a person

  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return json({ ok: false, error: "unauthenticated" }, 401);
  const { data: u } = await sb.auth.getUser(jwt);
  const uid = u?.user?.id;
  if (!uid) return json({ ok: false, error: "unauthenticated" }, 401);

  // the provider mode must be fully configured BEFORE anything is held: no amount is ever reserved for a service that cannot run
  const pUrl = Deno.env.get("TOPUP_PROVIDER_URL") ?? "", pKey = Deno.env.get("TOPUP_PROVIDER_KEY") ?? "";
  if (!/^https:\/\/[^\s/]+/i.test(pUrl) || pKey.length < 8 || !senderName(Deno.env.get("TOPUP_SMS_SENDER"))) return json({ ok: false, error: "service_unavailable" }, 503);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "bad_request" }, 400); }
  const operator = normalizeOperator(b.operator), amount = Number(b.amount), key = String(b.idempotency_key ?? ""), grant = String(b.pin_grant ?? "");
  if (!operator) return json({ ok: false, error: "invalid_operator" }, 400);
  if (!Number.isFinite(amount) || amount <= 0) return json({ ok: false, error: "invalid_amount" }, 400);
  if (key.length < 8 || key.length > 100) return json({ ok: false, error: "idempotency_key_required" }, 400);
  if (!UUID.test(grant)) return json({ ok: false, error: "pin_required" }, 400);

  const { data: created, error: cErr } = await sb.rpc("topup_auto_create", { p_user: uid, p_operator: operator, p_phone: String(b.phone ?? ""), p_amount: amount, p_idempotency_key: key, p_pin_grant: grant });
  if (cErr) return json({ ok: false, error: mapDbError(cErr.message) }, 400);
  const tx = created as Record<string, unknown> | null;
  if (!tx || !tx.transaction_id) return json({ ok: false, error: String((tx as Record<string, unknown> | null)?.error ?? "blocked") }, 403);
  const txId = String(tx.transaction_id);
  if (tx.status && tx.status !== "PENDING") return json(tx);

  const { data: claimed } = await sb.rpc("topup_provider_claim", { p_tx: txId });
  if (claimed !== true) return json({ ok: true, status: "PENDING", transaction_id: txId, reference: tx.reference }, 202);

  const out = await callProvider(pUrl, pKey, { reference: String(tx.reference), operator, phone: String(tx.phone), amount: Number(tx.amount) });

  if (out.kind === "success") {
    const { data: done, error: sErr } = await sb.rpc("_topup_settle", { p_tx: txId, p_tid: out.tid, p_provider_ref: out.ref, p_actor: null, p_source: "PROVIDER" });
    if (sErr) {
      await sb.rpc("topup_auto_mark_unknown", { p_tx: txId, p_note: `settle_failed:${mapDbError(sErr.message)}:${out.tid}` });
      return json({ ok: true, status: "PENDING", transaction_id: txId, reference: tx.reference }, 202);
    }
    const d = done as Record<string, unknown>;
    let sms = "skipped";
    if (d.already !== true) sms = await sendSms(txId, String(d.sender_phone ?? ""), buildSmsText(d.amount, String(d.phone), String(d.tid)));
    return json({ ok: true, status: "CONFIRMED", transaction_id: txId, reference: tx.reference, tid: d.tid, phone: d.phone, amount: d.amount, sms });
  }
  if (out.kind === "failed") {
    await sb.rpc("_topup_fail", { p_tx: txId, p_reason: out.reason, p_actor: null });
    return json({ ok: false, status: "REJECTED", error: "provider_refused", transaction_id: txId, reference: tx.reference }, 422);
  }
  await sb.rpc("topup_auto_mark_unknown", { p_tx: txId, p_note: out.reason });
  return json({ ok: true, status: "PENDING", transaction_id: txId, reference: tx.reference }, 202);
});

