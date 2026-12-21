-- 20.1.1.62 : alertes e-mail oubliées pour les opérations crypto exécutées directement par l'administrateur.
--  1) dépôt crypto crédité par l'administrateur (ADMIN_DEPOSIT, avec réseau) : e-mail FUNDS_RECEIVED au destinataire ;
--  2) échange crypto direct (CRYPTO_SWAP, confirm = DIRECT) : e-mail SWAP_CONFIRMED au propriétaire (achat / vente).
-- Les e-mails sont mis en file À LA FIN de la transaction (déclencheur différé) : le crédit et l'écriture du grand livre existent déjà,
-- la fonction send-email garde ses contrôles (CONFIRMED + heure de confirmation + crédit visible au grand livre).
-- Une clé d'idempotence par e-mail interdit tout doublon. Aucune donnée existante n'est modifiée ni supprimée, aucun ancien e-mail n'est renvoyé.
-- Retour arrière : 20261222_crypto_alert_emails_rollback.sql
create or replace function public.trg_crypto_direct_email() returns trigger
language plpgsql security definer set search_path to ''
as $$
declare v_mail text; v_at timestamptz;
begin
  if new.kind = 'ADMIN_DEPOSIT' and new.network is not null and new.receiver_id is not null then
    v_at := coalesce(new.confirmed_at, clock_timestamp());
    if new.confirmed_at is null then
      update public.transactions set confirmed_at = v_at, confirmed_by = coalesce(confirmed_by, new.sender_id) where id = new.id;
    end if;
    select email into v_mail from public.profiles where id = new.receiver_id;
    if coalesce(v_mail, '') <> '' then
      insert into public.email_logs (user_id, transaction_id, email_type, recipient_email, idempotency_key, payload)
        values (new.receiver_id, new.id, 'FUNDS_RECEIVED', v_mail, 'FUNDS_RECEIVED:' || new.id,
                jsonb_build_object('reference', new.reference, 'amount', new.amount, 'asset', new.asset, 'network', new.network, 'confirmed_at', v_at))
        on conflict (idempotency_key) do nothing;
    end if;
  elsif new.kind = 'CRYPTO_SWAP' and new.status = 'CONFIRMED' and coalesce(new.meta ->> 'confirm', '') = 'DIRECT' and new.sender_id is not null then
    -- achat d'USDT avec des OMR (admin_omr_to_usdt) : l'opération ne porte pas le détail « swap » que lit l'e-mail ; on l'ajoute à CETTE ligne
    -- (clé nouvelle, montants intacts), calculé depuis ses propres champs
    if new.meta -> 'swap' is null and new.meta ? 'to' and new.meta ? 'toAmount' and coalesce(new.amount, 0) > 0 then
      update public.transactions set meta = meta || jsonb_build_object('swap', jsonb_build_object(
          'from_asset', new.asset, 'from_amount', new.amount, 'to_asset', new.meta ->> 'to', 'to_amount', (new.meta ->> 'toAmount')::numeric,
          'to_network', new.meta ->> 'toNetwork', 'price', (new.meta ->> 'toAmount')::numeric / new.amount))
        where id = new.id returning meta into new.meta;
    end if;
    select email into v_mail from public.profiles where id = new.sender_id;
    if coalesce(v_mail, '') <> '' then
      insert into public.email_logs (user_id, transaction_id, email_type, recipient_email, idempotency_key, payload)
        values (new.sender_id, new.id, 'SWAP_CONFIRMED', v_mail, 'SWAP_CONFIRMED:' || new.id,
                jsonb_build_object('reference', new.reference, 'amount', new.amount, 'asset', new.asset, 'network', new.network,
                                   'confirmed_at', new.confirmed_at, 'swap', new.meta -> 'swap'))
        on conflict (idempotency_key) do nothing;
    end if;
  end if;
  perform public.dispatch_email_worker(null);
  return new;
exception when others then
  raise warning 'trg_crypto_direct_email: %', sqlerrm;
  begin insert into public.audit_log (actor_id, action, target_id, details)
    values (null, 'TRIGGER_FAILED', null, jsonb_build_object('trigger', 'trg_crypto_direct_email', 'transaction', new.id, 'error', sqlerrm));
  exception when others then null; end;
  return new;
end $$;

drop trigger if exists tx_crypto_direct_email on public.transactions;
create constraint trigger tx_crypto_direct_email after insert on public.transactions
  deferrable initially deferred for each row
  when (new.kind in ('ADMIN_DEPOSIT', 'CRYPTO_SWAP'))
  execute function public.trg_crypto_direct_email();

revoke all on function public.trg_crypto_direct_email() from public, anon, authenticated;
