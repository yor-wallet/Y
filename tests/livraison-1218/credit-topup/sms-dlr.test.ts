import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { state } from "./mock-sb.ts";
const env: Record<string, string> = { SUPABASE_URL: "https://x", SUPABASE_SERVICE_ROLE_KEY: "k" };
let handler: any; (globalThis as any).Deno = { env: { get: (k: string) => env[k] }, serve: (h: any) => { handler = h; } };
await import("./.build/dlr.ts");
const tok = createHmac("sha256", "whsec").update("sms-dlr").digest("hex").slice(0, 40);   // même formule que credit-topup (notifyUrl)
const post = async (body: any, t: string | null = tok, method = "POST") => { const r = await handler(new Request("https://f/sms-dlr" + (t === null ? "" : "?t=" + t), { method, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined })); return { s: r.status, b: await r.json() }; };
const mk = (key: string, mid: string, status = "accepted") => state.smsLog.set(key, { id: "row:" + key, event_id: key, provider_message_id: mid, status, provider_response: { http: 200, group: "PENDING" }, to_masked: "9687****044", template: "transfer_sent" });
const M1 = "937bb86c-2474-4836-ab5e-4f5dd13c3159", M2 = "11111111-aaaa-4bbb-8ccc-222222222222", M3 = "33333333-aaaa-4bbb-8ccc-444444444444", M4 = "55555555-aaaa-4bbb-8ccc-666666666666";
mk("e1", M1); mk("e2", M2); mk("e3", M3); mk("e4", M4);
const row = (k: string) => state.smsLog.get(k);
// 1. accès : mauvais jeton, pas de jeton, mauvaise méthode, corps illisible
assert.equal((await post({ results: [] }, "nope")).s, 401); assert.equal((await post({ results: [] }, null)).s, 401);
assert.equal((await post({}, tok, "GET")).s, 405); assert.equal((await post("pas du json")).s, 400);
assert.equal(row("e1").status, "accepted");
// 2. rapport intermédiaire (PENDING) : l'état reste « accepté », le détail est gardé
let r = await post({ results: [{ messageId: M1, status: { groupName: "PENDING", name: "PENDING_ENROUTE", description: "Message sent to next instance" } }] });
assert.deepEqual(r.b, { ok: true, n: 1 }); assert.equal(row("e1").status, "accepted"); assert.equal(row("e1").provider_response.dlr.name, "PENDING_ENROUTE"); assert.equal(row("e1").provider_response.http, 200);
// 3. livré : « delivered », avec l'opérateur, le prix et les parties ; aucun numéro ni texte gardé
r = await post({ results: [{ messageId: M1, to: "96872636044", text: "secret", status: { groupName: "DELIVERED", name: "DELIVERED_TO_HANDSET", description: "Message delivered to handset" }, error: { name: "NO_ERROR", description: "No Error", permanent: false }, mccMnc: "42203", smsCount: 1, sentAt: "2026-12-18T16:00:00.000+0000", doneAt: "2026-12-18T16:00:02.000+0000", price: { pricePerMessage: 0.0402, currency: "USD" } }] });
assert.equal(r.b.n, 1); assert.equal(row("e1").status, "delivered"); assert.equal(row("e1").provider_response.dlr.mccMnc, "42203"); assert.equal(row("e1").provider_response.dlr.parts, 1);
assert.ok(!JSON.stringify(row("e1")).includes("96872636044") && !JSON.stringify(row("e1")).includes("secret"));
assert.deepEqual(Object.keys(row("e1").provider_response.dlr).sort(), ["at", "desc", "doneAt", "error", "errorDesc", "group", "mccMnc", "name", "parts", "permanent", "price", "sentAt"]);
// 4. refusé / injoignable / expiré : « failed » avec la raison
r = await post({ results: [{ messageId: M2, status: { groupName: "REJECTED", name: "REJECTED_NOT_ENOUGH_CREDITS", description: "Not enough credits" }, error: { name: "EC_NOT_ENOUGH_CREDITS", description: "Not enough credits", permanent: true } }] });
assert.equal(row("e2").status, "failed"); assert.equal(row("e2").provider_response.dlr.name, "REJECTED_NOT_ENOUGH_CREDITS"); assert.equal(row("e2").provider_response.dlr.permanent, true);
for (const [g, mid, key] of [["UNDELIVERABLE", M3, "e3"], ["EXPIRED", M4, "e4"]] as const) { await post({ results: [{ messageId: mid, status: { groupName: g, name: g + "_X" } }] }); assert.equal(row(key).status, "failed"); }
// 5. un rapport tardif ne défait pas « livré » ; « échec » corrigé par « livré »
await post({ results: [{ messageId: M1, status: { groupName: "UNDELIVERABLE", name: "LATE" } }, { messageId: M1, status: { groupName: "PENDING", name: "LATE_PENDING" } }] });
assert.equal(row("e1").status, "delivered");
await post({ results: [{ messageId: M2, status: { groupName: "DELIVERED", name: "DELIVERED_TO_HANDSET" } }] }); assert.equal(row("e2").status, "delivered");
// 6. identifiants inconnus ou invalides : ignorés ; au plus 50 rapports par appel
r = await post({ results: [{ messageId: "00000000-0000-4000-8000-000000000000", status: { groupName: "DELIVERED" } }, { messageId: "<script>", status: { groupName: "DELIVERED" } }, {}, null] }); assert.deepEqual(r.b, { ok: true, n: 0 });
r = await post({ results: Array.from({ length: 80 }, () => ({ messageId: M3, status: { groupName: "PENDING" } })) }); assert.equal(r.b.n, 50);
r = await post({}); assert.deepEqual(r.b, { ok: true, n: 0 });
console.log("sms-dlr : accès, intermédiaire, livré, refusé, tardif, identifiants invalides vérifiés");
