-- Retour arrière de 20261231_receipt_admin.sql : la référence de la banque est de nouveau exigée.
create or replace function public._receipt_type(t public.transactions) returns text language sql immutable set search_path to '' as $$
  select case
    when t.status not in ('CONFIRMED', 'SUCCESS', 'COMPLETED') or not coalesce(t.amount > 0, false) or coalesce(t.reference, '') = '' or m ->> 'demo' = 'true' then null
    when t.kind = 'CRYPTO_SWAP' then case when coalesce(m ->> 'to_asset', '') <> '' and m ->> 'to_amount' ~ '^[0-9.]+(e-?[0-9]+)?$' and m ->> 'to_amount' ~ '[1-9]' then 'swap' end
    when t.kind = 'CRYPTO_TRANSFER' or (t.kind in ('VAULT_IN', 'VAULT_OUT') and m ->> 'flow' = 'USB_KEY') then 'send'
    when t.kind = 'CRYPTO_WITHDRAWAL' or (t.kind = 'CRYPTO_SEND' and coalesce(m ->> 'address', '') <> '') then case when public._rl_first(m ->> 'tx_hash', m ->> 'txHash') is not null then 'withdraw_crypto' end
    when t.kind = 'BANK_WITHDRAWAL' then case when public._rl_first(m ->> 'paid_ref', m ->> 'bank_ref') is not null then 'withdraw_bank' end
    when t.kind = 'CREDIT_TOPUP' then 'topup'
    when t.kind <> 'FIAT_EXTERNAL' then null
    when m ->> 'flow' = 'SERVICE' and m ->> 'serviceKind' = 'GIFT_CARD' then 'gift'
    when m ->> 'flow' = 'SERVICE' and m ->> 'serviceKind' is distinct from 'MOBILE_MONEY' then 'bill'
    when m ->> 'flow' = 'ADMIN_BILL' or coalesce(m ->> 'billReference', '') <> '' then 'bill'
    when m ->> 'flow' = 'ADMIN_DIRECT' then case when public._rl_bank_ref(m ->> 'tid') is not null then 'transfer' end
    when public._rl_first(m ->> 'extRef', m ->> 'paidRef') is not null then 'transfer' end
  from (select coalesce(t.meta, '{}'::jsonb) as m) x $$;
