import { CURRENCY_SYMBOL } from "@/lib/format";
import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";

const copy = account.preferences;

/** Planned preferences. Every control is disabled with no `name` and no form. */
export function PreferencesCard() {
  return (
    <SectionCard heading={copy.heading}>
      <div className="divide-y divide-dashed divide-foreground/15">
        <SettingRow
          label={copy.paymentHandles}
          hint={copy.paymentHandlesHint}
          note={common.comingLater}
          htmlFor="account-payment-handles"
        >
          <input
            id="account-payment-handles"
            disabled
            placeholder={copy.paymentHandlesPlaceholder}
            className={`input-ink font-mono text-sm ${PLANNED}`}
          />
        </SettingRow>
        <SettingRow
          label={copy.currency}
          hint={copy.currencyHint}
          note={common.comingLater}
          htmlFor="account-currency"
        >
          <select id="account-currency" disabled className={`input-ink ${PLANNED}`}>
            <option>{fill(copy.currencyOption, { symbol: CURRENCY_SYMBOL })}</option>
          </select>
        </SettingRow>
        <SettingRow
          label={copy.notifications}
          hint={copy.notificationsHint}
          note={common.comingLater}
          htmlFor="account-notifications"
        >
          <input
            id="account-notifications"
            type="checkbox"
            disabled
            className={`size-4 accent-accent ${PLANNED}`}
          />
        </SettingRow>
      </div>
    </SectionCard>
  );
}
