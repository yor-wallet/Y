-- DYT 19.5.0 — paiement de factures Omantel / Ooredoo / Vodafone, RÉSERVÉ À L'ADMINISTRATEUR.
-- Circuit (décision du propriétaire, 01/12/2026) :
--   1. admin_bill_create : l'administrateur saisit opérateur, numéro (968 + 8 chiffres, 7 ou 9) et montant. Statut PENDING. Aucun argent ne bouge.
--   2. l'administrateur paie la facture chez l'opérateur, hors de l'application, avec son propre moyen de paiement.
--   3. admin_bill_confirm : seulement après ce paiement réel. Le montant est débité du solde OMR de l'administrateur, une transaction
--      CONFIRMÉE est créée (flow ADMIN_BILL) et la facture passe PAID. Refus si le solde est insuffisant.
--   4. admin_bill_cancel : une facture en attente peut être annulée (aucun débit).
-- Aucune donnée existante touchée. Table sans policy : invisible par l'API, accès seulement par ces fonctions.
-- Retour arrière : 20261206_admin_bill_payments_rollback.sql

create table if not exists public.admin_bills (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default public.new_tx_reference(),
  operator text not null check (operator in ('OMANTEL', 'OOREDOO', 'VODAFONE')),
  phone text not null check (phone ~ '^968[79][0-9]{7}$'),
  amount numeric(12,3) not null check (amount > 0),
  status text not null default 'PENDING' check (status in ('PENDING', 'PAID', 'CANCELLED')),
  idempotency_key text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_by uuid,
  cancelled_at timestamptz,
  transaction_id uuid,
  unique (created_by, idempotency_key)
);
alter table public.admin_bills enable row level security;
revoke all on public.admin_bills from public, anon, authenticated;

create or replace function public.admin_bill_create(p_operator text, p_phone text, p_amount numeric, p_idempotency_key text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  v_op text := upper(btrim(coalesce(p_operator, '')));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_amt numeric(12,3); v_row public.admin_bills;
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  if v_op not in ('OMANTEL', 'OOREDOO', 'VODAFONE') then raise exception 'invalid_operator' using errcode = '22023'; end if;
  if v_digits ~ '^00968[79][0-9]{7}$' then v_digits := substr(v_digits, 3); end if;
  if v_digits ~ '^[79][0-9]{7}$' then v_digits := '968' || v_digits; end if;
  if v_digits !~ '^968[79][0-9]{7}$' then raise exception 'invalid_phone' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 3);
  select * into v_row from public.admin_bills where created_by = v_admin and idempotency_key = p_idempotency_key;
  if found then return to_jsonb(v_row); end if;
  insert into public.admin_bills (operator, phone, amount, idempotency_key, created_by)
    values (v_op, v_digits, v_amt, p_idempotency_key, v_admin) returning * into v_row;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_CREATED', v_admin, jsonb_build_object('bill', v_row.id, 'reference', v_row.reference, 'operator', v_op, 'amount', v_amt));
  return to_jsonb(v_row);
end $function$;

create or replace function public.admin_bill_confirm(p_id uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  b public.admin_bills; v_bal numeric; v_yor text; v_tx uuid; v_ref text := public.new_tx_reference(); v_at timestamptz := clock_timestamp();
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into b from public.admin_bills where id = p_id for update;
  if b.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if b.status = 'PAID' then return to_jsonb(b); end if;
  if b.status <> 'PENDING' then raise exception 'invalid_state' using errcode = '22023'; end if;
  select available_balance into v_bal from public.accounts where user_id = v_admin and currency = 'OMR' for update;
  if v_bal is null or v_bal < b.amount then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  select yor_id into v_yor from public.profiles where id = v_admin;
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, amount, fee, total, note, status, confirmed_at, meta)
    values (v_ref, 'FIAT_EXTERNAL', v_admin, v_admin, v_yor, v_yor, 'OMR', b.amount, 0, b.amount,
      left('Facture ' || b.operator || ' ' || b.phone, 140), 'CONFIRMED', v_at,
      jsonb_build_object('confirm', 'ADMIN', 'confirmedAt', v_at, 'flow', 'ADMIN_BILL', 'operator', b.operator, 'phone', b.phone, 'billReference', b.reference, 'destinationCurrency', 'OMR'))
    returning id into v_tx;
  perform public._debit_account(v_admin, 'OMR', b.amount, v_tx);
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_BILL');
  update public.admin_bills set status = 'PAID', paid_at = v_at, paid_by = v_admin, transaction_id = v_tx where id = b.id returning * into b;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_PAID', v_admin, jsonb_build_object('bill', b.id, 'reference', b.reference, 'transaction', v_tx, 'operator', b.operator, 'amount', b.amount));
  return to_jsonb(b);
end $function$;

create or replace function public.admin_bill_cancel(p_id uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_admin uuid := (select auth.uid()); b public.admin_bills;
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into b from public.admin_bills where id = p_id for update;
  if b.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if b.status <> 'PENDING' then raise exception 'invalid_state' using errcode = '22023'; end if;
  update public.admin_bills set status = 'CANCELLED', cancelled_at = now() where id = b.id returning * into b;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_CANCELLED', v_admin, jsonb_build_object('bill', b.id, 'reference', b.reference));
  return to_jsonb(b);
end $function$;

create or replace function public.admin_bill_list(p_status text default null, p_limit integer default 100)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
    select * from public.admin_bills
    where p_status is null or status = upper(p_status)
    order by created_at desc limit greatest(1, least(coalesce(p_limit, 100), 500))) x), '[]'::jsonb);
end $function$;

revoke all on function public.admin_bill_create(text, text, numeric, text) from public, anon;
grant execute on function public.admin_bill_create(text, text, numeric, text) to authenticated;
revoke all on function public.admin_bill_confirm(uuid) from public, anon;
grant execute on function public.admin_bill_confirm(uuid) to authenticated;
revoke all on function public.admin_bill_cancel(uuid) from public, anon;
grant execute on function public.admin_bill_cancel(uuid) to authenticated;
revoke all on function public.admin_bill_list(text, integer) from public, anon;
grant execute on function public.admin_bill_list(text, integer) to authenticated;
