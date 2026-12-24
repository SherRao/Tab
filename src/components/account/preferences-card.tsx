import { CurrencySelect } from "@/components/ui/currency-select";
import { updateDefaultCurrencyAction } from "@/lib/account-actions";
import type { PaymentHandle } from "@/lib/payment-handle-rules";
import { PaymentHandlesForm } from "@/components/account/payment-handles-form";
import { SectionCard } from "@/components/ui/section-card";
import { SettingRow } from "@/components/ui/setting-row";
import { common } from "@/content/en/common";
import { SubmitButton } from "@/components/ui/submit-button";
import { account } from "@/content/en/account";

const copy = account.preferences;

/** Preferences. Payment handles and the default currency each save on their own form. */
export function PreferencesCard({
  currency,
  paymentHandles,
}: {
  currency: string;
  paymentHandles: PaymentHandle[];
}) {
  return (
    <SectionCard heading={copy.heading}>
      <div className="divide-y divide-dashed divide-foreground/15">
        <PaymentHandlesForm handles={paymentHandles} />
        <SettingRow label={copy.currency} hint={copy.currencyHint} htmlFor="account-currency">
          <form action={updateDefaultCurrencyAction} className="flex items-center gap-2">
            <CurrencySelect
              id="account-currency"
              name="currency"
              defaultValue={currency}
              className="min-w-0"
            />
            <SubmitButton pendingText={common.pending.saving} className="btn-ghost btn-sm shrink-0">
              {common.actions.save}
            </SubmitButton>
          </form>
        </SettingRow>
      </div>
    </SectionCard>
  );
}
