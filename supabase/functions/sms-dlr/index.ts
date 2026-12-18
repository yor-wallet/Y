// Accusés de livraison Infobip : après chaque SMS, Infobip rappelle cette adresse ; on enregistre l'état RÉEL (livré, refusé, injoignable, opérateur) dans sms_log.
// Authentification : jeton dans l'adresse = HMAC du secret des webhooks de la base (jamais affiché). Aucune donnée personnelle gardée : ni numéro, ni texte.
// Un état final (livré / échec) n'est jamais écrasé par un rapport intermédiaire arrivé en retard.
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function dlrToken(): Promise<string | null> {
  const { data: secret } = await sb.rpc("get_webhook_secret");
  if (!secret) return null;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("sms-dlr")));
  return Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return J({ ok: false, error: "method_not_allowed" }, 405);
  const want = await dlrToken();
  const got = new URL(req.url).searchParams.get("t") ?? "";
  if (!want || !safeEqual(got, want)) return J({ ok: false, error: "unauthorized" }, 401);
  // deno-lint-ignore no-explicit-any
  let body: any = null;
  try { body = await req.json(); } catch { return J({ ok: false, error: "bad_request" }, 400); }
  const results = Array.isArray(body?.results) ? body.results.slice(0, 50) : [];
  let n = 0;
  for (const r of results) {
    const id = String(r?.messageId ?? "");
    if (!/^[0-9a-f-]{8,64}$/i.test(id)) continue;
    const g = String(r?.status?.groupName ?? "").toUpperCase();
    // PENDING = intermediate report: the state stays « accepted » until the final report
    const next = g === "DELIVERED" ? "delivered" : ["REJECTED", "UNDELIVERABLE", "EXPIRED", "CANCELED", "CANCELLED"].includes(g) ? "failed" : null;
    const dlr = {
      group: g || null, name: r?.status?.name ?? null, desc: r?.status?.description ?? null,
      error: r?.error?.name ?? null, errorDesc: r?.error?.description ?? null, permanent: r?.error?.permanent ?? null,
      mccMnc: r?.mccMnc ?? null, parts: r?.smsCount ?? null, sentAt: r?.sentAt ?? null, doneAt: r?.doneAt ?? null, price: r?.price ?? null, at: new Date().toISOString(),
    };
    const { data: row } = await sb.from("sms_log").select("id, status, provider_response").eq("provider_message_id", id).maybeSingle();
    if (!row) continue;
    const patch: Record<string, unknown> = { provider_response: { ...((row.provider_response as Record<string, unknown>) ?? {}), dlr }, updated_at: new Date().toISOString() };
    const finalNow = row.status === "delivered" || row.status === "failed";
    if (next && !(finalNow && g !== "DELIVERED" && row.status === "delivered")) patch.status = next;
    else if (!next && !finalNow) patch.status = row.status;      // intermediate report: keep the state
    await sb.from("sms_log").update(patch).eq("id", row.id);
    n++;
  }
  return J({ ok: true, n });
});
