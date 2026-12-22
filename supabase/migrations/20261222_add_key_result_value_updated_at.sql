-- Track changes to the actual Key Result value separately from general edits.
-- Description, comments, confidence, and status changes do not refresh this timestamp.
--
-- Existing rows intentionally remain NULL: updated_at cannot reliably tell us
-- whether a historical edit changed the actual performance value.

ALTER TABLE public.key_result_progress
  ADD COLUMN IF NOT EXISTS value_updated_at timestamptz;

CREATE OR REPLACE FUNCTION public.set_key_result_progress_value_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  normalized_value text;
BEGIN
  normalized_value := btrim(COALESCE(NEW.current_value::text, ''));

  -- Treat empty strings, JSON null, and empty JSON strings as no actual value.
  IF normalized_value IN ('', 'null', '""') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.value_updated_at := NULL;
    ELSE
      -- Clearing a value is not a new performance update. Preserve the last
      -- meaningful value-update timestamp for historical context.
      NEW.value_updated_at := OLD.value_updated_at;
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.value_updated_at := COALESCE(NEW.value_updated_at, now());
  ELSIF NEW.current_value IS DISTINCT FROM OLD.current_value THEN
    NEW.value_updated_at := now();
  ELSE
    NEW.value_updated_at := OLD.value_updated_at;
  END IF;

  RETURN NEW;
END;
$$;

-- Create the trigger only when it does not already exist. This avoids
-- dropping or replacing an existing trigger.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_key_result_progress_value_updated_at'
      AND tgrelid = 'public.key_result_progress'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_key_result_progress_value_updated_at
    BEFORE INSERT OR UPDATE OF current_value
    ON public.key_result_progress
    FOR EACH ROW
    EXECUTE FUNCTION public.set_key_result_progress_value_updated_at();
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_key_result_progress_value_updated_at
  ON public.key_result_progress (value_updated_at)
  WHERE value_updated_at IS NOT NULL;
