import { createClient } from "npm:@supabase/supabase-js@2";
import { aalOf, fresh, message, parseRequest, verifySignature } from "./verify.ts";
// Amvora — clé USB : le membre connecté envoie une demande signée par la clé privée de sa clé USB (info, envoi, restauration).
// La signature est vérifiée ici ; la base (usb_key_apply, service_role seulement) fait le mouvement et tous les autres contrôles.
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...CORS } });
const KNOWN = ["account_inactive", "mfa_required", "key_unknown", "key_disabled", "usb_disabled", "nonce_used", "nonce_old", "transfers_paused", "invalid_amount", "recipient_not_found", "self_transfer", "insufficient_balance", "invalid_op"];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) return json({ error: "unauthorized" }, 401);
  let body: unknown; try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const r = parseRequest(body);
  if (!r) return json({ error: "bad_request" }, 400);
  if (!fresh(r.exp, Math.floor(Date.now() / 1000))) return json({ ok: false, error: "expired" });
  const msg = message(r, data.user.id);
  if (!(await verifySignature(r.public_key, msg, r.signature))) return json({ ok: false, error: "bad_signature" });
  const info = r.op === "info";
  const res = await sb.rpc("usb_key_apply", { p_user: data.user.id, p_public_key: r.public_key, p_op: r.op, p_asset: info ? null : r.asset, p_amount: info ? null : r.amount,
    p_to: r.op === "spend" ? r.to : null, p_nonce: info ? null : r.nonce, p_aal: aalOf(token), p_request: msg });
  if (res.error) {
    const code = KNOWN.find((c) => res.error!.message.includes(c));
    if (code) return json({ ok: false, error: code });
    console.error("usb-key", res.error.message.slice(0, 160));
    return json({ error: "unavailable" }, 500);
  }
  return json(res.data);
});
