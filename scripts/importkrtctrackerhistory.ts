import { config } from "dotenv";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

type TrackerKey = "natasha" | "megan";

interface ImportRecord {
  organization_id: string;
  tracker_key: TrackerKey;
  reporting_year: number;
  reporting_quarter: 1 | 2 | 3 | 4;
  reporting_month: number;
  visit_date: string | null;
  patient_name: string | null;
  doctor: string | null;
  tx_investment: number | null;
  row_data: Record<string, unknown>;
  position: number;
  source_import_key: string;
  source_worksheet: string;
  source_row: number;
}

interface ImportFile {
  organization_id: string;
  total_records: number;
  records: ImportRecord[];
}

const EXPECTED_ORGANIZATION_ID = "717ac467-67e6-40e6-b6e8-16da9c3270c6";
const EXPECTED_TOTAL = 947;
const BATCH_SIZE = 100;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  config({ path: path.join(process.cwd(), ".env.local") });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert(supabaseUrl, "Missing NEXT_PUBLIC_SUPABASE_URL in .env.local.");
  assert(serviceRoleKey, "Missing SUPABASE_SERVICE_ROLE_KEY in .env.local.");

  const dataPath = path.join(process.cwd(), "scripts", "krtctrackerhistory.json");
  const file = JSON.parse(await readFile(dataPath, "utf8")) as ImportFile;
  assert(file.organization_id === EXPECTED_ORGANIZATION_ID, "Import file organization ID does not match K&R.");
  assert(file.total_records === EXPECTED_TOTAL, `Expected ${EXPECTED_TOTAL} records in the import file.`);
  assert(Array.isArray(file.records) && file.records.length === EXPECTED_TOTAL, "Import record count does not match the expected total.");

  const keys = new Set<string>();
  const counts: Record<TrackerKey, number> = { natasha: 0, megan: 0 };
  for (const record of file.records) {
    assert(record.organization_id === EXPECTED_ORGANIZATION_ID, `Wrong organization on ${record.source_import_key}.`);
    assert(record.tracker_key === "natasha" || record.tracker_key === "megan", `Invalid tracker key on ${record.source_import_key}.`);
    assert(record.reporting_year === 2026, `Unexpected year on ${record.source_import_key}.`);
    assert(record.reporting_month >= 1 && record.reporting_month <= 12, `Invalid month on ${record.source_import_key}.`);
    assert(record.reporting_quarter === Math.floor((record.reporting_month - 1) / 3) + 1, `Quarter/month mismatch on ${record.source_import_key}.`);
    assert(record.source_import_key && !keys.has(record.source_import_key), `Missing or duplicate import key: ${record.source_import_key}`);
    assert(record.row_data && typeof record.row_data === "object" && !Array.isArray(record.row_data), `Invalid row_data on ${record.source_import_key}.`);
    assert(record.row_data.excel_source, `Missing original Excel cell snapshot on ${record.source_import_key}.`);
    assert(record.tx_investment === null || typeof record.tx_investment === "number", `TX Investment must be numeric or null on ${record.source_import_key}.`);
    keys.add(record.source_import_key);
    counts[record.tracker_key] += 1;
  }
  assert(counts.natasha === 475 && counts.megan === 472, "Natasha/Megan record totals do not match the reviewed workbook.");

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existingRows, error: existingError } = await supabase
    .from("kr_tc_tracker_records")
    .select("tracker_key, source_import_key")
    .eq("organization_id", EXPECTED_ORGANIZATION_ID)
    .limit(5000);
  if (existingError) throw new Error(`Unable to inspect existing tracker records: ${existingError.message}`);

  const existing = new Set((existingRows ?? []).map((row) => `${row.tracker_key}:${row.source_import_key}`));
  const pending = file.records.filter((record) => !existing.has(`${record.tracker_key}:${record.source_import_key}`));
  const conflicts = file.records.filter((record) => existing.has(`${record.tracker_key}:${record.source_import_key}`));

  console.log("K&R TC Tracker historical import preflight");
  console.log(`Workbook records: ${file.records.length}`);
  console.log(`Natasha: ${counts.natasha}; Megan: ${counts.megan}`);
  console.log(`Existing matching import keys: ${conflicts.length}`);
  console.log(`Records ready to insert: ${pending.length}`);
  console.log("Original populated Excel cells are retained in row_data.excel_source.cells.");
  console.log("Text-valued TX Investment entries remain verbatim in row_data; numeric database column stays null for those entries.");

  if (process.argv.includes("--preview")) {
    console.log("Preview only. No database rows were inserted.");
    return;
  }
  if (!process.argv.includes("--execute")) {
    console.log("No changes made. Run with --preview to recheck, or --execute to insert missing records.");
    return;
  }
  if (pending.length === 0) {
    console.log("All source import keys are already present. Nothing was inserted.");
    return;
  }

  // Insert-only in small batches. This never upserts or overwrites existing tracker records.
  for (let offset = 0; offset < pending.length; offset += BATCH_SIZE) {
    const batch = pending.slice(offset, offset + BATCH_SIZE).map((record) => ({
      organization_id: record.organization_id,
      tracker_key: record.tracker_key,
      reporting_year: record.reporting_year,
      reporting_quarter: record.reporting_quarter,
      reporting_month: record.reporting_month,
      visit_date: record.visit_date,
      patient_name: record.patient_name,
      doctor: record.doctor,
      tx_investment: record.tx_investment,
      row_data: {
        ...record.row_data,
        import_source: {
          worksheet: record.source_worksheet,
          row: record.source_row,
          import_key: record.source_import_key,
        },
      },
      position: record.position,
      source_import_key: record.source_import_key,
      created_by: null,
      updated_by: null,
    }));

    const { error } = await supabase.from("kr_tc_tracker_records").insert(batch);
    if (error) {
      throw new Error(`Batch ${Math.floor(offset / BATCH_SIZE) + 1} failed after ${offset} records were submitted: ${error.message}. Re-run the preview; the script will detect any existing import keys and stop rather than overwrite them.`);
    }
    console.log(`Inserted ${Math.min(offset + batch.length, pending.length)} / ${pending.length}`);
  }

  const { count, error: verifyError } = await supabase
    .from("kr_tc_tracker_records")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", EXPECTED_ORGANIZATION_ID)
    .in("tracker_key", ["natasha", "megan"])
    .eq("reporting_year", 2026);
  if (verifyError) throw new Error(`Import completed, but verification query failed: ${verifyError.message}`);
  console.log(`Import complete. K&R 2026 tracker record count: ${count ?? "unknown"}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
