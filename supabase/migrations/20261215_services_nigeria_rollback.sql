-- Retour arrière de 20261215_services_nigeria.sql : refuse s'il existe déjà une demande des nouveaux services (aucune donnée n'est supprimée).
do $$ begin
  if exists (select 1 from public.service_requests where service not in ('OOREDOO','OMANTEL','AWASR','ORANGE_MONEY','WAVE','LIKECARD')) then
    raise exception 'des demandes des nouveaux services existent : retour arrière refusé';
  end if;
end $$;
alter table public.service_requests drop constraint service_requests_service_check;
alter table public.service_requests add constraint service_requests_service_check check (service in ('OOREDOO','OMANTEL','AWASR','ORANGE_MONEY','WAVE','LIKECARD'));
-- puis rejouer les définitions de _service_name et service_request_create de supabase/migrations/20261212_service_requests.sql (ou function_backups, tag '20.1.1.30-before').
