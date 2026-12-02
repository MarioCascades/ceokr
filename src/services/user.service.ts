import { supabase } from "@/lib/supabase/client";

import type {
  User,
  UserCreateInput,
  UserUpdateInput,
} from "@/lib/types/domain/user";

import type {
  OrganizationMembership,
  OrganizationMembershipCreateInput,
  OrganizationMembershipUpdateInput,
} from "@/lib/types/domain/organizationmembership";

import type {
  UserManagementRecord,
} from "@/lib/types/domain/usermanagement";

import type {
  Department,
} from "@/lib/types/domain/department";

import type {
  Team,
} from "@/lib/types/domain/team";

/**
 * ==========================================================
 * CascadEffects Performance Platform
 * User Service
 * ==========================================================
 */


/* ==========================================================
   Users
========================================================== */

export async function listUsers(): Promise<User[]> {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("created_at", {
      ascending: true,
    });

  if (error) {
    throw new Error(
      `Failed to load users: ${error.message}`
    );
  }

  return (data ?? []) as User[];
}


export async function getUser(
  userId: string
): Promise<User | null> {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Failed to load user: ${error.message}`
    );
  }

  return data as User | null;
}


export async function createUser(
  input: UserCreateInput
): Promise<User> {
  const { data, error } = await supabase
    .from("users")
    .insert({
      auth_user_id:
        input.auth_user_id,

      first_name:
        input.first_name,

      last_name:
        input.last_name,

      display_name:
        input.display_name ?? null,

      email:
        input.email,

      is_active:
        input.is_active ?? true,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(
      `Failed to create user: ${error.message}`
    );
  }

  return data as User;
}


export async function updateUser(
  userId: string,
  input: UserUpdateInput
): Promise<User> {
  const { data, error } = await supabase
    .from("users")
    .update({
      ...input,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    throw new Error(
      `Failed to update user: ${error.message}`
    );
  }

  return data as User;
}


export async function deactivateUser(
  userId: string
): Promise<User> {
  return updateUser(
    userId,
    {
      is_active: false,
    }
  );
}


/* ==========================================================
   User Management
========================================================== */

/**
 * Loads users belonging to the supplied organization and
 * resolves their organization membership, department, and
 * team.
 *
 * Organization membership is treated as the authoritative
 * tenant relationship.
 */
export async function listUserManagementRecords(
  organizationId: string
): Promise<UserManagementRecord[]> {

  /* ========================================================
     Load Organization Memberships
  ======================================================== */

  const {
    data: membershipData,
    error: membershipError,
  } = await supabase
    .from("organization_memberships")
    .select("*")
    .eq(
      "organization_id",
      organizationId
    )
    .order("created_at", {
      ascending: true,
    });

  if (membershipError) {
    throw new Error(
      `Failed to load organization memberships: ${membershipError.message}`
    );
  }

  const memberships =
    (membershipData ?? []) as OrganizationMembership[];

  /* ========================================================
     No Organization Members
  ======================================================== */

  if (memberships.length === 0) {
    return [];
  }

  /* ========================================================
     Prepare IDs for Independent Lookups
  ======================================================== */

  const userIds =
    memberships.map(
      (membership) =>
        membership.user_id
    );

  const departmentIds =
    Array.from(
      new Set(
        memberships
          .map(
            (membership) =>
              membership.department_id
          )
          .filter(
            (
              id
            ): id is string =>
              Boolean(id)
          )
      )
    );

  const teamIds =
    Array.from(
      new Set(
        memberships
          .map(
            (membership) =>
              membership.team_id
          )
          .filter(
            (
              id
            ): id is string =>
              Boolean(id)
          )
      )
    );

  /* ========================================================
     Load Users, Departments, and Teams Concurrently

     These lookups all depend on the membership result, but
     they do not depend on one another. Keep each existing
     organization filter and skip empty department/team reads.
  ======================================================== */

  const departmentQuery =
    departmentIds.length > 0
      ? supabase
          .from("departments")
          .select("*")
          .in(
            "id",
            departmentIds
          )
          .eq(
            "organization_id",
            organizationId
          )
      : null;

  const teamQuery =
    teamIds.length > 0
      ? supabase
          .from("teams")
          .select("*")
          .in(
            "id",
            teamIds
          )
          .eq(
            "organization_id",
            organizationId
          )
      : null;

  const [
    userResult,
    departmentResult,
    teamResult,
  ] = await Promise.all([
    supabase
      .from("users")
      .select("*")
      .in(
        "id",
        userIds
      )
      .order("created_at", {
        ascending: true,
      }),
    departmentQuery ?? Promise.resolve({ data: [], error: null }),
    teamQuery ?? Promise.resolve({ data: [], error: null }),
  ]);

  /* ========================================================
     Preserve Existing Error Precedence

     The original implementation checked users first,
     departments second, and teams third. Keep that behavior
     even though the reads now execute concurrently.
  ======================================================== */

  if (userResult.error) {
    throw new Error(
      `Failed to load organization users: ${userResult.error.message}`
    );
  }

  if (departmentResult.error) {
    throw new Error(
      `Failed to load departments: ${departmentResult.error.message}`
    );
  }

  if (teamResult.error) {
    throw new Error(
      `Failed to load teams: ${teamResult.error.message}`
    );
  }

  const users =
    (userResult.data ?? []) as User[];

  /* ========================================================
     Create User Map
  ======================================================== */

  const userMap =
    new Map<string, User>(
      users.map(
        (user) => [
          user.id,
          user,
        ]
      )
    );

  /* ========================================================
     Create Department Map
  ======================================================== */

  const departmentMap =
    new Map<string, Department>();

  for (
    const department of
      (departmentResult.data ?? []) as Department[]
  ) {
    departmentMap.set(
      department.id,
      department
    );
  }

  /* ========================================================
     Create Team Map
  ======================================================== */

  const teamMap =
    new Map<string, Team>();

  for (
    const team of
      (teamResult.data ?? []) as Team[]
  ) {
    teamMap.set(
      team.id,
      team
    );
  }

  /* ========================================================
     Build User Management Records
  ======================================================== */

  const records:
    UserManagementRecord[] = [];

  for (
    const membership of memberships
  ) {
    const user =
      userMap.get(
        membership.user_id
      );

    /*
     * A membership without a corresponding application
     * User record is not usable by the management layer.
     */
    if (!user) {
      continue;
    }

    const department =
      membership.department_id
        ? departmentMap.get(
            membership.department_id
          ) ?? null
        : null;

    const team =
      membership.team_id
        ? teamMap.get(
            membership.team_id
          ) ?? null
        : null;

    records.push({
      user,

      membership,

      department,

      team,
    });
  }

  return records;
}

/* ==========================================================
   Organization Memberships
========================================================== */

export async function listOrganizationMemberships(
  organizationId: string
): Promise<OrganizationMembership[]> {
  const { data, error } = await supabase
    .from("organization_memberships")
    .select("*")
    .eq(
      "organization_id",
      organizationId
    )
    .order("created_at", {
      ascending: true,
    });

  if (error) {
    throw new Error(
      `Failed to load organization memberships: ${error.message}`
    );
  }

  return (
    data ?? []
  ) as OrganizationMembership[];
}


export async function getUserMembership(
  userId: string,
  organizationId: string
): Promise<OrganizationMembership | null> {
  const { data, error } = await supabase
    .from("organization_memberships")
    .select("*")
    .eq(
      "user_id",
      userId
    )
    .eq(
      "organization_id",
      organizationId
    )
    .maybeSingle();

  if (error) {
    throw new Error(
      `Failed to load organization membership: ${error.message}`
    );
  }

  return data as OrganizationMembership | null;
}


export async function createOrganizationMembership(
  input: OrganizationMembershipCreateInput
): Promise<OrganizationMembership> {
  const { data, error } = await supabase
    .from("organization_memberships")
    .insert({
      user_id:
        input.user_id,

      organization_id:
        input.organization_id,

      department_id:
        input.department_id ?? null,

      team_id:
        input.team_id ?? null,

      is_performance_participant:
        input.is_performance_participant ?? true,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(
      `Failed to create organization membership: ${error.message}`
    );
  }

  return data as OrganizationMembership;
}


export async function updateOrganizationMembership(
  membershipId: string,
  input: OrganizationMembershipUpdateInput
): Promise<OrganizationMembership> {
  const { data, error } = await supabase
    .from("organization_memberships")
    .update({
      ...input,
      updated_at:
        new Date().toISOString(),
    })
    .eq(
      "id",
      membershipId
    )
    .select("*")
    .single();

  if (error) {
    throw new Error(
      `Failed to update organization membership: ${error.message}`
    );
  }

  return data as OrganizationMembership;
}