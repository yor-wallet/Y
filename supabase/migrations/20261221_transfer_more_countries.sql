-- Amvora 20.1.1.59 — transfert d'argent par l'administrateur : 14 pays de plus (kit de logos du propriétaire, 21/12/2026).
-- Nouveaux pays acceptés par admin_transfer_send : NG ZA DZ KE ZW TZ FR DE GB ES IT NL BE US (en plus des 14 d'avant). Rien d'autre ne change :
-- même garde administrateur, même débit, même confirmation immédiate. La fonction en service est relue puis réécrite avec la nouvelle liste (aucune copie
-- de son texte ici : elle ne peut pas diverger de ce qui tourne). Aucune donnée n'est touchée.
-- Retour arrière : 20261221_transfer_more_countries_rollback.sql (rétablit la fonction depuis public.function_backups, tag « 20.1.1.59-before »).

-- 1. sauvegarde de la fonction telle qu'elle est en service (une seule fois)
insert into public.function_backups (tag, name, definition)
select '20.1.1.59-before', p.proname, pg_get_functiondef(p.oid)
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname = 'admin_transfer_send'
  and not exists (select 1 from public.function_backups b where b.tag = '20.1.1.59-before');

-- 2. la liste des pays : remplacée dans le texte de la fonction en service
do $$
declare
  d text;
  old_list constant text := '''OM'',''AE'',''SA'',''QA'',''KW'',''BH'',''ML'',''CI'',''SN'',''MA'',''EG'',''IN'',''PK'',''BD''';
  new_list constant text := old_list || ',''NG'',''ZA'',''DZ'',''KE'',''ZW'',''TZ'',''FR'',''DE'',''GB'',''ES'',''IT'',''NL'',''BE'',''US''';
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'admin_transfer_send';
  if d is null then raise exception 'admin_transfer_send introuvable'; end if;
  if position(old_list in d) = 0 then
    if position(new_list in d) > 0 then return; end if;          -- déjà appliquée
    raise exception 'liste des pays non reconnue dans admin_transfer_send';
  end if;
  execute replace(d, old_list, new_list);
end $$;
