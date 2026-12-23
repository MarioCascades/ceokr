import type {
  DashboardData,
} from "@/services/dashboard.service";

interface RuntimeOverviewProps {
  dashboard: DashboardData;
  organizationId: string;
  organizationName: string;
  organizationLogoUrl?: string | null;
  performanceMonth: string;
  lastUpdatedAt: string;
  primaryColor: string;
  stickyTopClassName: string;
}

function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

function formatKeyResultValue(
  value: number | string | null,
  measurementType?: "percentage" | "numeric" | "financial"
): string {
  if (value === null || value === undefined) return "—";

  const text = String(value).trim();
  if (!text) return "—";

  if (measurementType === "financial" || text.startsWith("$")) {
    const numericText = text.replace(/^\$/, "").replace(/,/g, "").trim();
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

function formatPerformanceMonth(value: string): string {
  const normalized = value.length === 7 ? `${value}-01` : value;
  const date = new Date(`${normalized.slice(0, 7)}-01T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatLastUpdated(value: string, timeZone: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

export default function RuntimeOverview({
  dashboard,
  organizationId,
  organizationName,
  organizationLogoUrl,
  performanceMonth,
  lastUpdatedAt,
  primaryColor,
  stickyTopClassName,
}: RuntimeOverviewProps) {
  const isKROrganization =
    organizationId === "717ac467-67e6-40e6-b6e8-16da9c3270c6";

  const isPROrganization =
    organizationId === "a8bbc3bb-0ae8-437f-baf9-7b0124c61645";

  const tenantHeaderTextClass = isKROrganization
    ? "text-[#202020]"
    : "text-white";

  const monthTextClass = isKROrganization
    ? "border-black/15 bg-black/5 text-[#202020]"
    : "border-white/20 bg-white/10 text-white";

  return (
    <section id="dashboard" className="w-full min-w-0 space-y-4 scroll-mt-40">
      {/* Sticky organization dashboard heading */}
      <section
        className={`sticky z-40 overflow-hidden rounded-xl border border-border/80 bg-card shadow-md ${stickyTopClassName}`}
      >
        <div
          className={`relative overflow-hidden border-b px-4 py-3 sm:px-5 ${isKROrganization ? "text-[#202020]" : "text-white"}`}
          style={{ backgroundColor: primaryColor, borderColor: primaryColor }}
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {organizationLogoUrl ? (
                <div className="flex h-10 max-w-[150px] shrink-0 items-center overflow-hidden rounded-md border border-white/20 bg-white px-2 py-1">
                  <img
                    src={organizationLogoUrl}
                    alt={`${organizationName} logo`}
                    className="block max-h-8 max-w-[132px] w-auto object-contain"
                  />
                </div>
              ) : null}
              <div className="min-w-0">
                <p className={`text-[9px] font-bold uppercase tracking-[0.16em] ${isKROrganization ? "text-[#202020]/75" : "text-white/75"}`}>
                  {organizationName}
                </p>
                <h1 className={`mt-1 text-xl font-black leading-none tracking-tight sm:text-2xl ${tenantHeaderTextClass}`}>
                  ORGANIZATION DASHBOARD
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 lg:justify-end">
              <div className={`rounded-lg border px-3 py-2 ${monthTextClass}`}>
                <p className={`text-[8px] font-bold uppercase tracking-[0.14em] ${isKROrganization ? "text-[#202020]/70" : "text-white/70"}`}>
                  Performance Month
                </p>
                <p className="mt-1 text-sm font-bold">
                  {formatPerformanceMonth(performanceMonth)}
                </p>
              </div>
              <div className="flex h-[52px] min-w-[80px] shrink-0 items-center justify-end overflow-hidden">
                <img
                  src="/logos/CECleanlogo.webp"
                  alt="CascadEffects"
                  className="block h-[50px] w-auto max-w-[100px] object-contain"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 bg-card px-4 py-2 sm:px-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
            Performance Overview
          </p>
          <p className="text-[10px] font-medium text-muted-foreground">
            <span className="font-semibold text-foreground">Last Updated:</span>{" "}
            {formatLastUpdated(lastUpdatedAt, dashboard.organizationTimeZone)}
          </p>
        </div>
      </section>

      {/* Compact performance summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-xl border border-border/80 border-t-2 border-t-primary bg-card px-4 py-3 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Performance Instances
          </p>
          <p className="mt-1 text-2xl font-black leading-none tracking-tight text-primary tabular-nums">
            {dashboard.totalPerformanceInstances}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            <span className="font-semibold text-foreground">{dashboard.activePerformanceInstances}</span> active
          </p>
        </article>

        <article className="rounded-xl border border-border/80 border-t-2 border-t-[#B4C2D1] bg-card px-4 py-3 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Average Score
          </p>
          <p className="mt-1 text-2xl font-black leading-none tracking-tight text-primary tabular-nums">
            {formatPercent(dashboard.averageScore)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Across performance instances</p>
        </article>

        <article className="rounded-xl border border-border/80 border-t-2 border-t-[#E26D5C] bg-card px-4 py-3 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Average Progress
          </p>
          <p className="mt-1 text-2xl font-black leading-none tracking-tight text-primary tabular-nums">
            {formatPercent(dashboard.averageProgress)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Monthly execution progress</p>
        </article>
      </div>

      {/* Performance Attention */}
      <section className="overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm">
        <div className="border-b border-border/70 bg-muted/40 px-4 py-3 md:px-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-primary">
                Performance Attention
              </p>
              <h2 className="mt-1 text-lg font-black tracking-tight text-primary">
                Off-Track Key Results
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Current-month Key Results below their expected performance standing.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              <span className="text-2xl font-black leading-none tabular-nums">
                {dashboard.offTrackKeyResults.length}
              </span>
              <span className="text-[10px] font-bold leading-tight">Off-track<br />KRs</span>
            </div>
          </div>
        </div>

        {dashboard.offTrackKeyResults.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-semibold text-foreground">No off-track Key Results found.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Current-month Key Results with recorded actual values are meeting their expected standing.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-muted/30 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-bold">Member</th>
                  <th className="px-4 py-3 font-bold">Objective</th>
                  <th className="px-4 py-3 font-bold">Key Result</th>
                  <th className="px-4 py-3 font-bold">Current Standing</th>
                  <th className="px-4 py-3 font-bold">Target</th>
                  <th className="px-4 py-3 font-bold">Score</th>
                  <th className="px-4 py-3 font-bold">Month</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.offTrackKeyResults.map((item) => (
                  <tr key={item.id} className="border-t border-border/60 transition-colors hover:bg-muted/30">
                    <td className="px-4 py-3 font-semibold !text-black">{item.memberName}</td>
                    <td className="px-4 py-3 !text-black">{item.objectiveTitle}</td>
                    <td className="px-4 py-3">
                      <a href={item.href} className="font-semibold text-primary underline-offset-4 hover:underline">{item.keyResultTitle}</a>
                    </td>
                    <td className={`px-4 py-3 font-semibold ${isPROrganization ? "!text-[#272D2C]" : "text-foreground"}`}>{formatKeyResultValue(item.currentValue, item.measurementType)}</td>
                    <td className={`px-4 py-3 ${isPROrganization ? "!text-[#272D2C]" : "text-foreground"}`}>{formatKeyResultValue(item.target, item.measurementType)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">
                        {Math.round(item.score ?? 0)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{item.performanceMonth.slice(0, 7)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Weekly Update Monitoring */}
      <section className="overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm">
        <div className="border-b border-border/70 bg-muted/40 px-4 py-3 md:px-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-primary">
                Weekly Update Monitoring
              </p>
              <h2 className="mt-1 text-lg font-black tracking-tight text-primary">
                Key Results Not Updated This Week
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Monday through Sunday, based on the organization&apos;s configured timezone. Only actual performance-value changes count as updates.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
              <span className="text-2xl font-black leading-none tabular-nums">
                {dashboard.notUpdatedKeyResults.length}
              </span>
              <span className="text-[10px] font-bold leading-tight">KRs needing<br />review</span>
            </div>
          </div>
        </div>

        {dashboard.notUpdatedKeyResults.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-semibold text-foreground">
              All current-month Key Results have a tracked update this week.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/30 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-bold">Member</th>
                  <th className="px-4 py-3 font-bold">Objective</th>
                  <th className="px-4 py-3 font-bold">Key Result</th>
                  <th className="px-4 py-3 font-bold">Current Standing</th>
                  <th className="px-4 py-3 font-bold">Last Performance Update</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.notUpdatedKeyResults.map((item) => (
                  <tr key={`${item.memberId}-${item.id}`} className="border-t border-border/60 transition-colors hover:bg-muted/30">
                    <td className="px-4 py-3 font-semibold !text-black">{item.memberName}</td>
                    <td className="px-4 py-3 !text-black">{item.objectiveTitle}</td>
                    <td className="px-4 py-3">
                      <a href={item.href} className="font-semibold text-primary underline-offset-4 hover:underline">{item.keyResultTitle}</a>
                    </td>
                    <td className={`px-4 py-3 ${isPROrganization ? "!text-[#272D2C]" : "text-foreground"}`}>{item.currentValue ?? "No value entered"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {item.valueUpdatedAt
                        ? new Date(item.valueUpdatedAt).toLocaleString(undefined, {
                            timeZone: dashboard.organizationTimeZone,
                          })
                        : "Never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
