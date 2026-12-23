-- Retour arrière : remet les deux fonctions sauvegardées et retire le verrou.
do $$ declare r record; begin
  for r in select definition from public.function_backups where tag = '20261223_sms_admin_only' loop execute r.definition; end loop;
end $$;
drop function if exists public._tx_by_admin(uuid);
