-- Retour arrière : le filtre d'avant (20261229_explorer_coins.sql).
create or replace function public._explorer_coin(t public.transactions) returns boolean language sql immutable set search_path to '' as $$
  select upper(coalesce(t.asset, '')) in ('BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDT', 'USDC')
    or t.kind in ('CRYPTO_TRANSFER', 'CRYPTO_SEND', 'CRYPTO_BUY', 'CRYPTO_SELL', 'CRYPTO_SWAP') $$;
