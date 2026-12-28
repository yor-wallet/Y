-- Retour arrière de 20261228_export_mfa.sql : les définitions d'avant (function_backups, tag 20261228_export_mfa).
do $$ declare r record; begin
  for r in select definition from public.function_backups where tag = '20261228_export_mfa' and name in ('amvora_export', 'amvora_verify') loop
    execute r.definition;
  end loop;
end $$;
