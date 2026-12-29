-- Retour arrière de 20261230_wallet_links.sql : les liens ne s'ouvrent plus. Les deux tables sont gardées (aucune donnée supprimée).
drop function if exists public.wallet_link_view(text);
drop function if exists public.wallet_hide(uuid, boolean);
drop function if exists public.wallet_link_revoke(uuid);
drop function if exists public.wallet_link_mine();
drop function if exists public.wallet_link_create(boolean, boolean, boolean, integer);
drop function if exists public._wallet_ops(uuid, text, boolean, boolean, boolean);
drop function if exists public._wallet_me();
