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
    <SectionCard id="claims" heading={copy.heading}>
      <ul className="divide-y divide-dashed divide-foreground/10">
        {claims.map((claim) => {
          const guestName = guestNameOf(claim.participantId);
          const guestAvatar = avatarOf.get(claim.participantId);
          return (
            <li
              key={claim.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
            >
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <Avatar source={claim.requesterAvatar} size="sm" />
                <span className="font-medium">
                  {fill(copy.requester, { username: claim.requesterUsername })}
                </span>
                <span className="text-stone-500">{copy.saysTheyre}</span>
                {guestAvatar && <Avatar source={guestAvatar} size="sm" />}
                <span className="font-medium">{guestName}</span>
              </span>
              <span className="flex gap-2">
                <DecisionForm
                  token={token}
                  claimId={claim.id}
                  decision="approve"
                  label={copy.approve}
                  className="btn-ink btn-sm"
                />
                <DecisionForm
                  token={token}
                  claimId={claim.id}
                  decision="deny"
                  label={copy.deny}
                  className="btn-ghost btn-sm hover:text-red-700"
                />
              </span>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}

function DecisionForm({
  token,
  claimId,
  decision,
  label,
  className,
}: {
  token: string;
  claimId: number;
  decision: "approve" | "deny";
  label: string;
  className: string;
}) {
  return (
    <form action={decideClaimAction}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="claimId" value={claimId} />
      <input type="hidden" name="decision" value={decision} />
      <SubmitButton className={className} pendingText={common.pending.ellipsis}>
        {label}
      </SubmitButton>
    </form>
  );
}
