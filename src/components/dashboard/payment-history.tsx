import Link from "next/link";
import type { DashboardPerson, DashboardSections } from "@/lib/dashboard";
import { formatCents } from "@/lib/format";
import { formatTimestampDay, SERVER_TIME_ZONE } from "@/lib/timestamps";
import { CurrencyGroups } from "@/components/dashboard/currency-groups";
import { EmptyState } from "@/components/ui/empty-state";
import { Fill } from "@/components/ui/fill";
import { SectionCard } from "@/components/ui/section-card";
import { common } from "@/content/en/common";
import { dashboard } from "@/content/en/dashboard";
import { fill } from "@/content/format";

const copy = dashboard.history;

function PersonLabel({ person: { name, username } }: { person: DashboardPerson }) {
  return (
    <>
      <span className="font-medium">{name}</span>
      {username != null && (
        <span className="label-mono text-stone-500"> {fill(common.nav.handle, { username })}</span>
      )}
    </>
  );
}

/** The payments the viewer sent or received, newest first across their tabs. */
export function PaymentHistory({ groups }: { groups: DashboardSections["history"] }) {
  return (
    <SectionCard heading={copy.heading}>
      <p className="mb-4 text-sm text-stone-500">{copy.hint}</p>
      {groups.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <CurrencyGroups groups={groups}>
          {({ currency, payments }) => (
            <ul className="divide-y divide-dashed divide-foreground/10">
              {payments.map((payment, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0 break-words">
                    <p>
                      <Fill
                        template={payment.sentByViewer ? copy.sent : copy.received}
                        values={{ person: <PersonLabel person={payment.person} /> }}
                      />
                    </p>
                    <p className="label-mono mt-1 text-stone-500">
                      <Fill
                        template={copy.where}
                        values={{
                          tab: (
                            <Link
                              href={`/e/${payment.shareToken}`}
                              className="underline-offset-4 hover:underline"
                            >
                              {payment.tabName}
                            </Link>
                          ),
                          // The same UTC day the date filter compares.
                          date: formatTimestampDay(payment.recordedAt, SERVER_TIME_ZONE),
                        }}
                      />
                    </p>
                  </div>
                  <span className="shrink-0 font-mono tabular-nums">
                    {formatCents(payment.amountCents, currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CurrencyGroups>
      )}
    </SectionCard>
  );
}
