import {
  connectGoogleAction,
  disconnectGoogleAction,
  signOutOtherSessionsAction,
} from "@/lib/account-actions";
import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";
import { fill } from "@/content/format";

const copy = account.signIn;

/**
 * The sign-in email (read-only; changing it is planned and disabled),
 * connecting Google, and signing out every other session.
 */
export function SignInCard({
  email,
  google,
}: {
  email: string;
  /** The connected Google email, if any; null when Google sign-in isn't configured. */
  google: { email: string | null } | null;
}) {
  return (
    <SectionCard heading={copy.heading}>
      <div className="divide-y divide-dashed divide-foreground/15">
        <SettingRow
          label={copy.email}
          hint={copy.emailHint}
          note={common.comingLater}
          htmlFor="account-email"
        >
          <div className="flex items-center gap-2">
            <input
              id="account-email"
              type="email"
              readOnly
              value={email}
              className="input-ink min-w-0 bg-background/60 font-mono text-sm text-stone-600"
            />
            <button type="button" disabled className={`btn-ghost btn-sm shrink-0 ${PLANNED}`}>
              {copy.changeEmail}
            </button>
          </div>
        </SettingRow>
        {google &&
          (google.email != null ? (
            <SettingRow
              label={copy.google}
              hint={fill(copy.googleConnected, { email: google.email })}
            >
              <form action={disconnectGoogleAction}>
                <SubmitButton pendingText={copy.disconnectingGoogle} className="btn-ghost btn-sm">
                  {copy.disconnectGoogle}
                </SubmitButton>
              </form>
            </SettingRow>
          ) : (
            <SettingRow label={copy.google} hint={copy.googleHint}>
              <form action={connectGoogleAction}>
                <SubmitButton pendingText={copy.connectingGoogle} className="btn-ghost btn-sm">
                  {copy.connectGoogle}
                </SubmitButton>
              </form>
            </SettingRow>
          ))}
        <SettingRow label={copy.otherSessions} hint={copy.otherSessionsHint}>
          <form action={signOutOtherSessionsAction}>
            <SubmitButton pendingText={copy.signingOut} className="btn-ghost btn-sm">
              {copy.signOutOthers}
            </SubmitButton>
          </form>
        </SettingRow>
      </div>
    </SectionCard>
  );
}
