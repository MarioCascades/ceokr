/*
============================================================
CascadEffects Performance Platform
Client Performance Atomic Client Creation
------------------------------------------------------------
Migration: 20261202

Purpose:
1. Add a reusable, atomic Client Performance workspace
   creation function.
2. Provision Potomac River Orthodontics using the existing
   Kirkland & Redmond snapshot-field configuration.
3. Initialize blank monthly records and visible year settings
   for 2025 and 2026.

Safety:
- CascadEffects organization and Client Performance definition
  are explicitly validated.
- The client, empty snapshot, monthly records, and year
  visibility rows are created in one database transaction.
- Duplicate client keys are rejected.
- No existing client or workspace data is modified.
- Function execution is restricted to service_role.
============================================================
*/

BEGIN;

/* ==========================================================
   1. Reusable Atomic Workspace Creation Function
========================================================== */

CREATE OR REPLACE FUNCTION
public.create_client_performance_client_atomic(
    p_organization_id uuid,
    p_custom_table_definition_id uuid,
    p_client_key text,
    p_display_name text,
    p_snapshot_fields jsonb,
    p_performance_years integer[]
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
    v_client_id uuid;
    v_position integer;
    v_year integer;
    v_year_count integer;
BEGIN
    /* ------------------------------------------------------
       A. Validate required input
    ------------------------------------------------------ */

    IF p_organization_id IS NULL
       OR p_custom_table_definition_id IS NULL
       OR p_client_key IS NULL
       OR p_display_name IS NULL
       OR p_snapshot_fields IS NULL
       OR p_performance_years IS NULL THEN
        RAISE EXCEPTION
            'Organization, definition, client key, display name, snapshot fields, and performance years are required.';
    END IF;

    IF p_organization_id <>
       'e571cd65-b7f8-4669-bb41-370806097792'::uuid THEN
        RAISE EXCEPTION
            'Client Performance client creation is restricted to CascadEffects.';
    END IF;

    IF pg_catalog.length(pg_catalog.btrim(p_client_key)) = 0
       OR pg_catalog.length(pg_catalog.btrim(p_display_name)) = 0 THEN
        RAISE EXCEPTION
            'Client key and display name cannot be blank.';
    END IF;

    IF pg_catalog.jsonb_typeof(p_snapshot_fields) <> 'array'
       OR pg_catalog.jsonb_array_length(p_snapshot_fields) = 0 THEN
        RAISE EXCEPTION
            'Snapshot fields must be a non-empty JSON array.';
    END IF;

    IF pg_catalog.cardinality(p_performance_years) = 0 THEN
        RAISE EXCEPTION
            'At least one initial performance year is required.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_catalog.unnest(p_performance_years) AS supplied_year(year_value)
        WHERE supplied_year.year_value IS NULL
           OR supplied_year.year_value < 1900
           OR supplied_year.year_value > 9999
    ) THEN
        RAISE EXCEPTION
            'Initial performance years must be between 1900 and 9999.';
    END IF;

    SELECT pg_catalog.count(*)
    INTO v_year_count
    FROM (
        SELECT DISTINCT supplied_year.year_value
        FROM pg_catalog.unnest(p_performance_years)
            AS supplied_year(year_value)
    ) AS distinct_years;

    IF v_year_count <> pg_catalog.cardinality(p_performance_years) THEN
        RAISE EXCEPTION
            'Initial performance years cannot contain duplicates.';
    END IF;

    /* ------------------------------------------------------
       B. Lock the organization row to serialize client
          creation and calculate a stable next position.
    ------------------------------------------------------ */

    PERFORM 1
    FROM public.organization AS organization_record
    WHERE organization_record.id = p_organization_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'CascadEffects organization was not found.';
    END IF;

    /* ------------------------------------------------------
       C. Validate the exact Client Performance definition.
    ------------------------------------------------------ */

    IF NOT EXISTS (
        SELECT 1
        FROM public.custom_table_definitions AS definition_record
        WHERE definition_record.id =
            p_custom_table_definition_id
          AND definition_record.organization_id =
            p_organization_id
          AND definition_record.table_key =
            'client-performance'
    ) THEN
        RAISE EXCEPTION
            'The CascadEffects Client Performance definition was not found.';
    END IF;

    /* ------------------------------------------------------
       D. Reject duplicate client keys.
    ------------------------------------------------------ */

    IF EXISTS (
        SELECT 1
        FROM public.client_performance_clients AS existing_client
        WHERE existing_client.organization_id =
            p_organization_id
          AND existing_client.client_key =
            pg_catalog.btrim(p_client_key)
    ) THEN
        RAISE EXCEPTION
            'A Client Performance workspace with this client key already exists.';
    END IF;

    SELECT COALESCE(MAX(client_record.position), 0) + 1
    INTO v_position
    FROM public.client_performance_clients AS client_record
    WHERE client_record.organization_id = p_organization_id
      AND client_record.custom_table_definition_id =
          p_custom_table_definition_id;

    /* ------------------------------------------------------
       E. Create client record.
    ------------------------------------------------------ */

    INSERT INTO public.client_performance_clients (
        organization_id,
        custom_table_definition_id,
        client_key,
        display_name,
        position,
        is_enabled,
        snapshot_fields
    )
    VALUES (
        p_organization_id,
        p_custom_table_definition_id,
        pg_catalog.btrim(p_client_key),
        pg_catalog.btrim(p_display_name),
        v_position,
        true,
        p_snapshot_fields
    )
    RETURNING id INTO v_client_id;

    /* ------------------------------------------------------
       F. Create the empty current snapshot.
    ------------------------------------------------------ */

    INSERT INTO public.client_performance_snapshots (
        client_id,
        organization_id,
        snapshot_data
    )
    VALUES (
        v_client_id,
        p_organization_id,
        '{}'::jsonb
    );

    /* ------------------------------------------------------
       G. Create twelve blank monthly records for every
          requested initial performance year.
    ------------------------------------------------------ */

    FOREACH v_year IN ARRAY p_performance_years
    LOOP
        INSERT INTO public.client_performance_monthly_metrics (
            client_id,
            organization_id,
            performance_year,
            performance_month,
            production,
            collection,
            starts,
            days_worked,
            avg_prod_per_day
        )
        SELECT
            v_client_id,
            p_organization_id,
            v_year,
            month_values.performance_month,
            NULL,
            NULL,
            NULL,
            NULL,
            NULL
        FROM pg_catalog.generate_series(1, 12)
            AS month_values(performance_month);

        /* New years are visible to all organization users. */

        INSERT INTO public.client_performance_year_visibility (
            client_id,
            organization_id,
            performance_year,
            is_hidden
        )
        VALUES (
            v_client_id,
            p_organization_id,
            v_year,
            false
        );
    END LOOP;

    RETURN v_client_id;
END;
$function$;


/* ==========================================================
   2. Restrict Function Execution
========================================================== */

REVOKE ALL PRIVILEGES ON FUNCTION
public.create_client_performance_client_atomic(
    uuid,
    uuid,
    text,
    text,
    jsonb,
    integer[]
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.create_client_performance_client_atomic(
    uuid,
    uuid,
    text,
    text,
    jsonb,
    integer[]
)
TO service_role;

COMMENT ON FUNCTION
public.create_client_performance_client_atomic(
    uuid,
    uuid,
    text,
    text,
    jsonb,
    integer[]
)
IS
'Atomically creates one CascadEffects Client Performance workspace, its empty snapshot, twelve blank monthly metric records per requested year, and visible year settings. Existing client workspaces and data are not modified.';


/* ==========================================================
   3. Provision Potomac River Orthodontics
========================================================== */

DO $provision$
DECLARE
    v_existing_client_id uuid;
    v_client_id uuid;
    v_snapshot_fields jsonb;
    v_month_count integer;
    v_visibility_count integer;
BEGIN
    SELECT client_record.id
    INTO v_existing_client_id
    FROM public.client_performance_clients AS client_record
    WHERE client_record.organization_id =
        'e571cd65-b7f8-4669-bb41-370806097792'::uuid
      AND client_record.client_key =
        'potomac-river-orthodontics';

    IF v_existing_client_id IS NOT NULL THEN
        RAISE EXCEPTION
            'Potomac River Orthodontics already exists. Migration stopped to avoid changing or duplicating its workspace.';
    END IF;

    /*
     * Match the six-field Kirkland & Redmond snapshot layout.
     * Field IDs are generated uniquely for this new client.
     */

    SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
            'id', pg_catalog.gen_random_uuid()::text,
            'columnKey', field_definition.column_key,
            'label', field_definition.label,
            'dataType', field_definition.data_type,
            'position', field_definition.position,
            'isRequired', false,
            'isVisible', true,
            'isEditable', true,
            'settings', '{}'::jsonb
        )
        ORDER BY field_definition.position
    )
    INTO v_snapshot_fields
    FROM (
        VALUES
            ('start', 'Start', 'date', 0),
            ('production', 'Production', 'number', 1),
            ('collection', 'Collection', 'number', 2),
            ('starts', 'Starts', 'number', 3),
            ('days-worked', 'Days Worked', 'number', 4),
            ('avg-prod-per-day', 'Avg Prod per day', 'number', 5)
    ) AS field_definition(
        column_key,
        label,
        data_type,
        position
    );

    v_client_id :=
        public.create_client_performance_client_atomic(
            'e571cd65-b7f8-4669-bb41-370806097792'::uuid,
            '3d49013b-7682-4d37-9cba-6229d3cf15ec'::uuid,
            'potomac-river-orthodontics',
            'Potomac River Orthodontics',
            v_snapshot_fields,
            ARRAY[2025, 2026]
        );

    /* ------------------------------------------------------
       D. Verify all expected workspace records were created.
    ------------------------------------------------------ */

    SELECT pg_catalog.count(*)
    INTO v_month_count
    FROM public.client_performance_monthly_metrics AS metric
    WHERE metric.client_id = v_client_id
      AND metric.organization_id =
          'e571cd65-b7f8-4669-bb41-370806097792'::uuid
      AND metric.performance_year IN (2025, 2026);

    SELECT pg_catalog.count(*)
    INTO v_visibility_count
    FROM public.client_performance_year_visibility AS visibility
    WHERE visibility.client_id = v_client_id
      AND visibility.organization_id =
          'e571cd65-b7f8-4669-bb41-370806097792'::uuid
      AND visibility.performance_year IN (2025, 2026)
      AND visibility.is_hidden = false;

    IF v_month_count <> 24 THEN
        RAISE EXCEPTION
            'Potomac provisioning expected 24 monthly records, found %.',
            v_month_count;
    END IF;

    IF v_visibility_count <> 2 THEN
        RAISE EXCEPTION
            'Potomac provisioning expected 2 visible year records, found %.',
            v_visibility_count;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.client_performance_snapshots AS snapshot_record
        WHERE snapshot_record.client_id = v_client_id
          AND snapshot_record.organization_id =
              'e571cd65-b7f8-4669-bb41-370806097792'::uuid
          AND snapshot_record.snapshot_data = '{}'::jsonb
    ) THEN
        RAISE EXCEPTION
            'Potomac empty snapshot verification failed.';
    END IF;
END;
$provision$;

COMMIT;
