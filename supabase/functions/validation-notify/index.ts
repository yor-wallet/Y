import { createClient } from "npm:@supabase/supabase-js@2";
import { appUrl, buildValidationSms, infobipStatus, infobipUrl, senderName, smsDigits } from "./lib.ts";

// ============================================================
// validation-notify (Amvora 20.1.1.84) — assistant de validation : quand un retrait est demandé ou qu'un compte est créé, le SEUL
// propriétaire reçoit un SMS avec un lien. Appelée par la base (déclencheur validation_notify) avec x-webhook-secret ; jamais par une personne.
// Le lien ne permet rien tout seul : pour voir la demande et la confirmer, il faut se connecter avec le compte du propriétaire.
// WhatsApp : demandera un numéro WhatsApp Business et un modèle approuvé ; sans cela, le message part par SMS.
// Secrets : INFOBIP_API_KEY, INFOBIP_BASE_URL, TOPUP_SMS_SENDER (défaut TBAUTH), APP_URL.
// ============================================================
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function send(to: string, text: string): Promise<string> {
  const key = Deno.env.get("INFOBIP_API_KEY"), url = infobipUrl(Deno.env.get("INFOBIP_BASE_URL")), from = senderName(Deno.env.get("TOPUP_SMS_SENDER"));
  if (!key || !url || !from) return "not_configured";
  try {
    const res = await fetch(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
      headers: { Authorization: `App ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ messages: [{ from, destinations: [{ to, messageId: crypto.randomUUID() }], text }] }) });
    return infobipStatus(res.ok, await res.json().catch(() => null));
  } catch {
    return "processing";                                 // peut-être accepté : jamais envoyé deux fois
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const { data: secret } = await sb.rpc("get_webhook_secret");
  if (!secret || !safeEqual(String(req.headers.get("x-webhook-secret") ?? ""), String(secret))) return json({ error: "unauthorized" }, 401);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const kind = String(b.kind ?? ""), target = String(b.target_id ?? "");
  if (!["WITHDRAW_BANK", "WITHDRAW_CRYPTO", "NEW_USER", "TEST"].includes(kind) || !UUID.test(target)) return json({ error: "invalid_input" }, 400);

  const { data: link, error } = await sb.rpc("_validation_link", { p_kind: kind, p_target: target });
  if (error || !link) { console.error("validation-notify", String(error?.message ?? "no_link").slice(0, 200)); return json({ ok: false, error: "server_error" }, 500); }
  if (!link.send) return json({ ok: true, sent: false });

  const to = smsDigits(link.phone);
  let status = "no_phone";
  if (to) status = await send(to, buildValidationSms(appUrl(Deno.env.get("APP_URL")), String(link.code)));
  await sb.rpc("_validation_sms_done", { p_id: link.id, p_status: status });
  return json({ ok: ["accepted", "delivered"].includes(status), status });
});
