-- Éteint la règle « smartphone seulement » côté serveur (effet en quelques secondes). Les pages gardent la leur.
alter role authenticator reset pgrst.db_pre_request;
notify pgrst, 'reload config';
