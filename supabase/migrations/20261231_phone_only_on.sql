-- 20.1.1.101 — allume la règle « smartphone seulement » côté serveur : elle est lue avant chaque demande faite à la base par l'API.
alter role authenticator set pgrst.db_pre_request = 'public._phone_only';
notify pgrst, 'reload config';
