import { participantState } from "@/lib/participants";
import type { AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { formatCents } from "@/lib/format";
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

export interface PendingClaimRow {
  id: number;
  participantId: number;
  requesterUsername: string;
  requesterDisplayName: string;
  requesterAvatar: AvatarSource;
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
  pendingClaims,
  viewerClaimedIds,
  viewer,
  addAction,
  breakdowns,
  avatarOf,
}: {
  token: string;
  people: BalancePerson[];
  nets: Map<number, number>;
  pendingClaims: PendingClaimRow[];
  viewerClaimedIds: Set<number>;
  viewer: BalanceViewer | null;
  addAction: (formData: FormData) => void | Promise<void>;
  breakdowns: Map<number, ParticipantBreakdownView>;
  avatarOf: Map<number, AvatarSource>;
}) {
  const pendingByParticipant = new Map(pendingClaims.map((c) => [c.participantId, c]));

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
            <li key={p.id} className="group/balance">
              <BalanceBreakdown
                participantId={p.id}
                netCents={net}
                breakdown={breakdown as ParticipantBreakdownView}
                left={
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        net > 0 ? "bg-accent" : net < 0 ? "bg-orange-500" : "bg-stone-300"
                      }`}
                    />
                    <Avatar
                      source={avatarOf.get(p.id) ?? { kind: "initial", letter: "?" }}
                      size="sm"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.displayName}</span>
                      {badge && (
                        <span className="label-mono mt-0.5 block text-[10px] text-stone-500">
                          {badge}
                        </span>
                      )}
                    </span>
                  </span>
                }
                right={
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      net > 0
                        ? "text-accent-strong"
                        : net < 0
                          ? "text-orange-700"
                          : "text-stone-500"
                    }`}
                  >
                    {net > 0
                      ? fill(copy.net.getsBack, { amount: formatCents(net) })
                      : net < 0
                        ? fill(copy.net.owes, { amount: formatCents(-net) })
                        : copy.net.settled}
                  </span>
                }
              />
              {state === "guest" && viewer && viewer.id !== p.userId && (
                <div className="mt-1 mb-1 pl-[52px] opacity-0 transition-opacity group-hover/balance:opacity-100 focus-within:opacity-100">
                  {pendingByParticipant.has(p.id) ? (
                    <span className="label-mono text-[11px] text-stone-500">
                      {fill(copy.claim.pending, {
                        who:
                          pendingByParticipant.get(p.id)?.requesterDisplayName ===
                          viewer.displayName
                            ? copy.claim.waitingOnOwner
                            : copy.claim.waitingOnApproval,
                      })}
                    </span>
                  ) : viewerClaimedIds.has(p.id) ? (
                    <span className="label-mono text-[11px] text-stone-400">
                      {copy.claim.alreadyClaimed}
                    </span>
                  ) : (
                    <form action={requestClaimAction}>
                      <input type="hidden" name="token" value={token} />
                      <input type="hidden" name="participantId" value={p.id} />
                      <SubmitButton
                        className="label-mono text-[11px] text-stone-500 transition hover:text-accent-strong hover:underline"
                        pendingText={copy.claim.requesting}
                      >
                        {fill(copy.claim.request, { name: p.displayName })}
                      </SubmitButton>
                    </form>
                  )}
                </div>
              )}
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
        <p className="label-mono mt-3 text-stone-400">{copy.signInToAdd}</p>
      )}
    </SectionCard>
  );
}
