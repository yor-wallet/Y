-- Journal des visites (demande du propriétaire, 29/12/2026) : quel appareil, quelle adresse IP, quelle page. Table sans aucune policy ;
-- lecture réservée au propriétaire. L'adresse et l'appareil sont lus dans la requête par le serveur, jamais envoyés par la page.
create table if not exists public.site_visits (
  id bigint generated always as identity primary key, site text not null, path text not null default '', ip text not null default '', ua text not null default '',
  user_id uuid, first_at timestamptz not null default now(), last_at timestamptz not null default now(), hits integer not null default 1);
create index if not exists site_visits_last on public.site_visits (last_at desc);
alter table public.site_visits enable row level security;
revoke all on public.site_visits from anon, authenticated;

create or replace function public.visit_log(p_site text, p_path text default '') returns void language plpgsql security definer set search_path to '' as $f$
declare h json := nullif(current_setting('request.headers', true), '')::json; v_ip text; v_ua text; v_site text; v_path text; v_uid uuid := auth.uid(); v_id bigint;
begin
  v_ip := left(coalesce(h ->> 'cf-connecting-ip', btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''), 60);
  v_ua := left(coalesce(h ->> 'user-agent', ''), 300);
  v_site := case when p_site in ('amvora', 'tartaros') then p_site else null end;
  if v_site is null or v_ip = '' then return; end if;
  v_path := left(regexp_replace(coalesce(p_path, ''), '[0-9a-fA-F-]{16,}', '…', 'g'), 80);   -- jamais un code de lien ni une référence longue
  select id into v_id from public.site_visits where ip = v_ip and ua = v_ua and site = v_site and last_at > now() - interval '30 minutes' order by last_at desc limit 1;
  if v_id is not null then
    update public.site_visits set last_at = now(), hits = hits + 1, path = v_path, user_id = coalesce(v_uid, user_id) where id = v_id;
  elsif (select count(*) from public.site_visits where first_at > now() - interval '1 hour') < 2000 then
    insert into public.site_visits (site, path, ip, ua, user_id) values (v_site, v_path, v_ip, v_ua, v_uid);
  end if;
end $f$;

create or replace function public.visit_list(p_limit integer default 200) returns jsonb language plpgsql stable security definer set search_path to '' as $f$
begin
  if not exists (select 1 from public.platform_owner o where o.user_id = auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.mfa_ok() then raise exception 'mfa_required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.last_at desc) from (
    select v.site, v.path, v.ip, v.ua, v.hits, v.first_at, v.last_at, u.email from public.site_visits v left join auth.users u on u.id = v.user_id
    order by v.last_at desc limit least(greatest(coalesce(p_limit, 200), 1), 500)) x), '[]'::jsonb);
end $f$;
revoke all on function public.visit_log(text, text), public.visit_list(integer) from public;
grant execute on function public.visit_log(text, text) to anon, authenticated;
grant execute on function public.visit_list(integer) to authenticated;
