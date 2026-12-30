-- retour arrière de 20261231_sentinels.sql : les fonctions d'avant, telles quelles, et le passage toutes les 5 minutes.
-- Les tables « sentinels » et « security_devices » et les colonnes ajoutées à « security_events » restent (elles portent des données et ne gênent rien) ;
-- plus rien ne les lit ni ne les remplit. La console doit revenir à la version 20.1.1.94 (l'onglet Sentinelle lit alors admin_security_overview).
select cron.alter_job((select jobid from cron.job where jobname = 'sentinel-sweep'), schedule => '*/5 * * * *');

CREATE OR REPLACE FUNCTION public.sentinel_sweep()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record; n int := 0;
begin
  for r in
    select u.id, u.email, p.status
    from auth.users u join public.profiles p on p.id = u.id
    where not public.email_domain_allowed(u.email) and p.status <> 'SUSPENDED' and coalesce(p.role, '') <> 'admin'
  loop
    update public.profiles set status = 'SUSPENDED' where id = r.id;
    update auth.users set banned_until = 'infinity' where id = r.id;
    insert into public.user_status_log (user_id, old_status, new_status, reason, admin_id)
      values (r.id, r.status, 'SUSPENDED', 'Sentinelle : adresse e-mail ni Gmail ni iCloud', null);
    insert into public.security_events (kind, email, user_id) values ('SENTINEL_BLOCK', lower(r.email), r.id);
    n := n + 1;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_security_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'last24h', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.security_events where created_at > now() - interval '24 hours' group by kind) s),
    'total', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.security_events group by kind) s),
    'blockedAccounts', (select count(*) from public.profiles where status = 'SUSPENDED'),
    'quarantine', (select coalesce(jsonb_agg(jsonb_build_object('ip', ip, 'reason', reason, 'until', until, 'hits', hits) order by until desc), '[]'::jsonb) from public.security_blocklist where until > now()),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'email', email, 'ip', ip, 'yorId', (select p.yor_id from public.profiles p where p.id = e.user_id), 'at', created_at) order by created_at desc), '[]'::jsonb)
               from (select * from public.security_events where kind <> 'SIGNUP_OK' order by created_at desc limit 40) e),
    'lastSweep', (select max(created_at) from public.security_events where kind in ('SENTINEL_SWEEP', 'SENTINEL_BLOCK'))
  );
end $function$;

CREATE OR REPLACE FUNCTION public._push_on_notification()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.notice_dispatch_cfg;
begin
  if new.type not in ('TRANSFER_SENT','TRANSFER_RECEIVED','DEPOSIT','REWARD','NEW_USER','CHAT_MESSAGE','CREDIT_DECISION','CREDIT_REQUEST','CREDIT_DUE','ANNOUNCEMENT','TRANSFER_CONFIRMED','TOPUP_CONFIRMED') then return new; end if;
  if not exists (select 1 from public.push_subscriptions where user_id = new.user_id) then return new; end if;
  select * into c from public.notice_dispatch_cfg where id;
  if c.token is null or c.push_fn_url is null then return new; end if;
  perform net.http_post(url := c.push_fn_url, body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || c.anon_key,'apikey',c.anon_key,'x-notice-token',c.token), timeout_milliseconds := 20000);
  return new;
exception when others then
  raise warning '_push_on_notification failed: %', sqlerrm;
  return new;
end $function$;

alter function public._bn_clean_name(text) reset search_path;
alter function public._bn_json(public.beneficiary_directory) reset search_path;
alter function public.bm_agent_log_append_only() reset search_path;
grant execute on function public.visit_list(integer) to anon;

drop function if exists public.admin_sentinel(integer), public.admin_sentinel_seen(bigint), public.admin_charts(integer), public.login_failed(text, text, text),
  public._sentinel_signup(), public._sentinel_login(), public._sentinel_code(), public._sentinel_withdraw(), public._sentinel_money(), public._sentinel_ledger(), public._sentinel_admin(), public._sentinel_visit(), public._sentinel_system(),
  public._sentinel_alert(text, integer, text, uuid, text, text, jsonb, timestamptz), public._sentinel_usd(text, numeric), public._sentinel_of(text), public._sentinel_from(text), public._ip_net(text), public._ua_device(text);
