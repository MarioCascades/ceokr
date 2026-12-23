import type {
  BuilderDocument,
} from "@/lib/types/builderdocument";

import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

import type {
  RuntimeSubject,
} from "@/lib/runtime/runtimeexecution";

interface RuntimeOrganization {
  id: string;
  company_name: string;
  logo_url: string | null;
}

interface RuntimeHeaderProps {
  document: BuilderDocument;
  organization: RuntimeOrganization;
  performanceInstance: PerformanceInstance;
  subject: RuntimeSubject | null;
  sharedIdentity?: {
    displayName: string;
    roleTitle?: string | null;
  } | null;
}

export default function RuntimeHeader({
  document,
  organization,
  subject,
  sharedIdentity,
}: RuntimeHeaderProps) {
  const displayName =
    sharedIdentity?.displayName ??
    subject?.displayName ??
    organization.company_name;

  const role =
    sharedIdentity
      ? sharedIdentity.roleTitle || "Shared Performance Identity"
      : subject
        ? subject.roleTitle ||
          document.performanceHeader.title ||
          document.performanceHeader.subtitle
        : "Organization Performance";

  return (
    <section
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
          relative
          overflow-hidden
          bg-primary
          px-3
          py-3
          text-primary-foreground
          sm:px-4
        "
      >
        <div
          aria-hidden="true"
          className="
            pointer-events-none
            absolute
            -right-12
            -top-16
            h-32
            w-32
            rounded-full
            bg-secondary/10
            blur-2xl
          "
        />

        <div
          className="
            relative
            flex
            min-w-0
            items-center
            justify-between
            gap-3
          "
        >
          <div
            className="
              flex
              min-w-0
              flex-1
              items-center
              gap-3
            "
          >
            {organization.logo_url && (
              <div
                className="
                  flex
                  h-[52px]
                  w-[145px]
                  max-w-[36vw]
                  shrink-0
                  items-center
                  justify-center
                  overflow-hidden
                  rounded-md
                  border
                  border-white/15
                  bg-white
                  px-2
                "
              >
                <img
                  src={organization.logo_url}
                  alt={`${organization.company_name} logo`}
                  className="
                    block
                    max-h-[44px]
                    max-w-full
                    w-auto
                    object-contain
                  "
                />
              </div>
            )}

            <div
              className="
                min-h-[52px]
                min-w-0
                border-l
                border-white/40
                pl-3
              "
            >
              <p
                className="
                  truncate
                  text-[11px]
                  font-bold
                  uppercase
                  leading-tight
                  tracking-[0.08em]
                  text-white/85
                "
              >
                {sharedIdentity
                  ? "SHARED PERFORMANCE"
                  : subject
                    ? "INDIVIDUAL PERFORMANCE"
                    : "ORGANIZATION PERFORMANCE"}
              </p>

              <div
                className="
                  mt-1
                  flex
                  min-w-0
                  flex-wrap
                  items-baseline
                  gap-x-2
                  gap-y-0.5
                "
              >
                <h1
                  className="
                    min-w-0
                    truncate
                    text-xl
                    font-black
                    leading-none
                    tracking-tight
                    sm:text-2xl
                  "
                >
                  {displayName}
                </h1>

                {role && (
                  <p
                    className="
                      text-xs
                      font-semibold
                      text-white/75
                      sm:text-sm
                    "
                  >
                    {role}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div
            className="
              flex
              h-[52px]
              shrink-0
              items-center
              justify-end
              overflow-hidden
            "
          >
            <img
              src="/logos/CECleanlogo.webp"
              alt="CascadEffects"
              className="
                block
                h-[50px]
                w-auto
                max-w-[100px]
                object-contain
              "
            />
          </div>
        </div>
      </div>
    </section>
  );
}
