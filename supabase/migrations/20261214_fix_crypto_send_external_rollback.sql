-- Retour en arrière de 20261214_fix_crypto_send_external.sql : remet l'ancienne définition
-- de _crypto_send_external_impl EXACTEMENT comme sauvegardée dans public.function_backups
-- (tag '20261214-before-fix-fake-confirm', id 55) avant le correctif.
-- ATTENTION : l'ancienne version confirme un envoi externe sans jamais toucher la blockchain.
-- Ne revenir en arrière qu'en cas de régression bloquante, jamais pour « réactiver » ce comportement.
do $$
declare v_def text;
begin
  select definition into v_def from public.function_backups
    where tag = '20261214-before-fix-fake-confirm' and name = '_crypto_send_external_impl'
    order by saved_at desc limit 1;
  if v_def is null then raise exception 'backup_not_found'; end if;
  execute v_def;
end $$;
