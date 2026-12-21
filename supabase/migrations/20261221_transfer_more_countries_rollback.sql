-- Amvora 20.1.1.59 — RETOUR ARRIÈRE : admin_transfer_send n'accepte de nouveau que les 14 pays d'avant (ne supprime AUCUNE donnée).
-- Les transferts déjà enregistrés vers les nouveaux pays restent tels quels.
do $$ declare r record; begin
  for r in select definition from public.function_backups where tag = '20.1.1.59-before' and name = 'admin_transfer_send' loop execute r.definition; end loop;
end $$;
