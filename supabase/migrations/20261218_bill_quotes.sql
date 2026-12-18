-- Amvora — consultation automatique du montant d'une facture (Omantel / Ooredoo / Vodafone / Awasr) AVANT le paiement.
-- Circuit :
--   1. la fonction Edge bill-lookup reçoit opérateur + numéro (ou référence de compte), interroge le fournisseur de consultation et
--      enregistre ici une COTATION (bill_quotes) : montant, client, échéance, valable 5 minutes. Aucun argent ne bouge.
--   2. admin_bill_pay_quote(cotation, clé) : l'administrateur paie. Le montant est LU DANS LA COTATION, jamais envoyé par le navigateur.
--      La facture est créée puis payée tout de suite par admin_bill_confirm (débit du solde OMR de l'administrateur, opération CONFIRMÉE,
--      e-mail et SMS comme aujourd'hui). Une cotation ne peut être payée qu'une fois.
--   3. service_request_create_quote(cotation, clé) : la même chose pour un client, par le circuit existant des demandes de service
--      (montant réservé, décision de l'administrateur). Les règles de service_request_create restent celles d'aujourd'hui.
-- Ajouts : table bill_quotes, colonnes admin_bills.account_ref / quote_id (facture par référence de compte, sans numéro de mobile),
--          5 fonctions. admin_bill_create (saisie manuelle du montant) n'est PAS modifiée et continue de marcher.
-- Seule fonction remplacée : admin_bill_confirm (sauvegardée dans public.function_backups, tag 20261218_bill_quotes).
--   - facture par numéro : exactement le même enregistrement qu'avant (flow ADMIN_DIRECT + channel NUMBER + phone) ;
--   - facture par référence de compte : flow ADMIN_BILL + accountRef, SMS envoyé à l'administrateur seulement (déjà prévu par credit-topup).
-- Aucune donnée existante touchée. Retour arrière : 20261218_bill_quotes_rollback.sql

-- ---------- 1. cotations ----------
create table if not exists public.bill_quotes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id),
  operator    text not null check (operator in ('OMANTEL', 'OOREDOO', 'VODAFONE', 'AWASR')),
  target      text not null check (target ~ '^[0-9A-Z-]{4,40}$'),                 -- 968XXXXXXXX ou référence de compte
  target_kind text not null check (target_kind in ('PHONE', 'ACCOUNT')),
  status      text not null default 'LOOKUP' check (status in ('LOOKUP', 'READY', 'FAILED', 'USED')),
  amount      numeric(12,3) check (amount is null or amount > 0),
  customer    text,
  due_date    date,
  source      text,
  fail_reason text,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz,
  used_at     timestamptz,
  bill_id     uuid,                                                                -- admin_bills.id (paiement de l'administrateur)
  request_id  uuid,                                                                -- service_requests.id (demande d'un client)
  constraint bill_quotes_ready_check check (status not in ('READY', 'USED') or (amount is not null and expires_at is not null))
);
create index if not exists bill_quotes_user_idx on public.bill_quotes (user_id, created_at desc);
alter table public.bill_quotes enable row level security;       -- aucune policy : invisible par l'API, accès seulement par les fonctions ci-dessous
revoke all on public.bill_quotes from public, anon, authenticated;

-- ---------- 2. admin_bills : facture par référence de compte + lien vers la cotation ----------
alter table public.admin_bills add column if not exists account_ref text;
alter table public.admin_bills add column if not exists quote_id uuid;
alter table public.admin_bills alter column phone drop not null;
alter table public.admin_bills drop constraint if exists admin_bills_account_ref_check;
alter table public.admin_bills add constraint admin_bills_account_ref_check check (account_ref is null or account_ref ~ '^[0-9A-Z-]{4,40}$');
alter table public.admin_bills drop constraint if exists admin_bills_target_check;
alter table public.admin_bills add constraint admin_bills_target_check check ((phone is null) <> (account_ref is null));   -- un numéro OU une référence, jamais les deux
create unique index if not exists admin_bills_quote_uidx on public.admin_bills (quote_id) where quote_id is not null;      -- une cotation = une seule facture

-- ---------- 3. fonctions réservées à la fonction Edge (service_role) ----------
create or replace function public._bill_quote_view(q public.bill_quotes) returns jsonb
 language sql stable set search_path to ''
as $function$
  select jsonb_build_object('id', q.id, 'operator', q.operator, 'target', q.target, 'target_kind', q.target_kind, 'status', q.status,
    'amount', q.amount, 'customer', q.customer, 'due_date', q.due_date, 'expires_at', q.expires_at,
    'is_admin', exists (select 1 from public.profiles p where p.id = q.user_id and p.role = 'admin' and p.status = 'ACTIVE'))
$function$;

-- ouvre une consultation : contrôle la personne, l'opérateur, le numéro / la référence, et limite le nombre de consultations
create or replace function public._bill_quote_open(p_user uuid, p_operator text, p_target text, p_kind text default null)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_op text := upper(btrim(coalesce(p_operator, '')));
  v_raw text := upper(regexp_replace(coalesce(p_target, ''), '\s', '', 'g'));
  v_d text := regexp_replace(coalesce(p_target, ''), '[^0-9]', '', 'g');
  v_kind text := nullif(upper(btrim(coalesce(p_kind, ''))), '');
  v_target text; v_tk text; q public.bill_quotes;
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user and status = 'ACTIVE') then raise exception 'sender_inactive' using errcode = '42501'; end if;
  if v_op not in ('OMANTEL', 'OOREDOO', 'VODAFONE', 'AWASR') then raise exception 'invalid_operator' using errcode = '22023'; end if;
  if v_kind is not null and v_kind not in ('PHONE', 'ACCOUNT') then raise exception 'invalid_kind' using errcode = '22023'; end if;
  if v_kind is distinct from 'ACCOUNT' then
    if v_d ~ '^00968[79][0-9]{7}$' then v_d := substr(v_d, 3); end if;
    if v_d ~ '^[79][0-9]{7}$' then v_d := '968' || v_d; end if;
    if v_d ~ '^968[79][0-9]{7}$' then v_target := v_d; v_tk := 'PHONE'; end if;
  end if;
  if v_target is null then
    if v_kind = 'PHONE' then raise exception 'invalid_phone' using errcode = '22023'; end if;
    if v_raw !~ '^[0-9A-Z-]{4,40}$' then raise exception 'invalid_account' using errcode = '22023'; end if;
    v_target := v_raw; v_tk := 'ACCOUNT';
  end if;
  -- la même consultation refaite dans la minute (double appui) : la cotation encore valable est rendue, le fournisseur n'est pas rappelé
  select * into q from public.bill_quotes
   where user_id = p_user and operator = v_op and target = v_target and status = 'READY'
     and created_at > now() - interval '60 seconds' and expires_at > now() + interval '60 seconds'
   order by created_at desc limit 1;
  if found then return public._bill_quote_view(q) || jsonb_build_object('cached', true); end if;
  if (select count(*) from public.bill_quotes where user_id = p_user and created_at > now() - interval '10 minutes')
       >= public._setting_num('bill_lookup_max_10min', 15) then raise exception 'too_many_lookups' using errcode = '54000'; end if;
  insert into public.bill_quotes (user_id, operator, target, target_kind) values (p_user, v_op, v_target, v_tk) returning * into q;
  return public._bill_quote_view(q) || jsonb_build_object('cached', false);
end $function$;

-- le fournisseur a rendu un montant : la cotation devient payable pendant 5 minutes
create or replace function public._bill_quote_fill(p_id uuid, p_amount numeric, p_customer text, p_due date, p_source text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare q public.bill_quotes; v_amt numeric(12,3);
begin
  select * into q from public.bill_quotes where id = p_id for update;
  if q.id is null then raise exception 'quote_not_found' using errcode = 'P0002'; end if;
  if q.status <> 'LOOKUP' then raise exception 'invalid_state' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 3);
  -- garde-fou : un montant anormal (erreur d'unité du fournisseur) n'est jamais proposé au paiement ; la saisie manuelle reste possible
  if v_amt <= 0 or v_amt > public._setting_num('bill_quote_max', 1000) then raise exception 'amount_out_of_range' using errcode = '22023'; end if;
  update public.bill_quotes
     set status = 'READY', amount = v_amt, customer = nullif(left(btrim(coalesce(p_customer, '')), 80), ''), due_date = p_due,
         source = nullif(left(btrim(coalesce(p_source, '')), 40), ''), expires_at = now() + interval '5 minutes'
   where id = q.id returning * into q;
  return public._bill_quote_view(q);
end $function$;

-- la consultation n'a rien donné (facture introuvable, rien à payer, fournisseur injoignable) : la raison est gardée, rien n'est payable
create or replace function public._bill_quote_fail(p_id uuid, p_reason text) returns void
 language plpgsql security definer set search_path to ''
as $function$
begin
  update public.bill_quotes set status = 'FAILED', fail_reason = left(coalesce(p_reason, ''), 120) where id = p_id and status = 'LOOKUP';
end $function$;

revoke all on function public._bill_quote_view(public.bill_quotes) from public, anon, authenticated;
revoke all on function public._bill_quote_open(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public._bill_quote_fill(uuid, numeric, text, date, text) from public, anon, authenticated;
revoke all on function public._bill_quote_fail(uuid, text) from public, anon, authenticated;
grant execute on function public._bill_quote_open(uuid, text, text, text) to service_role;
grant execute on function public._bill_quote_fill(uuid, numeric, text, date, text) to service_role;
grant execute on function public._bill_quote_fail(uuid, text) to service_role;

-- ---------- 4. admin_bill_confirm : accepte aussi une facture par référence de compte ----------
insert into public.function_backups (tag, name, definition)
select '20261218_bill_quotes', p.proname, pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'admin_bill_confirm';

create or replace function public.admin_bill_confirm(p_id uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  b public.admin_bills; q public.bill_quotes; v_bal numeric; v_yor text; v_mail text; v_tx uuid; v_meta jsonb;
  v_ref text := public.new_tx_reference(); v_at timestamptz := clock_timestamp();
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into b from public.admin_bills where id = p_id for update;
  if b.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if b.status = 'PAID' then return to_jsonb(b); end if;
  if b.status <> 'PENDING' then raise exception 'invalid_state' using errcode = '22023'; end if;
  select available_balance into v_bal from public.accounts where user_id = v_admin and currency = 'OMR' for update;
  if v_bal is null or v_bal < b.amount then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  select yor_id, email into v_yor, v_mail from public.profiles where id = v_admin;
  if b.phone is not null then
    -- facture par numéro : enregistrement inchangé (le déclencheur trg_transfer_sms envoie le SMS au numéro et à l'administrateur)
    v_meta := jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_DIRECT', 'channel', 'NUMBER',
      'recipientName', 'Facture ' || b.operator, 'phone', b.phone, 'bankName', b.operator, 'operator', b.operator,
      'billReference', b.reference, 'destinationCurrency', 'OMR');
  else
    -- facture par référence de compte : pas de numéro, donc pas de « channel NUMBER » ; le SMS part à l'administrateur seulement
    v_meta := jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_BILL',
      'recipientName', 'Facture ' || b.operator, 'accountRef', b.account_ref, 'bankName', b.operator, 'operator', b.operator,
      'billReference', b.reference, 'destinationCurrency', 'OMR');
  end if;
  if b.quote_id is not null then
    -- ce que la consultation a rendu (client, échéance, source) reste attaché à l'opération, pour le reçu
    select * into q from public.bill_quotes where id = b.quote_id;
    v_meta := v_meta || jsonb_strip_nulls(jsonb_build_object('billQuote', q.id, 'billCustomer', q.customer, 'billDueDate', q.due_date, 'billSource', q.source));
  end if;
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, amount, fee, total, note, status, confirmed_at, meta)
    values (v_ref, 'FIAT_EXTERNAL', v_admin, v_admin, v_yor, v_yor, 'OMR', b.amount, 0, b.amount,
      left('Facture ' || b.operator || ' ' || coalesce(b.phone, b.account_ref), 140), 'CONFIRMED', v_at, v_meta)
    returning id into v_tx;
  perform public._debit_account(v_admin, 'OMR', b.amount, v_tx);
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_BILL');
  update public.admin_bills set status = 'PAID', paid_at = v_at, paid_by = v_admin, transaction_id = v_tx where id = b.id returning * into b;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_PAID', v_admin, jsonb_build_object('bill', b.id, 'reference', b.reference, 'transaction', v_tx, 'operator', b.operator, 'amount', b.amount));
  -- le reçu détaillé par e-mail (une seule fois par opération) ; un souci d'e-mail ne doit jamais empêcher un paiement
  if coalesce(v_mail, '') <> '' then
    insert into public.email_logs (user_id, transaction_id, email_type, recipient_email, idempotency_key, payload)
      values (v_admin, v_tx, 'BILL_PAID', v_mail, 'BILL_PAID:' || v_tx,
              jsonb_strip_nulls(jsonb_build_object('reference', v_ref, 'amount', b.amount, 'asset', 'OMR', 'confirmed_at', v_at, 'operator', b.operator, 'phone', b.phone, 'account_ref', b.account_ref)))
      on conflict (idempotency_key) do nothing;
    perform public.dispatch_email_worker(null);
  end if;
  -- facture par référence de compte : le déclencheur du SMS ne réagit qu'à « ADMIN_DIRECT + NUMBER », l'envoi est donc demandé ici
  -- (_dispatch_transfer_sms ne lève jamais d'erreur : un souci de SMS n'empêche pas un paiement)
  if b.phone is null then perform public._dispatch_transfer_sms(v_tx); end if;
  return to_jsonb(b);
end $function$;

revoke all on function public.admin_bill_confirm(uuid) from public, anon;
grant execute on function public.admin_bill_confirm(uuid) to authenticated;

-- ---------- 5. l'administrateur paie une cotation ----------
create or replace function public.admin_bill_pay_quote(p_quote uuid, p_idempotency_key text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  q public.bill_quotes; v_row public.admin_bills;
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  select * into v_row from public.admin_bills where created_by = v_admin and idempotency_key = p_idempotency_key;
  if found then return to_jsonb(v_row); end if;
  select * into q from public.bill_quotes where id = p_quote and user_id = v_admin for update;
  if q.id is null then raise exception 'quote_not_found' using errcode = 'P0002'; end if;
  if q.status = 'USED' then
    -- cotation déjà payée (deuxième appui avec une autre clé) : la facture payée est rendue, rien n'est débité une seconde fois
    select * into v_row from public.admin_bills where quote_id = q.id;
    if found then return to_jsonb(v_row); end if;
    raise exception 'quote_used' using errcode = '22023';
  end if;
  if q.status <> 'READY' then raise exception 'quote_not_ready' using errcode = '22023'; end if;
  if q.expires_at <= now() then raise exception 'quote_expired' using errcode = '22023'; end if;
  insert into public.admin_bills (operator, phone, account_ref, amount, idempotency_key, created_by, quote_id)
    values (q.operator, case when q.target_kind = 'PHONE' then q.target end, case when q.target_kind = 'ACCOUNT' then q.target end,
            q.amount, p_idempotency_key, v_admin, q.id) returning * into v_row;
  update public.bill_quotes set status = 'USED', used_at = now(), bill_id = v_row.id where id = q.id;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_CREATED', v_admin, jsonb_build_object('bill', v_row.id, 'reference', v_row.reference, 'operator', q.operator, 'amount', q.amount, 'quote', q.id, 'source', q.source));
  -- payée tout de suite ; si le solde ne suffit pas, tout est annulé et la cotation reste utilisable jusqu'à son expiration
  return public.admin_bill_confirm(v_row.id);
end $function$;

revoke all on function public.admin_bill_pay_quote(uuid, text) from public, anon;
grant execute on function public.admin_bill_pay_quote(uuid, text) to authenticated;

-- ---------- 6. un client envoie sa demande à partir d'une cotation (circuit existant des demandes de service) ----------
create or replace function public.service_request_create_quote(p_quote uuid, p_key text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  q public.bill_quotes; v_res jsonb;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_key is null or length(p_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  select * into q from public.bill_quotes where id = p_quote and user_id = v_uid for update;
  if q.id is null then raise exception 'quote_not_found' using errcode = 'P0002'; end if;
  if q.status = 'USED' then
    if q.request_id is not null then
      return (select jsonb_build_object('ok', true, 'id', s.id, 'reference', s.reference, 'amount', s.amount, 'replayed', true) from public.service_requests s where s.id = q.request_id);
    end if;
    raise exception 'quote_used' using errcode = '22023';
  end if;
  if q.status <> 'READY' then raise exception 'quote_not_ready' using errcode = '22023'; end if;
  if q.expires_at <= now() then raise exception 'quote_expired' using errcode = '22023'; end if;
  -- mêmes contrôles qu'une demande saisie à la main (service ouvert, KYC, limites, solde) ; seul le montant vient de la cotation
  v_res := public.service_request_create(q.operator, q.target, q.amount, null, null, null, p_key);
  update public.bill_quotes set status = 'USED', used_at = now(), request_id = (v_res ->> 'id')::uuid where id = q.id;
  return v_res || jsonb_build_object('amount', q.amount);
end $function$;

revoke all on function public.service_request_create_quote(uuid, text) from public, anon;
grant execute on function public.service_request_create_quote(uuid, text) to authenticated;
