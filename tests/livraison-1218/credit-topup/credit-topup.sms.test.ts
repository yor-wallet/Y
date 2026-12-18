import assert from "node:assert/strict";
import { state } from "./mock-sb.ts";
const env: Record<string, string> = { SUPABASE_URL: "https://x", SUPABASE_SERVICE_ROLE_KEY: "k", INFOBIP_API_KEY: "ib", INFOBIP_BASE_URL: "abc123.api.infobip.com", TOPUP_SMS_SENDER: "AMVORA" };
let handler: any; (globalThis as any).Deno = { env: { get: (k: string) => env[k] }, serve: (h: any) => { handler = h; } };
const sent: any[] = []; let failFor = "";
globalThis.fetch = (async (_u: any, init: any) => { const b = JSON.parse(init.body); const m = b.messages[0]; sent.push({ to: m.destinations[0].to, text: m.text, from: m.from });
  if (m.destinations[0].to === failFor) return Response.json({ messages: [{ messageId: "x", status: { groupName: "REJECTED" } }] }, { status: 400 });
  return Response.json({ messages: [{ messageId: "id-" + sent.length, status: { groupName: "PENDING" } }] }); }) as any;
await import("./.build/index.ts");
const call = async (tx_id: string, secret = "whsec") => { const r = await handler(new Request("https://f/credit-topup", { method: "POST", headers: { "x-webhook-secret": secret, "content-type": "application/json" }, body: JSON.stringify({ tx_id }) })); return { s: r.status, b: await r.json() }; };
const A = "11111111-1111-4111-8111-111111111111", B2 = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333", P = "44444444-4444-4444-8444-444444444444";
state.profiles.set("admin", { phone: "+96872639411" });
state.tx.set(A, { id: A, kind: "CREDIT_TOPUP", status: "CONFIRMED", amount: 5, sender_id: "admin", meta: { topup: { phone: "96890952664", tid: "872639411538822430", operator: "OMANTEL" } } });
// 1. deux SMS, bons textes, bons numéros
let r = await call(A);
assert.equal(r.s, 200); assert.equal(r.b.status, "accepted"); assert.equal(r.b.recipient, "accepted"); assert.equal(sent.length, 2);
const mine = sent.find(x => x.to === "96872639411"), theirs = sent.find(x => x.to === "96890952664");
assert.equal(mine.text, "تمت عملية تحويل مبلغ 5.000 ريال بنجاح إلى الرقم 96890952664. (TID: 872639411538822430).");
assert.equal(theirs.text, "تم استقبال مبلغ 5.000 ريال بنجاح من الرقم 96872639411 (TID: 872639411538822430).");
assert.ok(sent.every(x => x.from === "AMVORA"));
assert.equal(state.smsLog.get("topup-to:" + A).template, "topup_received"); assert.equal(state.smsLog.get("topup-to:" + A).to_masked, "9689****664");
assert.deepEqual(state.rpc.filter((x: any) => x[0] === "topup_note_sms").map((x: any) => x[1].p_status), ["accepted"]);
// 2. rappel : rien n'est renvoyé
r = await call(A); assert.equal(r.b.duplicate, true); assert.equal(sent.length, 2);
// 3. le destinataire échoue : le SMS de l'administrateur part quand même
failFor = "96898006500";
state.tx.set(B2, { id: B2, kind: "CREDIT_TOPUP", status: "CONFIRMED", amount: 4, sender_id: "admin", meta: { topup: { phone: "96898006500", tid: "872636044562070009" } } });
r = await call(B2); assert.equal(r.b.status, "accepted"); assert.equal(r.b.recipient, "failed"); assert.equal(sent.length, 4); failFor = "";
// 4. crédit envoyé à son propre numéro : un seul SMS
state.tx.set(C, { id: C, kind: "CREDIT_TOPUP", status: "CONFIRMED", amount: 1, sender_id: "admin", meta: { topup: { phone: "96872639411", tid: "872639411000000001" } } });
r = await call(C); assert.equal(r.b.recipient, "same_as_sender"); assert.equal(sent.length, 5);
// 5. pas confirmée : aucun SMS ; mauvais secret : refus
state.tx.set(P, { id: P, kind: "CREDIT_TOPUP", status: "PENDING", amount: 1, sender_id: "admin", meta: { topup: { phone: "96890952664", tid: "872639411000000002" } } });
r = await call(P); assert.equal(r.b.skip, "not_confirmed"); assert.equal(sent.length, 5);
r = await call(A, "nope"); assert.equal(r.s, 401);
// 6. profil administrateur sans numéro : le destinataire reçoit le SMS sans « من الرقم »
state.profiles.set("admin2", { phone: "" }); const D = "55555555-5555-4555-8555-555555555555";
state.tx.set(D, { id: D, kind: "CREDIT_TOPUP", status: "CONFIRMED", amount: 2, sender_id: "admin2", meta: { topup: { phone: "96890952664", tid: "123456789012345678" } } });
r = await call(D); assert.equal(r.b.recipient, "accepted"); assert.equal(r.b.status, "failed");
assert.equal(sent.at(-1).text, "تم استقبال مبلغ 2.000 ريال بنجاح (TID: 123456789012345678).");
console.log("credit-topup : 6 scénarios vérifiés");
