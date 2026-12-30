-- 20.1.1.106 — ajouter la référence de la banque APRÈS un transfert de l'administrateur (demande du propriétaire du 30/12/2026 : que les SMS repartent).
-- Depuis la 20.1.1.102, le SMS du destinataire ne part qu'avec la référence du paiement ; un transfert enregistré sans elle restait sans SMS, sans reçu PDF et sans vérification en ligne.
-- Ajout seulement : deux fonctions. Aucune table modifiée, aucune fonction remplacée, aucun montant touché. Retour arrière : 20261230_transfer_reference_rollback.sql
-- Une référence ne s'écrit qu'une fois : elle ne remplace jamais une référence valable déjà enregistrée. Un numéro d'Amvora (OMT + 8 chiffres) n'est pas une référence de banque.

-- le travail, sans l'identité de la personne (appelée par admin_transfer_reference ; jamais ouverte à l'API)
create or replace function public._transfer_reference_set(p_tx uuid, p_tid text, p_actor uuid) returns jsonb
 language plpgsql security definer set search_path to ''
as $function$
declare v_tid text := public._rl_bank_ref(p_tid); v_old text; v_sms boolean; t public.transactions%rowtype;
begin
  select * into t from public.transactions where id = p_tx for update;
  if not found or t.kind <> 'FIAT_EXTERNAL' or coalesce(t.meta ->> 'flow', '') <> 'ADMIN_DIRECT' or t.status <> 'CONFIRMED' or t.sender_id is distinct from p_actor then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_tid is null or v_tid ~* '^OMT[0-9]{8}$' or upper(v_tid) = upper(coalesce(t.reference, '')) then raise exception 'invalid_tid' using errcode = '22023'; end if;
  v_old := public._rl_bank_ref(t.meta ->> 'tid');
  if v_old is not null and v_old <> v_tid then raise exception 'reference_exists' using errcode = '22023'; end if;
  -- le SMS ne va qu'à un mobile d'Oman (même règle que normalizeOmPhone dans credit-topup)
  v_sms := coalesce(t.meta ->> 'channel', '') = 'NUMBER' and regexp_replace(coalesce(t.meta ->> 'phone', ''), '\D', '', 'g') ~ '^(00968|968)?[79][0-9]{7}$';
  if v_old is null then
    update public.transactions set meta = meta || jsonb_build_object('tid', v_tid, 'tidAt', clock_timestamp()) where id = p_tx;
    insert into public.audit_log (actor_id, action, target_id, details)
      values (p_actor, 'TRANSFER_REFERENCE', p_actor, jsonb_build_object('transaction', p_tx, 'reference', t.reference, 'tid', v_tid));
    if v_sms then perform public._dispatch_transfer_sms(p_tx); end if;          -- sms_log.event_id empêche tout doublon
  end if;
  return jsonb_build_object('ok', true, 'transaction_id', p_tx, 'reference', t.reference, 'tid', v_tid, 'sms', v_sms, 'already', v_old is not null);
end $function$;
revoke all on function public._transfer_reference_set(uuid, text, uuid) from public, anon, authenticated;

create or replace function public.admin_transfer_reference(p_tx uuid, p_tid text) returns jsonb
 language plpgsql security definer set search_path to ''
as $function$
declare v_admin uuid := (select auth.uid());
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return public._transfer_reference_set(p_tx, p_tid, v_admin);
end $function$;
revoke all on function public.admin_transfer_reference(uuid, text) from public, anon;
grant execute on function public.admin_transfer_reference(uuid, text) to authenticated;
