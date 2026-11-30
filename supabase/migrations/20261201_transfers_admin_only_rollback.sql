-- DYT 19.3.3 — RETOUR ARRIÈRE de la garde « administrateur seulement » des transferts d'argent (ne supprime AUCUNE donnée)
-- Les 4 fonctions (bank_send, fiat_send_external, intl_send, transfer_fiat) sont rétablies telles qu'elles étaient, depuis la sauvegarde faite par la migration.
-- ATTENTION : revenir en arrière rouvre ces fonctions à tout compte connecté (appel direct de l'API). À ne faire que sur décision explicite du propriétaire.
do $$ declare r record; begin
  for r in select definition from public.function_backups where tag = '19.3.3-before' loop execute r.definition; end loop;
end $$;
