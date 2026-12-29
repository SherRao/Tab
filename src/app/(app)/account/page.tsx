import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { ownedTabsFor } from "@/lib/account";
import { uploadAvatarAction } from "@/lib/account-actions";
import { avatarStorageEnabled } from "@/lib/avatar-storage";
import { googleEnabled } from "@/lib/google-oauth";
import { getGoogleEmail, getNotificationPreferences, getPaymentHandles } from "@/lib/queries";
import AppFrame from "@/components/layout/app-frame";
import { ProfileForm } from "@/components/account/profile-form";
import { SignInCard } from "@/components/account/sign-in-card";
import { PreferencesCard } from "@/components/account/preferences-card";
import { NotificationsCard } from "@/components/account/notifications-card";
import { DataCard } from "@/components/account/data-card";
import { SavedNotice } from "@/components/account/saved-notice";
import { ErrorNote } from "@/components/ui/error-note";
import { ACCOUNT_LIMITS } from "@/lib/account-rules";
import { fill, ownValue } from "@/content/format";
import { meta } from "@/content/en/meta";
import { account as copy } from "@/content/en/account";

export const metadata: Metadata = meta.account;

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const user = await requireSession("/account");
  const { error, saved } = await searchParams;
  const errorTemplate = ownValue(copy.errors, error);
  const errorMessage = errorTemplate && fill(errorTemplate, ACCOUNT_LIMITS);
  const savedMessage = errorMessage ? undefined : ownValue(copy.saved, saved);

  const [googleEmail, notificationPrefs, paymentHandles, ownedTabs] = await Promise.all([
    googleEnabled() ? getGoogleEmail(user.id) : null,
    getNotificationPreferences(user.id),
    getPaymentHandles(user.id),
    ownedTabsFor(user.id),
  ]);
  const google = googleEnabled() ? { email: googleEmail } : null;

  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <h1 className="display text-4xl sm:text-5xl">{copy.heading}</h1>
      <p className="mt-2 text-stone-500">{copy.intro}</p>

      {errorMessage && (
        <ErrorNote variant="form" className="mt-6">
          {errorMessage}
        </ErrorNote>
      )}
      {savedMessage && <SavedNotice>{savedMessage}</SavedNotice>}

      <ProfileForm
        // Remount after a save so the form shows the stored values. Not for the picture:
        // an upload saves on its own and mustn't discard what was typed.
        key={`${user.displayName}|${user.username}`}
        userId={user.id}
        displayName={user.displayName}
        username={user.username}
        avatar={user.avatar}
        onUpload={avatarStorageEnabled() ? uploadAvatarAction : undefined}
      />
      <SignInCard email={user.email} google={google} />
      <PreferencesCard
        // Remount after a save so the select shows the stored value.
        key={user.currency}
        currency={user.currency}
        paymentHandles={paymentHandles}
      />
      <NotificationsCard
        // Remount after a save so the boxes show the stored values.
        key={JSON.stringify(notificationPrefs)}
        prefs={notificationPrefs}
      />
      <DataCard ownedTabs={ownedTabs} />
    </AppFrame>
  );
}
