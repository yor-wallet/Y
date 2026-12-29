-- Retour arrière : la version d'avant, gardée dans function_backups.
do $$ begin execute (select definition from public.function_backups where tag = 'explorer-proof-any-kind' and name = 'explorer_tx' order by saved_at desc limit 1); end $$;
