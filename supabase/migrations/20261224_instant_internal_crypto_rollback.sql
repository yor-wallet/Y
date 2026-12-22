-- Retour arrière de 20261224_instant_internal_crypto.sql : remet la fonction sauvegardée (le transfert interne attend de nouveau l'administrateur).
-- Aucune donnée n'est modifiée ; les transferts déjà exécutés restent confirmés.
do $$
declare d text;
begin
  select definition into d from public.function_backups where tag = '20.1.1.68-before' and name = '_transfer_crypto_impl' order by saved_at desc limit 1;
  if d is null then raise exception 'sauvegarde introuvable'; end if;
  execute d;
end $$;
