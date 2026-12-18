// Vérifie 20261218_bill_quotes.sql sur un vrai moteur PostgreSQL (PGlite), par-dessus les migrations existantes du dépôt
// (admin_bill 20261206 → 20261210, service_requests 20261212) copiées telles quelles.   node tests/bill_quotes.sql.test.mjs <export-du-code.txt>
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const dump = readFileSync(process.argv[2], "utf8");
const section = (name) => {
  const head = `// FICHIER : ${name}\n================================================================\n`;
  const i = dump.indexOf(head); if (i < 0) throw new Error("absent: " + name);
  const j = dump.indexOf("\n================================================================\n// FICHIER :", i + head.length);
  return dump.slice(i + head.length, j < 0 ? undefined : j);
};
const here = new URL("../supabase/migrations/", import.meta.url);
const mine = readFileSync(new URL("20261218_bill_quotes.sql", here), "utf8");
const rollback = readFileSync(new URL("20261218_bill_quotes_rollback.sql", here), "utf8");

const db = new PGlite();
const one = async (sql, p) => (await db.query(sql, p)).rows[0];
const val = async (sql, p) => Object.values(await one(sql, p))[0];
const fails = async (sql, p, code) => {
  try { await db.query(sql, p); } catch (e) { assert.ok(String(e.message).includes(code), `attendu ${code}, reçu ${e.message}`); return; }
  assert.fail(`attendu ${code}, aucune erreur : ${sql}`);
};
const as = (uid) => db.query("select set_config('test.uid', $1, false)", [uid ?? ""]);

// ---------- le minimum de la base existante (tables et fonctions dont les migrations dépendent) ----------
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant usage on schema auth to public;
create table public.profiles (id uuid primary key, yor_id text, email text, phone text, first_name text default '', last_name text default '', role text default 'user', status text default 'ACTIVE');
create table public.accounts (user_id uuid, currency text, balance numeric default 0, available_balance numeric default 0, reserved_balance numeric default 0, updated_at timestamptz, primary key (user_id, currency));
create table public.transactions (id uuid primary key default gen_random_uuid(), reference text, kind text, sender_id uuid, receiver_id uuid, sender_yor_id text, receiver_yor_id text,
  asset text, amount numeric, fee numeric, total numeric, note text, status text, confirmed_at timestamptz, meta jsonb, created_at timestamptz default now());
create table public.tx_events (transaction_id uuid, user_id uuid, status text, label text);
create table public.audit_log (actor_id uuid, action text, target_id uuid, details jsonb);
create table public.email_logs (user_id uuid, transaction_id uuid, email_type text, recipient_email text, idempotency_key text unique, payload jsonb);
create table public.ledger_entries (transaction_id uuid, user_id uuid, asset text, delta numeric, balance_after numeric);
create table public.notifications (user_id uuid, type text, title text, message text, transaction_id uuid, data jsonb);
create table public.function_backups (tag text, name text, definition text);
create table public.sms_dispatch (tx uuid);
create sequence public.ref_seq;
create function public.new_tx_reference() returns text language sql as $$ select 'TX' || lpad(nextval('public.ref_seq')::text, 8, '0') $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path to '' as $$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin' and status = 'ACTIVE') $$;
create function public._debit_account(p_user uuid, p_cur text, p_amt numeric, p_tx uuid) returns void language plpgsql security definer set search_path to '' as $$
declare v numeric; begin
  update public.accounts set balance = balance - p_amt, available_balance = available_balance - p_amt where user_id = p_user and currency = p_cur returning balance into v;
  insert into public.ledger_entries (transaction_id, user_id, asset, delta, balance_after) values (p_tx, p_user, p_cur, -p_amt, v);
end $$;
create function public.dispatch_email_worker(p text default null) returns void language sql as $$ select $$;
create function public._dispatch_transfer_sms(p_tx uuid) returns void language sql security definer set search_path to '' as $$ insert into public.sms_dispatch values (p_tx) $$;
create function public._trg_transfer_sms() returns trigger language plpgsql security definer set search_path to '' as $$ begin perform public._dispatch_transfer_sms(new.id); return new; end $$;
create trigger trg_transfer_sms after insert on public.transactions
  for each row when (new.kind = 'FIAT_EXTERNAL' and new.meta ->> 'flow' = 'ADMIN_DIRECT' and new.meta ->> 'channel' = 'NUMBER') execute function public._trg_transfer_sms();
create table public.settings (key text primary key, num numeric);
create function public._setting_num(k text, d numeric) returns numeric language sql stable as $$ select coalesce((select num from public.settings where key = k), d) $$;
create function public._setting_bool(k text, d boolean) returns boolean language sql stable as $$ select d $$;
create function public._kyc_ok(u uuid) returns boolean language sql stable as $$ select true $$;
create function public._notify_admins(a text, b text, c text, d jsonb) returns void language sql as $$ select $$;
`);

// ---------- les migrations existantes, dans l'ordre, puis la nouvelle ----------
for (const f of ["20261206_admin_bill_payments.sql", "20261207_admin_bill_auto_pay.sql", "20261208_admin_bill_awasr.sql", "20261210_bill_email.sql", "20261212_service_requests.sql"]) await db.exec(section("supabase/migrations/" + f));
const before = await val("select pg_get_functiondef('public.admin_bill_create(text,text,numeric,text)'::regprocedure)");
await db.exec(mine);
await db.exec(mine);                                                    // rejouable sans erreur
assert.equal(await val("select pg_get_functiondef('public.admin_bill_create(text,text,numeric,text)'::regprocedure)"), before, "admin_bill_create n'est pas modifiée");
assert.ok((await val("select definition from public.function_backups where tag = '20261218_bill_quotes' limit 1")).includes("admin_bill_confirm"), "sauvegarde de admin_bill_confirm");

const ADMIN = "00000000-0000-0000-0000-00000000000a", USER = "00000000-0000-0000-0000-00000000000b", OTHER = "00000000-0000-0000-0000-00000000000c";
await db.exec(`
insert into auth.users values ('${ADMIN}'), ('${USER}'), ('${OTHER}');
insert into public.profiles (id, yor_id, email, phone, first_name, last_name, role) values ('${ADMIN}', 'Y-ADMIN', 'admin@example.com', '96892198328', 'Admin', 'A', 'admin'),
  ('${USER}', 'Y-USER', 'user@example.com', '96872639411', 'Client', 'C', 'user'), ('${OTHER}', 'Y-OTHER', null, null, 'Autre', 'O', 'admin');
insert into public.accounts (user_id, currency, balance, available_balance) values ('${ADMIN}', 'OMR', 100, 100), ('${USER}', 'OMR', 50, 50), ('${OTHER}', 'OMR', 100, 100);
`);
const bal = (u) => val("select available_balance::float8 from public.accounts where user_id = $1 and currency = 'OMR'", [u]);
const open = (u, op, t, k = null) => val("select public._bill_quote_open($1, $2, $3, $4)", [u, op, t, k]);
const fill = (id, amt, name = null, due = null) => val("select public._bill_quote_fill($1, $2, $3, $4, 'PROVIDER')", [id, amt, name, due]);
const pay = (id, key) => val("select public.admin_bill_pay_quote($1, $2)", [id, key]);
let n = 0; const ok = (m) => console.log(`ok ${++n} - ${m}`);

// 1. la saisie manuelle d'aujourd'hui marche toujours, à l'identique
await as(ADMIN);
let b = await val("select public.admin_bill_create('OMANTEL', '92198328', 4, 'manual-key-1')");
assert.equal(b.status, "PAID"); assert.equal(b.phone, "96892198328"); assert.equal(b.account_ref, null); assert.equal(await bal(ADMIN), 96);
let m = await val("select meta from public.transactions where id = $1", [b.transaction_id]);
assert.deepEqual(Object.keys(m).sort(), ["bankName", "billReference", "channel", "confirm", "confirmedAt", "destinationCurrency", "flow", "operator", "phone", "recipientName"]);
assert.equal(m.flow, "ADMIN_DIRECT"); assert.equal(m.channel, "NUMBER");
assert.equal(await val("select count(*)::int from public.sms_dispatch where tx = $1", [b.transaction_id]), 1);
ok("admin_bill_create (montant saisi) : inchangé, payé, un seul SMS demandé");

// 2. consultation par numéro puis paiement : le montant vient de la cotation
let q = await open(ADMIN, "ooredoo", "+968 9219 8328");
assert.equal(q.target, "96892198328"); assert.equal(q.target_kind, "PHONE"); assert.equal(q.status, "LOOKUP"); assert.equal(q.is_admin, true); assert.equal(q.cached, false);
await fails("select public.admin_bill_pay_quote($1, 'key-not-ready')", [q.id], "quote_not_ready");
q = await fill(q.id, 12.5004, "  Ahmed Al Balushi ", "2026-12-31");
assert.equal(Number(q.amount), 12.5); assert.equal(q.customer, "Ahmed Al Balushi"); assert.equal(q.status, "READY");
b = await pay(q.id, "quote-key-1");
assert.equal(b.status, "PAID"); assert.equal(Number(b.amount), 12.5); assert.equal(b.phone, "96892198328"); assert.equal(b.quote_id, q.id); assert.equal(await bal(ADMIN), 83.5);
m = await val("select meta from public.transactions where id = $1", [b.transaction_id]);
assert.equal(m.flow, "ADMIN_DIRECT"); assert.equal(m.channel, "NUMBER"); assert.equal(m.phone, "96892198328"); assert.equal(m.billCustomer, "Ahmed Al Balushi"); assert.equal(m.billDueDate, "2026-12-31"); assert.equal(m.billQuote, q.id);
assert.equal(await val("select count(*)::int from public.sms_dispatch where tx = $1", [b.transaction_id]), 1);
assert.equal(await val("select status from public.bill_quotes where id = $1", [q.id]), "USED");
ok("cotation par numéro : payée au montant de la cotation, SMS par le déclencheur existant");

// 3. jamais deux débits : même clé, puis autre clé sur la même cotation
let again = await pay(q.id, "quote-key-1"); assert.equal(again.id, b.id);
again = await pay(q.id, "quote-key-other"); assert.equal(again.id, b.id);
assert.equal(await bal(ADMIN), 83.5); assert.equal(await val("select count(*)::int from public.admin_bills where quote_id = $1", [q.id]), 1);
ok("rejouer le paiement (même clé ou autre clé) rend la facture payée, sans second débit");

// 4. facture par référence de compte (Awasr) : flow ADMIN_BILL + accountRef, SMS demandé une fois, e-mail en file
q = await open(ADMIN, "AWASR", "1500 0046 5766"); assert.equal(q.target_kind, "ACCOUNT"); assert.equal(q.target, "150000465766");
q = await fill(q.id, 40.95);
b = await pay(q.id, "quote-key-2");
assert.equal(b.status, "PAID"); assert.equal(b.phone, null); assert.equal(b.account_ref, "150000465766"); assert.equal(await bal(ADMIN), 42.55);
const tx = await one("select meta, note from public.transactions where id = $1", [b.transaction_id]);
assert.equal(tx.meta.flow, "ADMIN_BILL"); assert.equal(tx.meta.accountRef, "150000465766"); assert.ok(!("phone" in tx.meta)); assert.ok(!("channel" in tx.meta)); assert.equal(tx.meta.billReference, b.reference);
assert.equal(tx.note, "Facture AWASR 150000465766");
assert.equal(await val("select count(*)::int from public.sms_dispatch where tx = $1", [b.transaction_id]), 1);
const mail = await val("select payload from public.email_logs where transaction_id = $1", [b.transaction_id]);
assert.equal(mail.account_ref, "150000465766"); assert.ok(!("phone" in mail));
ok("cotation par référence de compte : payée, opération ADMIN_BILL + accountRef, un SMS et un e-mail demandés");

// 5. un numéro à 8 chiffres peut être forcé en référence de compte ; valeurs refusées
q = await open(ADMIN, "OMANTEL", "92198328", "account"); assert.equal(q.target_kind, "ACCOUNT"); assert.equal(q.target, "92198328");
await fails("select public._bill_quote_open($1, 'OMANTEL', '12345', 'PHONE')", [ADMIN], "invalid_phone");
await fails("select public._bill_quote_open($1, 'OMANTEL', 'a b', null)", [ADMIN], "invalid_account");
await fails("select public._bill_quote_open($1, 'OMANTEL', $2, null)", [ADMIN, "12';drop--"], "invalid_account");
await fails("select public._bill_quote_open($1, 'FRIENDI', '92198328', null)", [ADMIN], "invalid_operator");
await fails("select public._bill_quote_open($1, 'OMANTEL', '92198328', 'X')", [ADMIN], "invalid_kind");
await fails("select public._bill_quote_open($1, 'OMANTEL', '92198328', null)", ["00000000-0000-0000-0000-0000000000ff"], "sender_inactive");
ok("contrôle de l'opérateur, du numéro, de la référence et de la personne");

// 6. montant anormal, cotation remplie deux fois, échec
q = await open(ADMIN, "VODAFONE", "77123456");
await fails("select public._bill_quote_fill($1, 1000.001, null, null, 'PROVIDER')", [q.id], "amount_out_of_range");
await fails("select public._bill_quote_fill($1, 0, null, null, 'PROVIDER')", [q.id], "invalid_amount");
await db.query("select public._bill_quote_fail($1, 'provider_http_500')", [q.id]);
await fails("select public._bill_quote_fill($1, 5, null, null, 'PROVIDER')", [q.id], "invalid_state");
await fails("select public.admin_bill_pay_quote($1, 'key-failed-1')", [q.id], "quote_not_ready");
ok("montant hors limite refusé ; une consultation échouée n'est jamais payable");

// 7. cotation expirée, cotation d'un autre, personne non administratrice, solde insuffisant
q = await fill((await open(ADMIN, "OMANTEL", "99000001")).id, 3);
await db.query("update public.bill_quotes set expires_at = now() - interval '1 second' where id = $1", [q.id]);
await fails("select public.admin_bill_pay_quote($1, 'key-expired')", [q.id], "quote_expired");
q = await fill((await open(ADMIN, "OMANTEL", "99000002")).id, 3);
await as(OTHER); await fails("select public.admin_bill_pay_quote($1, 'key-other-admin')", [q.id], "quote_not_found");
await as(USER); await fails("select public.admin_bill_pay_quote($1, 'key-not-admin')", [q.id], "forbidden");
await as(null); await fails("select public.admin_bill_pay_quote($1, 'key-anonymous')", [q.id], "unauthenticated");
await as(ADMIN); await fails("select public.admin_bill_pay_quote($1, 'short')", [q.id], "idempotency_key_required");
const big = await fill((await open(ADMIN, "OMANTEL", "99000003")).id, 500);
const rows = await val("select count(*)::int from public.admin_bills");
await fails("select public.admin_bill_pay_quote($1, 'key-too-big')", [big.id], "insufficient_balance");
assert.equal(await bal(ADMIN), 42.55); assert.equal(await val("select count(*)::int from public.admin_bills"), rows);
assert.equal(await val("select status from public.bill_quotes where id = $1", [big.id]), "READY");
ok("expirée / d'un autre / non administrateur / solde insuffisant : rien n'est débité, rien n'est créé");

// 8. double appui sur « consulter » : la cotation valable est rendue ; limite de 15 consultations par 10 minutes
q = await fill((await open(OTHER, "OOREDOO", "95000001")).id, 7);
const cached = await open(OTHER, "OOREDOO", "95000001"); assert.equal(cached.cached, true); assert.equal(cached.id, q.id); assert.equal(Number(cached.amount), 7);
for (let i = 2; i <= 15; i++) await open(OTHER, "OOREDOO", "9500" + String(1000 + i));
await fails("select public._bill_quote_open($1, 'OOREDOO', '95009999', null)", [OTHER], "too_many_lookups");
ok("consultation répétée servie depuis la cotation ; limite de consultations appliquée");

// 9. client : la demande de service part avec le montant de la cotation (montant réservé, décision de l'administrateur)
q = await open(USER, "OOREDOO", "72639411"); assert.equal(q.is_admin, false);
q = await fill(q.id, 10);
await as(USER);
let r = await val("select public.service_request_create_quote($1, 'client-key-1')", [q.id]);
assert.equal(r.ok, true); assert.equal(Number(r.amount), 10);
const acc = await one("select available_balance::float8 a, reserved_balance::float8 r from public.accounts where user_id = $1", [USER]);
assert.deepEqual(acc, { a: 40, r: 10 });
const sr = await one("select service, kind, target, amount::float8 amount, status from public.service_requests where id = $1", [r.id]);
assert.deepEqual(sr, { service: "OOREDOO", kind: "BILL", target: "96872639411", amount: 10, status: "PENDING" });
const replay = await val("select public.service_request_create_quote($1, 'client-key-2')", [q.id]);
assert.equal(replay.id, r.id); assert.equal(replay.replayed, true); assert.equal((await bal(USER)), 40);
await fails("select public.admin_bill_pay_quote($1, 'key-client-quote')", [q.id], "forbidden");
const vq = await fill((await open(USER, "VODAFONE", "77123456")).id, 5);
await fails("select public.service_request_create_quote($1, 'client-key-3')", [vq.id], "invalid_service");
assert.equal(await val("select status from public.bill_quotes where id = $1", [vq.id]), "READY"); assert.equal(await bal(USER), 40);
ok("client : montant de la cotation réservé une seule fois ; les règles de service_request_create restent appliquées");

// 10. droits : le navigateur (authenticated / anon) ne lit pas la table et n'appelle pas les fonctions internes
for (const role of ["authenticated", "anon"]) {
  await db.exec(`set role ${role}`);
  await fails("select * from public.bill_quotes", [], "permission denied");
  await fails("select public._bill_quote_open($1, 'OMANTEL', '92198328', null)", [ADMIN], "permission denied");
  await fails("select public._bill_quote_fill($1, 1, null, null, 'X')", [q.id], "permission denied");
  await fails("select public._bill_quote_fail($1, 'x')", [q.id], "permission denied");
  await db.exec("reset role");
}
await db.exec("set role anon"); await fails("select public.admin_bill_pay_quote($1, 'key-anon-role')", [q.id], "permission denied"); await db.exec("reset role");
await db.exec("set role service_role"); await db.query("select public._bill_quote_fail($1, 'x')", [q.id]); await db.exec("reset role");
ok("droits : table et fonctions internes fermées au navigateur, ouvertes à service_role");

// 11. retour arrière : s'applique sans erreur, la saisie manuelle marche toujours
await db.exec(rollback);
await as(ADMIN);
b = await val("select public.admin_bill_create('AWASR', '92198328', 2, 'manual-key-2')");
assert.equal(b.status, "PAID"); assert.equal(await bal(ADMIN), 40.55);
await fails("select public.admin_bill_pay_quote($1, 'key-after-rollback')", [q.id], "does not exist");
ok("retour arrière appliqué : admin_bill_create paie comme avant, les fonctions de cotation n'existent plus");

console.log(`\n${n} scénarios réussis`);
