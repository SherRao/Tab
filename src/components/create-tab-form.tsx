"use client";

import { useState, type FormEvent } from "react";
import { CreateEventPeopleInput } from "@/components/people/create-event-people-input";
import { CurrencySelect } from "@/components/ui/currency-select";
import { ErrorNote } from "@/components/ui/error-note";
import { fill, fillPlural, ownValue } from "@/content/format";
import { common } from "@/content/en/common";
import { create } from "@/content/en/create";
import { delayStyle } from "@/lib/motion";
import { MAX_DESCRIPTION_LEN } from "@/lib/event-description";
import {
  EventDateFields,
  NO_DATE,
  dateDraftError,
  submittedDates,
  type DateDraft,
} from "@/components/event/event-date-fields";

const copy = create.form;
const STEP_COUNT = 2;
const STAMP_MIN_MS = 500;

export function canContinueToPeople(name: string, dates: DateDraft = NO_DATE, description = "") {
  return (
    Boolean(name.trim()) &&
    dateDraftError(dates) === null &&
    description.length <= MAX_DESCRIPTION_LEN
  );
}

export function CreateTabForm({
  action,
  error,
  defaultCurrency,
}: {
  action: (formData: FormData) => void | Promise<void>;
  error?: string;
  /** The creator's default currency, pre-selected in the picker. */
  defaultCurrency: string;
}) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [dates, setDates] = useState<DateDraft>(NO_DATE);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [description, setDescription] = useState("");
  const [showDateError, setShowDateError] = useState(false);
  const [peopleCount, setPeopleCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  // A line break counts as one character, as on the server (the textarea holds LF).
  const descriptionTooLong = description.length > MAX_DESCRIPTION_LEN;

  function continueToPeople(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canContinueToPeople(name, dates, description)) setStep(2);
    else setShowDateError(dateDraftError(dates) !== null);
  }

  const submitted = submittedDates(dates);
  const stepLabel = fill(copy.step, { step, total: STEP_COUNT });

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
      style={delayStyle(280)}
    >
      <p className="label-mono text-stone-500">{stepLabel}</p>
      <div className="mt-3 flex gap-2" aria-hidden="true">
        {[1, 2].map((number) => (
          <span
            key={number}
            className={`h-1 flex-1 rounded-full ${number <= step ? "bg-accent" : "bg-foreground/10"}`}
          />
        ))}
      </div>
      {error && (
        <ErrorNote variant="form" className="mt-4">
          {ownValue(copy.errors, error) ?? copy.errors.invalid}
        </ErrorNote>
      )}

      {step === 1 ? (
        <div className="form-step mt-10">
          <label htmlFor="name" className="display block text-3xl">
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
          <EventDateFields
            className="mt-8"
            value={dates}
            onChange={(next) => {
              setDates(next);
              setShowDateError(false);
            }}
            showError={showDateError}
            onShowError={() => setShowDateError(true)}
          />
          <div className="mt-8">
            <label htmlFor="currency" className="label-mono text-stone-500">
              {copy.currency.label}
            </label>
            <p className="mt-1 text-sm text-stone-500">{copy.currency.hint}</p>
            <CurrencySelect
              id="currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
              className="mt-3"
            />
          </div>
          <div className="mt-8">
            <label htmlFor="description" className="label-mono text-stone-500">
              {copy.description.label}
            </label>
            <p id="description-hint" className="mt-1 text-sm text-stone-500">
              {copy.description.hint}
            </p>
            <textarea
              id="description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              aria-describedby="description-hint description-count"
              className="input-ink mt-3"
            />
            <p
              id="description-count"
              className={`mt-1 text-sm tabular-nums ${descriptionTooLong ? "text-debit" : "text-stone-500"}`}
            >
              {fill(common.description.count, {
                count: description.length,
                max: MAX_DESCRIPTION_LEN,
              })}
            </p>
          </div>
          <button type="submit" disabled={descriptionTooLong} className="btn-ink mt-6 w-full">
            {copy.name.continue}
          </button>
        </div>
      ) : (
        <div className="form-step mt-10">
          <input type="hidden" name="name" value={name} />
          <input type="hidden" name="startsOn" value={submitted.startsOn} />
          <input type="hidden" name="endsOn" value={submitted.endsOn} />
          <input type="hidden" name="currency" value={currency} />
          <input type="hidden" name="description" value={description} />
          <p className="display text-3xl">{fill(copy.people.heading, { name: name.trim() })}</p>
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
              className="label-mono text-stone-500 transition-colors hover:text-foreground"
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
