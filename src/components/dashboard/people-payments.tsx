import type { DashboardPerson, DashboardSections } from "@/lib/dashboard";
import { formatCents } from "@/lib/format";
import { CurrencyGroups } from "@/components/dashboard/currency-groups";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { common } from "@/content/en/common";
import { dashboard } from "@/content/en/dashboard";
import { fill } from "@/content/format";

const copy = dashboard.people;

/** What tells this person apart from another with the same name, if anything is needed. */
function distinction({ tabName, username }: DashboardPerson): string | null {
  if (tabName != null) return fill(copy.onTab, { tab: tabName });
  return username == null ? null : fill(common.nav.handle, { username });
}

function Amount({ label, amount }: { label: string; amount: string }) {
  return (
    <div>
      <dt className="label-mono text-stone-500">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm tabular-nums">{amount}</dd>
    </div>
  );
}

/** What each person paid the viewer and the viewer paid them, from recorded payments. */
export function PeoplePayments({ groups }: { groups: DashboardSections["people"] }) {
  return (
    <SectionCard heading={copy.heading}>
      <p className="mb-4 text-sm text-stone-500">{copy.hint}</p>
      {groups.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <CurrencyGroups groups={groups}>
          {({ currency, rows }) => (
            <ul className="divide-y divide-dashed divide-foreground/10">
              {rows.map(({ person, paidViewerCents, viewerPaidCents }, i) => {
                const label = distinction(person);
                return (
                  <li
                    key={i}
                    className="grid gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_16rem] sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-2 text-sm">
                      <Avatar source={person.avatar} size="md" />
                      <div className="min-w-0 break-words">
                        <p className="font-medium">{person.name}</p>
                        {label && <p className="label-mono text-stone-500">{label}</p>}
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-4">
                      <Amount
                        label={copy.paidYou}
                        amount={formatCents(paidViewerCents, currency)}
                      />
                      <Amount
                        label={copy.youPaid}
                        amount={formatCents(viewerPaidCents, currency)}
                      />
                    </dl>
                  </li>
                );
              })}
            </ul>
          )}
        </CurrencyGroups>
      )}
    </SectionCard>
  );
}
