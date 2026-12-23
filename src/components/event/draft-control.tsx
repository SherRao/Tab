import { setDraftAction } from "@/lib/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { event } from "@/content/en/event";

const copy = event.yourMove.draft;

/** The owner's switch between draft and ready to settle up. */
export function DraftControl({ token, draft }: { token: string; draft: boolean }) {
  return (
    <form action={setDraftAction} className="mt-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="draft" value={String(!draft)} />
      <SubmitButton
        pendingText={common.pending.saving}
        className={draft ? "btn-ink" : "btn-ghost btn-sm"}
      >
        {draft ? copy.markReady : copy.backToDraft}
      </SubmitButton>
      {draft && <p className="mt-2 text-sm text-stone-500">{copy.markReadyHint}</p>}
    </form>
  );
}
