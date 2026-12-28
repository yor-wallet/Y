-- Retour arrière : remet les deux fonctions sauvegardées ; les colonnes (données) restent.
do $$ declare r record; begin
  for r in select distinct on (name) definition from public.function_backups where tag = '20261228_cold_wallet_checks' order by name, id loop execute r.definition; end loop;
end $$;
revoke all on function public.ext_wallet_challenge(uuid), public.ext_wallet_proven(uuid,uuid,text) from authenticated, service_role;
