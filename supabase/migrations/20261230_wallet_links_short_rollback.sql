-- Retour arrière : les fonctions d'avant (les liens courts déjà créés ne s'ouvriraient plus ; aucune ligne n'est supprimée).
do $$ declare r record; begin for r in select definition from public.function_backups where tag = 'wallet-link-long-code' loop execute r.definition; end loop; end $$;
