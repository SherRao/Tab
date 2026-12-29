import { acceptInviteAction, declineInviteAction } from "@/lib/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";
import { event } from "@/content/en/event";

const copy = event.invitation;

/** The viewer's own invitation to the tab, to accept or decline. */
export function InviteCard({
  token,
  participantId,
  name,
  settled = false,
}: {
  token: string;
  /** The participant the viewer was invited as. */
  participantId: number;
  name: string;
  settled?: boolean;
}) {
  const text = settled ? copy.settled : copy;
  return (
    <section className="paper-card mb-6 p-4 last:mb-0 sm:p-5">
      <h2 className="font-medium">{copy.heading}</h2>
      <p className="mt-2 text-sm leading-relaxed text-stone-600">{fill(text.body, { name })}</p>
      <p className="mt-2 text-sm leading-relaxed text-stone-600">{text.handles}</p>
      <div className="mt-4 flex gap-2">
        <AnswerForm
          token={token}
          participantId={participantId}
          action={acceptInviteAction}
          label={copy.accept}
          className="btn-ink btn-sm"
        />
        <AnswerForm
          token={token}
          participantId={participantId}
          action={declineInviteAction}
          label={copy.decline}
          className="btn-ghost btn-sm"
        />
      </div>
    </section>
  );
}

function AnswerForm({
  token,
  participantId,
  action,
  label,
  className,
}: {
  token: string;
  participantId: number;
  action: (formData: FormData) => Promise<void>;
  label: string;
  className: string;
}) {
  return (
    <form action={action} className="flex">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="participantId" value={participantId} />
      <SubmitButton className={className} pendingText={common.pending.ellipsis}>
        {label}
      </SubmitButton>
    </form>
  );
}
