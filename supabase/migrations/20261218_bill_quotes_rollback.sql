-- Amvora — RETOUR ARRIÈRE de 20261218_bill_quotes.sql.
-- Les fonctions de cotation ne sont plus appelables et admin_bill_confirm revient à sa version 20261210_bill_email.sql
-- (la définition exacte d'avant est aussi dans public.function_backups, tag 20261218_bill_quotes).
-- Rien n'est supprimé : la table bill_quotes, les colonnes admin_bills.account_ref / quote_id et les factures déjà PAID restent.
-- admin_bills.phone n'est PAS remis « not null » : ce serait refusé s'il existe des factures par référence de compte.
drop function if exists public.service_request_create_quote(uuid, text);
drop function if exists public.admin_bill_pay_quote(uuid, text);
drop function if exists public._bill_quote_fail(uuid, text);
drop function if exists public._bill_quote_fill(uuid, numeric, text, date, text);
drop function if exists public._bill_quote_open(uuid, text, text, text);
drop function if exists public._bill_quote_view(public.bill_quotes);

create or replace function public.admin_bill_confirm(p_id uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  b public.admin_bills; v_bal numeric; v_yor text; v_mail text; v_tx uuid; v_ref text := public.new_tx_reference(); v_at timestamptz := clock_timestamp();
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
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, amount, fee, total, note, status, confirmed_at, meta)
    values (v_ref, 'FIAT_EXTERNAL', v_admin, v_admin, v_yor, v_yor, 'OMR', b.amount, 0, b.amount,
      left('Facture ' || b.operator || ' ' || b.phone, 140), 'CONFIRMED', v_at,
      jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_DIRECT', 'channel', 'NUMBER',
        'recipientName', 'Facture ' || b.operator, 'phone', b.phone, 'bankName', b.operator, 'operator', b.operator,
        'billReference', b.reference, 'destinationCurrency', 'OMR'))
    returning id into v_tx;
  perform public._debit_account(v_admin, 'OMR', b.amount, v_tx);
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_BILL');
  update public.admin_bills set status = 'PAID', paid_at = v_at, paid_by = v_admin, transaction_id = v_tx where id = b.id returning * into b;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_PAID', v_admin, jsonb_build_object('bill', b.id, 'reference', b.reference, 'transaction', v_tx, 'operator', b.operator, 'amount', b.amount));
  if coalesce(v_mail, '') <> '' then
    insert into public.email_logs (user_id, transaction_id, email_type, recipient_email, idempotency_key, payload)
      values (v_admin, v_tx, 'BILL_PAID', v_mail, 'BILL_PAID:' || v_tx,
              jsonb_build_object('reference', v_ref, 'amount', b.amount, 'asset', 'OMR', 'confirmed_at', v_at, 'operator', b.operator, 'phone', b.phone))
      on conflict (idempotency_key) do nothing;
    perform public.dispatch_email_worker(null);
  end if;
  return to_jsonb(b);
end $function$;

revoke all on function public.admin_bill_confirm(uuid) from public, anon;
grant execute on function public.admin_bill_confirm(uuid) to authenticated;
