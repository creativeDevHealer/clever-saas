-- Ensure Supabase Realtime is enabled for the Notification table.
--
-- Both dashboard sidebars subscribe to Postgres `postgres_changes`
-- (INSERT) on "Notification" to light up the bell live. If the table is
-- not part of the `supabase_realtime` publication, those events never
-- fire and notifications only appear after a manual page reload.
--
-- This migration is idempotent and a no-op if the table is already
-- published (e.g. it was enabled via the Supabase dashboard). It guards
-- on the publication existing, since `supabase_realtime` is created by
-- Supabase and may be absent in a plain Postgres (non-Supabase) target.
--
-- REPLICA IDENTITY FULL ensures the change payload carries every column
-- (including userId) so the client-side `userId=eq.<id>` filter matches.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'Notification'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public."Notification"';
    END IF;

    EXECUTE 'ALTER TABLE public."Notification" REPLICA IDENTITY FULL';
  END IF;
END
$$;
