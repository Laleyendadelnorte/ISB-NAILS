-- SEC-07. The application connects with a login role that is a member of isb_app: it can read and
-- write rows but owns nothing, so it cannot change the schema, and it can only append to the
-- audit log. Migrations keep running as the owner (see docs/DEPLOYMENT.md, "Roles de base de datos").
-- Every statement uses the current schema, so the migration also works in the isolated schemas the
-- test suite creates.

-- isb_app is cluster-wide and carries no login. When the migrator lacks CREATEROLE, an administrator
-- creates it beforehand and this block leaves it alone.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'isb_app') THEN
    CREATE ROLE isb_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
-- Created concurrently by another schema's migration (the test suite migrates schemas in parallel).
EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
END $$;

DO $$
DECLARE s text := current_schema();
BEGIN
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO isb_app', s);
  EXECUTE format('REVOKE CREATE ON SCHEMA %I FROM isb_app', s);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO isb_app', s);
  EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO isb_app', s);
  -- Tables created by later migrations (run by the same owner) get the same row privileges.
  EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO isb_app', s);
  EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO isb_app', s);
  -- Migration bookkeeping belongs to the migrator only.
  IF to_regclass(format('%I.schema_migrations', s)) IS NOT NULL THEN
    EXECUTE format('REVOKE ALL ON %I.schema_migrations FROM isb_app', s);
  END IF;
END $$;

-- The audit log is append-only for the application...
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM isb_app;

-- ...and for the owner too: rows cannot be changed or removed without first disabling this trigger,
-- which takes a deliberate ALTER TABLE by the owner or a superuser.
CREATE OR REPLACE FUNCTION audit_logs_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only (% rejected)', TG_OP USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER audit_logs_no_update_delete BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();
CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_append_only();
