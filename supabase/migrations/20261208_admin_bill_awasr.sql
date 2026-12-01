-- DYT 20.0.1 — ajoute l'opérateur AWASR aux factures de l'administrateur (demande du propriétaire, 01/12/2026).
-- Seule la liste des opérateurs autorisés change (contrainte de la table + contrôle dans admin_bill_create). Aucune donnée touchée.
-- Retour arrière : 20261208_admin_bill_awasr_rollback.sql

alter table public.admin_bills drop constraint if exists admin_bills_operator_check;
alter table public.admin_bills add constraint admin_bills_operator_check check (operator in ('OMANTEL', 'OOREDOO', 'VODAFONE', 'AWASR'));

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
  if v_op not in ('OMANTEL', 'OOREDOO', 'VODAFONE', 'AWASR') then raise exception 'invalid_operator' using errcode = '22023'; end if;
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
  return public.admin_bill_confirm(v_row.id);
end $function$;

revoke all on function public.admin_bill_create(text, text, numeric, text) from public, anon;
grant execute on function public.admin_bill_create(text, text, numeric, text) to authenticated;
