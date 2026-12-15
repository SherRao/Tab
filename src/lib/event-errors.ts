/**
 * Errors shown on /e/[token]. URLs carry a stable code (`?addError=`,
 * `?claimError=`, `?deleteError=`, `?settingsError=`, `?linkError=`); the display text lives in
 * `content/en/event.ts` and can change without touching URLs.
 */
import { event } from "@/content/en/event";

const MESSAGE_KEY = {
  account_not_found: "accountNotFound",
  account_already_in_event: "accountAlreadyInEvent",
  name_required: "nameRequired",
  invalid_email: "invalidEmail",
  email_already_invited: "emailAlreadyInvited",
  participant_not_found: "participantNotFound",
  already_linked: "alreadyLinked",
  already_participate: "alreadyParticipate",
  cannot_claim: "cannotClaim",
  claim_pending: "claimPending",
  only_owner_can_decide_claims: "onlyOwnerCanDecideClaims",
  invite_email_failed: "inviteEmailFailed",
  not_on_tab: "notOnTab",
  only_owner: "deleteOnlyOwner",
  only_owner_can_change_settings: "settingsOnlyOwner",
} as const satisfies Record<string, keyof typeof event.errors>;

export type EventErrorCode = keyof typeof MESSAGE_KEY;

/** Display text for the first known code; unknown query values are ignored. */
export function resolveEventError(...codes: Array<string | undefined>): string | undefined {
  for (const code of codes) {
    if (code && Object.hasOwn(MESSAGE_KEY, code)) {
      return event.errors[MESSAGE_KEY[code as EventErrorCode]];
    }
  }
  return undefined;
}

const LINK_NOTICE_KEY = {
  already_linked: "alreadyLinked",
  already_participate: "alreadyParticipate",
} as const satisfies Partial<Record<EventErrorCode, keyof typeof event.linkNotice>>;

/** Why sign-in didn't link the invited participant; unknown values show nothing. */
export function resolveLinkNotice(code: string | undefined): string | undefined {
  if (!code || !Object.hasOwn(LINK_NOTICE_KEY, code)) return undefined;
  return event.linkNotice[LINK_NOTICE_KEY[code as keyof typeof LINK_NOTICE_KEY]];
}

/** The event page URL that shows `code` (add, claim, delete, settings, or link slot). */
export function eventErrorPath(
  token: string,
  slot: "add" | "claim" | "delete" | "settings" | "link",
  code: EventErrorCode,
): string {
  return `/e/${token}?${slot}Error=${code}`;
}
