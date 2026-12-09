import { signOutOtherSessionsAction } from "@/lib/account-actions";
import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { SubmitButton } from "@/components/ui/submit-button";
import { account } from "@/content/en/account";

const copy = account.signIn;

/**
 * The sign-in email (read-only; changing it is planned and disabled) and
 * signing out every other session.
 */
export function SignInCard({ email }: { email: string }) {
  return (
    <SectionCard heading={copy.heading}>
      <div className="divide-y divide-dashed divide-foreground/15">
        <SettingRow
          label={copy.email}
          hint={copy.emailHint}
          note={account.comingLater}
          htmlFor="account-email"
        >
          <div className="flex items-center gap-2">
            <input
              id="account-email"
              type="email"
              readOnly
              value={email}
              className="input-ink font-mono text-sm"
            />
            <button type="button" disabled className={`btn-ghost px-3 py-1.5 text-xs ${PLANNED}`}>
              {copy.changeEmail}
            </button>
          </div>
        </SettingRow>
        <SettingRow label={copy.otherSessions} hint={copy.otherSessionsHint}>
          <form action={signOutOtherSessionsAction}>
            <SubmitButton pendingText={copy.signingOut} className="btn-ghost px-3 py-1.5 text-xs">
              {copy.signOutOthers}
            </SubmitButton>
          </form>
        </SettingRow>
      </div>
    </SectionCard>
  );
}
