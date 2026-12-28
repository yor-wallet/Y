-- Retour arrière de 20261228_amvora_internal_network.sql : l'envoi interne redevient celui de 20.1.1.68 (un seul portefeuille, réseau de dépôt écrit). Aucune donnée supprimée.
do $$ declare d text; begin
  select definition into d from public.function_backups where tag = '20261228_amvora_internal' and name = '_transfer_crypto_impl' order by 1 limit 1;
  if d is null then raise exception 'sauvegarde introuvable'; end if; execute d;
end $$;
revoke all on function public._transfer_crypto_impl(text, text, text, numeric, text, text) from public, anon, authenticated;
drop function if exists public.amvora_list(bigint, int);
drop function if exists public.amvora_block(bigint);
