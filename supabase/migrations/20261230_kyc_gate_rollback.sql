-- Retour arrière : plus de blocage des nouveaux comptes, fonctions d'avant. Aucune donnée supprimée.
drop trigger if exists trg_kyc_gate on public.transactions;
drop trigger if exists trg_kyc_gate on public.withdrawal_requests;
drop trigger if exists trg_kyc_gate on public.crypto_withdrawals;
drop trigger if exists trg_kyc_gate on public.service_requests;
do $$ declare r record; begin for r in select definition from public.function_backups where tag = 'kyc-gate-before' loop execute r.definition; end loop; end $$;
update public.app_settings set value = '48'::jsonb where key = 'crypto_hold_open_hours';
