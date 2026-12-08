import { setSimplifyDebtsAction } from "@/lib/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { event } from "@/content/en/event";

const copy = event.payments.mode;

/** Shows whether settle-up is simplified; the owner also gets a toggle. */
export function SettleModeToggle({
  token,
  simplifyDebts,
  isOwner,
}: {
  token: string;
  simplifyDebts: boolean;
  isOwner: boolean;
}) {
  return (
    <div className="mt-3 flex items-start justify-between gap-3">
      <p className="font-mono text-[11px] leading-relaxed text-stone-500">
        <span className="font-semibold text-stone-600">
          {simplifyDebts ? copy.statusOn : copy.statusOff}
        </span>
        <br />
        {simplifyDebts ? copy.describeOn : copy.describeOff}
      </p>
      {isOwner && (
        <form action={setSimplifyDebtsAction} className="shrink-0">
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="enabled" value={String(!simplifyDebts)} />
          <SubmitButton pendingText={copy.saving} className="btn-ghost px-2 py-1 text-xs">
            {simplifyDebts ? copy.turnOff : copy.turnOn}
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
