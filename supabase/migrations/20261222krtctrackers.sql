BEGIN;

-- ============================================================
-- K&R TC Trackers
-- Natasha and Megan
-- ============================================================
-- This table is intentionally restricted to the live K&R
-- organization at the database level. Application authorization
-- is additionally enforced by the server-side tracker service.
-- Direct client access is disabled; repositories use service_role.
-- ============================================================

CREATE TABLE public.kr_tc_tracker_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id uuid NOT NULL
        DEFAULT '717ac467-67e6-40e6-b6e8-16da9c3270c6'::uuid,

    tracker_key text NOT NULL,

    reporting_year integer NOT NULL,
    reporting_quarter smallint NOT NULL,
    reporting_month smallint NOT NULL,

    visit_date date,
    patient_name text,
    doctor text,
    tx_investment numeric(12, 2),

    row_data jsonb NOT NULL DEFAULT '{}'::jsonb,

    position integer NOT NULL DEFAULT 0,

    source_import_key text,

    created_by uuid,
    updated_by uuid,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT kr_tc_tracker_records_organization_fkey
        FOREIGN KEY (organization_id)
        REFERENCES public.organization(id)
        ON DELETE RESTRICT,

    CONSTRAINT kr_tc_tracker_records_organization_check
        CHECK (
            organization_id =
            '717ac467-67e6-40e6-b6e8-16da9c3270c6'::uuid
        ),

    CONSTRAINT kr_tc_tracker_records_created_by_fkey
        FOREIGN KEY (created_by)
        REFERENCES public.users(id)
        ON DELETE RESTRICT,

    CONSTRAINT kr_tc_tracker_records_updated_by_fkey
        FOREIGN KEY (updated_by)
        REFERENCES public.users(id)
        ON DELETE RESTRICT,

    CONSTRAINT kr_tc_tracker_records_tracker_key_check
        CHECK (tracker_key IN ('natasha', 'megan')),

    CONSTRAINT kr_tc_tracker_records_year_check
        CHECK (reporting_year BETWEEN 2000 AND 2200),

    CONSTRAINT kr_tc_tracker_records_quarter_check
        CHECK (reporting_quarter BETWEEN 1 AND 4),

    CONSTRAINT kr_tc_tracker_records_month_check
        CHECK (reporting_month BETWEEN 1 AND 12),

    CONSTRAINT kr_tc_tracker_records_month_quarter_check
        CHECK (
            reporting_quarter =
            (((reporting_month - 1) / 3) + 1)
        ),

    CONSTRAINT kr_tc_tracker_records_row_data_object_check
        CHECK (jsonb_typeof(row_data) = 'object'),

    CONSTRAINT kr_tc_tracker_records_position_check
        CHECK (position >= 0),

    CONSTRAINT kr_tc_tracker_records_import_key_unique
        UNIQUE (organization_id, tracker_key, source_import_key)
);

-- Period and ordering access for each tracker.
CREATE INDEX kr_tc_tracker_records_period_idx
    ON public.kr_tc_tracker_records (
        organization_id,
        tracker_key,
        reporting_year DESC,
        reporting_quarter,
        reporting_month,
        position
    );

-- Patient lookup within a tracker.
CREATE INDEX kr_tc_tracker_records_patient_search_idx
    ON public.kr_tc_tracker_records (
        organization_id,
        tracker_key,
        lower(patient_name)
    );

-- Keep updated_at correct for every update, including updates
-- made outside the application repository.
CREATE OR REPLACE FUNCTION public.kr_tc_tracker_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.kr_tc_tracker_set_updated_at()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_kr_tc_tracker_records_updated_at
    BEFORE UPDATE ON public.kr_tc_tracker_records
    FOR EACH ROW
    EXECUTE FUNCTION public.kr_tc_tracker_set_updated_at();

-- Match the platform's protected Custom Tables access model:
-- no direct access for browser roles; server-side service_role
-- performs repository operations after service authorization.
ALTER TABLE public.kr_tc_tracker_records ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.kr_tc_tracker_records
    FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
    ON TABLE public.kr_tc_tracker_records TO service_role;

COMMENT ON TABLE public.kr_tc_tracker_records IS
    'K&R-only Natasha and Megan TC tracker records. Access is enforced by the server-side K&R tracker service.';

COMMENT ON COLUMN public.kr_tc_tracker_records.organization_id IS
    'Restricted by a database check constraint to the K&R organization.';

COMMENT ON COLUMN public.kr_tc_tracker_records.tracker_key IS
    'Preserves the original tracker owner: natasha or megan, regardless of which K&R member edits the record.';

COMMENT ON COLUMN public.kr_tc_tracker_records.row_data IS
    'Tracker-specific Excel-equivalent fields. Natasha and Megan retain their distinct column structures.';

COMMENT ON COLUMN public.kr_tc_tracker_records.created_by IS
    'Application user ID of the member who first created/imported the record.';

COMMENT ON COLUMN public.kr_tc_tracker_records.updated_by IS
    'Application user ID of the member who last updated the record.';

COMMIT;
