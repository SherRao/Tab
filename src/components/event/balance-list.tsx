import { participantState } from "@/lib/participants";
import type { ClaimStatus } from "@/db/schema";
import type { AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { formatCents } from "@/lib/format";
import { Fill } from "@/components/ui/fill";
import { NetBar } from "@/components/event/net-bar";
import { ClaimButton } from "@/components/event/claim-button";
import { AddSomeoneControl } from "@/components/people/add-someone-control";
import {
  BalanceBreakdown,
  type ParticipantBreakdownView,
} from "@/components/event/balance-breakdown";
import { event } from "@/content/en/event";

const copy = event.balances;

export interface BalancePerson {
  id: number;
  name: string;
  displayName: string;
  userId: number | null;
  invitedUserId: number | null;
  email: string | null;
  invitedAt: Date | null;
}

const STATE_BADGES = {
  linked: null,
  invited: copy.badges.invited,
  guest: copy.badges.guest,
};

export function BalanceList({
  token,
  people,
  nets,
  viewerClaims,
  signedIn,
  canEdit,
  settled = false,
  viewerParticipantId,
  viewerInvited,
  claimOnLoad,
  addAction,
  breakdowns,
  avatarOf,
  currency,
}: {
  token: string;
  people: BalancePerson[];
  nets: Map<number, number>;
  /** Where the viewer's own claims stand, by participant id. */
  viewerClaims: Map<number, ClaimStatus>;
  signedIn: boolean;
  /** Only people on the tab can add others. */
  canEdit: boolean;
  /** Nobody can be added, so signed-out viewers aren't asked to sign in for it. */
  settled?: boolean;
  /** The viewer's own participant; someone already on the tab can't claim a guest. */
  viewerParticipantId: number | null;
  /** The viewer has an invitation here; they answer it before claiming anyone. */
  viewerInvited: boolean;
  /** `?claim=`: the id of the guest a viewer chose before signing in; opens its confirmation. */
  claimOnLoad: string | undefined;
  addAction: (formData: FormData) => void | Promise<void>;
  breakdowns: Map<number, ParticipantBreakdownView>;
  avatarOf: Map<number, AvatarSource>;
  currency: string;
}) {
  // Every bar is scaled to the largest balance, either way, so lengths compare.
  const peakCents = Math.max(0, ...people.map((p) => Math.abs(nets.get(p.id) ?? 0)));
  const canClaim =
    viewerParticipantId == null &&
    !viewerInvited &&
    ![...viewerClaims.values()].includes("pending");

  return (
    <>
      <ul className="divide-y divide-dashed divide-foreground/10">
        {people.map((p) => {
          const net = nets.get(p.id) ?? 0;
          const state = participantState(p);
          const badge = STATE_BADGES[state];
          const breakdown = breakdowns.get(p.id);

          return (
            <li key={p.id}>
              <BalanceBreakdown
                participantId={p.id}
                currency={currency}
                breakdown={breakdown as ParticipantBreakdownView}
                left={
                  <>
                    <Avatar
                      source={avatarOf.get(p.id) ?? { kind: "initial", letter: "?" }}
                      size="sm"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.displayName}</span>
                      {badge && (
                        <span className="label-mono mt-0.5 block text-stone-500">{badge}</span>
                      )}
                    </span>
                  </>
                }
                right={
                  <span className="shrink-0 text-sm text-stone-500">
                    {net === 0 ? (
                      copy.net.settled
                    ) : (
                      <Fill
                        template={net > 0 ? copy.net.getsBack : copy.net.owes}
                        values={{
                          amount: (
                            <span className="font-mono font-medium text-foreground tabular-nums">
                              {formatCents(Math.abs(net), currency)}
                            </span>
                          ),
                        }}
                      />
                    )}
                  </span>
                }
                bar={<NetBar netCents={net} peakCents={peakCents} />}
              />
              <ClaimLine
                token={token}
                person={p}
                isGuest={state === "guest"}
                canClaim={canClaim}
                signedIn={signedIn}
                openOnLoad={signedIn && claimOnLoad === String(p.id)}
                claimStatus={viewerParticipantId == null ? viewerClaims.get(p.id) : undefined}
              />
            </li>
          );
        })}
      </ul>
      {canEdit && (
        <AddSomeoneControl
          token={token}
          addedUserIds={people.flatMap((p) => p.userId ?? p.invitedUserId ?? [])}
          addAction={addAction}
        />
      )}
      {!signedIn && !settled && (
        <p className="label-mono mt-3 text-stone-500">{copy.signInToAdd}</p>
      )}
    </>
  );
}

/**
 * Under a guest's row, for a viewer who isn't on the tab yet: the button to
 * claim them (a sign-in link when signed out), or where the viewer's own claim
 * stands. A viewer gets one pending claim per tab, so the other guests show
 * nothing meanwhile. The owner decides claims in the claim requests card
 * instead.
 */
function ClaimLine({
  token,
  person,
  isGuest,
  canClaim,
  signedIn,
  openOnLoad,
  claimStatus,
}: {
  token: string;
  person: BalancePerson;
  isGuest: boolean;
  canClaim: boolean;
  signedIn: boolean;
  openOnLoad: boolean;
  claimStatus: ClaimStatus | undefined;
}) {
  if (!isGuest) return null;

  let line: React.ReactNode = null;
  if (claimStatus === "pending" || claimStatus === "denied") {
    line = <p className="label-mono text-stone-500">{copy.claim[claimStatus]}</p>;
  } else if (canClaim) {
    line = (
      <ClaimButton
        token={token}
        participantId={person.id}
        name={person.displayName}
        signedIn={signedIn}
        openOnLoad={openOnLoad}
      />
    );
  }

  return line && <div className="-mt-1 pb-2.5 pl-9">{line}</div>;
}
