import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";

const copy = account.data;

/**
 * Exporting data and deleting the account, both planned. The buttons are
 * disabled and belong to no form, so nothing on this page can delete an account.
 */
export function DataCard() {
  return (
    <SectionCard heading={copy.heading}>
      <div className="divide-y divide-dashed divide-foreground/15">
        <SettingRow
          label={copy.export}
          hint={copy.exportHint}
          note={common.comingLater}
          htmlFor="account-export"
        >
          <button
            id="account-export"
            type="button"
            disabled
            className={`btn-ghost btn-sm ${PLANNED}`}
          >
            {copy.export}
          </button>
        </SettingRow>
        <SettingRow
          label={copy.deleteAccount}
          hint={copy.deleteAccountHint}
          note={common.comingLater}
          htmlFor="account-delete"
        >
          <button
            id="account-delete"
            type="button"
            disabled
            className={`btn-ghost btn-sm text-red-700 ${PLANNED}`}
          >
            {copy.deleteAccount}
          </button>
        </SettingRow>
      </div>
    </SectionCard>
  );
}
