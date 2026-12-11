import { CurrencySelect } from "@/components/ui/currency-select";
import { updateDefaultCurrencyAction } from "@/lib/account-actions";
import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { common } from "@/content/en/common";
import { SubmitButton } from "@/components/ui/submit-button";
import { account } from "@/content/en/account";

const copy = account.preferences;

/**
 * Preferences. The default currency saves on its own form; the other rows are
 * planned, disabled, with no `name` and no form.
 */
export function PreferencesCard({ currency }: { currency: string }) {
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
        <SettingRow label={copy.currency} hint={copy.currencyHint} htmlFor="account-currency">
          <form action={updateDefaultCurrencyAction} className="flex items-center gap-2">
            <CurrencySelect id="account-currency" name="currency" defaultValue={currency} />
            <SubmitButton pendingText={common.pending.saving} className="btn-ghost btn-sm">
              {common.actions.save}
            </SubmitButton>
          </form>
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
