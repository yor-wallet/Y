-- DYT 20.0.4 — le reçu DÉTAILLÉ d'une facture payée part par e-mail à l'administrateur, dès l'enregistrement du paiement.
-- Avant cette migration aucun e-mail n'était créé pour une facture : l'opération est insérée directement CONFIRMED (le déclencheur tx_confirmed_sender_email ne
-- réagit qu'à un passage PENDING -> CONFIRMED d'une opération « confirm = ADMIN »), contrairement à ce qu'annonçait le journal 19.5.x / 20.0.x.
-- admin_bill_confirm met maintenant l'e-mail BILL_PAID en file (email_logs, clé BILL_PAID:<transaction>) et réveille l'envoi ; la fonction Edge send-email
-- (déployée avec cette version) construit le reçu : référence, opérateur, numéro ou compte, montant, date, statut, délai de 8 h, solde restant.
-- Seule admin_bill_confirm change ; sa définition précédente est sauvegardée dans public.function_backups (tag 20261210_bill_email). Aucune donnée touchée.
-- Retour arrière : 20261210_bill_email_rollback.sql

insert into public.function_backups (tag, name, definition)
select '20261210_bill_email', p.proname, pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'admin_bill_confirm';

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
  -- le reçu détaillé par e-mail (une seule fois par opération) ; un souci d'e-mail ne doit jamais empêcher un paiement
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
