import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { state } from "./mock-sb.ts";
const env: Record<string, string> = { SUPABASE_URL: "https://x", SUPABASE_SERVICE_ROLE_KEY: "k", INFOBIP_API_KEY: "ib", INFOBIP_BASE_URL: "abc123.api.infobip.com", TOPUP_SMS_SENDER: "AMVORA" };
let handler: any; (globalThis as any).Deno = { env: { get: (k: string) => env[k] }, serve: (h: any) => { handler = h; } };
const sent: any[] = []; let failFor = ""; let onFetch: ((m: any) => void) | null = null;
globalThis.fetch = (async (u: any, init: any) => { const b = JSON.parse(init.body); const m = b.messages[0]; sent.push({ to: m.destinations[0].to, text: m.text, from: m.from, msg: m, url: String(u), auth: init.headers?.Authorization });
  onFetch?.(m);
  if (m.destinations[0].to === failFor) return Response.json({ messages: [{ messageId: "x", status: { groupName: "REJECTED" } }] }, { status: 400 });
  return Response.json({ messages: [{ messageId: m.destinations[0].messageId, status: { groupName: "PENDING", name: "PENDING_ACCEPTED" } }] }); }) as any;
await import("./.build/index.ts");
const call = async (tx_id: string, secret = "whsec") => { const r = await handler(new Request("https://f/credit-topup", { method: "POST", headers: { "x-webhook-secret": secret, "content-type": "application/json" }, body: JSON.stringify({ tx_id }) })); return { s: r.status, b: await r.json() }; };
const callK = async (tx_id: string, kind: string) => { const r = await handler(new Request("https://f/credit-topup", { method: "POST", headers: { "x-webhook-secret": "whsec", "content-type": "application/json" }, body: JSON.stringify({ tx_id, kind }) })); return { s: r.status, b: await r.json() }; };
const hex = (s: string) => createHmac("sha256", "whsec").update(s).digest("hex").slice(0, 40);
const A = "11111111-1111-4111-8111-111111111111", B2 = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333", P = "44444444-4444-4444-8444-444444444444";
state.profiles.set("admin", { phone: "+96872639411" });
state.tx.set(A, { id: A, kind: "CREDIT_TOPUP", status: "CONFIRMED", amount: 5, sender_id: "admin", meta: { topup: { phone: "96890952664", tid: "872639411538822430", operator: "OMANTEL" } } });
// 1. deux SMS, bons textes, bons numéros
let r = await call(A);
assert.equal(r.s, 200); assert.equal(r.b.status, "accepted"); assert.equal(r.b.recipient, "accepted"); assert.equal(sent.length, 2);
const mine = sent.find(x => x.to === "96872639411"), theirs = sent.find(x => x.to === "96890952664");
assert.equal(mine.text, "تم تحويل 5 ر.ع إلى 90952664 (TID: 872639411538822430)");
assert.equal(theirs.text, "تم استقبال 5 ر.ع من 72639411 (TID: 872639411538822430)");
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
assert.equal(sent.at(-1).text, "تم استقبال 2 ر.ع (TID: 123456789012345678)");
console.log("credit-topup : 6 scénarios vérifiés");
// ---------- 20.1.1.43 : transferts par numéro, accusés de livraison ----------
const row = (k: string) => state.smsLog.get(k);
const mkT = (id: string, over: any = {}, meta: any = {}) => state.tx.set(id, { id, kind: "FIAT_EXTERNAL", status: "CONFIRMED", amount: 12.5, sender_id: "admin", reference: "OMT0383" + id.slice(0, 4), confirmed_at: "2026-12-18T10:00:00Z", meta: { flow: "ADMIN_DIRECT", channel: "NUMBER", phone: "96890952664", tid: "FT26364AB7781", ...meta }, ...over });
// 7. transfert par numéro (20.1.1.107) : au destinataire le message puis l'explication du délai, à l'expéditeur sa copie ; un accusé de livraison demandé pour chacun
const T1 = "66666666-6666-4666-8666-666666666666"; mkT(T1);
let n0 = sent.length; r = await callK(T1, "transfer");
assert.equal(r.s, 200); assert.equal(r.b.status, "accepted"); assert.equal(r.b.admin, "accepted"); assert.equal(sent.length, n0 + 3);
const rec = sent.slice(n0).find(x => x.to === "96890952664"), adm = sent.slice(n0).find(x => x.to === "96872639411");
assert.match(rec.text, /^تم تحويل 12\.500 ر\.ع إلى 96890952664\. المرجع \S+$/);
assert.equal(adm.text, "تم تحويل 12.500 ر.ع إلى 96890952664. المرجع OMT03836666");
assert.deepEqual(sent.slice(n0).filter(x => x.to === "96890952664").map(x => x.text), [rec.text, "قد يتأخر وصول المبلغ بسبب البنك، شكراً لصبركم\nBank delay, thank you."]);
assert.equal(row("transfer-delay:" + T1).template, "transfer_delay");
assert.ok(sent.slice(n0).every(x => x.from === "AMVORA" && x.auth === "App ib" && x.url === "https://abc123.api.infobip.com/sms/2/text/advanced"));
for (const x of [rec, adm]) { assert.equal(x.msg.notifyUrl, "https://x/functions/v1/sms-dlr?t=" + hex("sms-dlr")); assert.equal(x.msg.notifyContentType, "application/json"); assert.equal(x.msg.intermediateReport, true); }
assert.equal(row("transfer:" + T1).template, "transfer_sent"); assert.equal(row("transfer-admin:" + T1).template, "transfer_sent_admin");
assert.equal(row("transfer:" + T1).provider_message_id, rec.msg.destinations[0].messageId);          // l'identifiant envoyé à Infobip = celui du journal
assert.equal(row("transfer-admin:" + T1).provider_message_id, adm.msg.destinations[0].messageId);
assert.deepEqual(row("transfer:" + T1).provider_response, { http: 200, group: "PENDING", name: "PENDING_ACCEPTED" });
assert.equal(row("transfer:" + T1).status, "accepted");
assert.equal(row("transfer-admin:" + T1).to_masked, "9687****411");
assert.equal(state.rpc.filter((x: any) => x[0] === "_transfer_sms_done").at(-1)[1].p_patch.admin, "accepted");
// 7b. rappel : rien n'est renvoyé, aucun doublon
r = await callK(T1, "transfer"); assert.equal(r.b.duplicate, true); assert.equal(sent.length, n0 + 3);
// 8. l'administrateur se transfère à lui-même : le message et l'explication, pas de copie
const T2 = "77777777-7777-4777-8777-777777777777"; mkT(T2, {}, { phone: "96872639411" });
n0 = sent.length; r = await callK(T2, "transfer"); assert.equal(r.b.status, "accepted"); assert.equal(r.b.admin, undefined); assert.equal(sent.length, n0 + 2);
// 9. un accusé « livré » arrivé AVANT la réponse de l'envoi n'est jamais écrasé par « accepté »
const T3 = "88888888-8888-4888-8888-888888888888"; mkT(T3);
onFetch = (m: any) => { for (const x of state.smsLog.values()) if (x.provider_message_id === m.destinations[0].messageId) { x.status = "delivered"; x.provider_response = { dlr: { group: "DELIVERED" } }; } };
r = await callK(T3, "transfer"); onFetch = null;
for (const k of ["transfer:" + T3, "transfer-admin:" + T3]) { assert.equal(row(k).status, "delivered"); assert.equal(row(k).provider_response.dlr.group, "DELIVERED"); assert.equal(row(k).provider_response.http, 200); }
// 10. Infobip refuse le destinataire : « failed » pour lui, la copie de l'expéditeur part quand même
const T4 = "99999999-9999-4999-8999-999999999999"; mkT(T4, {}, { phone: "96898006500" }); failFor = "96898006500";
r = await callK(T4, "transfer"); failFor = ""; assert.equal(r.b.status, "failed"); assert.equal(r.b.admin, "accepted");
assert.equal(row("transfer:" + T4).status, "failed"); assert.equal(row("transfer-delay:" + T4), undefined); assert.equal(row("transfer-admin:" + T4).status, "accepted");
// 11. l'adresse des accusés est introuvable : les SMS partent quand même, sans notifyUrl
const T5 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"; mkT(T5);
state.failSecretAfter = state.secretCalls + 1; n0 = sent.length; r = await callK(T5, "transfer"); state.failSecretAfter = Infinity;
assert.equal(r.b.status, "accepted"); assert.equal(sent.length, n0 + 3); assert.ok(sent.slice(n0).every(x => x.msg.notifyUrl === undefined && x.msg.intermediateReport === undefined));
// 12. facture : numéro + copie à l'expéditeur (inchangé) ; facture par référence de compte : l'administrateur seulement
const F1 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"; mkT(F1, {}, { flow: "ADMIN_BILL", operator: "OMANTEL", billReference: "B1" });
n0 = sent.length; r = await callK(F1, "transfer"); assert.equal(r.b.status, "accepted"); assert.equal(sent.length, n0 + 2);
assert.equal(row("transfer:" + F1).template, "bill_paid"); assert.equal(row("transfer-admin:" + F1).template, "bill_paid_admin");
assert.ok(sent.slice(n0).every(x => x.text.includes("فاتورة عُمانتل") && x.text.length <= 70));
const F2 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"; mkT(F2, {}, { flow: "ADMIN_BILL", operator: "AWASR", accountRef: "400000030384", phone: undefined });
n0 = sent.length; r = await callK(F2, "transfer"); assert.equal(sent.length, n0 + 1); assert.equal(sent.at(-1).to, "96872639411"); assert.ok(sent.at(-1).text.includes("حساب 400000030384"));
// 13. opération non confirmée ou d'un autre genre : aucun SMS
const N1 = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"; mkT(N1, { status: "PENDING" }); n0 = sent.length;
r = await callK(N1, "transfer"); assert.equal(r.b.skip, "not_sms_transfer"); assert.equal(sent.length, n0);
r = await callK("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", "transfer"); assert.equal(r.b.skip, "not_a_transfer"); assert.equal(sent.length, n0);
// 14. sans référence de la banque : les messages partent quand même, avec la référence de l'application (20.1.1.107)
const N2 = "ffffffff-ffff-4fff-8fff-ffffffffffff"; mkT(N2, {}, { tid: undefined }); n0 = sent.length;
r = await callK(N2, "transfer"); assert.equal(r.b.status, "accepted"); assert.equal(sent.length, n0 + 3); assert.ok(sent[n0].text.endsWith("المرجع OMT0383ffff"));
console.log("credit-topup 20.1.1.43 : 8 scénarios supplémentaires vérifiés");

