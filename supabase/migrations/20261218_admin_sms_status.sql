-- 20.1.1.43 — état RÉEL des SMS d'une opération de l'administrateur (facture, transfert par numéro, transfert de crédit), pour l'écran de succès.
-- Lit public.sms_log (sans policy) : rien n'est inventé, l'écran montre ce que le fournisseur a répondu (processing / accepted / delivered / failed)
-- et le texte envoyé quand il est enregistré (provider_response.text ; credit-topup ne l'enregistre pas encore : l'écran n'affiche alors que le destinataire et l'état).
-- Nouvelle fonction seulement : aucune table modifiée, aucune fonction remplacée.
create or replace function public.admin_sms_status(p_tx uuid)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'role', case when s.event_id like 'transfer-admin:%' or s.event_id like 'topup:%' then 'admin' else 'line' end,
      'template', s.template, 'to', s.to_masked, 'status', s.status,
      'text', s.provider_response->>'text',
      'at', s.created_at, 'done_at', s.provider_response->'dlr'->>'doneAt')
      order by (s.event_id like 'transfer-admin:%' or s.event_id like 'topup:%') desc, s.created_at)
    from public.sms_log s
    where s.event_id in ('transfer:' || p_tx, 'transfer-admin:' || p_tx, 'topup:' || p_tx, 'topup-to:' || p_tx)), '[]'::jsonb);
end $function$;
revoke all on function public.admin_sms_status(uuid) from public, anon;
grant execute on function public.admin_sms_status(uuid) to authenticated;
