import type { ReactNode } from "react";
import type { CurrencyCode } from "@/lib/currency";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";

/** One block per currency, each named once there's more than one to tell apart. */
export function CurrencyGroups<T extends { currency: string }>({
  groups,
  children,
}: {
  groups: T[];
  children: (group: T) => ReactNode;
}) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.currency}>
          {groups.length > 1 && (
            <h3 className="label-mono mb-2 text-stone-600">
              {fill(common.currency.option, {
                name: common.currency.names[group.currency as CurrencyCode],
                code: group.currency,
              })}
            </h3>
          )}
          {children(group)}
        </div>
      ))}
    </div>
  );
}
