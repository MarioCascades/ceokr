BEGIN;

-- K&R-only repair of the existing Custom Tables permissions.
-- No roles are created, renamed, or assigned to memberships.
-- No other organization is modified.

DO $$
DECLARE
    kr_org_id uuid := '717ac467-67e6-40e6-b6e8-16da9c3270c6'::uuid;
    expected_roles integer;
    expected_permissions integer;
BEGIN
    SELECT count(*)
      INTO expected_roles
      FROM public.roles
     WHERE organization_id = kr_org_id
       AND lower(name) IN ('member', 'organization admin')
       AND is_active = true;

    IF expected_roles <> 2 THEN
        RAISE EXCEPTION
            'Expected exactly the active K&R Member and Organization Admin roles; found %.',
            expected_roles;
    END IF;

    SELECT count(*)
      INTO expected_permissions
      FROM public.permissions
     WHERE key IN (
         'custom_tables.view',
         'custom_tables.manage',
         'custom_tables.rows.edit'
     );

    IF expected_permissions <> 3 THEN
        RAISE EXCEPTION
            'Expected all three Custom Tables permissions in the catalog; found %.',
            expected_permissions;
    END IF;
END;
$$;

-- Organization Admin: view, manage definitions, and edit rows.
INSERT INTO public.role_permissions (
    role_id,
    permission_id
)
SELECT
    r.id,
    p.id
FROM public.roles r
JOIN public.permissions p
  ON p.key IN (
      'custom_tables.view',
      'custom_tables.manage',
      'custom_tables.rows.edit'
  )
WHERE r.organization_id = '717ac467-67e6-40e6-b6e8-16da9c3270c6'::uuid
  AND lower(r.name) = 'organization admin'
  AND r.is_active = true
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Member: view and edit operational rows, but cannot manage definitions.
INSERT INTO public.role_permissions (
    role_id,
    permission_id
)
SELECT
    r.id,
    p.id
FROM public.roles r
JOIN public.permissions p
  ON p.key IN (
      'custom_tables.view',
      'custom_tables.rows.edit'
  )
WHERE r.organization_id = '717ac467-67e6-40e6-b6e8-16da9c3270c6'::uuid
  AND lower(r.name) = 'member'
  AND r.is_active = true
ON CONFLICT (role_id, permission_id) DO NOTHING;

COMMIT;

-- Verification: this should return five rows for K&R only.
SELECT
    r.name AS role_name,
    p.key AS permission_key
FROM public.role_permissions rp
JOIN public.roles r
  ON r.id = rp.role_id
JOIN public.permissions p
  ON p.id = rp.permission_id
WHERE r.organization_id = '717ac467-67e6-40e6-b6e8-16da9c3270c6'::uuid
  AND lower(r.name) IN ('member', 'organization admin')
  AND p.key IN (
      'custom_tables.view',
      'custom_tables.manage',
      'custom_tables.rows.edit'
  )
ORDER BY r.name, p.key;
