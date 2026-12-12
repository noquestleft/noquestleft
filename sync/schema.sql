BEGIN;
GRANT CONNECT ON DATABASE noquestleft TO nqlsync;
SET ROLE nql_owner;
CREATE SCHEMA IF NOT EXISTS player;
CREATE TABLE IF NOT EXISTS player.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL,
  digest text NOT NULL
);
CREATE TABLE IF NOT EXISTS player.sessions (
  token bytea PRIMARY KEY,
  owner uuid NOT NULL REFERENCES player.accounts ON DELETE CASCADE,
  expires timestamptz NOT NULL DEFAULT now() + interval '30 days'
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON player.sessions(expires);
CREATE TABLE IF NOT EXISTS player.saves (
  owner uuid NOT NULL REFERENCES player.accounts ON DELETE CASCADE,
  game text NOT NULL,
  revision bigint NOT NULL CHECK(revision > 0),
  payload jsonb NOT NULL,
  PRIMARY KEY (owner, game)
);
CREATE TABLE IF NOT EXISTS player.limits (
  bucket bytea PRIMARY KEY,
  count integer NOT NULL,
  expires timestamptz NOT NULL
);
GRANT USAGE ON SCHEMA player TO nqlsync;
GRANT SELECT,INSERT,DELETE ON player.accounts,player.sessions TO nqlsync;
GRANT SELECT,INSERT,UPDATE ON player.saves TO nqlsync;
GRANT SELECT,INSERT,UPDATE,DELETE ON player.limits TO nqlsync;
COMMIT;
