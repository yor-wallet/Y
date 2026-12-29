-- Tartaros et lien de portefeuille : les transactions crypto seulement (demande du propriétaire du 29/12/2026).
-- Une facture, un service, une recharge ou un transfert d'argent n'y entre jamais, même réglé en crypto.
insert into public.function_backups (tag, name, definition) values ('explorer-coin-by-asset', '_explorer_coin', pg_get_functiondef('public._explorer_coin(public.transactions)'::regprocedure));
create or replace function public._explorer_coin(t public.transactions) returns boolean language sql immutable set search_path to '' as $$
  select t.kind in ('CRYPTO_TRANSFER', 'CRYPTO_SEND', 'CRYPTO_BUY', 'CRYPTO_SELL', 'CRYPTO_SWAP', 'CRYPTO_TO_BANK', 'VAULT_IN', 'VAULT_OUT')
    or (t.kind = 'ADMIN_DEPOSIT' and upper(coalesce(t.asset, '')) in ('BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDT', 'USDC')) $$;
