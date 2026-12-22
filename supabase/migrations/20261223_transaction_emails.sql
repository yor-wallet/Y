-- 20.1.1.68 : e-mails d'envoi et de réception manquants (demande du propriétaire du 22/12/2026 : « active les mails de réception et envoi »).
-- Les opérations insérées directement « Confirmées » et les demandes de retrait n'envoyaient aucun e-mail. Désormais :
--   1) transfert d'argent de l'administrateur et paiement de service (FIAT_EXTERNAL, hors factures) : TRANSFER_CONFIRMED à l'émetteur ;
--   2) transfert de crédit direct (CREDIT_TOPUP, confirm = DIRECT) : CREDIT_TOPUP_CONFIRMED à l'émetteur ;
--   3) dépôt d'argent crédité par l'administrateur (ADMIN_DEPOSIT sans réseau) : FUNDS_RECEIVED au destinataire ;
--   4) demande de retrait vers la banque ou crypto : e-mail « En cours » ; refus : e-mail « Refusé ».
-- Les factures (BILL_PAID), les crédits et échanges crypto et les retraits payés ont déjà leur e-mail : la clé d'idempotence interdit tout doublon.
-- Les e-mails partent après la validation de l'opération ; une erreur d'e-mail est journalisée et ne bloque jamais une opération.
-- Aucune fonction existante n'est remplacée ; aucune donnée existante n'est modifiée ; aucun ancien e-mail n'est renvoyé.
-- Retour arrière : 20261223_transaction_emails_rollback.sql

create or replace function public._queue_user_email(p_user uuid, p_tx uuid, p_type text, p_key text, p_payload jsonb) returns void
language plpgsql security definer set search_path to ''
as $$
declare v_mail text;
begin
  select email into v_mail from public.profiles where id = p_user;
  if coalesce(v_mail, '') = '' then return; end if;
  insert into public.email_logs (user_id, transaction_id, email_type, recipient_email, idempotency_key, payload)
    values (p_user, p_tx, p_type, v_mail, p_type || ':' || p_key, coalesce(p_payload, '{}'::jsonb))
    on conflict (idempotency_key) do nothing;
end $$;
revoke all on function public._queue_user_email(uuid, uuid, text, text, jsonb) from public, anon, authenticated;

-- 1) à 3) : opérations insérées directement « Confirmées »
create or replace function public.trg_direct_tx_email() returns trigger
language plpgsql security definer set search_path to ''
as $$
declare v_user uuid; v_type text; v_at timestamptz;
begin
  if new.kind = 'ADMIN_DEPOSIT' and new.network is null then
    v_user := new.receiver_id; v_type := 'FUNDS_RECEIVED';
  elsif new.kind = 'CREDIT_TOPUP' and coalesce(new.meta ->> 'confirm', '') = 'DIRECT' then
    v_user := new.sender_id; v_type := 'CREDIT_TOPUP_CONFIRMED';
  elsif new.kind = 'FIAT_EXTERNAL' and new.meta ->> 'billReference' is null and coalesce(new.meta ->> 'flow', '') <> 'ADMIN_BILL' then
    v_user := new.sender_id; v_type := 'TRANSFER_CONFIRMED';
  end if;
  if v_user is null then return new; end if;
  -- l'e-mail exige l'heure de confirmation : les dépôts et les services sont insérés sans elle
  v_at := coalesce(new.confirmed_at, clock_timestamp());
  if new.confirmed_at is null then
    update public.transactions set confirmed_at = v_at where id = new.id;
  end if;
  perform public._queue_user_email(v_user, new.id, v_type, new.id::text,
    jsonb_build_object('reference', new.reference, 'amount', new.amount, 'asset', new.asset, 'confirmed_at', v_at));
  perform public.dispatch_email_worker(null);
  return new;
exception when others then
  raise warning 'trg_direct_tx_email: %', sqlerrm;
  begin insert into public.audit_log (actor_id, action, target_id, details)
    values (null, 'TRIGGER_FAILED', null, jsonb_build_object('trigger', 'trg_direct_tx_email', 'transaction', new.id, 'error', sqlerrm));
  exception when others then null; end;
  return new;
end $$;
revoke all on function public.trg_direct_tx_email() from public, anon, authenticated;

drop trigger if exists tx_direct_email on public.transactions;
create constraint trigger tx_direct_email after insert on public.transactions
  deferrable initially deferred for each row
  when (new.status = 'CONFIRMED' and new.kind in ('ADMIN_DEPOSIT', 'CREDIT_TOPUP', 'FIAT_EXTERNAL'))
  execute function public.trg_direct_tx_email();

-- 4) demandes de retrait (banque : withdrawal_requests ; crypto : crypto_withdrawals) ; TG_ARGV[0] = préfixe du type d'e-mail
create or replace function public.trg_withdrawal_email() returns trigger
language plpgsql security definer set search_path to ''
as $$
declare v_step text;
begin
  if tg_op = 'INSERT' then
    if new.status = 'PENDING' then v_step := 'REQUESTED'; end if;
  elsif new.status = 'REJECTED' and old.status is distinct from 'REJECTED' then
    v_step := 'REFUSED';
  end if;
  if v_step is null then return new; end if;
  perform public._queue_user_email(new.user_id, null, tg_argv[0] || '_' || v_step, new.id::text,
    jsonb_build_object('reference', new.reference, 'amount', new.amount));
  perform public.dispatch_email_worker(null);
  return new;
exception when others then
  raise warning 'trg_withdrawal_email: %', sqlerrm;
  begin insert into public.audit_log (actor_id, action, target_id, details)
    values (null, 'TRIGGER_FAILED', null, jsonb_build_object('trigger', 'trg_withdrawal_email', 'row', new.id, 'error', sqlerrm));
  exception when others then null; end;
  return new;
end $$;
revoke all on function public.trg_withdrawal_email() from public, anon, authenticated;

drop trigger if exists withdrawal_email on public.withdrawal_requests;
create trigger withdrawal_email after insert or update of status on public.withdrawal_requests
  for each row execute function public.trg_withdrawal_email('WITHDRAWAL');
drop trigger if exists crypto_withdrawal_email on public.crypto_withdrawals;
create trigger crypto_withdrawal_email after insert or update of status on public.crypto_withdrawals
  for each row execute function public.trg_withdrawal_email('CRYPTO_WITHDRAWAL');
