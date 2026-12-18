BEGIN;

-- Provision the shared Agenda only for the PRO Orthodontics tenant.
-- Follows the existing Autograph/K&R tenant-specific provisioning pattern.
-- This does not alter the database schema, permissions, RLS, or other tenants.
-- The Events section remains excluded by the PRO Runtime component configuration.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.organization AS o
        WHERE o.id = 'a8bbc3bb-0ae8-437f-baf9-7b0124c61645'
          AND LOWER(TRIM(o.company_name)) = 'pro orthodontics'
    ) THEN
        RAISE EXCEPTION
            'PRO Orthodontics organization was not found for the expected organization ID.';
    END IF;
END;
$$;

INSERT INTO public.custom_table_definitions (
    organization_id,
    table_key,
    name,
    description,
    runtime_tab_key,
    persistence_mode,
    is_enabled
)
VALUES (
    'a8bbc3bb-0ae8-437f-baf9-7b0124c61645',
    'agenda',
    'Agenda',
    'PRO Orthodontics shared operational agenda. Includes Wins, Announcements, Rocks, Where I Need Help, and Items Carried Over From Last Week. Events are not included in the PRO Runtime experience.',
    'agenda',
    'current_state',
    TRUE
)
ON CONFLICT (organization_id, table_key)
DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    runtime_tab_key = EXCLUDED.runtime_tab_key,
    persistence_mode = EXCLUDED.persistence_mode,
    is_enabled = TRUE,
    updated_at = NOW();

DO $$
DECLARE
    v_count integer;
BEGIN
    SELECT COUNT(*)
      INTO v_count
      FROM public.custom_table_definitions
     WHERE organization_id = 'a8bbc3bb-0ae8-437f-baf9-7b0124c61645'
       AND table_key = 'agenda'
       AND runtime_tab_key = 'agenda'
       AND persistence_mode = 'current_state'
       AND is_enabled = TRUE;

    IF v_count <> 1 THEN
        RAISE EXCEPTION
            'Expected exactly one enabled PRO Agenda definition; found %.',
            v_count;
    END IF;
END;
$$;

COMMIT;
