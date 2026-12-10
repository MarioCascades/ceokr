BEGIN;

-- Provision the shared Agenda only for Autograph Orthodontics.
-- This uses the existing Custom Tables definition model and does not
-- alter the database schema, permissions, RLS, or any other tenant.

INSERT INTO public.custom_table_definitions (
    organization_id,
    table_key,
    name,
    description,
    runtime_tab_key,
    persistence_mode,
    is_enabled
)
SELECT
    o.id,
    'agenda',
    'Agenda',
    'Autograph Orthodontics shared operational agenda. Includes Wins, Announcements, Rocks, Where I Need Help, and Items Carried Over From Last Week.',
    'agenda',
    'current_state',
    TRUE
FROM public.organization AS o
WHERE o.id = '717ac467-67e6-40e6-b6e8-16da9c3270c6'
  AND LOWER(TRIM(o.company_name)) = 'autograph orthodontics'

ON CONFLICT (organization_id, table_key)
DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    runtime_tab_key = EXCLUDED.runtime_tab_key,
    persistence_mode = EXCLUDED.persistence_mode,
    is_enabled = TRUE,
    updated_at = NOW();

COMMIT;
