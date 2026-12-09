-- Retour arrière du coffre crypto. Les fonctions sont retirées ; les tables ne le sont QUE si elles sont vides
-- (jamais de suppression de données : si des montants sont dans le coffre, ils restent en place, à rendre aux portefeuilles d'abord).
drop function if exists public.crypto_vault_move(text, text, numeric, text, text);
drop function if exists public.crypto_vault_list();
drop function if exists public.admin_crypto_vault_overview();
do $$ begin
  if not exists (select 1 from public.crypto_vault where amount > 0) and not exists (select 1 from public.crypto_vault_log) then
    drop table if exists public.crypto_vault_log; drop table if exists public.crypto_vault;
  else raise notice 'crypto_vault : des données existent, tables conservées (rendre les montants avant de supprimer)';
  end if;
end $$;
