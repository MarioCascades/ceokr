"use client";

import { useEffect, useState } from "react";
import type { RetainSharedPerformanceIdentityKey } from "@/services/retainsharedperformanceauthorization";
import {
  listRetainSharedIdentitiesAction,
  setRetainSharedIdentityActiveAction,
  updateRetainSharedIdentityNameAction,
  type RetainSharedIdentityAdminRecord,
} from "@/app/organization/users/retainsharedidentitymanagementactions";

const RETAIN_ORGANIZATION_ID = "9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac";

const IDENTITY_DESCRIPTIONS: Record<RetainSharedPerformanceIdentityKey, string> = {
  sales: "Shared Sales objectives, key results, and initiatives.",
  client_success: "Shared Client Success objectives, key results, and initiatives.",
  patient_success: "Shared Patient Success objectives, key results, and initiatives.",
  social_media: "Shared Social Media objectives, key results, and initiatives.",
};

const IDENTITY_ORDER: RetainSharedPerformanceIdentityKey[] = [
  "sales",
  "client_success",
  "patient_success",
  "social_media",
];

interface RetainSharedIdentitySectionProps {
  organizationId: string;
}

export default function RetainSharedIdentitySection({
  organizationId,
}: RetainSharedIdentitySectionProps) {
  const [identities, setIdentities] = useState<RetainSharedIdentityAdminRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingKey, setPendingKey] = useState<RetainSharedPerformanceIdentityKey | null>(null);
  const [editingKey, setEditingKey] = useState<RetainSharedPerformanceIdentityKey | null>(null);
  const [editingName, setEditingName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadIdentities() {
      try {
        setIsLoading(true);
        setErrorMessage(null);
        const records = await listRetainSharedIdentitiesAction();
        if (!cancelled) {
          setIdentities(records);
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Failed to load shared performance identities."
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    if (organizationId === RETAIN_ORGANIZATION_ID) {
      void loadIdentities();
    }

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  if (organizationId !== RETAIN_ORGANIZATION_ID) return null;

  function openWorkspace(identityKey: RetainSharedPerformanceIdentityKey) {
    const params = new URLSearchParams();
    params.set("identityKey", identityKey);
    window.location.href = `/organization/users/sharedokrs?${params.toString()}`;
  }

  function beginEdit(identity: RetainSharedIdentityAdminRecord) {
    setEditingKey(identity.identity_key);
    setEditingName(identity.display_name);
    setErrorMessage(null);
  }

  async function saveName(identityKey: RetainSharedPerformanceIdentityKey) {
    try {
      setPendingKey(identityKey);
      setErrorMessage(null);
      const updated = await updateRetainSharedIdentityNameAction(identityKey, editingName);
      setIdentities((current) =>
        current.map((identity) =>
          identity.identity_key === identityKey ? updated : identity
        )
      );
      setEditingKey(null);
      setEditingName("");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to update the identity name."
      );
    } finally {
      setPendingKey(null);
    }
  }

  async function toggleActive(identity: RetainSharedIdentityAdminRecord) {
    const nextActiveState = !identity.is_active;
    const confirmed = window.confirm(
      nextActiveState
        ? `Activate ${identity.display_name}?`
        : `Deactivate ${identity.display_name}? Its OKRs and Runtime history will be preserved.`
    );

    if (!confirmed) return;

    try {
      setPendingKey(identity.identity_key);
      setErrorMessage(null);
      const updated = await setRetainSharedIdentityActiveAction(
        identity.identity_key,
        nextActiveState
      );
      setIdentities((current) =>
        current.map((item) =>
          item.identity_key === identity.identity_key ? updated : item
        )
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to update the identity status."
      );
    } finally {
      setPendingKey(null);
    }
  }

  const orderedIdentities = IDENTITY_ORDER.map((key) =>
    identities.find((identity) => identity.identity_key === key)
  ).filter((identity): identity is RetainSharedIdentityAdminRecord => Boolean(identity));

  return (
    <section className="overflow-hidden rounded-xl border-2 border-[#65AAA7] bg-[#EAF5F4] shadow-md">
      <div className="border-b border-[#3F8581] bg-[#65AAA7] px-6 py-5">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/20 text-xl font-bold text-white"
            aria-hidden="true"
          >
            ◎
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/90">
              RETAIN · Shared Team Ownership
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">
              Shared Performance Identities
            </h2>
            <p className="mt-1 text-sm text-white/90">
              Manage team-owned OKRs separately from individual employee records.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        {errorMessage && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {isLoading && (
          <div className="rounded-lg border border-[#B8D9D6] bg-white p-5 text-sm text-[#456B69]">
            Loading shared identities...
          </div>
        )}

        {!isLoading && orderedIdentities.map((identity) => {
          const isEditing = editingKey === identity.identity_key;
          const isPending = pendingKey === identity.identity_key;

          return (
            <div
              key={identity.identity_key}
              className={`flex flex-col justify-between gap-4 rounded-lg border border-[#B8D9D6] border-l-4 border-l-[#65AAA7] bg-white p-5 shadow-sm transition-colors sm:flex-row sm:items-center ${
                identity.is_active ? "hover:bg-[#F5FAF9]" : "bg-[#F5F7F7] opacity-90"
              }`}
            >
              <div className="min-w-0 flex-1">
                {isEditing ? (
                  <div className="flex flex-col gap-2 sm:max-w-md">
                    <label className="text-xs font-semibold uppercase tracking-wide text-[#456B69]">
                      Identity display name
                    </label>
                    <input
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      maxLength={80}
                      autoFocus
                      className="h-10 rounded-md border border-[#8CBDB9] bg-white px-3 text-sm text-[#272D2C] outline-none focus:ring-2 focus:ring-[#65AAA7]"
                    />
                    <p className="text-xs text-[#64817F]">
                      The permanent identity key and its historical records will not change.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-[#272D2C]">{identity.display_name}</h3>
                      {!identity.is_active && (
                        <span className="rounded-full border border-gray-300 bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">
                          Inactive
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-[#456B69]">
                      {IDENTITY_DESCRIPTIONS[identity.identity_key]}
                    </p>
                  </>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      disabled={isPending || !editingName.trim()}
                      onClick={() => void saveName(identity.identity_key)}
                      className="rounded-md border border-[#3F8581] bg-[#65AAA7] px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#3F8581] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isPending ? "Saving..." : "Save"}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setEditingKey(null);
                        setEditingName("");
                      }}
                      className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!identity.is_active || isPending}
                      onClick={() => openWorkspace(identity.identity_key)}
                      className="rounded-md border border-[#3F8581] bg-[#65AAA7] px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#3F8581] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Manage OKRs
                    </button>
                    <button
                      type="button"
                      disabled={isPending || editingKey !== null}
                      onClick={() => beginEdit(identity)}
                      className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending || editingKey !== null}
                      onClick={() => void toggleActive(identity)}
                      className={`rounded-md border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                        identity.is_active
                          ? "border-red-200 bg-white text-red-700 hover:bg-red-50"
                          : "border-[#8CBDB9] bg-white text-[#34736F] hover:bg-[#F0F8F7]"
                      }`}
                    >
                      {isPending
                        ? "Saving..."
                        : identity.is_active
                          ? "Deactivate"
                          : "Activate"}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
