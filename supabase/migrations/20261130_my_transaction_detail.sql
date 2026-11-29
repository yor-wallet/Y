-- ============================================================================================================================
-- DYT 19.3.0 — my_transaction_detail : UNE opération de la personne, avec l'heure de confirmation (confirmed_at)
--   Sert au reçu du kit (frise « Soumis → En cours → Confirmé », avec l'heure réelle de confirmation) et au lien / QR « #/receipt/<référence> »
--   quand l'opération n'est pas parmi les 200 plus récentes déjà chargées par my_transactions.
--   Même forme que my_transactions + confirmed_at ; l'appelant ne voit que SES opérations (expéditeur ou destinataire) ; rien d'autre ne change.
--   Fonction NOUVELLE (aucune fonction existante n'est remplacée) : retour arrière = 20261130_my_transaction_detail_rollback.sql.
-- ============================================================================================================================
create or replace function public.my_transaction_detail(p_id uuid default null, p_reference text default null)
 returns table(id uuid, reference text, kind text, direction text, asset text, network text, amount numeric, fee numeric, total numeric, status text, note text, meta jsonb,
               counterparty_yor_id text, counterparty_name text, created_at timestamp with time zone, confirmed_at timestamp with time zone)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select t.id, t.reference, t.kind,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'VAULT_OUT', 'INVEST_PAYOUT') then 'IN'
              when t.kind in ('VAULT_IN', 'CREDIT_REPAY', 'BANK_WITHDRAWAL') then 'OUT'
              when t.sender_id = (select auth.uid()) then 'OUT' else 'IN' end,
         t.asset, t.network, t.amount, t.fee, t.total, t.status, t.note, t.meta,
         case when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then
                (case when t.sender_id = (select auth.uid()) then t.receiver_yor_id else t.sender_yor_id end) end,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'CREDIT_REPAY', 'INVEST_PAYOUT', 'BANK_WITHDRAWAL') then 'Live X Digitale'
              when t.kind in ('VAULT_IN', 'VAULT_OUT') then 'Boost'
              when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then coalesce(nullif(btrim(cp.first_name || ' ' || cp.last_name), ''), cp.yor_id) end,
         t.created_at, t.confirmed_at
  from public.transactions t
  left join public.profiles cp
    on cp.id = case when t.sender_id = (select auth.uid()) then t.receiver_id else t.sender_id end
  where (t.sender_id = (select auth.uid()) or t.receiver_id = (select auth.uid()))
    and ((p_id is not null and t.id = p_id)
      or (p_id is null and p_reference is not null and btrim(p_reference) <> ''
          and upper(t.reference) in (upper(btrim(p_reference)), upper(regexp_replace(btrim(p_reference), '^FRD-', 'YOR-')))))
  order by t.created_at desc
  limit 1;
$function$;

revoke all on function public.my_transaction_detail(uuid, text) from public, anon;
grant execute on function public.my_transaction_detail(uuid, text) to authenticated;
