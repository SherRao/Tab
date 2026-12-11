"use client";

import { ErrorNote } from "@/components/ui/error-note";
import { common } from "@/content/en/common";
import { isCalendarDay, nextCalendarDay, parseEventDates } from "@/lib/event-dates";

const copy = common.eventDate;

export type DateDraft = { startsOn: string; endsOn: string; isRange: boolean };

export const NO_DATE: DateDraft = { startsOn: "", endsOn: "", isRange: false };

/** The dates a form submits: one day drops the end; a range missing its end is one day. */
export function submittedDates({ startsOn, endsOn, isRange }: DateDraft) {
  return { startsOn, endsOn: isRange ? endsOn : "" };
}

/** Why the date field blocks submitting, or null when it is blank or valid. */
export function dateDraftError(draft: DateDraft): "startNeeded" | "endBeforeStart" | null {
  const { startsOn, endsOn } = submittedDates(draft);
  if (parseEventDates(startsOn, endsOn).ok) return null;
  if (!startsOn && endsOn) return "startNeeded";
  return "endBeforeStart";
}

/** The draft for an event's stored dates. */
export function draftFromEvent(startsOn: string | null, endsOn: string | null): DateDraft {
  return { startsOn: startsOn ?? "", endsOn: endsOn ?? "", isRange: endsOn != null };
}

/** Optional event day or range: one-day / range chips and the date inputs. */
export function EventDateFields({
  value,
  onChange,
  showError,
  onShowError,
  className = "",
}: {
  value: DateDraft;
  onChange: (next: DateDraft) => void;
  /** Whether to show the inline error for an invalid draft. */
  showError: boolean;
  /** Called when the browser rejects the end date, to show the inline error instead. */
  onShowError?: () => void;
  className?: string;
}) {
  function update(next: Partial<DateDraft>) {
    const merged = { ...value, ...next };
    // Switching back to one day discards the end day.
    onChange(merged.isRange ? merged : { ...merged, endsOn: "" });
  }

  const error = showError ? dateDraftError(value) : null;

  return (
    <fieldset className={className}>
      <legend className="label-mono text-stone-500">{copy.label}</legend>
      <p className="mt-1 text-sm text-stone-500">{copy.hint}</p>
      <div className="mt-3 flex gap-2">
        {[false, true].map((isRange) => (
          <button
            key={String(isRange)}
            type="button"
            aria-pressed={value.isRange === isRange}
            onClick={() => update({ isRange })}
            className="chip"
          >
            {isRange ? copy.range : copy.single}
          </button>
        ))}
      </div>
      <div className={`mt-3 grid gap-3 ${value.isRange ? "sm:grid-cols-2" : ""}`}>
        <label className="block">
          <span className="label-mono text-stone-500">{value.isRange ? copy.start : copy.day}</span>
          <input
            type="date"
            value={value.startsOn}
            onChange={(event) => update({ startsOn: event.target.value })}
            className="input-ink mt-1.5"
          />
        </label>
        {value.isRange && (
          <label className="block">
            <span className="label-mono text-stone-500">{copy.end}</span>
            <input
              type="date"
              value={value.endsOn}
              min={isCalendarDay(value.startsOn) ? nextCalendarDay(value.startsOn) : undefined}
              onChange={(event) => update({ endsOn: event.target.value })}
              onInvalid={(event) => {
                // Show our inline message instead of the browser's `min` bubble.
                event.preventDefault();
                onShowError?.();
              }}
              className="input-ink mt-1.5"
            />
          </label>
        )}
      </div>
      {error && (
        <ErrorNote variant="form" className="mt-3">
          {copy[error]}
        </ErrorNote>
      )}
    </fieldset>
  );
}
