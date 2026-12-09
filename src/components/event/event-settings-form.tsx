"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { updateEventSettingsAction } from "@/lib/actions";
import {
  EventDateFields,
  dateDraftError,
  draftFromEvent,
  submittedDates,
} from "@/components/event/event-date-fields";
import { SectionCard } from "@/components/ui/section-card";
import { SubmitButton } from "@/components/ui/submit-button";
import { CURRENCY_SYMBOL } from "@/lib/format";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.settings;

/** Disabled-control look for settings that aren't built yet. */
const PLANNED = "disabled:cursor-not-allowed disabled:opacity-50";

/** A labelled settings row: label and hint on the left, the control on the right. */
function SettingRow({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="label-mono text-stone-500">
          {label}
        </label>
        {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/**
 * The owner's settings form: name, date, and simplified payments save
 * together. Planned settings render disabled with no `name`, so they are never
 * submitted.
 */
export function EventSettingsForm({
  token,
  eventName,
  startsOn,
  endsOn,
  simplifyDebts,
  ownerName,
}: {
  token: string;
  eventName: string;
  startsOn: string | null;
  endsOn: string | null;
  simplifyDebts: boolean;
  ownerName: string;
}) {
  const [name, setName] = useState(eventName);
  const [dates, setDates] = useState(() => draftFromEvent(startsOn, endsOn));
  const submitted = submittedDates(dates);
  // Unlike /create, the date error shows as soon as the dates are invalid: Save
  // sits far below the date fields, so an error revealed on submit goes unseen.
  const datesInvalid = dateDraftError(dates) !== null;

  function blockInvalidDates(e: FormEvent<HTMLFormElement>) {
    if (datesInvalid) e.preventDefault();
  }

  return (
    <form action={updateEventSettingsAction} onSubmit={blockInvalidDates}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="startsOn" value={submitted.startsOn} />
      <input type="hidden" name="endsOn" value={submitted.endsOn} />

      <SectionCard heading={copy.details.heading}>
        <label htmlFor="settings-name" className="label-mono text-stone-500">
          {copy.details.name}
        </label>
        <input
          id="settings-name"
          name="name"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input-ink mt-1"
        />
        <EventDateFields
          className="mt-6"
          value={dates}
          onChange={setDates}
          showError={datesInvalid}
        />
        <div className="mt-6">
          <label htmlFor="settings-currency" className="label-mono text-stone-500">
            {copy.details.currency}
          </label>
          <select id="settings-currency" disabled className={`input-ink mt-1 ${PLANNED}`}>
            <option>{fill(copy.details.currencyOption, { symbol: CURRENCY_SYMBOL })}</option>
          </select>
        </div>
      </SectionCard>

      <SectionCard heading={copy.settleUp.heading}>
        <div className="divide-y divide-dashed divide-foreground/15">
          <SettingRow
            label={copy.settleUp.simplify}
            hint={copy.settleUp.simplifyHint}
            htmlFor="settings-simplify"
          >
            <input
              id="settings-simplify"
              type="checkbox"
              name="simplifyDebts"
              defaultChecked={simplifyDebts}
              className="size-4 accent-accent"
            />
          </SettingRow>
          <SettingRow
            label={copy.settleUp.settled}
            hint={copy.settleUp.settledHint}
            htmlFor="settings-settled"
          >
            <input
              id="settings-settled"
              type="checkbox"
              disabled
              className={`size-4 accent-accent ${PLANNED}`}
            />
          </SettingRow>
        </div>
      </SectionCard>

      <SectionCard heading={copy.sharing.heading}>
        <div className="divide-y divide-dashed divide-foreground/15">
          <SettingRow label={copy.sharing.link} hint={copy.sharing.regenerateHint}>
            <div className="flex items-center gap-3">
              <code className="font-mono text-sm text-stone-600">/e/{token}</code>
              <button type="button" disabled className={`btn-ghost px-3 py-1.5 text-xs ${PLANNED}`}>
                {copy.sharing.regenerate}
              </button>
            </div>
          </SettingRow>
          <SettingRow
            label={copy.sharing.owner}
            hint={copy.sharing.ownerHint}
            htmlFor="settings-owner"
          >
            <select id="settings-owner" disabled className={`input-ink ${PLANNED}`}>
              <option>{ownerName}</option>
            </select>
          </SettingRow>
        </div>
      </SectionCard>

      <div className="mt-6 flex justify-end gap-3">
        <Link href={`/e/${token}`} className="btn-ghost">
          {common.actions.cancel}
        </Link>
        <SubmitButton
          pendingText={common.pending.saving}
          className="btn-ink"
          disabled={datesInvalid}
        >
          {common.actions.saveChanges}
        </SubmitButton>
      </div>
    </form>
  );
}
