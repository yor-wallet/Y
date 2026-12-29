-- Lien de portefeuille : un visiteur ne voit que le nom du portefeuille masqué (demande du propriétaire du 29/12/2026).
insert into public.function_backups (tag, name, definition) values ('wallet-link-full-code', 'wallet_link_view', pg_get_functiondef('public.wallet_link_view(text)'::regprocedure));
-- lecture publique : seulement ce que la personne a ouvert
create or replace function public.wallet_link_view(p_code text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare l public.wallet_links; p public.profiles;
begin
  if p_code is null or p_code !~ '^[0-9a-f]{32}$' then return jsonb_build_object('found', false); end if;
  select * into l from public.wallet_links where code = p_code and revoked_at is null and expires_at > now();
  if l.id is null then return jsonb_build_object('found', false); end if;
  select * into p from public.profiles where id = l.user_id;
  if p.id is null or p.yor_id is null then return jsonb_build_object('found', false); end if;
  update public.wallet_links set opened_count = opened_count + 1, opened_at = now() where id = l.id;
  return jsonb_build_object('found', true, 'code', left(p.yor_id, 3) || '###' || right(p.yor_id, 3), 'expires', public._explorer_ms(l.expires_at), 'now', public._explorer_ms(now()))
    || case when l.show_balance then jsonb_build_object('holdings', public._explorer_holdings(p.id)) else '{}'::jsonb end
    || case when l.show_ops then jsonb_build_object('ops', public._wallet_ops(p.id, p.yor_id, false, true, false)) else '{}'::jsonb end
    || case when l.show_withdrawals then jsonb_build_object('withdrawals', public._wallet_ops(p.id, p.yor_id, true, false, false)) else '{}'::jsonb end;
end $$;

