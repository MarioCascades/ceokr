/*
============================================================
Headwaters
RETAIN Shared Performance Identity Foundation
------------------------------------------------------------
Migration: 20261205_create_retain_shared_performance_identities.sql

Purpose:
- Create permanent, non-login performance identities.
- Provision RETAIN's four shared identities.
- Extend Member Objectives with organization-scoped ownership.
- Extend Performance Instances with shared identity ownership.
- Preserve existing employee and assignment execution paths.

Important:
- This migration is a database foundation only.
- It does not implement application authorization or Runtime UI.
- New identity table access is restricted to service_role.
- Application access must use a server-only service that first
  validates the signed-in user's active RETAIN membership.
- No existing table permissions, RLS policies, or other tenant
  configurations are changed.

RETAIN organization:
9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac

Run only after reviewing this migration against the current
production schema and taking a database backup.
============================================================
*/

BEGIN;

/* ==========================================================
   0. Validate required existing schema and RETAIN organization
========================================================== */

DO $preflight$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.organization AS org
        WHERE org.id =
            '9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac'::uuid
    ) THEN
        RAISE EXCEPTION
            'RETAIN organization was not found. Migration stopped.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint AS constraint_record
        WHERE constraint_record.conrelid =
            'public.organization_memberships'::regclass
          AND constraint_record.contype = 'u'
          AND pg_catalog.pg_get_constraintdef(
                constraint_record.oid
              ) = 'UNIQUE (id, organization_id)'
    ) AND NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_index AS index_record
        WHERE index_record.indrelid =
            'public.organization_memberships'::regclass
          AND index_record.indisunique
          AND pg_catalog.pg_get_indexdef(index_record.indexrelid)
              LIKE '%(id, organization_id)%'
    ) THEN
        RAISE EXCEPTION
            'Expected unique organization_memberships (id, organization_id) key was not found. Migration stopped.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.member_objectives AS objective
        LEFT JOIN public.organization_memberships AS membership
          ON membership.id = objective.organization_membership_id
        WHERE membership.id IS NULL
    ) THEN
        RAISE EXCEPTION
            'One or more existing Member Objectives have no matching organization membership. Migration stopped.';
    END IF;
END;
$preflight$;


/* ==========================================================
   1. Permanent performance identity records
========================================================== */

CREATE TABLE public.performance_identities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id uuid NOT NULL,

    identity_key text NOT NULL,

    display_name text NOT NULL,

    is_active boolean NOT NULL DEFAULT true,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT performance_identities_organization_fkey
        FOREIGN KEY (organization_id)
        REFERENCES public.organization(id)
        ON DELETE RESTRICT,

    CONSTRAINT performance_identities_key_nonblank_check
        CHECK (pg_catalog.length(pg_catalog.btrim(identity_key)) > 0),

    CONSTRAINT performance_identities_name_nonblank_check
        CHECK (pg_catalog.length(pg_catalog.btrim(display_name)) > 0),

    CONSTRAINT performance_identities_organization_key_unique
        UNIQUE (organization_id, identity_key),

    CONSTRAINT performance_identities_id_organization_unique
        UNIQUE (id, organization_id)
);

COMMENT ON TABLE public.performance_identities IS
'Permanent non-login performance identities owned by an organization. Identity records are deactivated rather than deleted.';

COMMENT ON COLUMN public.performance_identities.identity_key IS
'Stable machine key for the identity. Once provisioned, it cannot be changed.';

COMMENT ON COLUMN public.performance_identities.is_active IS
'Controls whether the identity is available for current use. Deactivation preserves all associated objectives and Runtime history.';


/* ==========================================================
   2. Prevent identity deletion or reassignment
========================================================== */

CREATE OR REPLACE FUNCTION public.protect_performance_identity_record()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION
            'Performance identity records cannot be deleted. Deactivate the identity instead.';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
       OR NEW.identity_key IS DISTINCT FROM OLD.identity_key THEN
        RAISE EXCEPTION
            'Performance identity ID, organization, and identity key are permanent.';
    END IF;

    RETURN NEW;
END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.protect_performance_identity_record()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_protect_performance_identity_record
BEFORE UPDATE OR DELETE
ON public.performance_identities
FOR EACH ROW
EXECUTE FUNCTION public.protect_performance_identity_record();


/* ==========================================================
   3. Restrict direct API access to performance identities
========================================================== */

REVOKE ALL PRIVILEGES
ON TABLE public.performance_identities
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE
ON TABLE public.performance_identities
TO service_role;

/*
The application must not expose supabaseAdmin to browser code.

Before using the service-role client, each server action/service
must validate the authenticated actor using the normal
cookie-bound server client and confirm:
- active RETAIN organization membership;
- permission to manage shared performance identities;
- requested identity belongs to RETAIN.

Do not grant DELETE or TRUNCATE to the application service role.
*/


/* ==========================================================
   4. Provision the four permanent RETAIN identities
========================================================== */

INSERT INTO public.performance_identities (
    organization_id,
    identity_key,
    display_name,
    is_active
)
VALUES
    (
        '9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac'::uuid,
        'sales',
        'Sales',
        true
    ),
    (
        '9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac'::uuid,
        'client_success',
        'Client Success',
        true
    ),
    (
        '9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac'::uuid,
        'patient_success',
        'Patient Success',
        true
    ),
    (
        '9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac'::uuid,
        'social_media',
        'Social Media',
        true
    );


/* ==========================================================
   5. Add organization ownership to Member Objectives
------------------------------------------------------------
Backfill from the existing authoritative membership relationship.
Existing membership ownership remains populated.
========================================================== */

ALTER TABLE public.member_objectives
    ADD COLUMN organization_id uuid;

UPDATE public.member_objectives AS objective
SET organization_id = membership.organization_id
FROM public.organization_memberships AS membership
WHERE membership.id = objective.organization_membership_id
  AND objective.organization_id IS NULL;

DO $objective_backfill_check$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.member_objectives
        WHERE organization_id IS NULL
    ) THEN
        RAISE EXCEPTION
            'Member Objective organization backfill is incomplete. Migration stopped.';
    END IF;
END;
$objective_backfill_check$;

ALTER TABLE public.member_objectives
    ALTER COLUMN organization_id SET NOT NULL;

/* Shared identity objectives have no employee membership owner. */
ALTER TABLE public.member_objectives
    ALTER COLUMN organization_membership_id DROP NOT NULL;

ALTER TABLE public.member_objectives
    ADD CONSTRAINT member_objectives_organization_fkey
    FOREIGN KEY (organization_id)
    REFERENCES public.organization(id)
    ON DELETE RESTRICT;

/*
Retain the existing single-column membership FK. Add the
composite FK to ensure that the selected membership belongs
to the same organization recorded on the objective.
*/

ALTER TABLE public.member_objectives
    ADD CONSTRAINT member_objectives_membership_organization_fkey
    FOREIGN KEY (organization_membership_id, organization_id)
    REFERENCES public.organization_memberships(id, organization_id)
    ON DELETE RESTRICT;

/* Add shared identity ownership. */

ALTER TABLE public.member_objectives
    ADD COLUMN performance_identity_id uuid;

ALTER TABLE public.member_objectives
    ADD CONSTRAINT member_objectives_performance_identity_organization_fkey
    FOREIGN KEY (performance_identity_id, organization_id)
    REFERENCES public.performance_identities(id, organization_id)
    ON DELETE RESTRICT;

/* Exactly one objective owner must be populated. */

ALTER TABLE public.member_objectives
    ADD CONSTRAINT member_objectives_exactly_one_owner_check
    CHECK (
        (
            organization_membership_id IS NOT NULL
            AND performance_identity_id IS NULL
        )
        OR
        (
            organization_membership_id IS NULL
            AND performance_identity_id IS NOT NULL
        )
    );

/* Preserve all existing membership indexes and add identity paths. */

CREATE INDEX idx_member_objectives_organization
    ON public.member_objectives (organization_id);

CREATE INDEX idx_member_objectives_identity_hidden_position
    ON public.member_objectives (
        performance_identity_id,
        is_hidden,
        "position"
    );


/* ==========================================================
   6. Add shared identity ownership to Performance Instances
========================================================== */

ALTER TABLE public.performance_instances
    ADD COLUMN performance_identity_id uuid;

ALTER TABLE public.performance_instances
    ADD CONSTRAINT performance_instances_identity_organization_fkey
    FOREIGN KEY (performance_identity_id, organization_id)
    REFERENCES public.performance_identities(id, organization_id)
    ON DELETE RESTRICT;

/*
Shared identity executions must not simultaneously claim an
individual member or legacy assignment owner.

Existing employee rows may legitimately retain both member_id
and assignment_id from the historical migration, so this check
applies only when performance_identity_id is populated.
*/

ALTER TABLE public.performance_instances
    ADD CONSTRAINT performance_instances_identity_exclusive_owner_check
    CHECK (
        performance_identity_id IS NULL
        OR (
            member_id IS NULL
            AND assignment_id IS NULL
        )
    );

/* One monthly Runtime execution per shared identity. */

CREATE UNIQUE INDEX uq_performance_instances_identity_month
    ON public.performance_instances (
        organization_id,
        performance_identity_id,
        performance_month
    )
    WHERE performance_identity_id IS NOT NULL;

/*
The unique index above also supports lookups using the same
leading columns; no duplicate non-unique index is added.
*/


/* ==========================================================
   7. Final migration assertions
========================================================== */

DO $final_validation$
DECLARE
    v_identity_count integer;
    v_unowned_objective_count integer;
BEGIN
    SELECT pg_catalog.count(*)
    INTO v_identity_count
    FROM public.performance_identities
    WHERE organization_id =
        '9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac'::uuid
      AND identity_key IN (
          'sales',
          'client_success',
          'patient_success',
          'social_media'
      );

    IF v_identity_count <> 4 THEN
        RAISE EXCEPTION
            'Expected four RETAIN performance identities; found %.',
            v_identity_count;
    END IF;

    SELECT pg_catalog.count(*)
    INTO v_unowned_objective_count
    FROM public.member_objectives
    WHERE organization_membership_id IS NULL
      AND performance_identity_id IS NULL;

    IF v_unowned_objective_count <> 0 THEN
        RAISE EXCEPTION
            'Found % Member Objectives without an owner.',
            v_unowned_objective_count;
    END IF;
END;
$final_validation$;

COMMIT;

/*
============================================================
Post-migration verification queries
Run separately after successful migration.

1. Confirm four RETAIN identities:

SELECT identity_key, display_name, is_active
FROM public.performance_identities
WHERE organization_id =
  '9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac'::uuid
ORDER BY identity_key;

2. Confirm objective ownership backfill:

SELECT
  COUNT(*) AS total_objectives,
  COUNT(*) FILTER (
    WHERE organization_membership_id IS NOT NULL
      AND performance_identity_id IS NULL
  ) AS membership_owned,
  COUNT(*) FILTER (
    WHERE organization_membership_id IS NULL
      AND performance_identity_id IS NOT NULL
  ) AS identity_owned
FROM public.member_objectives;

3. Confirm new performance identity column and indexes:

SELECT
  column_name,
  is_nullable,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'performance_instances'
  AND column_name = 'performance_identity_id';

SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN (
    'member_objectives',
    'performance_instances',
    'performance_identities'
  )
ORDER BY tablename, indexname;

4. Confirm identity table privileges:

SELECT
  grantee,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name = 'performance_identities'
ORDER BY grantee, privilege_type;

============================================================
*/
