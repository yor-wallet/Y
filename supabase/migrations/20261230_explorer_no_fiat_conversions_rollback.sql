-- Retour arrière : le filtre d'avant (20261230_explorer_crypto_only.sql).
create or replace function public._explorer_coin(t public.transactions) returns boolean language sql immutable set search_path to '' as $$
  select t.kind in ('CRYPTO_TRANSFER', 'CRYPTO_SEND', 'CRYPTO_BUY', 'CRYPTO_SELL', 'CRYPTO_SWAP', 'CRYPTO_TO_BANK', 'VAULT_IN', 'VAULT_OUT')
    or (t.kind = 'ADMIN_DEPOSIT' and upper(coalesce(t.asset, '')) in ('BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDT', 'USDC')) $$;
