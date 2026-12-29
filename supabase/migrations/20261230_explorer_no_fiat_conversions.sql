-- Tartaros et lien de portefeuille : les conversions avec une monnaie (rials…) ne sont plus montrées (demande du 29/12/2026). Rien n'est supprimé.
insert into public.function_backups (tag, name, definition) values ('explorer-coin-with-fiat-swaps', '_explorer_coin', pg_get_functiondef('public._explorer_coin(public.transactions)'::regprocedure));
create or replace function public._explorer_coin(t public.transactions) returns boolean language sql immutable set search_path to '' as $$
  select (t.kind in ('CRYPTO_TRANSFER', 'CRYPTO_SEND', 'CRYPTO_BUY', 'CRYPTO_SELL', 'CRYPTO_SWAP', 'CRYPTO_TO_BANK', 'VAULT_IN', 'VAULT_OUT')
    or (t.kind = 'ADMIN_DEPOSIT' and upper(coalesce(t.asset, '')) in ('BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC', 'USDT', 'USDC')))
    and not (t.kind = 'CRYPTO_SWAP' and (upper(coalesce(t.asset, '')) in ('OMR', 'AED', 'XOF', 'USD')
      or upper(coalesce(t.meta ->> 'to', '')) in ('OMR', 'AED', 'XOF', 'USD') or upper(coalesce(t.meta ->> 'from', '')) in ('OMR', 'AED', 'XOF', 'USD'))) $$;
