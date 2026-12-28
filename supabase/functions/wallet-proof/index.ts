import { createClient } from "npm:@supabase/supabase-js@2";
import { verify } from "./verify.ts";
// Amvora — preuve de propriété d'un portefeuille externe : le membre connecté envoie la signature du texte donné par ext_wallet_challenge.
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...CORS } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const { data, error } = await sb.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
  if (error || !data?.user) return json({ error: "unauthorized" }, 401);
  let b: { id?: unknown; signature?: unknown }; try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  if (typeof b?.id !== "string" || !UUID.test(b.id) || typeof b.signature !== "string") return json({ error: "bad_request" }, 400);
  const { data: w } = await sb.from("external_wallets").select("id, network, address, proof_msg, proof_until").eq("id", b.id).eq("user_id", data.user.id).eq("status", "ACTIVE").maybeSingle();
  if (!w) return json({ error: "not_found" }, 404);
  if (!w.proof_msg || new Date(w.proof_until).getTime() < Date.now()) return json({ ok: false, error: "proof_expired" });
  if (!verify(w.network, w.address, w.proof_msg, b.signature)) return json({ ok: false, error: "proof_invalid" });
  const r = await sb.rpc("ext_wallet_proven", { p_id: w.id, p_user: data.user.id, p_msg: w.proof_msg });
  if (r.error) { console.error("wallet-proof", r.error.message.slice(0, 160)); return json({ error: "unavailable" }, 500); }
  return json(r.data ? { ok: true } : { ok: false, error: "proof_expired" });
});
