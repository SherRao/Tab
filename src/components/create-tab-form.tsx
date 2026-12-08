"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { CreateEventPeopleInput } from "@/components/people/create-event-people-input";
import { ErrorNote } from "@/components/ui/error-note";
import { fill, fillPlural } from "@/content/format";
import { create } from "@/content/en/create";
import { nextCalendarDay, parseEventDates, isCalendarDay } from "@/lib/event-dates";

const copy = create.form;
const STEP_COUNT = 2;
const STAMP_MIN_MS = 500;

export type DateDraft = { startsOn: string; endsOn: string; isRange: boolean };

const NO_DATE: DateDraft = { startsOn: "", endsOn: "", isRange: false };

/** The dates the form submits: one day drops the end; a range missing its end is one day. */
export function submittedDates({ startsOn, endsOn, isRange }: DateDraft) {
  return { startsOn, endsOn: isRange ? endsOn : "" };
}

/** Why the date field blocks Continue, or null when it is blank or valid. */
export function dateDraftError(draft: DateDraft): "startNeeded" | "endBeforeStart" | null {
  const { startsOn, endsOn } = submittedDates(draft);
  if (parseEventDates(startsOn, endsOn).ok) return null;
  if (!startsOn && endsOn) return "startNeeded";
  return "endBeforeStart";
}

export function canContinueToPeople(name: string, dates: DateDraft = NO_DATE) {
  return Boolean(name.trim()) && dateDraftError(dates) === null;
}

export function CreateTabForm({
  action,
  error,
}: {
  action: (formData: FormData) => void | Promise<void>;
  error?: string;
}) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [dates, setDates] = useState<DateDraft>(NO_DATE);
  const [showDateError, setShowDateError] = useState(false);
  const [peopleCount, setPeopleCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  function continueToPeople(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canContinueToPeople(name, dates)) setStep(2);
    else setShowDateError(dateDraftError(dates) !== null);
  }

  function updateDates(next: Partial<DateDraft>) {
    setDates((current) => {
      const merged = { ...current, ...next };
      // Switching back to one day discards the end day.
      return merged.isRange ? merged : { ...merged, endsOn: "" };
    });
    setShowDateError(false);
  }

  const dateError = showDateError ? dateDraftError(dates) : null;
  const submitted = submittedDates(dates);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    setSubmitting(true);
    try {
      await Promise.all([
        action(new FormData(form)),
        new Promise((r) => setTimeout(r, STAMP_MIN_MS)),
      ]);
    } catch {
      setSubmitting(false);
    }
  }

  return (
    <form
      action={action}
      onSubmit={step === 1 ? continueToPeople : handleSubmit}
      className="paper-card receipt-edge rise-in mt-8 p-6 sm:p-8"
      style={{ "--delay": "280ms" } as CSSProperties}
    >
      <p className="label-mono text-accent-strong">
        {fill(copy.step, { step, total: STEP_COUNT })}
      </p>
      <div className="mt-3 flex gap-2" aria-label={fill(copy.step, { step, total: STEP_COUNT })}>
        {[1, 2].map((number) => (
          <span
            key={number}
            className={`h-1 flex-1 ${number <= step ? "bg-accent" : "bg-foreground/10"}`}
          />
        ))}
      </div>
      {error && (
        <ErrorNote variant="form" className="mt-4">
          {error === "payload"
            ? copy.errors.payload
            : error === "dates"
              ? copy.errors.dates
              : copy.errors.invalid}
        </ErrorNote>
      )}

      {step === 1 ? (
        <div className="form-step mt-10">
          <label htmlFor="name" className="display block text-3xl sm:text-4xl">
            {copy.name.label}
          </label>
          <p className="mt-3 text-stone-500">{copy.name.hint}</p>
          <input
            id="name"
            name="name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={copy.name.placeholder}
            className="input-ink mt-6 text-lg"
            autoFocus
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {copy.name.suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setName(suggestion)}
                className="chip"
              >
                {suggestion}
              </button>
            ))}
          </div>
          <fieldset className="mt-8">
            <legend className="label-mono text-stone-500">{copy.date.label}</legend>
            <p className="mt-1 text-sm text-stone-500">{copy.date.hint}</p>
            <div className="mt-3 flex gap-2">
              {[false, true].map((isRange) => (
                <button
                  key={String(isRange)}
                  type="button"
                  aria-pressed={dates.isRange === isRange}
                  onClick={() => updateDates({ isRange })}
                  className="chip"
                >
                  {isRange ? copy.date.range : copy.date.single}
                </button>
              ))}
            </div>
            <div className={`mt-3 grid gap-3 ${dates.isRange ? "sm:grid-cols-2" : ""}`}>
              <label className="block">
                <span className="label-mono text-stone-400">
                  {dates.isRange ? copy.date.start : copy.date.day}
                </span>
                <input
                  type="date"
                  value={dates.startsOn}
                  onChange={(event) => updateDates({ startsOn: event.target.value })}
                  className="input-ink mt-1"
                />
              </label>
              {dates.isRange && (
                <label className="block">
                  <span className="label-mono text-stone-400">{copy.date.end}</span>
                  <input
                    type="date"
                    value={dates.endsOn}
                    min={
                      isCalendarDay(dates.startsOn) ? nextCalendarDay(dates.startsOn) : undefined
                    }
                    onChange={(event) => updateDates({ endsOn: event.target.value })}
                    onInvalid={(event) => {
                      // Show our inline message instead of the browser's `min` bubble.
                      event.preventDefault();
                      setShowDateError(true);
                    }}
                    className="input-ink mt-1"
                  />
                </label>
              )}
            </div>
            {dateError && (
              <ErrorNote variant="form" className="mt-3">
                {copy.date[dateError]}
              </ErrorNote>
            )}
          </fieldset>
          <button type="submit" className="btn-ink mt-6 w-full">
            {copy.name.continue}
          </button>
        </div>
      ) : (
        <div className="form-step mt-10">
          <input type="hidden" name="name" value={name} />
          <input type="hidden" name="startsOn" value={submitted.startsOn} />
          <input type="hidden" name="endsOn" value={submitted.endsOn} />
          <p className="display text-3xl sm:text-4xl">
            {fill(copy.people.heading, { name: name.trim() })}
          </p>
          <p className="mt-3 text-stone-500">
            {peopleCount > 0
              ? fillPlural(peopleCount, copy.people.headcount, { total: peopleCount + 1 })
              : copy.people.needOne}
          </p>
          <div className="mt-6">
            <CreateEventPeopleInput onChange={setPeopleCount} />
          </div>
          <div className="mt-6 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="label-mono text-stone-400 transition hover:text-foreground"
            >
              {copy.people.back}
            </button>
            {submitting ? (
              <span className="stamp stamp-pop">{copy.people.stamp}</span>
            ) : (
              <button type="submit" disabled={peopleCount < 1} className="btn-ink">
                {peopleCount < 1 ? copy.people.addMore : copy.people.submit}
              </button>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
