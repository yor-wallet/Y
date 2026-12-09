-- 20.1.1.23 — Notification push (téléphone) quand l'administrateur fait un transfert d'argent (TRANSFER_CONFIRMED, admin_transfer_send)
-- ou un transfert de crédit (TOPUP_CONFIRMED, admin_topup_send). Ces deux types étaient écrits dans public.notifications mais filtrés
-- par le déclencheur : seule la liste des types change. La fonction Edge push-send (v46) connaît les deux types et leurs textes ar/en/fr.
-- Sauvegarde exacte de la fonction remplacée : public.function_backups (tag 20261213_push_admin_confirmations). Retour : *_rollback.sql.
do $$
declare d text := pg_get_functiondef('public._push_on_notification'::regproc);
begin
  if not exists (select 1 from public.function_backups where tag = '20261213_push_admin_confirmations') then
    insert into public.function_backups (tag, name, definition) values ('20261213_push_admin_confirmations', '_push_on_notification()', d);
  end if;
end $$;

create or replace function public._push_on_notification()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
