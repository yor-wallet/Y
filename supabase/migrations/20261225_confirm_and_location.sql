/* 20.1.1.70 — le propriétaire confirme lui-même un compte, et voit la dernière position que la personne a ACCEPTÉ de partager. */
create table if not exists public.user_locations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  accuracy real,
  updated_at timestamptz not null default now()
);
alter table public.user_locations enable row level security;   /* aucune politique : lecture et écriture par les fonctions ci-dessous */
revoke all on public.user_locations from anon, authenticated;

create or replace function public.my_location_set(p_lat double precision, p_lng double precision, p_accuracy real default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_lat is null or p_lng is null or not (p_lat between -90 and 90) or not (p_lng between -180 and 180) then
    raise exception 'invalid_position' using errcode = '22023'; end if;
  insert into public.user_locations (user_id, lat, lng, accuracy)
    values ((select auth.uid()), p_lat, p_lng, p_accuracy)
  on conflict (user_id) do update set lat = excluded.lat, lng = excluded.lng, accuracy = excluded.accuracy, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

/* la personne arrête le partage : la position n'est plus gardée */
create or replace function public.my_location_clear()
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  update public.user_locations set lat = null, lng = null, accuracy = null, updated_at = now() where user_id = (select auth.uid());
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_user_location(p_yor_id text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('lat', l.lat, 'lng', l.lng, 'accuracy', l.accuracy, 'updated_at', l.updated_at)
          from public.profiles p join public.user_locations l on l.user_id = p.id
          where p.yor_id = upper(btrim(p_yor_id)) and l.lat is not null);
end $$;

create or replace function public.admin_user_confirm(p_yor_id text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_uid uuid; v_done timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select id into v_uid from public.profiles where yor_id = upper(btrim(p_yor_id));
  if v_uid is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  select email_confirmed_at into v_done from auth.users where id = v_uid for update;
  if v_done is not null then return jsonb_build_object('ok', true, 'unchanged', true); end if;
  update auth.users set email_confirmed_at = now(),
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"email_verified": true}'::jsonb, updated_at = now()
   where id = v_uid;
  update auth.identities set identity_data = identity_data || '{"email_verified": true}'::jsonb, updated_at = now()
   where user_id = v_uid and provider = 'email';
  insert into public.audit_log (actor_id, action, target_id, details) values ((select auth.uid()), 'USER_CONFIRMED', v_uid, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.my_location_set(double precision, double precision, real), public.my_location_clear(),
  public.admin_user_location(text), public.admin_user_confirm(text) from public, anon;
grant execute on function public.my_location_set(double precision, double precision, real), public.my_location_clear(),
  public.admin_user_location(text), public.admin_user_confirm(text) to authenticated;
