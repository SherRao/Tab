import { CHROME_WIDTH } from "@/components/layout/app-frame";
import Image from "next/image";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { signOutAction } from "@/lib/auth-actions";
import { resolveAvatar } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { SubmitButton } from "@/components/ui/submit-button";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";

const MENU_ITEM =
  "label-mono block w-full px-4 py-2.5 text-left text-stone-600 transition-colors hover:bg-foreground/5";

/**
 * The one header on every page, always at the chrome width so the wordmark and
 * account menu never move. `showSignIn={false}` hides the signed-out link on
 * the sign-in flow itself; `showNewTab={false}` hides "New tab" on `/create`;
 * `showHowItWorks={false}` hides the landing-page link on the landing page.
 */
export default async function SiteHeader({
  showSignIn = true,
  showNewTab = true,
  showHowItWorks = true,
}: {
  showSignIn?: boolean;
  showNewTab?: boolean;
  showHowItWorks?: boolean;
}) {
  const viewer = await getSessionUser();
  return (
    <header
      className={`mx-auto flex w-full ${CHROME_WIDTH} items-center justify-between px-6 py-4`}
    >
      {/* Signed in, home is your tabs rather than the marketing page. */}
      <Link
        href={viewer ? "/tabs" : "/"}
        className="flex items-center gap-2 font-mono text-lg font-semibold"
      >
        {/* The app icon; decorative, the wordmark next to it names the link. */}
        <Image src="/icon.svg" alt="" width={24} height={24} unoptimized />
        {common.brand.wordmark}
      </Link>
      {/* Relative so the bell's panel can anchor to the header's edge on phones. */}
      <nav className="relative flex h-8 items-center gap-4">
        {/* Below sm there's no room beside New tab; the account menu carries it there. */}
        {viewer && showHowItWorks && (
          <Link
            href="/#how"
            className="label-mono hidden text-stone-500 transition-colors hover:text-foreground sm:inline"
          >
            {common.nav.howItWorks}
          </Link>
        )}
        {/* Hidden, not removed, so the links beside it stay where they are. */}
        {viewer && (
          <Link href="/create" className={`btn-ghost btn-sm ${showNewTab ? "" : "invisible"}`}>
            {common.nav.newTab}
          </Link>
        )}
        {viewer && <NotificationBell userId={viewer.id} />}
        {viewer ? (
          // <details> opens and closes with mouse and keyboard without client JS;
          // sharing the bell's name means only one of the two is open at a time.
          <details name="header-menu" className="group relative">
            <summary
              aria-label={common.nav.accountMenu}
              // The negative margin lets the hover surface wrap the picture
              // without making the header taller.
              className="-m-1 flex cursor-pointer list-none items-center gap-1 rounded-md p-1 text-stone-500 transition-colors group-open:bg-foreground/5 group-open:text-foreground hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
            >
              <Avatar
                source={resolveAvatar({
                  userId: viewer.id,
                  avatar: viewer.avatar,
                  name: viewer.displayName,
                })}
                size="md"
              />
              {/* Chevron: marks the picture as a menu; flips while it's open. */}
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className="size-4 transition-transform group-open:rotate-180"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m4 6 4 4 4-4" />
              </svg>
            </summary>
            <div className="paper-card absolute right-0 z-30 mt-2 w-56 py-1">
              <div className="border-b border-dashed border-foreground/15 px-4 pt-2.5 pb-3">
                <p className="truncate text-sm font-medium">{viewer.displayName}</p>
                <p className="label-mono truncate text-stone-500">
                  {fill(common.nav.handle, { username: viewer.username })}
                </p>
              </div>
              <Link href="/tabs" className={`${MENU_ITEM} hover:text-foreground`}>
                {common.nav.myTabs}
              </Link>
              <Link href="/dashboard" className={`${MENU_ITEM} hover:text-foreground`}>
                {common.nav.dashboard}
              </Link>
              <Link href="/account" className={`${MENU_ITEM} hover:text-foreground`}>
                {common.nav.account}
              </Link>
              {showHowItWorks && (
                <Link href="/#how" className={`${MENU_ITEM} hover:text-foreground sm:hidden`}>
                  {common.nav.howItWorks}
                </Link>
              )}
              <form
                action={signOutAction}
                className="mt-1 border-t border-dashed border-foreground/15 pt-1"
              >
                <SubmitButton
                  className={`${MENU_ITEM} hover:text-red-700`}
                  pendingText={common.pending.ellipsis}
                >
                  {common.nav.signOut}
                </SubmitButton>
              </form>
            </div>
          </details>
        ) : (
          showSignIn && (
            <Link
              href="/signin"
              className="label-mono text-foreground underline-offset-4 transition-colors hover:underline"
            >
              {common.nav.signIn}
            </Link>
          )
        )}
      </nav>
    </header>
  );
}
