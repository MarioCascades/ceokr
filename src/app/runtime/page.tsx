import type { CSSProperties } from "react";

import { notFound, redirect } from "next/navigation";



import PerformanceSheet from "@/components/runtime/performancesheet/performancesheet";

import IndieOrthoOverallPracticePerformance, {

  type PracticePerformanceMetric,

} from "@/components/runtime/indieortho/indieorthooverallpracticeperformance";

import CustomTableMonthlyWorkspace from "@/components/organization/customtablemonthlyworkspace";

import CustomTableOperationalWorkspace from "@/components/organization/customtableoperationalworkspace";

import AgendaOperationalWorkspace from "@/components/organization/agendaoperationalworkspace";


import ClientPerformanceWorkspace from "@/components/organization/clientperformanceworkspace";
import KRNatashaTcTracker from "@/components/organization/krnatashatctracker";
import KRMeganTcTracker from "@/components/organization/krmegantctracker";

import RuntimeNavigation from "@/components/runtime/shared/runtimenavigation";

import RuntimeOverview from "@/components/runtime/shared/runtimeoverview";



import {
  hasPermission,
  requirePlatformSuperAdmin,
} from "@/lib/auth/authorization";

import { getCurrentServerUser } from "@/lib/auth/currentserveruser";
import { getAuthorizationContext } from "@/lib/auth/authorizationcontext";

import { loadRuntimeExecution } from "@/lib/runtime/runtimeexecution";
import { loadRetainSharedRuntimeExecution } from "@/lib/runtime/retainsharedruntimeexecution";

import { getOrganization } from "@/services/organization.service";

import { listUserManagementRecords } from "@/services/user.service";

import { loadDashboard } from "@/services/dashboard.service";
import { loadAllRetainSharedPerformanceIdentities } from "@/services/retainsharedperformanceidentityservice";

import { loadRuntimeNavigationTabs } from "@/services/runtimenavigation.service";

import {

  listClientPerformanceClients,

  getClientPerformanceWorkspace,

} from "@/services/clientperformanceservice";



import {

  listCustomTables,

  listCustomTableColumns,

  listCustomTableMonths,

  loadCustomTableWorkspace,

  listCustomTableOperationalRows,

} from "@/services/customtableservice";
import { listKRTcTrackerRecords } from "@/services/krtctrackerservice";



function OrgAdminReturnBar({
  organizationId,
  visible,
  showSuperAdmin,
}: {
  organizationId: string;
  visible: boolean;
  showSuperAdmin: boolean;
}) {
  if (!visible && !showSuperAdmin) return null;

  return (
    <div className="sticky top-0 z-50 -mx-4 flex flex-wrap justify-end gap-2 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      {visible ? (
        <a
          href={`/organization?organizationId=${encodeURIComponent(organizationId)}&from=admin`}
          className="inline-flex items-center rounded-md bg-[#082550] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#123969] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082550] focus-visible:ring-offset-2"
        >
          Back to Org Admin Page
        </a>
      ) : null}

      {showSuperAdmin ? (
        <a
          href={`/admin?organizationId=${encodeURIComponent(organizationId)}`}
          className="inline-flex items-center rounded-md border border-[#B4C2D1] bg-[#E9F4F8] px-4 py-2 text-sm font-medium text-[#082550] shadow-sm transition-colors hover:bg-[#dcecf3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082550] focus-visible:ring-offset-2"
        >
          Back to Superadmin
        </a>
      ) : null}
    </div>
  );
}

interface RuntimePageProps {

  searchParams: Promise<{

    organizationId?: string;

    subjectId?: string;

    sharedIdentityKey?: string;

    performanceMonth?: string;

    runtimeTab?: string;

    dashboard?: string;

    clientPerformanceClientId?: string;

  }>;

}



type MonthlyWorkspace = Awaited<

  ReturnType<typeof loadCustomTableWorkspace>

>;



type PersistentRows = Awaited<

  ReturnType<typeof listCustomTableOperationalRows>

>;



type TableColumns = Awaited<

  ReturnType<typeof listCustomTableColumns>

>;



interface OperationalTableResult {

  tableId: string;

  tableKey: string;

  tableName: string;

  persistenceMode: "monthly" | "current_state";

  columns: TableColumns;

  monthlyWorkspace: MonthlyWorkspace | null;

  persistentRows: PersistentRows;

  error: string | null;

}



function getCurrentPerformanceMonth(): string {

  const now = new Date();



  const year = now.getUTCFullYear();

  const month = String(now.getUTCMonth() + 1).padStart(2, "0");



  return `${year}-${month}`;

}



function toPerformanceMonthDate(month: string): string {

  if (/^\d{4}-\d{2}$/.test(month)) {

    return `${month}-01`;

  }



  return month;

}



function resolveRuntimeTabKey(table: {

  tableKey: string;

  runtimeTabKey?: string | null;

}): string {

  return table.runtimeTabKey?.trim() || table.tableKey;

}



function isAgendaTable(tableKey: string): boolean {

  const normalizedKey = tableKey.trim().toLowerCase();



  return (

    normalizedKey === "agenda" ||

    normalizedKey === "meeting-agenda"

  );

}



function isIndieOrthoOrganization(organizationId: string): boolean {

  return organizationId === "c15618e5-10d4-4909-976b-84d855d847b0";

}




function isAutographOrthoOrganization(organizationId: string): boolean {
  return organizationId === "717ac467-67e6-40e6-b6e8-16da9c3270c6";
}

function formatPracticeMetricValue(

  value: unknown,

  measurementType: string | undefined

): string {

  if (value === null || value === undefined) {

    return "";

  }



  const text = String(value).trim();



  if (!text) {

    return "";

  }



  // Indie Ortho's existing financial Key Results are currently tagged as

  // "numeric" in some records, even when the saved value is currency text

  // such as "$49,536". Detect those currency values by their stored prefix

  // as well as by measurementType so the dashboard consistently shows cents.

  if (measurementType === "financial" || text.startsWith("$")) {

    const numericText = text.replace(/^\\$/, "").replace(/,/g, "").trim();

    const numericValue = Number(numericText);

    if (Number.isFinite(numericValue)) {

      return `$${numericValue.toLocaleString("en-US", {

        minimumFractionDigits: 2,

        maximumFractionDigits: 2,

      })}`;

    }

    return text.startsWith("$") ? text : `$${text}`;

  }



  if (measurementType === "percentage") {

    return text.endsWith("%") ? text : `${text}%`;

  }



  return text;

}



function getPracticeMetricKey(

  title: string

): PracticePerformanceMetric["key"] | null {

  const normalizedTitle = title.trim().toLowerCase();



  if (normalizedTitle === "total net production") {

    return "production";

  }



  if (normalizedTitle === "total net collections") {

    return "collections";

  }



  if (normalizedTitle === "# of starts") {

    return "starts";

  }



  if (normalizedTitle === "# of same day starts") {

    return "same-day-starts";

  }



  if (normalizedTitle === "# of new patients scheduled") {

    return "new-patients-scheduled";

  }



  return null;

}



async function loadOperationalTableResult(

  organizationId: string,

  table: {

    id: string;

    tableKey: string;

    name: string;

    persistenceMode: "monthly" | "current_state";

  },

  performanceMonthDate: string,

  canEditRows: boolean

): Promise<OperationalTableResult> {

  try {

    if (table.persistenceMode === "current_state") {

      const [columns, persistentRows] = await Promise.all([

        listCustomTableColumns(organizationId, table.id),

        listCustomTableOperationalRows(organizationId, table.id),

      ]);



      return {

        tableId: table.id,

        tableKey: table.tableKey,

        tableName: table.name,

        persistenceMode: "current_state",

        columns,

        monthlyWorkspace: null,

        persistentRows,

        error: null,

      };

    }



    // Read-only users must first confirm that the requested month
    // already exists. Editors can skip this preliminary list query:
    // loadCustomTableWorkspace() checks for the month and creates it
    // when permitted, while retaining the service's own permission,
    // ownership, and enabled-table validations.
    if (!canEditRows) {
      const months = await listCustomTableMonths(
        organizationId,
        table.id
      );

      const monthExists = months.some(
        (month) => month.performanceMonth === performanceMonthDate
      );

      if (!monthExists) {
        return {
          tableId: table.id,
          tableKey: table.tableKey,
          tableName: table.name,
          persistenceMode: "monthly",
          columns: [],
          monthlyWorkspace: null,
          persistentRows: [],
          error:
            "There is no workspace for this month yet. You need row-edit permission to create one.",
        };
      }
    }

    const monthlyWorkspace = await loadCustomTableWorkspace(

      organizationId,

      table.id,

      performanceMonthDate

    );



    return {

      tableId: table.id,

      tableKey: table.tableKey,

      tableName: table.name,

      persistenceMode: "monthly",

      columns: monthlyWorkspace.columns,

      monthlyWorkspace,

      persistentRows: [],

      error: null,

    };

  } catch (error) {

    return {

      tableId: table.id,

      tableKey: table.tableKey,

      tableName: table.name,

      persistenceMode: table.persistenceMode,

      columns: [],

      monthlyWorkspace: null,

      persistentRows: [],

      error:

        error instanceof Error

          ? error.message

          : "The operational workspace could not be loaded.",

    };

  }

}



export default async function RuntimePage({

  searchParams,

}: RuntimePageProps) {

  const params = await searchParams;



  /* ========================================================

     Organization

  ======================================================== */



  const organizationId = params.organizationId?.trim();



  if (!organizationId) {

    return (

      <main className="mx-auto max-w-5xl p-8">

        <h1 className="text-2xl font-semibold">

          Organization ID required

        </h1>



        <p className="mt-2 text-sm text-muted-foreground">

          Runtime requires an explicit organization ID. Please

          return to your organization entry point and try again.

        </p>

      </main>

    );

  }



  // Require an authenticated application user and authorization
  // for this organization before loading any tenant-specific data.
  const currentUser = await getCurrentServerUser();

  if (!currentUser) {
    redirect("/login");
  }

  const authorizationContext =
    await getAuthorizationContext(organizationId);

  if (!authorizationContext) {
    // Avoid disclosing whether an organization exists to an
    // authenticated user who is not a member of that organization.
    notFound();
  }

  const organization = await getOrganization(organizationId);



  if (!organization || organization.id !== organizationId) {

    return (

      <main className="mx-auto max-w-5xl p-8">

        <h1 className="text-2xl font-semibold">

          Organization not found

        </h1>



        <p className="mt-2 text-sm text-muted-foreground">

          The requested organization could not be found. Runtime

          will not switch to another organization automatically.

        </p>

      </main>

    );

  }



  const isKROrganization =
    organization.id === "717ac467-67e6-40e6-b6e8-16da9c3270c6";

  const isPROrganization =
    organization.id === "a8bbc3bb-0ae8-437f-baf9-7b0124c61645";

  const runtimeThemeClassName = isKROrganization
    ? "ce-runtime-theme kr-runtime-theme"
    : isPROrganization
      ? "ce-runtime-theme pro-runtime-theme"
      : "ce-runtime-theme";

  /* ========================================================

     Admin Return Navigation Permission

  ======================================================== */



  /*
   * These organization-level reads are independent after the
   * organization has been validated. Run them together so the
   * permission checks do not add sequential wait time before
   * member loading. Each permission check retains its original
   * failure behavior.
   */
  const [
    canReturnToOrgAdmin,
    isPlatformSuperAdmin,
    members,
  ] = await Promise.all([
    (async () => {
      try {
        return await hasPermission(
          organization.id,
          "users.create"
        );
      } catch (error) {
        console.error(
          "Unable to determine Organization Admin navigation permission:",
          error
        );
        return false;
      }
    })(),
    (async () => {
      try {
        await requirePlatformSuperAdmin();
        return true;
      } catch {
        return false;
      }
    })(),
    listUserManagementRecords(organization.id),
  ]);



  /* ========================================================

     Organization Runtime Branding

  ======================================================== */



  const runtimePrimaryColor = isKROrganization
    ? "#FFDE1A"
    : isPROrganization
      ? "#036E61"
      : organization.primary_color || "#082550";

  const runtimeAccentColor = isKROrganization
    ? "#FFDE1A"
    : isPROrganization
      ? "#036E61"
      : organization.secondary_color || "#E26D5C";



  const runtimeBrandStyle = {

    "--primary": runtimePrimaryColor,

    "--accent": runtimeAccentColor,

    "--color-primary": runtimePrimaryColor,

    "--color-accent": runtimeAccentColor,

    "--primary-foreground": isKROrganization ? "#202020" : "#FFFFFF",

    "--accent-foreground": isKROrganization ? "#202020" : "#FFFFFF",

    "--ring": runtimePrimaryColor,

    ...(isPROrganization
      ? {
          // PRO uses a charcoal Runtime workspace with elevated white cards.
          // Teal remains the primary brand accent; existing card content stays dark for readability.
          "--background": "#272D2C",
          "--foreground": "#F5F7F6",
          "--card": "#FFFFFF",
          "--card-foreground": "#272D2C",
          "--popover": "#FFFFFF",
          "--popover-foreground": "#272D2C",
          "--secondary": "#E8EFEC",
          "--secondary-foreground": "#272D2C",
          "--muted": "#EDF2F0",
          "--muted-foreground": "#66736E",
          "--border": "#D7E1DD",
          "--input": "#D7E1DD",
          "--sidebar": "#272D2C",
          "--sidebar-foreground": "#F5F7F6",
          "--sidebar-primary": "#036E61",
          "--sidebar-primary-foreground": "#FFFFFF",
          "--sidebar-accent": "#3D4543",
          "--sidebar-accent-foreground": "#FFFFFF",
          "--sidebar-border": "#46514D",
          "--sidebar-ring": "#036E61",
        }
      : isKROrganization
      ? {
          "--background": "#202020",
          "--foreground": "#FFFFFF",
          "--card": "#333333",
          "--card-foreground": "#FFFFFF",
          "--popover": "#333333",
          "--popover-foreground": "#FFFFFF",
          "--secondary": "#444444",
          "--secondary-foreground": "#FFFFFF",
          "--muted": "#3A3A3A",
          "--muted-foreground": "#CCCCCC",
          "--border": "#4A4A4A",
          "--input": "#555555",
          "--sidebar": "#202020",
          "--sidebar-foreground": "#FFFFFF",
          "--sidebar-primary": "#FFDE1A",
          "--sidebar-primary-foreground": "#202020",
          "--sidebar-accent": "#333333",
          "--sidebar-accent-foreground": "#FFFFFF",
          "--sidebar-border": "#4A4A4A",
          "--sidebar-ring": "#FFDE1A",
        }
      : {}),

  } as CSSProperties;



  /* ========================================================

     Performance Month

  ======================================================== */



  const performanceMonth =

    params.performanceMonth || getCurrentPerformanceMonth();



  const performanceMonthDate =

    toPerformanceMonthDate(performanceMonth);



  /* ========================================================

     Organization Members and Dashboard

  ======================================================== */



  // Account access and individual Performance participation are separate.
  // Keep active accounts available for organization-level data lookups, but
  // expose only opted-in memberships as individual Runtime Performance tabs.
  const activeMembers = members.filter(

    (record) => record.user.is_active !== false

  );

  const performanceMembers = activeMembers.filter(

    (record) => record.membership?.is_performance_participant !== false

  );



  /* ========================================================

     Custom Tables and Runtime Navigation

  ======================================================== */



  let customTables: Awaited<

    ReturnType<typeof listCustomTables>

  > = [];



  let canViewCustomTables = false;

  let canEditCustomTableRows = false;

  let savedNavigationTabs: Awaited<
    ReturnType<typeof loadRuntimeNavigationTabs>
  > = [];

  try {
    const navigationTabsPromise = loadRuntimeNavigationTabs(
      organization.id
    ).then(
      (tabs) => ({
        tabs,
        error: null as unknown,
      }),
      (error: unknown) => ({
        tabs: [] as Awaited<
          ReturnType<typeof loadRuntimeNavigationTabs>
        >,
        error,
      })
    );

    const [
      canViewPermission,
      canEditPermission,
      navigationResult,
    ] = await Promise.all([
      hasPermission(
        organization.id,
        "custom_tables.view"
      ),
      hasPermission(
        organization.id,
        "custom_tables.rows.edit"
      ),
      navigationTabsPromise,
    ]);

    canViewCustomTables = canViewPermission;
    canEditCustomTableRows = canEditPermission;
    savedNavigationTabs = navigationResult.tabs;

    if (navigationResult.error && canViewCustomTables) {
      console.error(
        "Unable to load Runtime navigation configuration:",
        navigationResult.error
      );
    }

    if (canViewCustomTables) {
      const organizationTables = await listCustomTables(
        organization.id
      );

      customTables = organizationTables.filter(
        (table) => table.isEnabled
      );
    }
  } catch (error) {
    console.error(
      "Unable to load Runtime Custom Tables:",
      error
    );

    customTables = [];
    canViewCustomTables = false;
    canEditCustomTableRows = false;
  }

  const operationalTables = [
    ...customTables.map((table) => ({
      id: table.id,
      tableKey: table.tableKey,
      runtimeTabKey: resolveRuntimeTabKey(table),
      name: table.name,
    })),
    ...(isKROrganization && canViewCustomTables
      ? [
          {
            id: "krnatashatctracker",
            tableKey: "KRTcNatasha",
            runtimeTabKey: "KRTcNatasha",
            name: "Natasha TC Tracker",
          },
          {
            id: "krmegantctracker",
            tableKey: "KRTcMegan",
            runtimeTabKey: "KRTcMegan",
            name: "Megan TC Tracker",
          },
        ]
      : []),
  ];



  const isRetainOrganization =
    organization.id === "9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac";

  const retainSharedIdentities = isRetainOrganization
    ? [
        { identityKey: "sales" as const, displayName: "Sales" },
        { identityKey: "client_success" as const, displayName: "Client Success" },
        { identityKey: "patient_success" as const, displayName: "Patient Success" },
        { identityKey: "social_media" as const, displayName: "Social Media" },
      ]
    : [];

  const runtimeNavigationProps = {

    organizationId: organization.id,

    organizationLogoUrl: isKROrganization
      ? "/logos/kirkland-redmond.webp"
      : isPROrganization
        ? organization.logo_url
        : undefined,

    members: performanceMembers,

    sharedIdentities: retainSharedIdentities,

    selectedSharedIdentityKey: params.sharedIdentityKey as
      | "sales"
      | "client_success"
      | "patient_success"
      | "social_media"
      | undefined,

    performanceMonth,

    performanceMonths: [performanceMonth],

    operationalTables,

    navigationTabs: savedNavigationTabs,

  };



  /*

   * Resolve the initial Runtime landing tab on the server.

   *

   * This runs before the Dashboard fallback is rendered, so a

   * hidden Dashboard is never sent to the browser as an

   * intermediate page. Explicit member and operational-tab

   * URLs are left untouched.

   */

  if (
    !params.subjectId &&
    !params.runtimeTab &&
    !params.sharedIdentityKey &&
    params.dashboard !== "1"
  ) {

    const hasSavedNavigationConfiguration =

      savedNavigationTabs.length > 0;



    const configuredActiveTabKeys = savedNavigationTabs

      .filter((tab) => !tab.isHidden)

      .sort((first, second) => first.position - second.position)

      .map((tab) => tab.tabKey);



    const configuredTabKeys = new Set(

      savedNavigationTabs.map((tab) => tab.tabKey)

    );



    const hiddenTabKeys = new Set(

      savedNavigationTabs

        .filter((tab) => tab.isHidden)

        .map((tab) => tab.tabKey)

    );



    const availableTabKeys = [

      ...(

        !hasSavedNavigationConfiguration ||

        configuredActiveTabKeys.includes("dashboard")

          ? ["dashboard"]

          : []

      ),

      ...activeMembers.map(

        (member) => `member:${member.user.id}`

      ),

      ...(isRetainOrganization
        ? retainSharedIdentities.map(
            (identity) => `identity:${identity.identityKey}`
          )
        : []),

      ...operationalTables.map(

        (table) => table.runtimeTabKey || table.tableKey

      ),

    ].filter((tabKey) => !hiddenTabKeys.has(tabKey));



    const orderedActiveTabKeys = [

      ...configuredActiveTabKeys,

      ...availableTabKeys.filter(

        (tabKey) => !configuredTabKeys.has(tabKey)

      ),

    ].filter(

      (tabKey, index, all) =>

        availableTabKeys.includes(tabKey) &&

        all.indexOf(tabKey) === index

    );



    const firstActiveTabKey = orderedActiveTabKeys[0];



    if (firstActiveTabKey?.startsWith("member:")) {

      const firstMemberId = firstActiveTabKey.slice(

        "member:".length

      );



      const query = new URLSearchParams({

        organizationId: organization.id,

        subjectId: firstMemberId,

        performanceMonth,

      });



      redirect(`/runtime?${query.toString()}`);

    }



    if (firstActiveTabKey?.startsWith("identity:")) {
      const identityKey = firstActiveTabKey.slice("identity:".length);
      const query = new URLSearchParams({
        organizationId: organization.id,
        sharedIdentityKey: identityKey,
        performanceMonth,
      });
      redirect(`/runtime?${query.toString()}`);
    }

    if (

      firstActiveTabKey &&

      firstActiveTabKey !== "dashboard"

    ) {

      const query = new URLSearchParams({

        organizationId: organization.id,

        runtimeTab: firstActiveTabKey,

        performanceMonth,

      });



      redirect(`/runtime?${query.toString()}`);

    }



    if (!firstActiveTabKey) {

      return (

        <main

          style={runtimeBrandStyle}

          className={`${runtimeThemeClassName} mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8`}

        >

          <OrgAdminReturnBar

            organizationId={organization.id}

            visible={canReturnToOrgAdmin}

          showSuperAdmin={isPlatformSuperAdmin}
/>

          <section className="rounded-xl border border-border/80 bg-card p-6 shadow-sm">

            <h1 className="text-xl font-semibold text-foreground">

              No active Runtime tabs

            </h1>

            <p className="mt-2 text-sm text-muted-foreground">

              There are currently no active tabs available for this organization.

              Please ask an Organization Admin to activate a Runtime tab.

            </p>

          </section>

        </main>

      );

    }

  }



  /* ========================================================

     Operational Custom Table Workspace

  ======================================================== */



  if (params.runtimeTab) {

    const requestedRuntimeTab = params.runtimeTab.trim();

    /* ========================================================
       K&R Natasha TC Tracker

       This operational tracker is intentionally independent
       from Natasha's Runtime Performance Sheet. Tracker saves
       do not write Performance Instances or Key Results.
    ======================================================== */
    if (requestedRuntimeTab === "KRTcNatasha") {
      if (!isKROrganization || !canViewCustomTables) {
        notFound();
      }

      const [reportingYearText, reportingMonthText] = performanceMonth.split("-");
      const parsedYear = Number(reportingYearText);
      const parsedMonth = Number(reportingMonthText);
      const validPeriod =
        Number.isInteger(parsedYear) &&
        parsedYear >= 2000 &&
        parsedYear <= 2200 &&
        Number.isInteger(parsedMonth) &&
        parsedMonth >= 1 &&
        parsedMonth <= 12;
      const reportingYear = validPeriod ? parsedYear : new Date().getUTCFullYear();
      const reportingMonth = validPeriod ? parsedMonth : new Date().getUTCMonth() + 1;
      const reportingQuarter =
        (Math.floor((reportingMonth - 1) / 3) + 1) as 1 | 2 | 3 | 4;

      const initialRecords = await listKRTcTrackerRecords({
        organizationId: organization.id,
        trackerKey: "natasha",
        reportingYear,
        reportingQuarter,
      });

      return (
        <main
          style={runtimeBrandStyle}
          className={`
            ${runtimeThemeClassName}
            mx-auto
            min-h-screen
            w-full
            max-w-none
            space-y-8
            px-4
            py-6
            sm:px-6
            lg:px-8
          `}
        >
          <OrgAdminReturnBar
            organizationId={organization.id}
            visible={canReturnToOrgAdmin}
            showSuperAdmin={isPlatformSuperAdmin}
          />
          <div
            className={`sticky ${
              canReturnToOrgAdmin || isPlatformSuperAdmin
                ? "top-[61px]"
                : "top-0"
            } z-50`}
          >
            <RuntimeNavigation
              {...runtimeNavigationProps}
              selectedSubjectId={params.subjectId}
              selectedRuntimeTab="KRTcNatasha"
            />
          </div>
          <KRNatashaTcTracker
            organizationId={organization.id}
            reportingYear={reportingYear}
            reportingQuarter={reportingQuarter}
            initialRecords={initialRecords}
            canEdit={canEditCustomTableRows}
            stickyTopPx={canReturnToOrgAdmin || isPlatformSuperAdmin ? 122 : 61}
          />
        </main>
      );
    }

    /* ========================================================
       K&R Megan TC Tracker

       This operational tracker is separate from Megan's
       Runtime Performance Sheet and never writes Performance
       Instance or Key Result data.
    ======================================================== */
    if (requestedRuntimeTab === "KRTcMegan") {
      if (!isKROrganization || !canViewCustomTables) {
        notFound();
      }

      const [reportingYearText, reportingMonthText] = performanceMonth.split("-");
      const parsedYear = Number(reportingYearText);
      const parsedMonth = Number(reportingMonthText);
      const validPeriod =
        Number.isInteger(parsedYear) &&
        parsedYear >= 2000 &&
        parsedYear <= 2200 &&
        Number.isInteger(parsedMonth) &&
        parsedMonth >= 1 &&
        parsedMonth <= 12;
      const reportingYear = validPeriod ? parsedYear : new Date().getUTCFullYear();
      const reportingMonth = validPeriod ? parsedMonth : new Date().getUTCMonth() + 1;
      const reportingQuarter =
        (Math.floor((reportingMonth - 1) / 3) + 1) as 1 | 2 | 3 | 4;

      const initialRecords = await listKRTcTrackerRecords({
        organizationId: organization.id,
        trackerKey: "megan",
        reportingYear,
        reportingQuarter,
      });

      return (
        <main
          style={runtimeBrandStyle}
          className={`
            ${runtimeThemeClassName}
            mx-auto
            min-h-screen
            w-full
            max-w-none
            space-y-8
            px-4
            py-6
            sm:px-6
            lg:px-8
          `}
        >
          <OrgAdminReturnBar
            organizationId={organization.id}
            visible={canReturnToOrgAdmin}
            showSuperAdmin={isPlatformSuperAdmin}
          />
          <div
            className={`sticky ${
              canReturnToOrgAdmin || isPlatformSuperAdmin
                ? "top-[61px]"
                : "top-0"
            } z-50`}
          >
            <RuntimeNavigation
              {...runtimeNavigationProps}
              selectedSubjectId={params.subjectId}
              selectedRuntimeTab="KRTcMegan"
            />
          </div>
          <KRMeganTcTracker
            organizationId={organization.id}
            reportingYear={reportingYear}
            reportingQuarter={reportingQuarter}
            initialRecords={initialRecords}
            canEdit={canEditCustomTableRows}
            stickyTopPx={canReturnToOrgAdmin || isPlatformSuperAdmin ? 122 : 61}
          />
        </main>
      );
    }

    const selectedTable = customTables.find(

      (table) =>

        resolveRuntimeTabKey(table) === requestedRuntimeTab ||

        table.tableKey === requestedRuntimeTab ||

        table.id === requestedRuntimeTab

    );



    const resolvedRuntimeTabKey = selectedTable

      ? resolveRuntimeTabKey(selectedTable)

      : requestedRuntimeTab;



    const selectedTables = selectedTable

      ? customTables.filter(

          (table) =>

            resolveRuntimeTabKey(table) ===

            resolvedRuntimeTabKey

        )

      : [];



    /* ========================================================

       CascadEffects Client Performance Workspace



       This is a dedicated domain workspace. It must never

       fall through to generic Custom Table row rendering.

       The service independently enforces the CascadEffects

       tenant boundary and Runtime view permission.

    ======================================================== */



    const isClientPerformanceTab =

      organization.id === "e571cd65-b7f8-4669-bb41-370806097792" &&

      requestedRuntimeTab === "client-performance" &&

      selectedTables.some(

        (table) => table.tableKey === "client-performance"

      );



    if (isClientPerformanceTab) {

      let clientPerformanceClients: Awaited<

        ReturnType<typeof listClientPerformanceClients>

      > = [];

      let clientPerformanceWorkspace: Awaited<

        ReturnType<typeof getClientPerformanceWorkspace>

      > | null = null;

      let clientPerformanceError = "";

      let canManageClientPerformance = false;



      try {

        [clientPerformanceClients, canManageClientPerformance] =

          await Promise.all([

            listClientPerformanceClients(organization.id),

            hasPermission(

              organization.id,

              "custom_tables.manage"

            ),

          ]);



        const requestedClientId =

          params.clientPerformanceClientId?.trim();



        const selectedClient =

          clientPerformanceClients.find(

            (client) => client.id === requestedClientId

          ) ?? clientPerformanceClients[0];



        if (!selectedClient) {

          clientPerformanceError =

            "No enabled Client Performance workspaces are available.";

        } else {

          clientPerformanceWorkspace =

            await getClientPerformanceWorkspace(

              organization.id,

              { clientId: selectedClient.id }

            );

        }

      } catch (error) {

        clientPerformanceError =

          error instanceof Error

            ? error.message

            : "The Client Performance workspace could not be loaded.";

      }



      return (

        <main

          style={runtimeBrandStyle}

          className={`

            ${runtimeThemeClassName}

            mx-auto

            min-h-screen

            w-full

            max-w-none

            space-y-8

            px-4

            py-6

            sm:px-6

            lg:px-8

            xl:px-10

          `}

        >

          <OrgAdminReturnBar

            organizationId={organization.id}

            visible={canReturnToOrgAdmin}

          showSuperAdmin={isPlatformSuperAdmin}
/>



          <div

            className={`sticky ${

              canReturnToOrgAdmin ? "top-[61px]" : "top-0"

            } z-40`}

          >

            <RuntimeNavigation

              {...runtimeNavigationProps}

              selectedSubjectId={params.subjectId}

              selectedRuntimeTab={resolvedRuntimeTabKey}

            />

          </div>




                    {clientPerformanceError ? (

            <section

              role="status"

              className="rounded-xl border border-gray-200 bg-white p-6"

            >

              <h1 className="text-xl font-semibold text-[#082550]">

                Client Performance unavailable

              </h1>

              <p className="mt-2 text-sm text-gray-600">

                {clientPerformanceError}

              </p>

            </section>

          ) : clientPerformanceWorkspace ? (

            <ClientPerformanceWorkspace

              organizationId={organization.id}

              clients={clientPerformanceClients}

              initialWorkspace={clientPerformanceWorkspace}

              canManage={canManageClientPerformance}

              organizationName={organization.company_name}

              organizationLogoUrl={organization.logo_url}

            />

          ) : null}

        </main>

      );

    }



    /* ========================================================

       Indie Ortho Overall Practice



       This tenant-specific view is enabled only through the

       organization's enabled Custom Table configuration.

       It reads Amy's existing monthly Runtime Key Results.

    ======================================================== */



    if (

      isIndieOrthoOrganization(organization.id) &&

      requestedRuntimeTab === "overall-practice-performance" &&

      canViewCustomTables &&

      selectedTables.length > 0

    ) {

      const amyRecord = activeMembers.find((record) => {

        const displayName =

          record.user.display_name?.trim().toLowerCase();



        const fullName =

          `${record.user.first_name} ${record.user.last_name}`

            .trim()

            .toLowerCase();



        return (

          displayName === "amy" ||

          fullName === "amy" ||

          displayName?.startsWith("amy ") === true ||

          fullName.startsWith("amy ")

        );

      });



      const amyExecution = amyRecord

        ? await loadRuntimeExecution(

            organization.id,

            amyRecord.user.id,

            performanceMonth

          )

        : null;



      const melissaRecord = activeMembers.find((record) => {

        const displayName =

          record.user.display_name?.trim().toLowerCase();



        const fullName =

          `${record.user.first_name} ${record.user.last_name}`

            .trim()

            .toLowerCase();



        return (

          displayName === "melissa" ||

          fullName === "melissa" ||

          displayName?.startsWith("melissa ") === true ||

          fullName.startsWith("melissa ")

        );

      });



      const melissaExecution = melissaRecord

        ? await loadRuntimeExecution(

            organization.id,

            melissaRecord.user.id,

            performanceMonth

          )

        : null;



      const desiredKeys = new Set<

        PracticePerformanceMetric["key"]

      >([

        "production",

        "collections",

        "starts",

        "same-day-starts",

      ]);



      const metrics: PracticePerformanceMetric[] = [];

      const matchedKeys = new Set<

        PracticePerformanceMetric["key"]

      >();



      if (amyExecution) {

        for (const objective of amyExecution.objectives) {

          for (const keyResult of objective.keyResults) {

            const metricKey = getPracticeMetricKey(

              keyResult.title

            );



            if (

              !metricKey ||

              !desiredKeys.has(metricKey) ||

              matchedKeys.has(metricKey)

            ) {

              continue;

            }



            const progress =

              amyExecution.keyResultProgress.find(

                (item) =>

                  item.performanceInstanceKeyResultId ===

                  keyResult.id

              );



            const previousValue = keyResult.sourceKeyResultId

              ? amyExecution.previousKeyResultValues[

                  keyResult.sourceKeyResultId

                ]

              : undefined;



            metrics.push({

              key: metricKey,

              title: keyResult.title,

              lastMonth: formatPracticeMetricValue(

                previousValue,

                keyResult.measurementType

              ),

              target: formatPracticeMetricValue(

                keyResult.target,

                keyResult.measurementType

              ),

              thisMonth: formatPracticeMetricValue(

                progress?.currentValue,

                keyResult.measurementType

              ),

              score: progress?.score ?? null,

            });



            matchedKeys.add(metricKey);

          }

        }

      }



      if (melissaExecution) {

        for (const objective of melissaExecution.objectives) {

          for (const keyResult of objective.keyResults) {

            const metricKey = getPracticeMetricKey(

              keyResult.title

            );



            if (

              metricKey !== "new-patients-scheduled" ||

              matchedKeys.has(metricKey)

            ) {

              continue;

            }



            const progress =

              melissaExecution.keyResultProgress.find(

                (item) =>

                  item.performanceInstanceKeyResultId ===

                  keyResult.id

              );



            const previousValue = keyResult.sourceKeyResultId

              ? melissaExecution.previousKeyResultValues[

                  keyResult.sourceKeyResultId

                ]

              : undefined;



            metrics.push({

              key: metricKey,

              title: keyResult.title,

              lastMonth: formatPracticeMetricValue(

                previousValue,

                keyResult.measurementType

              ),

              target: formatPracticeMetricValue(

                keyResult.target,

                keyResult.measurementType

              ),

              thisMonth: formatPracticeMetricValue(

                progress?.currentValue,

                keyResult.measurementType

              ),

              score: progress?.score ?? null,

            });



            matchedKeys.add(metricKey);

          }

        }

      }



      const metricOrder: PracticePerformanceMetric["key"][] = [

        "production",

        "collections",

        "starts",

        "same-day-starts",

        "new-patients-scheduled",

      ];



      const orderedMetrics = metricOrder.map((key) =>

        metrics.find((metric) => metric.key === key) ?? {

          key,

          title: {

            production: "TOTAL NET PRODUCTION",

            collections: "TOTAL NET COLLECTIONS",

            starts: "# OF STARTS",

            "same-day-starts": "# OF SAME DAY STARTS",

            "new-patients-scheduled": "# OF NEW PATIENTS SCHEDULED",

          }[key],

          lastMonth: "",

          target: "",

          thisMonth: "",

          score: null,

        }

      );



      /*

       * Keep the existing admin-return permission check and

       * RuntimeNavigation. The special dashboard is rendered

       * only for the enabled Indie Ortho Custom Table.

       */

      return (

        <main

          style={runtimeBrandStyle}

          className={`${runtimeThemeClassName} min-h-screen w-full bg-[#E3E5E8]`}

        >

          <div className="relative z-50">

            <OrgAdminReturnBar

              organizationId={organization.id}

              visible={canReturnToOrgAdmin}

            showSuperAdmin={isPlatformSuperAdmin}
/>

          </div>



          <div className="sticky top-0 z-40 border-b border-black/10 bg-white shadow-sm">

            <RuntimeNavigation

              {...runtimeNavigationProps}

              selectedSubjectId={params.subjectId}

              selectedRuntimeTab={resolvedRuntimeTabKey}

            />

          </div>



          <IndieOrthoOverallPracticePerformance

            organizationId={organization.id}

            performanceMonth={performanceMonth}

            indieOrthoLogoUrl={organization.logo_url}

            metrics={orderedMetrics}

          />

        </main>

      );

    }



    let workspaceMessage = "";

    let tableResults: OperationalTableResult[] = [];



    if (!canViewCustomTables) {

      workspaceMessage =

        "You do not have permission to view operational tables.";

    } else if (selectedTables.length === 0) {

      workspaceMessage =

        "This operational table is unavailable or has been disabled.";

    } else {

      tableResults = await Promise.all(

        selectedTables.map((table) =>

          loadOperationalTableResult(

            organization.id,

            {

              id: table.id,

              tableKey: table.tableKey,

              name: table.name,

              persistenceMode: table.persistenceMode,

            },

            performanceMonthDate,

            canEditCustomTableRows

          )

        )

      );

    }



    const hasMonthlyWorkspace = tableResults.some(

      (result) => result.monthlyWorkspace !== null

    );



    return (

      <main

        style={runtimeBrandStyle}

        className={`

          ${runtimeThemeClassName}

          mx-auto

          min-h-screen

          w-full

          max-w-none

          space-y-8

          px-4

          py-6

          sm:px-6

          lg:px-8

          xl:px-10

        `}

      >

        <OrgAdminReturnBar

          organizationId={organization.id}

          visible={canReturnToOrgAdmin}

        showSuperAdmin={isPlatformSuperAdmin}
/>



        <div

          className={`sticky ${

            canReturnToOrgAdmin ? "top-[61px]" : "top-0"

          } z-40`}

        >

          <RuntimeNavigation

            {...runtimeNavigationProps}

            selectedSubjectId={params.subjectId}

            selectedRuntimeTab={resolvedRuntimeTabKey}

          />

        </div>



        {organization.id === "e571cd65-b7f8-4669-bb41-370806097792" &&
          !selectedTables.some((table) => isAgendaTable(table.tableKey)) && (

          <section className="sticky top-[170px] z-30 overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm md:top-[116px]">

            <div className="relative overflow-hidden bg-[#082550] px-3 py-3 text-white sm:px-4">

              <div

                aria-hidden="true"

                className="pointer-events-none absolute -right-12 -top-16 h-32 w-32 rounded-full bg-white/10 blur-2xl"

              />



              <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">

                <div className="min-w-0 flex-1">

                  <div className="flex min-w-0 items-center gap-2">

                    {organization.logo_url ? (

                      <div className="flex h-8 max-w-[140px] shrink-0 items-center overflow-hidden rounded-md border border-white/15 bg-white/10 px-2">

                        <img

                          src={organization.logo_url}

                          alt={`${organization.company_name} logo`}

                          className="block max-h-6 max-w-[120px] w-auto object-contain object-left"

                        />

                      </div>

                    ) : null}



                    <p className="min-w-0 truncate text-[9px] font-bold uppercase tracking-[0.16em] text-[#B4C2D1]">

                      {organization.company_name}

                    </p>

                  </div>



                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">

                    <h1 className="text-xl font-black leading-none tracking-tight sm:text-2xl">

                      {selectedTables.length > 1

                        ? resolvedRuntimeTabKey

                        : selectedTable?.name ?? "Custom Table"}

                    </h1>

                    {selectedTables.length === 1 &&
                      !(["VA Roster", "VA List"].includes(selectedTables[0].name)) && (
                        <p className="text-xs font-semibold text-[#E26D5C] sm:text-sm">
                          Organization Performance
                        </p>
                      )}

                  </div>

                </div>



                <div className="ml-1 flex h-[52px] min-w-[80px] shrink-0 items-center justify-end overflow-hidden px-0 py-0">

                  <img

                    src="/logos/CECleanlogo.webp"

                    alt="CascadEffects"

                    className="block h-[50px] w-auto max-w-[100px] object-contain"

                  />

                </div>

              </div>

            </div>



            <div className="border-t border-border/70 bg-card px-3 py-1.5 sm:px-4">

              <div className="flex flex-wrap items-center justify-between gap-2">

                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#082550]">

                  Organization Performance

                </p>



                {selectedTables.some(

                  (table) => table.persistenceMode === "monthly"

                ) && (

                  <p className="text-[10px] font-medium text-muted-foreground">

                    Performance month: {performanceMonth}

                  </p>

                )}

              </div>

            </div>

          </section>

        )}



        {organization.id !== "e571cd65-b7f8-4669-bb41-370806097792" &&
          !selectedTables.some((table) => isAgendaTable(table.tableKey)) && (

          <section className="space-y-2">

            <p className="text-sm font-medium text-muted-foreground">

              Operational Workspace

            </p>



            <h1 className="text-3xl font-semibold tracking-tight">

              {selectedTables.length > 1

                ? resolvedRuntimeTabKey

                : selectedTable?.name ?? "Custom Table"}

            </h1>



            {selectedTables.length === 1 &&

              selectedTables[0].description && (

                <p className="max-w-3xl text-sm text-muted-foreground">

                  {selectedTables[0].description}

                </p>

              )}



            {selectedTables.some(

              (table) => table.persistenceMode === "monthly"

            ) && (

              <p className="text-sm text-muted-foreground">

                Performance month: {performanceMonth}

              </p>

            )}

          </section>

        )}



        {organization.id === "e571cd65-b7f8-4669-bb41-370806097792" &&

          !selectedTables.some((table) => isAgendaTable(table.tableKey)) &&

          selectedTables.length === 1 &&

          selectedTables[0].description && (

            <p className="max-w-3xl text-sm text-muted-foreground">

              {selectedTables[0].description}

            </p>

          )}



        {workspaceMessage ? (

          <section

            role="status"

            className="rounded-xl border border-gray-200 bg-white p-6"

          >

            <h2 className="font-semibold text-gray-950">

              Workspace unavailable

            </h2>



            <p className="mt-2 text-sm text-gray-600">

              {workspaceMessage}

            </p>

          </section>

        ) : (

          <div className="space-y-8">

            {tableResults.map((result) => {

              if (result.error) {

                return (

                  <section

                    key={result.tableId}

                    role="status"

                    className="rounded-xl border border-gray-200 bg-white p-6"

                  >

                    <h2 className="font-semibold text-gray-950">

                      {result.tableName}

                    </h2>



                    <p className="mt-2 text-sm text-gray-600">

                      {result.error}

                    </p>

                  </section>

                );

              }



              if (result.persistenceMode === "monthly") {

                if (!result.monthlyWorkspace) {

                  return null;

                }



                return (

                  <section

                    key={result.tableId}

                    className="space-y-3"

                  >

                    {selectedTables.length > 1 && (

                      <h2 className="text-xl font-semibold">

                        {result.tableName}

                      </h2>

                    )}



                    <CustomTableMonthlyWorkspace

                      organizationId={organization.id}

                      tableDefinitionId={result.tableId}

                      initialWorkspace={result.monthlyWorkspace}

                      canEditRows={canEditCustomTableRows}

                    />

                  </section>

                );

              }



              return (

                <section

                  key={result.tableId}

                  className="space-y-3"

                >

                  {selectedTables.length > 1 && (

                    <h2 className="text-xl font-semibold">

                      {result.tableName}

                    </h2>

                  )}



                  {isAgendaTable(result.tableKey) ? (

                    <AgendaOperationalWorkspace

                      organizationId={organization.id}

                      tableDefinitionId={result.tableId}

                      tableName={result.tableName}

                      organizationName={organization.company_name}

                      organizationLogoUrl={organization.logo_url}

                      initialRows={result.persistentRows}

                      canEditRows={canEditCustomTableRows}

                      includeEvents={
                        !isIndieOrthoOrganization(organization.id) &&
                        !isAutographOrthoOrganization(organization.id) &&
                        !isPROrganization
                      }

                    />

                  ) : (

                    <CustomTableOperationalWorkspace

                      organizationId={organization.id}

                      tableDefinitionId={result.tableId}

                      tableName={result.tableName}

                      columns={result.columns}

                      initialRows={result.persistentRows}

                      canEditRows={canEditCustomTableRows}

                    />

                  )}

                </section>

              );

            })}

          </div>

        )}



        {hasMonthlyWorkspace && (

          <p className="text-xs text-muted-foreground">

            Monthly operational data remains associated with its

            selected performance month.

          </p>

        )}

      </main>

    );

  }



  /* ========================================================
     RETAIN Shared Identity Runtime

     Shared identities use the same Runtime Performance Sheet
     presentation as individual members, with a dedicated
     identity-owned save path.
  ======================================================== */

  if (params.sharedIdentityKey) {
    const allowedIdentityKeys = [
      "sales",
      "client_success",
      "patient_success",
      "social_media",
    ] as const;

    if (
      !isRetainOrganization ||
      !allowedIdentityKeys.includes(
        params.sharedIdentityKey as (typeof allowedIdentityKeys)[number]
      )
    ) {
      // A shared-identity URL is valid only within RETAIN. If a stale
      // identity parameter is carried into another organization's Runtime,
      // remove it and let that organization's normal landing-tab resolution run.
      const query = new URLSearchParams({
        organizationId: organization.id,
        performanceMonth,
      });

      redirect(`/runtime?${query.toString()}`);
    }

    const identityKey =
      params.sharedIdentityKey as (typeof allowedIdentityKeys)[number];

    const sharedExecution = await loadRetainSharedRuntimeExecution(
      identityKey,
      performanceMonth
    );

    const sharedIdentity = retainSharedIdentities.find(
      (identity) => identity.identityKey === identityKey
    );

    if (!sharedExecution) {
      return (
        <main style={runtimeBrandStyle} className={`${runtimeThemeClassName} min-h-screen bg-background`}>
          <OrgAdminReturnBar
            organizationId={organization.id}
            visible={canReturnToOrgAdmin}
            showSuperAdmin={isPlatformSuperAdmin}
          />
          <div className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 xl:px-10">
            <RuntimeNavigation
              {...runtimeNavigationProps}
              selectedSharedIdentityKey={identityKey}
            />
            <section className="rounded-xl border border-border/80 bg-card p-6 shadow-sm">
              <h1 className="text-xl font-semibold text-[#082550]">
                Performance Sheet not available
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                No Performance Instance is available for {sharedIdentity?.displayName ?? "this shared identity"} in {performanceMonth}. Historical months are not automatically recreated from current OKRs.
              </p>
            </section>
          </div>
        </main>
      );
    }

    return (
      <div style={runtimeBrandStyle} className={`${runtimeThemeClassName} min-h-screen`}>
        <OrgAdminReturnBar
          organizationId={organization.id}
          visible={canReturnToOrgAdmin}
          showSuperAdmin={isPlatformSuperAdmin}
        />
        <PerformanceSheet
          document={sharedExecution.performanceSheet.document}
          objectives={sharedExecution.objectives}
          keyResultProgress={sharedExecution.keyResultProgress}
          organizationId={organization.id}
          organization={organization}
          performanceInstanceId={sharedExecution.performanceInstance.id}
          performanceInstance={sharedExecution.performanceInstance}
          subject={null}
          executionMode="shared_identity"
          sharedIdentity={{
            id: sharedExecution.subject.id,
            identityKey: sharedExecution.subject.identityKey,
            displayName: sharedIdentity?.displayName ?? sharedExecution.subject.displayName,
          }}
          sharedIdentities={retainSharedIdentities}
          members={performanceMembers}
          previousKeyResultValues={sharedExecution.previousKeyResultValues}
          previousKeyResultScores={sharedExecution.previousKeyResultScores}
          performanceMonths={sharedExecution.performanceMonths}
          operationalTables={operationalTables}
          navigationTabs={savedNavigationTabs}
          stickyReturnBarVisible={canReturnToOrgAdmin}
        />
      </div>
    );
  }

  /* ========================================================

     Organization Dashboard

  ======================================================== */



  if (!params.subjectId) {

    // Dashboard data is only required by the organization Dashboard.
    // Individual Member Runtime does not render RuntimeOverview.
    // Resolve RETAIN's canonical shared identity IDs, keys, and display names
    // in this Server Component. The dashboard service remains client-safe and
    // receives only the plain identity data needed to build report rows.
    const retainIdentityContexts = isRetainOrganization
      ? await loadAllRetainSharedPerformanceIdentities()
      : [];

    const dashboard = await loadDashboard(
      organization.id,
      performanceMonth,
      organization.timezone,
      members,
      retainIdentityContexts.map(({ identity }) => ({
        id: identity.id,
        identityKey: identity.identity_key,
        displayName: identity.display_name,
      }))
    );

    const hasRuntimeTopBar = canReturnToOrgAdmin || isPlatformSuperAdmin;
    const navigationStickyTop = hasRuntimeTopBar ? "top-[61px]" : "top-0";

    return (
      <main
        style={runtimeBrandStyle}
        className={`${runtimeThemeClassName} min-h-screen w-full max-w-none space-y-4 bg-background px-3 py-4 sm:px-4 lg:px-5`}
      >
        <OrgAdminReturnBar
          organizationId={organization.id}
          visible={canReturnToOrgAdmin}
          showSuperAdmin={isPlatformSuperAdmin}
        />

        <div className={`sticky ${navigationStickyTop} z-50`}>
          <RuntimeNavigation {...runtimeNavigationProps} />
        </div>

        <RuntimeOverview
            dashboard={dashboard}
            organizationId={organization.id}
            organizationName={organization.company_name}
            organizationLogoUrl={
              isKROrganization
                ? "/logos/kirkland-redmond.webp"
                : organization.logo_url
            }
            performanceMonth={performanceMonth}
            lastUpdatedAt={new Date().toISOString()}
            primaryColor={runtimePrimaryColor}
            stickyTopClassName={
              hasRuntimeTopBar
                ? "top-[170px] md:top-[131px]"
                : "top-[109px] md:top-[70px]"
            }
          />
      </main>
    );

  }



  /* ========================================================

     Selected Member Runtime

  ======================================================== */



  const selectedMemberRecord = members.find(

    (record) => record.user.id === params.subjectId

  );

  if (

    !selectedMemberRecord ||

    selectedMemberRecord.user.is_active === false ||

    selectedMemberRecord.membership?.is_performance_participant === false

  ) {

    return (

      <main

        style={runtimeBrandStyle}

        className={`${runtimeThemeClassName} min-h-screen bg-background`}

      >

        <OrgAdminReturnBar

          organizationId={organization.id}

          visible={canReturnToOrgAdmin}

          showSuperAdmin={isPlatformSuperAdmin}

        />

        <RuntimeNavigation

          {...runtimeNavigationProps}

          selectedSubjectId={undefined}

        />

        <section className="mx-auto max-w-5xl p-8">

          <h1 className="text-2xl font-semibold">

            Individual Performance Unavailable

          </h1>

          <p className="mt-2 text-sm text-muted-foreground">

            Individual Performance is not enabled for this organization membership.

            The user can still access the organization and its available OKR features.

          </p>

        </section>

      </main>

    );

  }


  const runtimeExecution = await loadRuntimeExecution(

    organization.id,

    params.subjectId,

    performanceMonth

  );



  /* ========================================================

     Runtime Execution Required

  ======================================================== */



  if (!runtimeExecution) {

    return (

      <main

        style={runtimeBrandStyle}

        className={`

          ${runtimeThemeClassName}

          min-h-screen

          bg-background

        `}

      >

        <OrgAdminReturnBar

          organizationId={organization.id}

          visible={canReturnToOrgAdmin}

        showSuperAdmin={isPlatformSuperAdmin}
/>



        <RuntimeNavigation

          {...runtimeNavigationProps}

          selectedSubjectId={params.subjectId}

        />



        <div className="mx-auto max-w-5xl p-8">

          <h1 className="text-2xl font-semibold">

            Performance Sheet not available

          </h1>



          <p className="mt-2 text-sm text-muted-foreground">

            Runtime could not create or load the Performance

            Sheet for this member and performance month.

          </p>



          <div className="mt-6 rounded-lg border bg-muted/30 p-4">

            <div className="grid gap-3 text-sm">

              <div>

                <span className="font-medium">Member:</span>{" "}

                {params.subjectId}

              </div>



              <div>

                <span className="font-medium">

                  Performance Month:

                </span>{" "}

                {performanceMonth}

              </div>



              <div>

                <span className="font-medium">

                  Organization:

                </span>{" "}

                {organization.id}

              </div>

            </div>

          </div>

        </div>

      </main>

    );

  }



  /* ========================================================

     Member Performance Sheet



     PerformanceSheet owns its existing Runtime navigation.

  ======================================================== */



  return (

    <div

      style={runtimeBrandStyle}

      className={`${runtimeThemeClassName} min-h-screen`}

    >

      <OrgAdminReturnBar

        organizationId={organization.id}

        visible={canReturnToOrgAdmin}

      showSuperAdmin={isPlatformSuperAdmin}
/>



      <PerformanceSheet

        document={runtimeExecution.performanceSheet.document}

        objectives={runtimeExecution.objectives}

        keyResultProgress={runtimeExecution.keyResultProgress}

        organizationId={organization.id}

        organization={organization}

        performanceInstanceId={

          runtimeExecution.performanceInstance.id

        }

        performanceInstance={runtimeExecution.performanceInstance}

        subject={runtimeExecution.subject}

        members={performanceMembers}

        previousKeyResultValues={

          runtimeExecution.previousKeyResultValues

        }

        performanceMonths={runtimeExecution.performanceMonths}

        operationalTables={operationalTables}
        navigationTabs={savedNavigationTabs}
        stickyReturnBarVisible={canReturnToOrgAdmin}

      />

    </div>

  );

}