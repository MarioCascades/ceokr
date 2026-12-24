"use client";

import { useMemo, useState, useTransition } from "react";
import {
  createKRTcTrackerRecordAction,
  updateKRTcTrackerRecordAction,
} from "@/app/runtime/krtctrackers/action";
import type {
  KRTcQuarter,
  KRTcTrackerRecord,
  KRTcTrackerRowData,
} from "@/lib/types/domain/krtctracker";

interface NatashaTcTrackerProps {
  organizationId: string;
  reportingYear: number;
  reportingQuarter: KRTcQuarter;
  initialRecords: KRTcTrackerRecord[];
  canEdit: boolean;
  stickyTopPx: number;
}

interface TrackerRow {
  id: string | null;
  reportingMonth: number;
  visitDate: string;
  patientName: string;
  doctor: string;
  txInvestment: string;
  rowData: KRTcTrackerRowData;
  position: number;
  isNew: boolean;
}

const TRACKER_KEY = "natasha" as const;

const BASE_COLUMNS = [
  { label: "Date", key: "visitDate", kind: "date" },
  { label: "Patient Name", key: "patientName", kind: "text" },
  { label: "Doctor", key: "doctor", kind: "text" },
  { label: "A/C", key: "field_4", kind: "text" },
  { label: "TX Investment", key: "txInvestment", kind: "investment" },
  { label: "Dominating buying motive/Objection", key: "field_6", kind: "text" },
  { label: "Date of Scheduled Start", key: "field_7", kind: "datefield" }
] as const;

const STATUS_GROUPS = [
  { label: "New Patient Consults • Redmond", key: "redmond", fields: [{ field: "field_8", label: "SDS" }, { field: "field_9", label: "PENDING" }, { field: "field_10", label: "NON SAME DAY START" }, { field: "field_11", label: "OBSERVATION" }, { field: "field_12", label: "SPECIALIST" }, { field: "field_13", label: "Declined Tx" }, { field: "field_14", label: "NO TX RECOMMENDED" }] },
  { label: "New Patient Consults • Alderwood", key: "alderwood", fields: [{ field: "field_15", label: "SDS" }, { field: "field_16", label: "PENDING" }, { field: "field_17", label: "NON SAME DAY START" }, { field: "field_18", label: "OBSERVATION" }, { field: "field_19", label: "SPECIALIST" }, { field: "field_20", label: "Declined Tx" }, { field: "field_21", label: "NO TX RECOMMENDED" }] },
  { label: "New Patient Consults • Kirkland", key: "kirkland", fields: [{ field: "field_22", label: "SDS" }, { field: "field_23", label: "PENDING" }, { field: "field_24", label: "NON SAME DAY START" }, { field: "field_25", label: "OBSERVATION" }, { field: "field_26", label: "SPECIALIST" }, { field: "field_27", label: "Declined Tx" }, { field: "field_28", label: "NO TX RECOMMENDED" }] },
  { label: "OBS Ready to Start", key: "obs", fields: [{ field: "field_29", label: "SDS" }, { field: "field_30", label: "PENDING" }, { field: "field_31", label: "NON SAME DAY START" }, { field: "field_32", label: "SPECIALIST" }] }
] as const;

const EXTRA_COLUMNS = [
  { label: "STATUS", key: "field_33" },
  { label: "Location", key: "field_34" }
] as const;

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function toTrackerRow(record: KRTcTrackerRecord): TrackerRow {
  return {
    id: record.id,
    reportingMonth: record.reportingMonth,
    visitDate: record.visitDate ?? "",
    patientName: record.patientName ?? "",
    doctor: record.doctor ?? "",
    txInvestment: record.txInvestment === null ? "" : String(record.txInvestment),
    rowData: { ...record.rowData },
    position: record.position,
    isNew: false,
  };
}

function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function isChecked(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true" || value === "Yes";
}

const STATUS_COLORS: Record<string, string> = {
  "SDS": "bg-emerald-100 text-emerald-900 border-emerald-300",
  "PENDING": "bg-amber-100 text-amber-950 border-amber-300",
  "NON SAME DAY START": "bg-orange-100 text-orange-950 border-orange-300",
  "OBSERVATION": "bg-sky-100 text-sky-950 border-sky-300",
  "SPECIALIST": "bg-violet-100 text-violet-950 border-violet-300",
  "Declined Tx": "bg-rose-100 text-rose-950 border-rose-300",
  "NO TX RECOMMENDED": "bg-slate-200 text-slate-900 border-slate-400",
  "BOOKED START": "bg-teal-100 text-teal-950 border-teal-300",
};

function getGroupedStatuses(
  rowData: KRTcTrackerRowData,
  groupKey: string,
  legacyFields: ReadonlyArray<{ field: string; label: string }>
): string[] {
  const grouped = rowData.grouped_statuses;
  if (grouped && typeof grouped === "object" && !Array.isArray(grouped)) {
    const saved = (grouped as Record<string, unknown>)[groupKey];
    if (Array.isArray(saved)) return saved.filter((item): item is string => typeof item === "string");
  }
  return legacyFields
    .filter(({ field }) => isChecked(rowData[field]))
    .map(({ label }) => label);
}

function StatusSingleSelect({
  selected,
  options,
  editable,
  onChange,
}: {
  selected: string[];
  options: string[];
  editable: boolean;
  onChange: (next: string[]) => void;
}) {
  const needsReview = selected.length > 1;
  const currentValue = selected.length === 1 ? selected[0] : "";
  const currentColor = currentValue
    ? STATUS_COLORS[currentValue] ?? "bg-slate-100 text-slate-900 border-slate-300"
    : "border-slate-300 bg-white text-slate-500";

  return (
    <div className="min-w-40 space-y-1">
      <details className="group relative">
        <summary
          aria-label="Status selection"
          className={`flex min-h-10 w-full cursor-pointer list-none items-center justify-between gap-2 rounded-md border px-2 py-2 text-left text-xs font-semibold ${currentColor} ${!editable ? "cursor-default" : ""}`}
        >
          <span className="min-w-0 truncate">{currentValue}</span>
          <span aria-hidden="true" className="shrink-0 text-[10px]">▾</span>
        </summary>
        <div className="absolute left-0 top-full z-40 mt-1 max-h-64 min-w-56 overflow-y-auto rounded-lg border border-slate-300 bg-white p-2 shadow-xl">
          <button
            type="button"
            disabled={!editable}
            onClick={(event) => {
              onChange([]);
              const details = event.currentTarget.closest("details");
              if (details) details.open = false;
            }}
            className="mb-1 w-full rounded border border-slate-300 bg-white px-2 py-2 text-left text-xs font-semibold text-slate-500 hover:bg-slate-100 disabled:cursor-default"
          >
            Clear selection
          </button>
          {options.map((option) => (
            <button
              key={option}
              type="button"
              disabled={!editable}
              aria-pressed={currentValue === option}
              onClick={(event) => {
                onChange([option]);
                const details = event.currentTarget.closest("details");
                if (details) details.open = false;
              }}
              className={`mb-1 block w-full rounded border px-2 py-2 text-left text-xs font-bold ${STATUS_COLORS[option] ?? "bg-slate-100 text-slate-900 border-slate-300"} ${currentValue === option ? "ring-2 ring-[#272D2C]" : "hover:brightness-95"} disabled:cursor-default`}
            >
              {option}
            </button>
          ))}
        </div>
      </details>
      {needsReview && (
        <p className="rounded border border-amber-400 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900">
          Review multiple legacy statuses: {selected.join(", ")}
        </p>
      )}
    </div>
  );
}


function getMonthlyStatusMetrics(
  monthRows: TrackerRow[],
  groupKey: string,
  fields: ReadonlyArray<{ field: string; label: string }>,
  isMeganObs = false
) {
  const quoteStatuses = isMeganObs
    ? ["BOOKED START", "PENDING"]
    : ["SDS", "PENDING", "NON SAME DAY START"];
  const startStatuses = isMeganObs
    ? ["BOOKED START"]
    : ["SDS", "NON SAME DAY START"];

  let subtotal = 0;
  let quotes = 0;
  let starts = 0;

  for (const row of monthRows) {
    const selected = getGroupedStatuses(row.rowData, groupKey, fields);
    if (selected.length > 0) subtotal += 1;
    if (selected.some((status) => quoteStatuses.includes(status))) quotes += 1;
    if (selected.some((status) => startStatuses.includes(status))) starts += 1;
  }

  return {
    subtotal,
    quotes,
    starts,
    closeRate: quotes > 0 ? (starts / quotes) * 100 : null,
  };
}

export default function KRNatashaTcTracker({
  organizationId,
  reportingYear: initialYear,
  reportingQuarter: initialQuarter,
  initialRecords,
  canEdit,
  stickyTopPx,
}: NatashaTcTrackerProps) {
  const [year, setYear] = useState(initialYear);
  const [quarter, setQuarter] = useState<KRTcQuarter>(initialQuarter);
  const [rows, setRows] = useState<TrackerRow[]>(initialRecords.map(toTrackerRow));
  const [editing, setEditing] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<number | "ALL">("ALL");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const quarterMonths = useMemo(
    () => [1, 2, 3].map((offset) => (quarter - 1) * 3 + offset),
    [quarter]
  );

  const monthTotals = useMemo(() => {
    return quarterMonths.map((month) => {
      const monthRows = rows.filter((row) => row.reportingMonth === month);
      return {
        month,
        count: monthRows.length,
        investment: monthRows.reduce((total, row) => {
          const amount = Number(row.txInvestment);
          return total + (Number.isFinite(amount) ? amount : 0);
        }, 0),
      };
    });
  }, [quarterMonths, rows]);

  const quarterTotal = monthTotals.reduce((total, item) => total + item.investment, 0);
  const quarterCount = monthTotals.reduce((total, item) => total + item.count, 0);

  function updateRow(rowIndex: number, updater: (row: TrackerRow) => TrackerRow) {
    setRows((current) => current.map((row, index) => index === rowIndex ? updater(row) : row));
  }

  function addRow(month: number) {
    setRows((current) => [
      ...current,
      {
        id: null,
        reportingMonth: month,
        visitDate: "",
        patientName: "",
        doctor: "",
        txInvestment: "",
        rowData: {},
        position: current.filter((row) => row.reportingMonth === month).length,
        isNew: true,
      },
    ]);
    setEditing(true);
    setMessage("");
  }

  function changePeriod(nextYear: number, nextQuarter: KRTcQuarter) {
    const params = new URLSearchParams({
      organizationId,
      runtimeTab: "KRTcNatasha",
      performanceMonth: `${nextYear}-${String((nextQuarter - 1) * 3 + 1).padStart(2, "0")}-01`,
    });
    window.location.href = `/runtime?${params.toString()}`;
  }

  function saveRow(row: TrackerRow) {
    if (!row.patientName.trim()) {
      setMessage("Enter a patient name before saving.");
      return;
    }

    const investmentText = row.txInvestment;
    const parsedInvestment = investmentText.trim() === "" ? null : Number(investmentText);
    const amount = parsedInvestment !== null && Number.isFinite(parsedInvestment)
      ? parsedInvestment
      : null;
    const rowData = { ...row.rowData };
    if (investmentText.trim() !== "" && amount === null) {
      // Preserve text exactly when the source value is not numeric.
      rowData.source_tx_investment_original = investmentText;
    }
    if (row.visitDate) {
      const [visitYear, visitMonth] = row.visitDate.split("-").map(Number);
      if (visitYear !== year || visitMonth !== row.reportingMonth) {
        setMessage("The visit date must fall within the selected reporting month.");
        return;
      }
    }

    const common = {
      organizationId,
      trackerKey: TRACKER_KEY,
      reportingYear: year,
      reportingQuarter: quarter,
      reportingMonth: row.reportingMonth,
      visitDate: row.visitDate || null,
      patientName: row.patientName.trim(),
      doctor: row.doctor.trim() || null,
      txInvestment: amount,
      rowData,
      position: row.position,
    };

    startTransition(async () => {
      try {
        if (row.id) {
          const saved = await updateKRTcTrackerRecordAction({
            organizationId,
            trackerKey: TRACKER_KEY,
            recordId: row.id,
            changes: {
              visitDate: common.visitDate,
              patientName: common.patientName,
              doctor: common.doctor,
              txInvestment: common.txInvestment,
              rowData: common.rowData,
              position: common.position,
            },
          });
          setRows((current) => current.map((item) => item.id === row.id ? toTrackerRow(saved) : item));
        } else {
          const saved = await createKRTcTrackerRecordAction(common);
          setRows((current) => current.map((item) => item === row ? toTrackerRow(saved) : item));
        }
        setMessage("Record saved.");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Unable to save this record.");
      }
    });
  }

  function removeDraft(row: TrackerRow) {
    if (row.id) return;
    setRows((current) => current.filter((item) => item !== row));
  }

  return (
    <main className="min-h-screen bg-[#272D2C] px-3 py-5 sm:px-5 lg:px-7">
      <section className="w-full max-w-none space-y-4">
        <header
            className="sticky z-30 overflow-hidden rounded-xl border border-[#d5d9df] bg-white shadow-md"
            style={{ top: `${stickyTopPx}px` }}
          >
          <div className="bg-[#FFDE1A] px-4 py-3 text-[#202020] sm:px-5">
            <div className="flex min-h-[60px] min-w-0 flex-wrap items-center gap-4 sm:flex-nowrap sm:gap-5">
              <div className="flex h-[60px] w-[150px] shrink-0 items-center justify-center overflow-hidden rounded-md border border-black/10 bg-white px-2.5">
                <img
                  src="/logos/kirkland-redmond.webp"
                  alt="Kirkland & Redmond Orthodontics"
                  className="block max-h-[52px] max-w-full w-auto object-contain"
                />
              </div>

              <div aria-hidden="true" className="h-14 w-px shrink-0 bg-black/40" />

              <div className="min-w-[220px] flex-1">
                <p className="truncate text-[11px] font-bold uppercase leading-tight tracking-[0.14em] text-[#272D2C]">
                  Kirkland &amp; Redmond Orthodontics
                </p>
                <h1 className="mt-1 truncate text-2xl font-black leading-tight tracking-tight text-[#202020]">
                  Natasha TC Tracker
                </h1>
                <p className="mt-0.5 truncate text-xs leading-tight text-[#353535] sm:text-sm">
                  Operational treatment coordination tracker
                </p>
              </div>

              <div className="ml-auto flex shrink-0 flex-wrap items-end gap-3">
                <label className="grid gap-1 text-[11px] font-semibold leading-tight text-[#272D2C]">
                  Reporting Year
                  <select
                    value={year}
                    onChange={(event) => changePeriod(Number(event.target.value), quarter)}
                    className="min-w-24 rounded-md border border-black/20 bg-white px-3 py-2 text-sm text-black"
                  >
                    {Array.from({ length: 21 }, (_, index) => initialYear - 10 + index).map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1 text-[11px] font-semibold leading-tight text-[#272D2C]">
                  Quarter
                  <select
                    value={quarter}
                    onChange={(event) => changePeriod(year, Number(event.target.value) as KRTcQuarter)}
                    className="min-w-24 rounded-md border border-black/20 bg-white px-3 py-2 text-sm text-black"
                  >
                    {[1, 2, 3, 4].map((item) => (
                      <option key={item} value={item}>Q{item}</option>
                    ))}
                  </select>
                </label>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing((value) => !value)}
                    className="rounded-md border border-[#8D9AA7] bg-[#B4C2D1] px-4 py-2.5 text-sm font-bold text-[#272D2C] hover:bg-[#A5B5C5]"
                    style={{ color: "#272D2C", backgroundColor: "#B4C2D1" }}
                  >
                    {editing ? "Finish Editing" : "Edit Tracker"}
                  </button>
                )}
              </div>

              <div aria-hidden="true" className="h-14 w-px shrink-0 bg-black/40" />

              <div className="flex h-[60px] w-[100px] shrink-0 items-center justify-center overflow-hidden">
                <img
                  src="/logos/CECleanlogo.webp"
                  alt="CascadEffects"
                  className="block max-h-[56px] max-w-[100px] w-auto object-contain"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 px-4 py-3 sm:grid-cols-3 text-center">
            <div className="text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Quarter</p>
              <p className="text-lg font-semibold text-slate-900">Q{quarter} {year}</p>
            </div>
            <div className="text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Patient Records</p>
              <p className="text-lg font-semibold text-slate-900">{quarterCount}</p>
            </div>
            <div className="text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Quarter TX Investment</p>
              <p className="text-lg font-semibold text-slate-900">{formatCurrency(quarterTotal)}</p>
            </div>
          </div>
          <div className="mx-4 mb-4 rounded-xl border-2 border-[#272D2C] bg-white px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-[#000000]">
              <h2 className="shrink-0 text-base font-extrabold uppercase tracking-wide text-black">Quarterly Tracker Detail</h2>
              <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
                <span className="mr-1 text-xs font-bold uppercase tracking-wide text-black">Months</span>
                <button type="button" onClick={() => setSelectedMonth("ALL")} aria-pressed={selectedMonth === "ALL"} className={`rounded-md border-2 px-3 py-1.5 text-xs font-bold text-black ${selectedMonth === "ALL" ? "border-black bg-[#FFDE1A]" : "border-[#272D2C] bg-white hover:bg-[#E9F4F8]"}`}>ALL</button>
                {quarterMonths.map((month) => (
                  <button key={month} type="button" onClick={() => setSelectedMonth(month)} aria-pressed={selectedMonth === month} className={`rounded-md border-2 px-3 py-1.5 text-xs font-bold text-black ${selectedMonth === month ? "border-black bg-[#FFDE1A]" : "border-[#272D2C] bg-white hover:bg-[#E9F4F8]"}`}>
                    {MONTH_NAMES[month - 1].slice(0, 3).toUpperCase()}
                  </button>
                ))}
              </div>
              <p className="shrink-0 text-xs font-semibold text-black">{editing ? "Editing enabled" : "Read-only view"}</p>
            </div>
          </div>
        </header>

        {message && (
          <p role="status" className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
            {message}
          </p>
        )}

        <div className="space-y-4">
          {(selectedMonth === "ALL" ? quarterMonths : [selectedMonth]).map((month) => {
            const monthIndex = quarterMonths.indexOf(month);
            const monthRows = rows
              .map((row, index) => ({ row, index }))
              .filter(({ row }) => row.reportingMonth === month)
              .sort((a, b) => a.row.position - b.row.position);

            const monthTotal = monthTotals[monthIndex];

            return (
              <div key={month} className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#DCE2E9] px-4 py-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{MONTH_NAMES[month - 1]} {year}</h3>
                    <p className="text-xs text-slate-500">{monthTotal.count} patient records · {formatCurrency(monthTotal.investment)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 border-b border-slate-200 bg-white px-4 py-3">
                  {STATUS_GROUPS.map((group) => {
                    const metrics = getMonthlyStatusMetrics(monthRows.map((item) => item.row), group.key, group.fields, false);
                    return (
                      <section
                        key={group.key}
                        className="rounded-lg border px-3 py-2"
                        style={{
                          backgroundColor:
                            group.key === "redmond" ? "#EFF6FF" :
                            group.key === "alderwood" ? "#FFFBEB" :
                            group.key === "kirkland" ? "#FDF2F8" :
                            "#F0FDF4",
                          borderColor:
                            group.key === "redmond" ? "#BFDBFE" :
                            group.key === "alderwood" ? "#FDE68A" :
                            group.key === "kirkland" ? "#FBCFE8" :
                            "#BBF7D0",
                        }}
                      >
                        <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#272D2C]">{group.label}</h4>
                        <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                          <div><p className="text-[10px] font-semibold uppercase text-slate-600">Subtotal</p><p className="text-lg font-bold tabular-nums text-slate-900">{metrics.subtotal}</p></div>
                          <div><p className="text-[10px] font-semibold uppercase text-slate-600">Quotes</p><p className="text-lg font-bold tabular-nums text-slate-900">{metrics.quotes}</p></div>
                          <div><p className="text-[10px] font-semibold uppercase text-slate-600">Starts</p><p className="text-lg font-bold tabular-nums text-slate-900">{metrics.starts}</p></div>
                          <div><p className="text-[10px] font-semibold uppercase text-slate-600">Close Rate</p><p className="text-lg font-bold tabular-nums text-slate-900">{metrics.closeRate === null ? "N/A" : `${metrics.closeRate.toFixed(1)}%`}</p></div>
                        </div>
                      </section>
                    );
                  })}
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-[1500px] border-collapse text-xs text-slate-900" style={{ color: "#1F2937" }}>
                    <thead>
                      <tr className="bg-[#FFDE1A] text-black" style={{ backgroundColor: "#FFDE1A", color: "#000000" }}>
                        <th colSpan={BASE_COLUMNS.length} className="sticky left-0 z-30 border border-black/20 bg-[#FFDE1A] px-3 py-3 text-left font-bold text-black" style={{ backgroundColor: "#FFDE1A", color: "#000000" }}>New Patient Exams</th>
                        {STATUS_GROUPS.map((group) => (
                          <th key={group.key} className="border border-black/20 bg-[#FFDE1A] px-3 py-3 text-center font-bold text-black" style={{ backgroundColor: "#FFDE1A", color: "#000000" }}>{group.label}</th>
                        ))}
                        {EXTRA_COLUMNS.map((column) => (
                          <th key={column.key} className="border border-black/20 bg-[#FFDE1A] px-3 py-3 text-center font-bold text-black" style={{ backgroundColor: "#FFDE1A", color: "#000000" }}>{column.label}</th>
                        ))}
                        <th className="border border-black/20 bg-[#FFDE1A] px-3 py-3 text-center font-bold text-black">Remarks</th>
                      </tr>
                      <tr className="bg-[#B4C2D1] text-[#272D2C]" style={{ backgroundColor: "#B4C2D1", color: "#272D2C" }}>
                        {BASE_COLUMNS.map((column, index) => (
                          <th key={column.key} className={`border border-[#8D9AA7] px-3 py-3 text-left text-[12px] font-bold text-[#272D2C] ${index === 0 ? "sticky left-0 z-20 min-w-28 bg-[#B4C2D1]" : index === 1 ? "sticky left-28 z-20 min-w-48 bg-[#B4C2D1]" : index === 2 ? "sticky left-[19rem] z-20 min-w-32 bg-[#B4C2D1]" : "min-w-32"}`}>{column.label}</th>
                        ))}
                        {STATUS_GROUPS.map((group) => (
                          <th key={group.key} className="min-w-52 border border-[#8D9AA7] px-3 py-3 text-left font-bold text-[#272D2C]">Status selection</th>
                        ))}
                        {EXTRA_COLUMNS.map((column) => (
                          <th key={column.key} className="min-w-36 border border-[#8D9AA7] px-3 py-3 text-left font-bold text-[#272D2C]">{column.label}</th>
                        ))}
                        <th className="min-w-56 border border-[#8D9AA7] px-3 py-3 text-left font-bold text-[#272D2C]">Remarks</th>
                        {editing && canEdit && <th className="min-w-28 border border-[#8D9AA7] px-3 py-3 text-left font-bold text-[#272D2C]">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {monthRows.length === 0 ? (
                        <tr>
                          <td colSpan={BASE_COLUMNS.length + STATUS_GROUPS.length + EXTRA_COLUMNS.length + 1 + (editing && canEdit ? 1 : 0)} className="px-4 py-8 text-center text-sm text-slate-500">
                            No patient records for {MONTH_NAMES[month - 1]} {year}.
                          </td>
                        </tr>
                      ) : monthRows.map(({ row, index }) => (
                        <tr key={row.id ?? `draft-${month}-${index}`} className="odd:bg-white even:bg-slate-50 text-slate-900">
                          {BASE_COLUMNS.map((column, columnIndex) => {
                            const stickyClass = columnIndex === 0 ? "sticky left-0 z-10 min-w-28 bg-inherit" : columnIndex === 1 ? "sticky left-28 z-10 min-w-48 bg-inherit" : columnIndex === 2 ? "sticky left-[19rem] z-10 min-w-32 bg-inherit" : "min-w-32";
                            const cellClass = `border-b border-r border-slate-300 px-2 py-2 text-slate-900 ${stickyClass}`;
                            const inputClass = "w-full min-w-24 rounded border border-slate-400 bg-white px-2 py-1.5 text-xs font-medium text-slate-950 placeholder:text-slate-500 disabled:border-transparent disabled:bg-transparent disabled:font-medium disabled:text-slate-900 disabled:opacity-100";
                            const value = column.key === "visitDate" ? row.visitDate : column.key === "patientName" ? row.patientName : column.key === "doctor" ? row.doctor : column.key === "txInvestment" ? (row.txInvestment || String(row.rowData.source_tx_investment_original ?? "")) : String(row.rowData[column.key] ?? "");
                            return (
                              <td key={column.key} className={cellClass}>
                                <input
                                  aria-label={`${column.label} for ${row.patientName || "new patient"}`}
                                  type={column.kind === "date" || column.kind === "datefield" ? "date" : column.kind === "investment" ? "text" : "text"}
                                  inputMode={column.kind === "investment" ? "decimal" : undefined}
                                  value={value}
                                  disabled={!editing || !canEdit}
                                  onChange={(event) => updateRow(index, (current) => {
                                    if (column.key === "visitDate") return { ...current, visitDate: event.target.value };
                                    if (column.key === "patientName") return { ...current, patientName: event.target.value };
                                    if (column.key === "doctor") return { ...current, doctor: event.target.value };
                                    if (column.key === "txInvestment") return { ...current, txInvestment: event.target.value, rowData: { ...current.rowData, source_tx_investment_original: event.target.value } };
                                    return { ...current, rowData: { ...current.rowData, [column.key]: event.target.value } };
                                  })}
                                  className={inputClass}
                                />
                              </td>
                            );
                          })}
                          {STATUS_GROUPS.map((group) => {
                            const selected = getGroupedStatuses(row.rowData, group.key, group.fields);
                            const options = group.fields.map((field) => field.label);
                            return (
                              <td key={group.key} className="min-w-52 border-b border-r border-slate-300 px-2 py-2 align-top">
                                <StatusSingleSelect
                                  selected={selected}
                                  options={options}
                                  editable={editing && canEdit}
                                  onChange={(next) => updateRow(index, (current) => {
                                    const existing = current.rowData.grouped_statuses;
                                    const grouped = existing && typeof existing === "object" && !Array.isArray(existing)
                                      ? existing as Record<string, unknown>
                                      : {};
                                    return { ...current, rowData: { ...current.rowData, grouped_statuses: { ...grouped, [group.key]: next } } };
                                  })}
                                />
                              </td>
                            );
                          })}
                          {EXTRA_COLUMNS.map((column) => (
                            <td key={column.key} className="min-w-36 border-b border-r border-slate-300 px-2 py-2">
                              <input
                                aria-label={`${column.label} for ${row.patientName || "new patient"}`}
                                value={String(row.rowData[column.key] ?? "")}
                                disabled={!editing || !canEdit}
                                onChange={(event) => updateRow(index, (current) => ({ ...current, rowData: { ...current.rowData, [column.key]: event.target.value } }))}
                                className="w-full min-w-28 rounded border border-slate-400 bg-white px-2 py-1.5 text-xs font-medium text-slate-950 disabled:border-transparent disabled:bg-transparent disabled:text-slate-900 disabled:opacity-100"
                              />
                            </td>
                          ))}
                          <td className="min-w-56 border-b border-r border-slate-300 px-2 py-2">
                            <textarea
                              aria-label={`Remarks for ${row.patientName || "new patient"}`}
                              value={String(row.rowData.remarks ?? "")}
                              disabled={!editing || !canEdit}
                              rows={2}
                              onChange={(event) => updateRow(index, (current) => ({ ...current, rowData: { ...current.rowData, remarks: event.target.value } }))}
                              className="w-full min-w-48 resize-y rounded border border-slate-400 bg-white px-2 py-1.5 text-xs font-medium text-slate-950 disabled:border-transparent disabled:bg-transparent disabled:text-slate-900 disabled:opacity-100"
                              placeholder="Patient remarks"
                            />
                          </td>
                          {editing && canEdit && (
                            <td className="border-b border-slate-200 px-2 py-1.5">
                              <div className="flex gap-1">
                                <button type="button" disabled={isPending} onClick={() => saveRow(row)} className="rounded border border-black/20 bg-[#FFDE1A] px-2 py-1.5 font-bold text-black hover:bg-[#F3D313] disabled:opacity-50" style={{ color: "#000000", backgroundColor: "#FFDE1A" }}>
                                  {isPending ? "Saving…" : "Save"}
                                </button>
                                {row.isNew && <button type="button" onClick={() => removeDraft(row)} className="rounded border border-slate-300 px-2 py-1.5 text-slate-700">Cancel</button>}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {canEdit && editing && (
                  <div className="flex justify-center border-t border-slate-200 bg-slate-50 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => addRow(month)}
                      className="rounded-md bg-[#FFDE1A] px-5 py-2.5 text-sm font-bold text-black ring-1 ring-black/15 hover:bg-[#f3d313]"
                    >
                      + Add New Patient Row
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
