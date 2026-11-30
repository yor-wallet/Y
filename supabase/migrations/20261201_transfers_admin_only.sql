-- DYT 19.3.3 — les transferts d'argent vers une banque ou un numéro sont réservés à l'administrateur (décidé par le SERVEUR)
--
-- Contexte : les écrans de transfert sont retirés de l'application depuis 17.3.0, mais bank_send, fiat_send_external, intl_send et transfer_fiat restaient exécutables
-- par TOUT compte connecté (appel direct de l'API, sans l'écran) : ils débitaient le compte et créaient un transfert « en cours » que personne ne paierait jamais.
-- Décision du propriétaire (30/11/2026) : « seul l'administrateur a accès à ces fonctionnalités » (transfert de crédit, transfert d'argent par banque ou par numéro).
-- Le transfert de crédit l'était déjà (admin_topup_send contrôle is_admin() ; credit_topup_request est fermé aux utilisateurs) : rien à changer de ce côté.
--
-- Ajout seulement : une garde is_admin() d'une ligne dans chacune des 4 fonctions publiques. Aucune donnée lue ni modifiée, aucun DROP, les droits (GRANT) ne bougent pas.
-- Ordre dans chaque fonction : rejeu d'une clé d'idempotence (un transfert déjà fait renvoie son résultat d'origine)
--   -> GARDE ADMINISTRATEUR (nouveau) -> interrupteur DY -> code PIN -> exécution.
--   La garde passe donc AVANT le code PIN (un non-administrateur n'en consomme aucun), AVANT toute écriture et AVANT tout débit.
-- is_admin() = profil actif de rôle « admin » + double authentification satisfaite (mfa_ok()).
--
-- Retour arrière : 20261201_transfers_admin_only_rollback.sql (rétablit les 4 fonctions depuis public.function_backups, tag « 19.3.3-before »).

-- 1. sauvegarde des 4 fonctions telles qu'elles sont en service (une seule fois : si la migration est rejouée, la sauvegarde d'origine n'est pas écrasée)
insert into public.function_backups (tag, name, definition)
select '19.3.3-before', p.proname, pg_get_functiondef(p.oid)
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('bank_send', 'fiat_send_external', 'intl_send', 'transfer_fiat')
  and not exists (select 1 from public.function_backups b where b.tag = '19.3.3-before');

-- 2. la garde
create or replace function public.bank_send(p_flow text, p_country text, p_bank_name text, p_account text, p_routing text, p_amount numeric, p_idempotency_key text, p_pin_grant uuid default null::uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare c jsonb;
begin
  c := public._idem_replay(p_idempotency_key); if c is not null then return c; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;       -- 19.3.3 : réservé à l'administrateur
  if public._dy_enabled() then return public._dy_block('bank_send', p_amount); end if;
  perform public._pin_gate(public._usd_of(round(p_amount, 3), 'OMR'), p_pin_grant);
  return public._bank_send_impl(p_flow, p_country, p_bank_name, p_account, p_routing, p_amount, p_idempotency_key);
end $function$;

create or replace function public.fiat_send_external(p_amount numeric, p_dest_currency text, p_provider text, p_beneficiary jsonb, p_idempotency_key text, p_pin_grant uuid default null::uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare c jsonb;
begin
  c := public._idem_replay(p_idempotency_key); if c is not null then return c; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;       -- 19.3.3 : réservé à l'administrateur
  if public._dy_enabled() then return public._dy_block('fiat_send_external', p_amount); end if;
  perform public._pin_gate(public._usd_of(round(p_amount, 3), 'OMR'), p_pin_grant);
  return public._fiat_send_external_impl(p_amount, p_dest_currency, p_provider, p_beneficiary, p_idempotency_key);
end $function$;

create or replace function public.intl_send(p_country text, p_method text, p_provider text, p_amount numeric, p_beneficiary jsonb, p_idempotency_key text, p_pin_grant uuid default null::uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare c jsonb;
begin
  c := public._idem_replay(p_idempotency_key); if c is not null then return c; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;       -- 19.3.3 : réservé à l'administrateur
  if public._dy_enabled() then return public._dy_block('intl_send', p_amount); end if;
  perform public._pin_gate(public._usd_of(round(p_amount, 3), 'OMR'), p_pin_grant);
  return public._intl_send_impl(p_country, p_method, p_provider, p_amount, p_beneficiary, p_idempotency_key);
end $function$;

create or replace function public.transfer_fiat(p_to_yor_id text, p_amount numeric, p_currency text default 'OMR'::text, p_note text default null::text, p_idempotency_key text default null::text, p_pin_grant uuid default null::uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare c jsonb;
begin
  c := public._idem_replay(p_idempotency_key); if c is not null then return c; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;       -- 19.3.3 : réservé à l'administrateur
  if public._dy_enabled() then return public._dy_block('transfer_fiat', p_amount); end if;
  perform public._pin_gate(public._usd_of(p_amount, p_currency), p_pin_grant);
  return public._transfer_fiat_impl(p_to_yor_id, p_amount, p_currency, p_note, p_idempotency_key);
end $function$;
