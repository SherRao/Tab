import { event } from "@/content/en/event";

const copy = event.payments.mode;

/** Shows every viewer whether settle-up is simplified; the owner changes it in settings. */
export function SettleModeStatus({ simplifyDebts }: { simplifyDebts: boolean }) {
  return (
    <p className="font-mono text-[11px] leading-relaxed text-stone-500">
      <span className="font-semibold text-stone-600">
        {simplifyDebts ? copy.statusOn : copy.statusOff}
      </span>
      <br />
      {simplifyDebts ? copy.describeOn : copy.describeOff}
    </p>
  );
}
