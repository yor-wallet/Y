-- Demande du propriétaire (29/12/2026) : tout NOUVEAU compte ne peut rien envoyer, retirer, échanger ni demander tant que son identité
-- n'est pas vérifiée (recto, verso, vidéo du visage) ; la vérification s'ouvre tout de suite et la réponse arrive au plus tôt 24 h après.
-- Les comptes créés avant kyc_gate_since gardent leur comportement. Retour arrière : 20261230_kyc_gate_rollback.sql.
insert into public.function_backups (tag, name, definition) values
  ('kyc-gate-before', 'admin_kyc_decide', pg_get_functiondef('public.admin_kyc_decide(uuid,boolean,text)'::regprocedure)),
  ('kyc-gate-before', 'kyc_status', pg_get_functiondef('public.kyc_status()'::regprocedure));
insert into public.app_settings (key, value) values ('kyc_gate_since', to_jsonb(now()::text)) on conflict (key) do nothing;
update public.app_settings set value = '0'::jsonb where key = 'crypto_hold_open_hours';   -- avant : 48

create or replace function public._kyc_new_account(p_user uuid) returns boolean language sql stable security definer set search_path to '' as $f$
  select exists (select 1 from public.profiles p where p.id = p_user and coalesce(p.role, 'user') <> 'admin'
    and p.created_at >= coalesce((select (s.value #>> '{}')::timestamptz from public.app_settings s where s.key = 'kyc_gate_since'), 'infinity'::timestamptz));
$f$;

create or replace function public._guard_kyc() returns trigger language plpgsql security definer set search_path to '' as $f$
declare v_uid uuid := auth.uid(); v_owner uuid;
begin
  if v_uid is null then return new; end if;
  v_owner := case when tg_table_name = 'transactions' then (to_jsonb(new) ->> 'sender_id')::uuid else (to_jsonb(new) ->> 'user_id')::uuid end;
  if v_owner is distinct from v_uid then return new; end if;
  if public._kyc_new_account(v_uid) and not public._kyc_ok(v_uid) then raise exception 'kyc_required' using errcode = '42501'; end if;
  return new;
end $f$;
revoke all on function public._kyc_new_account(uuid), public._guard_kyc() from public, anon, authenticated;

do $$
declare t text; d text; a text;
begin
  foreach t in array array['transactions', 'withdrawal_requests', 'crypto_withdrawals', 'service_requests'] loop
    execute format('create or replace trigger trg_kyc_gate before insert on public.%I for each row execute function public._guard_kyc()', t);
  end loop;
  d := pg_get_functiondef('public.admin_kyc_decide(uuid,boolean,text)'::regprocedure);
  a := 'exists (select 1 from public.crypto_withdraw_holds h where h.user_id = k.user_id)';
  if strpos(d, a) = 0 then raise exception 'admin_kyc_decide a changé'; end if;
  execute replace(d, a, '(' || a || ' or public._kyc_new_account(k.user_id))');
  d := pg_get_functiondef('public.kyc_status()'::regprocedure);
  a := 'when h.user_id is not null and s.id is not null';
  if strpos(d, a) = 0 or strpos(d, '''status'', v_prof,') = 0 then raise exception 'kyc_status a changé'; end if;
  d := replace(d, a, 'when (h.user_id is not null or public._kyc_new_account(v_uid)) and s.id is not null');
  execute replace(d, '''status'', v_prof,', '''status'', v_prof, ''required'', public._kyc_new_account(v_uid) and v_prof <> ''VERIFIED'',');
end $$;

update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','video/mp4','video/webm'], file_size_limit = 20971520 where id = 'kyc-docs';
