-- 20.1.1.101 — un compte s'ouvre sur un smartphone seulement (propriétaire, 30/12/2026 : « interdiction aux autres machines de se connecter si ce n'est pas un smartphone »).
-- Les pages refusent déjà une autre machine (js/core/phone.js). Le serveur refuse à son tour : une demande faite au nom d'une personne connectée doit venir
--   * d'une page d'Amvora ouverte sur un téléphone (marque « amvora-phone », même quand le téléphone demande la version pour ordinateur),
--   * d'une page plus ancienne encore ouverte sur un téléphone (le navigateur le dit),
--   * de l'application Android, ou de nos propres fonctions qui agissent pour la personne.
-- Les visiteurs, les tâches et les fonctions du serveur ne sont pas concernés. Aucune table n'est lue ni écrite.
-- Cette migration pose la règle sans l'allumer : l'interrupteur est 20261231_phone_only_on.sql, à appliquer une fois les nouvelles pages en ligne.
create or replace function public._phone_only() returns void
language plpgsql stable set search_path to '' as $$
declare
  h jsonb;
  ua text;
begin
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'authenticated' then return; end if;
  h := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  ua := coalesce(h ->> 'user-agent', '');
  if coalesce(h ->> 'x-client-info', '') ~ '\mamvora-phone\M'
     or (ua ~* 'iphone|ipod|\mmobile\M' and ua !~* 'ipad|tablet')
     or ua ~ '^okhttp/'
     or ua ~ '^Deno/'
  then return; end if;
  raise sqlstate 'PT403' using message = 'phone_only', detail = 'Amvora accounts open on smartphones only.';
end $$;
revoke all on function public._phone_only() from public;
grant execute on function public._phone_only() to anon, authenticated, service_role;
comment on function public._phone_only() is 'Compte = smartphone seulement (20.1.1.101). Appelée avant chaque demande par pgrst.db_pre_request.';
