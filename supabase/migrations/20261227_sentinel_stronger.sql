-- « Les sentinelles là, augmenter leur force » (propriétaire, 22/12/2026). Seuils resserrés, rien d'autre :
-- rafale 3 → 2 comptes par heure et par adresse, plus 4 au maximum par 24 h ; refus d'e-mail 5 → 3 ;
-- quarantaine 24 h → 72 h ; balayage toutes les 5 minutes au lieu de 10. Les comptes existants ne sont pas touchés.
insert into public.function_backups (tag, name, definition)
  select '20.1.1.73-before', 'hook_signup_guard', pg_get_functiondef('public.hook_signup_guard'::regproc);
do $$
declare d text := pg_get_functiondef('public.hook_signup_guard'::regproc);
begin
  d := replace(d, 'if v_bad >= 5 then', 'if v_bad >= 3 then');
  d := replace(d, 'if v_ok >= 3 then', 'if v_ok >= 2 or (select count(*) from public.security_events e where e.ip = v_ip and e.kind = ''SIGNUP_OK'' and e.created_at > now() - interval ''24 hours'') >= 4 then');
  d := replace(d, 'now() + interval ''24 hours''', 'now() + interval ''72 hours''');
  execute d;
end $$;
select cron.schedule('sentinel-sweep', '*/5 * * * *', 'select public.sentinel_sweep()');
