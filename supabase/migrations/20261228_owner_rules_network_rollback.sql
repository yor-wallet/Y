-- Retour arrière de 20261228_owner_rules_network.sql : remet les cinq fonctions d'avant (sauvegardées dans function_backups) et arrête le scellement.
-- Les tables (platform_owner, exit_rules, amvora_blocks, amvora_entries) restent : aucune donnée n'est supprimée.
select cron.unschedule('amvora-seal');
do $$ declare r record; begin
  for r in select definition from public.function_backups where tag = '20261228_owner_rules' loop execute r.definition; end loop;
end $$;
revoke all on function public.vault_rules(), public.owner_rules_get(), public.owner_rules_set(jsonb, uuid), public.amvora_chain(), public.amvora_proof(uuid), public.amvora_verify() from authenticated;
