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

function formatPerformanceMonth(
  performanceMonth: string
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

  return new Intl.DateTimeFormat(
    "en-US",
    {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }
  ).format(date);
}

export default function RuntimeHeader({
  document,
  organization,
  performanceInstance,
  subject,
  sharedIdentity,
}: RuntimeHeaderProps) {
  const isPROrganization =
    organization.id === "a8bbc3bb-0ae8-437f-baf9-7b0124c61645";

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
          py-2.5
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
            flex-col
            gap-2
            lg:flex-row
            lg:items-center
            lg:justify-between
          "
        >
          <div
            className="
              min-w-0
              flex-1
            "
          >
            <div
              className="
                flex
                min-w-0
                items-center
                gap-2
              "
            >
              {organization.logo_url && (
                <div
                  className="
                    flex
                    h-8
                    max-w-[140px]
                    shrink-0
                    items-center
                    overflow-hidden
                    rounded-md
                    border
                    border-white/15
                    bg-white/10
                    px-2
                  "
                >
                  <img
                    src={organization.logo_url}
                    alt={`${organization.company_name} logo`}
                    className="
                      block
                      max-h-6
                      max-w-[120px]
                      w-auto
                      object-contain
                      object-left
                    "
                  />
                </div>
              )}

              {!sharedIdentity && (
                <p
                  className="
                    min-w-0
                    truncate
                    text-[9px]
                    font-bold
                    uppercase
                    tracking-[0.16em]
                    text-secondary
                  "
                >
                  {organization.company_name}
                </p>
              )}
            </div>

            <div
              className="
                mt-0.5
                flex
                flex-wrap
                items-baseline
                gap-x-2
                gap-y-0.5
              "
            >
              <h1
                className="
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
                    text-accent
                    sm:text-sm
                  "
                >
                  {role}
                </p>
              )}
            </div>
          </div>

          <div
            className="
              flex
              shrink-0
              items-center
              gap-1.5
            "
          >
            <div
              className={`
                rounded-md
                border
                border-white/25
                ${isPROrganization ? "bg-[#036E61]" : "bg-white/10"}
                px-2.5
                py-1
              `}
            >
              <p
                className={`
                  text-[9px]
                  font-bold
                  uppercase
                  tracking-[0.12em]
                  ${isPROrganization ? "text-white/85" : "text-secondary"}
                `}
              >
                Performance Month
              </p>

              <p
                className="
                  mt-0.5
                  text-xs
                  font-bold
                  text-white
                  sm:text-sm
                "
              >
                {formatPerformanceMonth(
                  performanceInstance.performanceMonth
                )}
              </p>
            </div>

            {/* CascadEffects Platform Branding */}
            <div
              className="
                ml-1
                flex
                h-[52px]
                min-w-[80px]
                shrink-0
                items-center
                justify-end
                overflow-hidden
                px-0
                py-0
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
      </div>
    </section>
  );
}
