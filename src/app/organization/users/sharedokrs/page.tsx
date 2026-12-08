import RetainSharedOKRWorkspace from "@/components/admin/users/retainsharedokrworkspace";
import type { RetainSharedPerformanceIdentityKey } from "@/services/retainsharedperformanceauthorization";
import { requireRetainSharedIdentityAdmin } from "@/services/retainsharedidentityadminauthorization";

const VALID_KEYS: RetainSharedPerformanceIdentityKey[] = [
  "sales",
  "client_success",
  "patient_success",
  "social_media",
];

interface RetainSharedOKRPageProps {
  searchParams: Promise<{
    identityKey?: string;
  }>;
}

export default async function RetainSharedOKRPage({
  searchParams,
}: RetainSharedOKRPageProps) {
  await requireRetainSharedIdentityAdmin();

  const params = await searchParams;
  const key = params.identityKey;

  if (!key || !VALID_KEYS.includes(key as RetainSharedPerformanceIdentityKey)) {
    return (
      <main className="min-h-screen bg-gray-50 px-8 py-10">
        <section className="mx-auto max-w-4xl rounded-xl border bg-white p-8">
          <h1 className="text-xl font-semibold">Invalid shared identity</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Return to Organization Admin and select one of the RETAIN shared identities.
          </p>
        </section>
      </main>
    );
  }

  return (
    <RetainSharedOKRWorkspace
      identityKey={key as RetainSharedPerformanceIdentityKey}
    />
  );
}
