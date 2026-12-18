-- Second lock on the data.
-- Supabase can offer every table in "public" to web browsers through its Data API. This website never uses that:
-- only its own server talks to the database. So the API's visitors get no rights at all, and Row Level Security is
-- switched on for every table without a single rule, which means "nobody". The website's own connection owns the
-- tables and is not affected.
-- NOTE: a migration that adds a table must also say: ALTER TABLE "NewTable" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

DO $$
DECLARE visitor text;
BEGIN
  FOREACH visitor IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = visitor) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', visitor);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', visitor);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', visitor);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', visitor);
    END IF;
  END LOOP;
END $$;
