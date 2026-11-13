-- À jouer une seule fois sur le VPS :
--   sudo -u postgres psql -v ON_ERROR_STOP=1 -f deploy/postgres.sql
--
-- Deux rôles :
--   seconde_proprio possède les tables ; seules les migrations l'utilisent (sans connexion directe) ;
--   seconde est le site : il lit et écrit les données, mais ne peut ni supprimer ni modifier une table.
-- Le site se connecte par le socket Unix avec l'utilisateur système « seconde » (méthode peer) :
-- aucun mot de passe n'existe, donc aucun ne peut fuiter.

CREATE ROLE seconde_proprio NOLOGIN;
CREATE ROLE seconde LOGIN;
CREATE DATABASE seconde_classe OWNER seconde_proprio ENCODING 'UTF8' TEMPLATE template0;

\connect seconde_classe

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO seconde_proprio;
GRANT USAGE ON SCHEMA public TO seconde;
ALTER DEFAULT PRIVILEGES FOR ROLE seconde_proprio IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO seconde;
ALTER DEFAULT PRIVILEGES FOR ROLE seconde_proprio IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO seconde;

-- Garde-fous : une requête ou une transaction oubliée ne bloque pas la base.
ALTER ROLE seconde SET statement_timeout = '5s';
ALTER ROLE seconde SET idle_in_transaction_session_timeout = '10s';
