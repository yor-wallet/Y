-- Propriétaire, 30/12/2026 : « enlève tout » : les opérations en cours d'avant l'heure sont masquées aussi (rien n'est supprimé, les écrans administrateur les gardent).
-- Retour arrière : 20261231_history_hidden_all_rollback.sql
create or replace function public.my_transactions(p_limit integer default 200)
 returns table(id uuid, reference text, kind text, direction text, asset text, network text, amount numeric, fee numeric, total numeric, status text, note text, meta jsonb, counterparty_yor_id text, counterparty_name text, created_at timestamp with time zone)
 language sql stable security definer set search_path to '' as $function$
  select t.id, t.reference, t.kind,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'VAULT_OUT', 'INVEST_PAYOUT') then 'IN'
              when t.kind in ('VAULT_IN', 'CREDIT_REPAY', 'BANK_WITHDRAWAL') then 'OUT'
              when t.sender_id = (select auth.uid()) then 'OUT' else 'IN' end,
         t.asset, t.network, t.amount, t.fee, t.total, t.status, t.note, t.meta,
         case when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then
                (case when t.sender_id = (select auth.uid()) then t.receiver_yor_id else t.sender_yor_id end) end,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'CREDIT_REPAY', 'INVEST_PAYOUT', 'BANK_WITHDRAWAL') then 'Live X Digitale'
              when t.kind in ('VAULT_IN', 'VAULT_OUT') and t.meta ->> 'flow' = 'USB_KEY' then null
              when t.kind in ('VAULT_IN', 'VAULT_OUT') then 'Boost'
              when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then coalesce(nullif(btrim(cp.first_name || ' ' || cp.last_name), ''), cp.yor_id) end,
         t.created_at
  from public.transactions t
  left join public.profiles cp
    on cp.id = case when t.sender_id = (select auth.uid()) then t.receiver_id else t.sender_id end
  where (t.sender_id = (select auth.uid()) or t.receiver_id = (select auth.uid()))
    and t.created_at >= coalesce((select (s.value ->> 'before')::timestamptz from public.app_settings s where s.key = 'history_hidden'), '-infinity'::timestamptz)
  order by t.created_at desc
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
$function$;

update public.app_settings set value = jsonb_build_object('before', now()) where key = 'history_hidden';
