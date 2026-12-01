"use server";

import {
  getUser,
} from "@/services/user.service";

import {
  loadOrganizationMembershipForMember,
  loadMemberOKRs,
  createMemberObjective,
  updateMemberObjective,
  deleteMemberObjective,
  hideMemberObjective,
  activateMemberObjective,
  createMemberKeyResult,
  updateMemberKeyResult,
  moveMemberKeyResult,
  deleteMemberKeyResult,
  hideMemberKeyResult,
  activateMemberKeyResult,
  createMemberInitiative,
  updateMemberInitiative,
  deleteMemberInitiative,
} from "@/lib/repositories/memberokrrepository";

import type {
  MemberObjective,
  MemberKeyResult,
  MemberInitiative,
  CreateMemberObjectiveInput,
  UpdateMemberObjectiveInput,
  CreateMemberKeyResultInput,
  UpdateMemberKeyResultInput,
  CreateMemberInitiativeInput,
  UpdateMemberInitiativeInput,
} from "@/lib/domain/memberokr";


/* ==========================================================
   Member OKR Workspace
   ----------------------------------------------------------
   Organization Administration entry point for managing a
   member's persistent Objectives, Key Results, and
   Initiatives.

   Persistent ownership:

   User
     ↓
   Organization Membership
     ↓
   Member Objective
     ↓
   Member Key Result
     ↓
   Member Initiative

   IMPORTANT:

   This action intentionally does NOT:

   - load an Assignment
   - require an Assignment
   - create a Performance Instance
   - load Runtime snapshots
   - modify Runtime data
   - resolve a Performance Sheet assignment

   Runtime remains responsible for monthly execution and
   historical snapshots.

   The Member OKR domain is the persistent source of truth
   for the member's Objectives, Key Results, and Initiatives.
========================================================== */


/* ==========================================================
   Load Member OKR Workspace Input
========================================================== */

export interface LoadMemberOKRWorkspaceInput {
  organizationId: string;

  subjectId: string;
}


/* ==========================================================
   Member OKR Workspace
========================================================== */

export interface MemberOKRWorkspace {
  organizationId: string;

  membershipId: string;

  subject: {
    type: "individual";

    id: string;

    displayName: string;

    email: string;
  };

  objectives: MemberObjective[];
}


/* ==========================================================
   Load Member OKR Workspace
========================================================== */

export async function loadMemberOKRWorkspace(
  input: LoadMemberOKRWorkspaceInput
): Promise<MemberOKRWorkspace> {

  /* ========================================================
     Load Application User
  ======================================================== */

  const user =
    await getUser(
      input.subjectId
    );

  if (!user) {
    throw new Error(
      "Member not found."
    );
  }


  /* ========================================================
     Active Member Validation
  ======================================================== */

  if (!user.is_active) {
    throw new Error(
      "Inactive members cannot have OKRs managed."
    );
  }


  /* ========================================================
     Resolve Organization Membership
     --------------------------------------------------------
     Organization Membership is the authoritative relationship
     between the User and the selected Organization.
  ======================================================== */

  const membership =
    await loadOrganizationMembershipForMember(
      input.organizationId,
      user.id
    );

  if (!membership) {
    throw new Error(
      "This member does not belong to the selected organization."
    );
  }


  /* ========================================================
     Load Persistent Member OKRs
  ======================================================== */

  const objectives =
    await loadMemberOKRs(
      input.organizationId,
      membership.id
    );


  /* ========================================================
     Resolve Display Name
  ======================================================== */

  const displayName =
    user.display_name?.trim()
    ||
    `${user.first_name} ${user.last_name}`.trim()
    ||
    user.email;


  /* ========================================================
     Return Member OKR Workspace
  ======================================================== */

  return {
    organizationId:
      input.organizationId,

    membershipId:
      membership.id,

    subject: {
      type:
        "individual",

      id:
        user.id,

      displayName,

      email:
        user.email,
    },

    objectives,
  };
}


/* ==========================================================
   Create Member Objective
========================================================== */

export async function createMemberObjectiveAction(
  organizationId: string,
  input: CreateMemberObjectiveInput
): Promise<MemberObjective> {
  return createMemberObjective(
    organizationId,
    input
  );
}


/* ==========================================================
   Update Member Objective
========================================================== */

export async function updateMemberObjectiveAction(
  organizationId: string,
  membershipId: string,
  input: UpdateMemberObjectiveInput
): Promise<MemberObjective> {
  return updateMemberObjective(
    organizationId,
    membershipId,
    input
  );
}


/* ==========================================================
   Hide Member Objective
   ----------------------------------------------------------
   Hiding an Objective is a visibility change only.

   The persistent Objective and all of its Key Results remain
   stored.

   The visibility state of individual Key Results is NOT
   modified when their parent Objective is hidden.
========================================================== */

export async function hideMemberObjectiveAction(
  organizationId: string,
  membershipId: string,
  objectiveId: string
): Promise<MemberObjective> {
  return hideMemberObjective(
    organizationId,
    membershipId,
    objectiveId
  );
}


/* ==========================================================
   Activate Member Objective
   ----------------------------------------------------------
   Restores a previously hidden persistent Objective to the
   active Member OKR list.

   Existing Key Result visibility states are preserved.
   Historical Runtime snapshots are not modified.
========================================================== */

export async function activateMemberObjectiveAction(
  organizationId: string,
  membershipId: string,
  objectiveId: string
): Promise<MemberObjective> {
  return activateMemberObjective(
    organizationId,
    membershipId,
    objectiveId
  );
}


/* ==========================================================
   Delete Member Objective
========================================================== */

export async function deleteMemberObjectiveAction(
  organizationId: string,
  membershipId: string,
  objectiveId: string
): Promise<void> {
  return deleteMemberObjective(
    organizationId,
    membershipId,
    objectiveId
  );
}


/* ==========================================================
   Create Member Key Result
========================================================== */

export async function createMemberKeyResultAction(
  organizationId: string,
  membershipId: string,
  input: CreateMemberKeyResultInput
): Promise<MemberKeyResult> {
  return createMemberKeyResult(
    organizationId,
    membershipId,
    input
  );
}


/* ==========================================================
   Update Member Key Result
========================================================== */

export async function updateMemberKeyResultAction(
  organizationId: string,
  membershipId: string,
  input: UpdateMemberKeyResultInput
): Promise<MemberKeyResult> {
  return updateMemberKeyResult(
    organizationId,
    membershipId,
    input
  );
}


/* ==========================================================
   Move Member Key Result Between Objectives
========================================================== */

export async function moveMemberKeyResultAction(
  organizationId: string,
  membershipId: string,
  keyResultId: string,
  destinationObjectiveId: string
): Promise<MemberKeyResult> {
  return moveMemberKeyResult(
    organizationId,
    membershipId,
    keyResultId,
    destinationObjectiveId
  );
}


/* ==========================================================
   Hide Member Key Result
   ----------------------------------------------------------
   Hiding a Key Result is a visibility change only.

   The persistent Key Result remains stored so historical
   Runtime snapshots and monthly performance records remain
   intact.
========================================================== */

export async function hideMemberKeyResultAction(
  organizationId: string,
  membershipId: string,
  keyResultId: string
): Promise<MemberKeyResult> {
  return hideMemberKeyResult(
    organizationId,
    membershipId,
    keyResultId
  );
}


/* ==========================================================
   Activate Member Key Result
   ----------------------------------------------------------
   Restores a previously hidden persistent Key Result to the
   active Member OKR list.

   Existing historical Runtime snapshots are not modified.
========================================================== */

export async function activateMemberKeyResultAction(
  organizationId: string,
  membershipId: string,
  keyResultId: string
): Promise<MemberKeyResult> {
  return activateMemberKeyResult(
    organizationId,
    membershipId,
    keyResultId
  );
}


/* ==========================================================
   Delete Member Key Result
========================================================== */

export async function deleteMemberKeyResultAction(
  organizationId: string,
  membershipId: string,
  keyResultId: string
): Promise<void> {
  return deleteMemberKeyResult(
    organizationId,
    membershipId,
    keyResultId
  );
}


/* ==========================================================
   Create Member Initiative
========================================================== */

export async function createMemberInitiativeAction(
  organizationId: string,
  membershipId: string,
  input: CreateMemberInitiativeInput
): Promise<MemberInitiative> {
  return createMemberInitiative(
    organizationId,
    membershipId,
    input
  );
}


/* ==========================================================
   Update Member Initiative
========================================================== */

export async function updateMemberInitiativeAction(
  organizationId: string,
  membershipId: string,
  input: UpdateMemberInitiativeInput
): Promise<MemberInitiative> {
  return updateMemberInitiative(
    organizationId,
    membershipId,
    input
  );
}


/* ==========================================================
   Delete Member Initiative
========================================================== */

export async function deleteMemberInitiativeAction(
  organizationId: string,
  membershipId: string,
  initiativeId: string
): Promise<void> {
  return deleteMemberInitiative(
    organizationId,
    membershipId,
    initiativeId
  );
}