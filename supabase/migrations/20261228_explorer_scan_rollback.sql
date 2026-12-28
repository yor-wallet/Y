-- Retour arrière de 20261228_explorer_scan.sql : remet les fonctions de 20.1.1.85 (copies de function_backups, tag « 20.1.1.86-before »).
-- Aucune donnée touchée ; le réglage explorer_public_amounts reste en base, sans effet. Le site /tartaros/ doit revenir à 20.1.1.85 en même temps.
drop function if exists public.explorer_feed(timestamptz, uuid, int, text, text, timestamptz, timestamptz, text);
drop function if exists public.explorer_public_set(boolean, boolean);
drop function if exists public.explorer_account(text);
drop function if exists public.explorer_accounts();
drop function if exists public.explorer_stats(int, text, text);
do $$
declare r record;
begin
  for r in select distinct on (name) definition from public.function_backups where tag = '20.1.1.86-before' order by name, id desc loop execute r.definition; end loop;
end $$;
drop function if exists public._explorer_holdings(uuid);
drop function if exists public._explorer_value(public.transactions);
drop function if exists public._explorer_usd(public.transactions);
drop function if exists public._explorer_rate(text);
drop function if exists public._explorer_num(text);
drop function if exists public._explorer_dir(jsonb, text);
drop function if exists public._explorer_has(jsonb, text);
drop function if exists public._explorer_sides(public.transactions);
drop function if exists public._explorer_ms(timestamptz);
drop index if exists public.transactions_created_idx;
revoke all on function public.explorer_feed(timestamptz, uuid, int, text), public.explorer_public_set(boolean), public._explorer_type(public.transactions) from public, anon, authenticated;
grant execute on function public.explorer_feed(timestamptz, uuid, int, text) to anon, authenticated;
grant execute on function public.explorer_public_set(boolean) to authenticated;
