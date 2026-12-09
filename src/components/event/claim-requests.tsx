import { decideClaimAction } from "@/lib/actions";
import type { AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { SectionCard } from "@/components/ui/section-card";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.claims;

export interface ClaimRequestRow {
  id: number;
  participantId: number;
  requesterUsername: string;
  requesterAvatar: AvatarSource;
}

export function ClaimRequests({
  token,
  claims,
  guestNameOf,
  avatarOf,
}: {
  token: string;
  claims: ClaimRequestRow[];
  guestNameOf: (participantId: number) => string;
  /** Pictures by participant id, for the guest being claimed. */
  avatarOf: Map<number, AvatarSource>;
}) {
  if (claims.length === 0) return null;

  return (
    <SectionCard heading={copy.heading}>
      <ul className="divide-y divide-dashed divide-foreground/10">
        {claims.map((claim) => {
          const guestName = guestNameOf(claim.participantId);
          const guestAvatar = avatarOf.get(claim.participantId);
          return (
            <li
              key={claim.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
            >
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                <Avatar source={claim.requesterAvatar} size="sm" />
                <strong>{fill(copy.requester, { username: claim.requesterUsername })}</strong>
                <span className="text-stone-500">{copy.saysTheyre}</span>
                {guestAvatar && <Avatar source={guestAvatar} size="sm" />}
                <strong>{guestName}</strong>
              </span>
              <span className="flex gap-2">
                <form action={decideClaimAction}>
                  <input type="hidden" name="token" value={token} />
                  <input type="hidden" name="claimId" value={claim.id} />
                  <input type="hidden" name="decision" value="approve" />
                  <SubmitButton
                    className="btn-ink px-3 py-1.5 text-xs"
                    pendingText={common.pending.ellipsis}
                  >
                    {copy.approve}
                  </SubmitButton>
                </form>
                <form action={decideClaimAction}>
                  <input type="hidden" name="token" value={token} />
                  <input type="hidden" name="claimId" value={claim.id} />
                  <input type="hidden" name="decision" value="deny" />
                  <SubmitButton
                    className="btn-ghost px-3 py-1.5 text-xs hover:text-red-600"
                    pendingText={common.pending.ellipsis}
                  >
                    {copy.deny}
                  </SubmitButton>
                </form>
              </span>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
