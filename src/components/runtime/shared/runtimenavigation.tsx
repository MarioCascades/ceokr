"use client";

import Image from "next/image";
import type {
  UserManagementRecord,
} from "@/lib/types/domain/usermanagement";

import type {
  RuntimeNavigationTab,
} from "@/lib/types/domain/runtimenavigationtab";

interface RuntimeOperationalTableTab {
  id: string;
  tableKey: string;
  runtimeTabKey: string;
  name: string;
}

interface RuntimeSharedIdentityTab {
  identityKey: "sales" | "client_success" | "patient_success" | "social_media";
  displayName: string;
}

interface RuntimeNavigationProps {
  organizationId: string;
  organizationLogoUrl?: string | null;
  members: UserManagementRecord[];
  selectedSubjectId?: string;
  selectedSharedIdentityKey?: RuntimeSharedIdentityTab["identityKey"];
  sharedIdentities?: RuntimeSharedIdentityTab[];
  performanceMonth: string;
  performanceMonths: string[];
  tabOrder?: string[];
  navigationTabs: RuntimeNavigationTab[];
  operationalTables?: RuntimeOperationalTableTab[];
  selectedRuntimeTab?: string;
}

/* ==========================================================
   Helpers
========================================================== */

function getDisplayName(
  record: UserManagementRecord
): string {
  return (
    record.user.display_name?.trim() ||
    `${record.user.first_name} ${record.user.last_name}`.trim() ||
    record.user.email
  );
}

/* ==========================================================
   Performance Month Helpers

   Runtime exposes the current month, the previous 15 months,
   and all months through December of the following calendar
   year. This keeps historical review available while allowing
   users to select and prepare future performance months.
========================================================== */

function getCurrentPerformanceMonth(): string {
  const now = new Date();

  return [
    now
      .getUTCFullYear()
      .toString()
      .padStart(4, "0"),
    (
      now.getUTCMonth() + 1
    )
      .toString()
      .padStart(2, "0"),
    "01",
  ].join("-");
}

function addMonths(
  performanceMonth: string,
  amount: number
): string {
  const date = new Date(
    `${performanceMonth}T00:00:00Z`
  );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return performanceMonth;
  }

  date.setUTCMonth(
    date.getUTCMonth() + amount
  );

  return [
    date
      .getUTCFullYear()
      .toString()
      .padStart(4, "0"),
    (
      date.getUTCMonth() + 1
    )
      .toString()
      .padStart(2, "0"),
    "01",
  ].join("-");
}

function getAvailablePerformanceMonths(): string[] {
  const currentMonth =
    getCurrentPerformanceMonth();

  const startMonth =
    addMonths(currentMonth, -15);

  const currentDate = new Date(
    `${currentMonth}T00:00:00Z`
  );

  const endMonth = [
    (currentDate.getUTCFullYear() + 1)
      .toString()
      .padStart(4, "0"),
    "12",
    "01",
  ].join("-");

  const [startYear, startMonthNumber] =
    startMonth.split("-").map(Number);

  const [endYear, endMonthNumber] =
    endMonth.split("-").map(Number);

  const monthCount =
    (endYear - startYear) * 12 +
    (endMonthNumber - startMonthNumber) +
    1;

  return Array.from(
    { length: monthCount },
    (_, index) =>
      addMonths(startMonth, index)
  ).reverse();
}

function formatMonthName(
  month: number
): string {
  const date =
    new Date(
      Date.UTC(
        2026,
        month - 1,
        1
      )
    );

  return new Intl.DateTimeFormat(
    "en-US",
    {
      month: "long",
      timeZone: "UTC",
    }
  ).format(date);
}

function getYear(
  performanceMonth: string
): string {
  return performanceMonth.slice(
    0,
    4
  );
}

function getMonthNumber(
  performanceMonth: string
): string {
  return performanceMonth.slice(
    5,
    7
  );
}

function normalizeOperationalKey(
  value: string
): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
}

function getOperationalTableDisplayName(
  table: RuntimeOperationalTableTab
): string {
  const keys = [
    table.tableKey,
    table.runtimeTabKey,
  ].map(normalizeOperationalKey);

  if (
    keys.includes("va-list") ||
    keys.includes("va-roster")
  ) {
    return "VA Roster";
  }

  if (keys.includes("recruitment-updates")) {
    return "Recruitment Updates";
  }

  return table.name;
}

/* ==========================================================
   Runtime URL
========================================================== */

function buildRuntimeHref(
  organizationId: string,
  subjectId: string | undefined,
  performanceMonth: string,
  runtimeTab?: string,
  sharedIdentityKey?: string
): string {
  const params =
    new URLSearchParams();

  params.set(
    "organizationId",
    organizationId
  );

  if (subjectId) {
    params.set(
      "subjectId",
      subjectId
    );
  }

  params.set(
    "performanceMonth",
    performanceMonth
  );

  if (runtimeTab) {
    params.set(
      "runtimeTab",
      runtimeTab
    );
  }

  if (sharedIdentityKey) {
    params.set("sharedIdentityKey", sharedIdentityKey);
  }

  return `/runtime?${params.toString()}`;
}

/* ==========================================================
   Runtime Navigation
========================================================== */

export default function RuntimeNavigation({
  organizationId,
  organizationLogoUrl,
  members,
  selectedSubjectId,
  selectedSharedIdentityKey,
  sharedIdentities = [],
  performanceMonth,
  performanceMonths,
  tabOrder,
  navigationTabs,
  operationalTables = [],
  selectedRuntimeTab,
}: RuntimeNavigationProps) {
  const isPROrganization =
    organizationId === "a8bbc3bb-0ae8-437f-baf9-7b0124c61645";

  /*
   * Navigation configuration is resolved by the Runtime server
   * page and passed into this component. This avoids a second
   * client-side request after the page has already loaded.
   *
   * Hidden tabs remain persisted but are excluded from the
   * active navigation order. An empty configuration retains
   * the existing default tab-order behavior.
   */

  const hasSavedNavigationConfiguration =
    navigationTabs.length > 0;

  const configuredTabOrder =
    hasSavedNavigationConfiguration
      ? navigationTabs
          .filter((tab) => !tab.isHidden)
          .sort(
            (first, second) =>
              first.position - second.position
          )
          .map((tab) => tab.tabKey)
      : tabOrder ?? [];

  /*
   * The navigation provides the current month, previous 15
   * months, and the remainder of the following calendar year,
   * regardless of whether a Performance Instance already exists.
   */

  const availablePerformanceMonths =
    getAvailablePerformanceMonths();

  /*
   * Dashboard and Member tabs retain their performance-month
   * selector. Recruitment also retains its monthly selector.
   *
   * VA Roster, Agenda, and Client Performance are current-state
   * operational experiences and must not show the selector.
   *
   * Recruitment Updates is recognized as a monthly workflow
   * even when its configured key differs from "recruitment".
   */

  const showPerformanceMonthSelector = (() => {
    if (!selectedRuntimeTab) {
      return true;
    }

    const selectedRuntimeTabKey =
      normalizeOperationalKey(
        selectedRuntimeTab
      );

    const monthlyRecruitmentKeys = new Set([
      "recruitment",
      "recruitment-updates",
    ]);

    /*
     * Recruitment may use either "recruitment" or
     * "recruitment-updates" as its configured key.
     * Treat those keys as equivalent for selector visibility
     * without changing the actual navigation URL.
     */

    const isRecruitmentKey =
      monthlyRecruitmentKeys.has(
        selectedRuntimeTabKey
      );

    const selectedTables =
      operationalTables.filter(
        (table) => {
          const tableKeys = [
            table.tableKey,
            table.runtimeTabKey,
          ]
            .filter(Boolean)
            .map(normalizeOperationalKey);

          const primaryTabKey =
            normalizeOperationalKey(
              table.runtimeTabKey?.trim() ||
                table.tableKey
            );

          return (
            primaryTabKey ===
              selectedRuntimeTabKey ||
            (
              isRecruitmentKey &&
              tableKeys.some((key) =>
                monthlyRecruitmentKeys.has(key)
              )
            )
          );
        }
      );

    return selectedTables.some(
      (table) =>
        [
          table.tableKey,
          table.runtimeTabKey,
        ]
          .filter(Boolean)
          .map(normalizeOperationalKey)
          .some((key) =>
            monthlyRecruitmentKeys.has(key)
          )
    );
  })();

  const currentYear =
    getYear(
      performanceMonth
    );

  const currentMonth =
    getMonthNumber(
      performanceMonth
    );

  /* ========================================================
     Available Years
  ======================================================== */

  const availableYears =
    Array.from(
      new Set(
        availablePerformanceMonths.map(
          (month) =>
            getYear(month)
        )
      )
    ).sort(
      (a, b) =>
        Number(b) -
        Number(a)
    );

  /* ========================================================
     Available Months For Selected Year
  ======================================================== */

  const availableMonthsForYear =
    availablePerformanceMonths
      .filter(
        (month) =>
          getYear(month) ===
          currentYear
      )
      .map(
        (month) =>
          getMonthNumber(month)
      )
      .sort(
        (a, b) =>
          Number(a) -
          Number(b)
      );

  /* ========================================================
     Dashboard URL
  ======================================================== */

  const dashboardHref = (() => {
    const params = new URLSearchParams({
      organizationId,
      performanceMonth,
      dashboard: "1",
    });

    return `/runtime?${params.toString()}`;
  })();

  /* ========================================================
     Unified Runtime Tab Order

     Runtime navigation is organization-configurable.

     Stable navigation keys:

       dashboard
       member:<user-id>
       <runtime-tab-key>

     Operational tabs are included only when supplied by
     Runtime. Their availability is controlled by the enabled
     Custom Table definitions supplied by the Runtime page.

     Hidden tabs are excluded from the saved order.
     Active tabs missing from the saved order are appended.
  ======================================================== */

  const operationalTabKeys =
    operationalTables.map(
      (table) =>
        table.runtimeTabKey ||
        table.tableKey
    );

  /*
   * IMPORTANT:
   *
   * Dashboard is no longer added unconditionally.
   *
   * If an organization has a saved navigation configuration,
   * Dashboard is included only when it exists in the active
   * configured tab order.
   *
   * This prevents a hidden Dashboard tab from being appended
   * again as a missing default tab.
   */

  const currentTabKeys = [
    ...(
      !hasSavedNavigationConfiguration ||
      configuredTabOrder.includes("dashboard")
        ? ["dashboard"]
        : []
    ),

    ...members.map(
      (member) =>
        `member:${member.user.id}`
    ),

    ...sharedIdentities.map(
      (identity) => `identity:${identity.identityKey}`
    ),

    ...operationalTabKeys,
  ];

  const orderedTabKeys = [
    ...configuredTabOrder,

    ...currentTabKeys.filter(
      (tabKey) =>
        !configuredTabOrder.includes(
          tabKey
        )
    ),
  ].filter(
    (tabKey, index, all) =>
      currentTabKeys.includes(
        tabKey
      ) &&
      all.indexOf(tabKey) ===
        index
  );

  const orderedMembers =
    members;

  /* ========================================================
     Year Change
  ======================================================== */

  function handleYearChange(
    event: React.ChangeEvent<HTMLSelectElement>
  ) {
    const selectedYear =
      event.target.value;

    if (
      !selectedYear
    ) {
      return;
    }

    /*
     * Keep the current month if it exists in the selected
     * year. Otherwise select the first valid month available
     * in that year.
     */

    const currentMonthStillValid =
      availablePerformanceMonths.includes(
        `${selectedYear}-${currentMonth}-01`
      ) ||
      availablePerformanceMonths.includes(
        `${selectedYear}-${currentMonth}`
      );

    let nextMonth =
      currentMonth;

    if (
      !currentMonthStillValid
    ) {
      const firstAvailable =
        availablePerformanceMonths.find(
          (month) =>
            getYear(month) ===
            selectedYear
        );

      if (
        firstAvailable
      ) {
        nextMonth =
          getMonthNumber(
            firstAvailable
          );
      }
    }

    const nextPerformanceMonth =
      `${selectedYear}-${nextMonth}`;

    window.location.href =
      buildRuntimeHref(
        organizationId,
        selectedRuntimeTab
          ? undefined
          : selectedSubjectId,
        nextPerformanceMonth,
        selectedRuntimeTab,
        selectedSharedIdentityKey
      );
  }

  /* ========================================================
     Month Change
  ======================================================== */

  function handleMonthChange(
    event: React.ChangeEvent<HTMLSelectElement>
  ) {
    const selectedMonth =
      event.target.value;

    if (
      !selectedMonth
    ) {
      return;
    }

    const nextPerformanceMonth =
      `${currentYear}-${selectedMonth}`;

    /*
     * Only allow months included in the Runtime month range.
     */

    const normalizedMonth =
      `${nextPerformanceMonth}-01`;

    if (
      !availablePerformanceMonths.includes(
        normalizedMonth
      )
    ) {
      return;
    }

    window.location.href =
      buildRuntimeHref(
        organizationId,
        selectedRuntimeTab
          ? undefined
          : selectedSubjectId,
        nextPerformanceMonth,
        selectedRuntimeTab,
        selectedSharedIdentityKey
      );
  }

  return (
    <nav
      aria-label="Performance navigation"
      className="
        overflow-hidden
        rounded-xl
        border
        border-border/80
        bg-card
        shadow-sm
      "
    >
      <div
        className="
          flex
          flex-wrap
          items-center
          gap-2
          border-b
          border-border/70
          bg-card
          px-2
          py-2
          sm:px-3
          md:gap-1
          lg:px-4
        "
      >
        {/* Platform Label */}

        <div
          className="
            flex
            w-full
            min-w-0
            shrink-0
            items-center
            justify-between
            gap-3
            rounded-md
            border-b
            border-border/70
            bg-white
            px-3
            py-2
            sm:w-auto
            sm:min-w-[190px]
            sm:border-b-0
            sm:border-r
            sm:pr-4
            md:mr-1
          "
        >
          <Image
            src="/logos/headwaters-logo-navy.webp"
            alt="Headwaters"
            width={180}
            height={60}
            priority
            className={`
              h-auto
              object-contain
              ${
                organizationId === "717ac467-67e6-40e6-b6e8-16da9c3270c6" &&
                !selectedSubjectId &&
                !selectedRuntimeTab
                  ? "w-[126px]"
                  : "w-[138px]"
              }
            `}
          />
        </div>

        {/* Unified Runtime Tabs */}

        {orderedTabKeys.map(
          (tabKey) => {
            if (
              tabKey ===
              "dashboard"
            ) {
              const isSelected =
                !selectedSubjectId &&
                !selectedRuntimeTab &&
                !selectedSharedIdentityKey;

              return (
                <a
                  key="dashboard"
                  href={
                    dashboardHref
                  }
                  aria-current={
                    isSelected
                      ? "page"
                      : undefined
                  }
                  className={`
                    relative
                    shrink-0
                    rounded-lg
                    px-3
                    py-1.5
                    text-xs
                    font-semibold
                    transition-all
                    duration-200
                    ${
                      isSelected
                        ? isPROrganization
                          ? "bg-[#036E61] text-white shadow-sm"
                          : "bg-primary text-primary-foreground shadow-sm"
                        : isPROrganization
                          ? "text-[#272D2C] hover:bg-[#036E61]/10 hover:text-[#036E61]"
                          : "text-foreground hover:bg-accent hover:text-accent-foreground"
                    }
                  `}
                >
                  Dashboard

                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className={`
                        absolute
                        inset-x-3
                        -bottom-1.5
                        h-0.5
                        rounded-full
                        ${isPROrganization ? "bg-[#036E61]" : "bg-primary"}
                      `}
                    />
                  )}
                </a>
              );
            }

            if (
              tabKey.startsWith(
                "member:"
              )
            ) {
              const member =
                orderedMembers.find(
                  (item) =>
                    `member:${item.user.id}` ===
                    tabKey
                );

              if (!member) {
                return null;
              }

              const href =
                buildRuntimeHref(
                  organizationId,
                  member.user.id,
                  performanceMonth
                );

              const isSelected =
                selectedSubjectId ===
                  member.user.id &&
                !selectedRuntimeTab;

              return (
                <a
                  key={
                    tabKey
                  }
                  href={
                    href
                  }
                  aria-current={
                    isSelected
                      ? "page"
                      : undefined
                  }
                  className={`
                    shrink-0
                    rounded-lg
                    px-3
                    py-1.5
                    text-xs
                    font-semibold
                    transition-all
                    duration-200
                    ${
                      isSelected
                        ? isPROrganization
                          ? "bg-[#036E61] text-white shadow-sm"
                          : "bg-primary text-primary-foreground shadow-sm"
                        : isPROrganization
                          ? "text-[#272D2C] hover:bg-[#036E61]/10 hover:text-[#036E61]"
                          : "text-foreground hover:bg-accent hover:text-accent-foreground"
                    }
                  `}
                >
                  {
                    getDisplayName(
                      member
                    )
                  }
                </a>
              );
            }

            if (tabKey.startsWith("identity:")) {
              const identityKey = tabKey.slice("identity:".length) as RuntimeSharedIdentityTab["identityKey"];
              const identity = sharedIdentities.find(
                (item) => item.identityKey === identityKey
              );

              if (!identity) return null;

              const href = buildRuntimeHref(
                organizationId,
                undefined,
                performanceMonth,
                undefined,
                identity.identityKey
              );

              const isSelected = selectedSharedIdentityKey === identity.identityKey;

              return (
                <a
                  key={tabKey}
                  href={href}
                  aria-current={isSelected ? "page" : undefined}
                  className={`
                    shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold
                    transition-all duration-200
                    ${isSelected
                      ? isPROrganization
                        ? "bg-[#036E61] text-white shadow-sm"
                        : "bg-primary text-primary-foreground shadow-sm"
                      : isPROrganization
                        ? "text-[#272D2C] hover:bg-[#036E61]/10 hover:text-[#036E61]"
                        : "text-foreground hover:bg-accent hover:text-accent-foreground"}
                  `}
                >
                  {identity.displayName}
                </a>
              );
            }

            const operationalTable =
              operationalTables.find(
                (table) =>
                  (
                    table.runtimeTabKey ||
                    table.tableKey
                  ) === tabKey
              );

            if (operationalTable) {
              const runtimeTabKey =
                operationalTable.runtimeTabKey ||
                operationalTable.tableKey;

              const href =
                buildRuntimeHref(
                  organizationId,
                  undefined,
                  performanceMonth,
                  runtimeTabKey
                );

              const isSelected =
                selectedRuntimeTab ===
                runtimeTabKey;

              return (
                <a
                  key={`operational:${operationalTable.id}`}
                  href={
                    href
                  }
                  aria-current={
                    isSelected
                      ? "page"
                      : undefined
                  }
                  className={`
                    shrink-0
                    rounded-lg
                    px-3
                    py-1.5
                    text-xs
                    font-semibold
                    transition-all
                    duration-200
                    ${
                      isSelected
                        ? isPROrganization
                          ? "bg-[#036E61] text-white shadow-sm"
                          : "bg-primary text-primary-foreground shadow-sm"
                        : isPROrganization
                          ? "text-[#272D2C] hover:bg-[#036E61]/10 hover:text-[#036E61]"
                          : "text-foreground hover:bg-accent hover:text-accent-foreground"
                    }
                  `}
                >
                  {getOperationalTableDisplayName(operationalTable)}
                </a>
              );
            }

            return null;
          }
        )}

        {showPerformanceMonthSelector && (
          <>
            {/* Performance Month */}

            <div
              className="
                flex
                w-full
                shrink-0
                items-center
                gap-2
                border-t
                border-border/70
                pt-2
                md:ml-auto
                md:w-auto
                md:border-t-0
                md:border-l
                md:pl-3
                md:pt-0
              "
            >
              <div
                className="
                  hidden
                  shrink-0
                  lg:block
                "
              >
                <p
                  className={`
                    text-[9px]
                    font-bold
                    uppercase
                    tracking-[0.14em]
                    ${isPROrganization ? "text-[#272D2C]" : "text-muted-foreground"}
                  `}
                >
                  Performance Month
                </p>
              </div>

              {/* Year Selector */}

              <label
                htmlFor="runtime-performance-year"
                className="sr-only"
              >
                Select performance year
              </label>

              <select
                id="runtime-performance-year"
                value={
                  currentYear
                }
                onChange={
                  handleYearChange
                }
                className={`
                  rounded-lg
                  border
                  ${isPROrganization ? "border-[#036E61] bg-[#036E61] text-white" : "border-input bg-background text-primary"}
                  px-2.5
                  py-1.5
                  text-xs
                  font-bold
                  outline-none
                  transition-all
                  duration-200
                  ${isPROrganization ? "focus:border-[#036E61] focus:ring-[#036E61]/20" : "focus:border-primary focus:ring-primary/10"}
                  focus:ring-2
                `}
              >
                {availableYears.map(
                  (year) => (
                    <option
                      key={
                        year
                      }
                      value={
                        year
                      }
                    >
                      {
                        year
                      }
                    </option>
                  )
                )}
              </select>

              {/* Month Selector */}

              <label
                htmlFor="runtime-performance-month"
                className="sr-only"
              >
                Select performance month
              </label>

              <select
                id="runtime-performance-month"
                value={
                  currentMonth
                }
                onChange={
                  handleMonthChange
                }
                className={`
                  min-w-0
                  rounded-lg
                  border
                  ${isPROrganization ? "border-[#036E61] bg-[#036E61] text-white" : "border-input bg-background text-primary"}
                  px-2.5
                  py-1.5
                  text-xs
                  font-bold
                  outline-none
                  transition-all
                  duration-200
                  ${isPROrganization ? "focus:border-[#036E61] focus:ring-[#036E61]/20" : "focus:border-primary focus:ring-primary/10"}
                  focus:ring-2
                  md:w-[130px]
                `}
              >
                {availableMonthsForYear.map(
                  (month) => (
                    <option
                      key={
                        month
                      }
                      value={
                        month
                      }
                    >
                      {
                        formatMonthName(
                          Number(month)
                        )
                      }
                    </option>
                  )
                )}
              </select>
            </div>
          </>
        )}
      </div>
    </nav>
  );
}