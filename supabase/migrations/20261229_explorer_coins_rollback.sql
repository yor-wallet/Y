-- Retour arrière de 20261229_explorer_coins.sql : remet les fonctions d'avant (copies « 20.1.1.88-before »). Aucune donnée touchée.
do $$
declare r record;
begin
  for r in select distinct on (name) definition from public.function_backups where tag = '20.1.1.88-before' order by name, id desc loop execute r.definition; end loop;
end $$;
