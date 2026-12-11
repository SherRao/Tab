import { participantState } from "@/lib/participants";
import type { AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { formatCents } from "@/lib/format";
import { Fill } from "@/components/ui/fill";
import { NetBar } from "@/components/event/net-bar";
import { requestClaimAction } from "@/lib/actions";
import { AddSomeoneControl } from "@/components/people/add-someone-control";
import { SectionCard } from "@/components/ui/section-card";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  BalanceBreakdown,
  type ParticipantBreakdownView,
} from "@/components/event/balance-breakdown";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.balances;

export interface BalancePerson {
  id: number;
  name: string;
  displayName: string;
  userId: number | null;
  email: string | null;
  invitedAt: Date | null;
}

export interface BalanceViewer {
  id: number;
  displayName: string;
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
  viewerClaimedIds,
  viewer,
  viewerParticipantId,
  addAction,
  breakdowns,
  avatarOf,
  currency,
}: {
  token: string;
  people: BalancePerson[];
  nets: Map<number, number>;
  viewerClaimedIds: Set<number>;
  viewer: BalanceViewer | null;
  /** The viewer's own participant; someone already on the tab can't claim a guest. */
  viewerParticipantId: number | null;
  addAction: (formData: FormData) => void | Promise<void>;
  breakdowns: Map<number, ParticipantBreakdownView>;
  avatarOf: Map<number, AvatarSource>;
  currency: string;
}) {
  // Every bar is scaled to the largest balance, either way, so lengths compare.
  const peakCents = Math.max(0, ...people.map((p) => Math.abs(nets.get(p.id) ?? 0)));

  return (
    <SectionCard heading={copy.heading}>
      <ul className="divide-y divide-dashed divide-foreground/10">
        {people.map((p) => {
          const net = nets.get(p.id) ?? 0;
          const state = participantState({
            userId: p.userId,
            email: p.email,
            invitedAt: p.invitedAt,
          });
          const badge = STATE_BADGES[state];
          const breakdown = breakdowns.get(p.id);

          return (
            <li key={p.id}>
              <BalanceBreakdown
                participantId={p.id}
                netCents={net}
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
                viewer={viewer}
                viewerParticipantId={viewerParticipantId}
                alreadyClaimed={viewerClaimedIds.has(p.id)}
              />
            </li>
          );
        })}
      </ul>
      {viewer ? (
        <AddSomeoneControl
          token={token}
          addedUserIds={people.map((p) => p.userId).filter((id): id is number => id != null)}
          addAction={addAction}
        />
      ) : (
        <p className="label-mono mt-3 text-stone-500">{copy.signInToAdd}</p>
      )}
    </SectionCard>
  );
}

/**
 * Under a guest's row, for a signed-in viewer who isn't on the tab yet: the
 * button to claim them, or a note that the viewer already has. The owner
 * decides claims in the claim requests card instead.
 */
function ClaimLine({
  token,
  person,
  isGuest,
  viewer,
  viewerParticipantId,
  alreadyClaimed,
}: {
  token: string;
  person: BalancePerson;
  isGuest: boolean;
  viewer: BalanceViewer | null;
  viewerParticipantId: number | null;
  alreadyClaimed: boolean;
}) {
  if (!isGuest || !viewer || viewer.id === person.userId) return null;

  let line: React.ReactNode = null;
  if (alreadyClaimed) {
    line = <span className="text-stone-500">{copy.claim.alreadyClaimed}</span>;
  } else if (viewerParticipantId == null) {
    line = (
      <form action={requestClaimAction}>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="participantId" value={person.id} />
        <SubmitButton
          className="text-accent-strong underline-offset-4 transition-colors hover:underline"
          pendingText={copy.claim.requesting}
        >
          {fill(copy.claim.request, { name: person.displayName })}
        </SubmitButton>
      </form>
    );
  }

  return line && <div className="label-mono -mt-1 pb-2.5 pl-9">{line}</div>;
}
