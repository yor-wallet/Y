-- Retour arrière de 20261212_service_requests.sql : les cinq fonctions ne sont plus appelables (les ordres de la personne ne passent plus).
-- La table public.service_requests et ses lignes sont CONSERVÉES (aucune donnée supprimée). Les montants encore « réservés » par des demandes
-- en cours se libèrent avec : update public.service_requests set status = 'CANCELLED' … après avoir remis available_balance / reserved_balance
-- (à faire à la main, demande par demande, après vérification).
revoke execute on function public.service_request_create(text, text, numeric, text, text, text, text), public.service_request_cancel(uuid), public.service_request_list(integer),
  public.admin_service_list(text, integer), public.admin_service_decide(uuid, boolean, text, text) from authenticated;
