import { DeleteAccountDialog } from "@/components/account/delete-account-dialog";
import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";

const copy = account.data;

/**
 * Export is still planned and disabled. Account deletion is live through its
 * dialog, which refuses while the account owns tabs.
 */
export function DataCard({ ownedTabs }: { ownedTabs: { name: string; shareToken: string }[] }) {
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
          htmlFor="account-delete"
        >
          <DeleteAccountDialog ownedTabs={ownedTabs} />
        </SettingRow>
      </div>
    </SectionCard>
  );
}
