"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { updateEventSettingsAction } from "@/lib/actions";
import {
  EventDateFields,
  dateDraftError,
  draftFromEvent,
  submittedDates,
} from "@/components/event/event-date-fields";
import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { SettleTabForm } from "@/components/event/settle-tab-form";
import { TransferOwnerForm } from "@/components/event/transfer-owner-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { CurrencySelect } from "@/components/ui/currency-select";
import { CURRENCIES, canChangeCurrency } from "@/lib/currency";
import { MAX_DESCRIPTION_LEN } from "@/lib/event-description";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";
import { event } from "@/content/en/event";

const copy = event.settings;

/**
 * The owner's settings form: name, description, date, currency, and simplified
 * payments save together. Planned settings render disabled with no `name`, so they are never
 * submitted. Settling and the Owner control are their own forms below, so saving
 * never settles or transfers.
 */
export function EventSettingsForm({
  token,
  eventName,
  description,
  startsOn,
  endsOn,
  simplifyDebts,
  currency,
  hasMoney,
  settled,
  hasUnpaid,
  ownerName,
  ownerCandidates,
}: {
  token: string;
  eventName: string;
  description: string | null;
  startsOn: string | null;
  endsOn: string | null;
  simplifyDebts: boolean;
  currency: string;
  /** The tab has expenses or payments, so only same-decimal currencies can be picked. */
  hasMoney: boolean;
  settled: boolean;
  /** Someone's balance isn't zero, so settling warns first. */
  hasUnpaid: boolean;
  ownerName: string;
  /** Participants who may receive the tab: linked to an account, not the owner. */
  ownerCandidates: { id: number; name: string }[];
}) {
  const [name, setName] = useState(eventName);
  const [tabDescription, setTabDescription] = useState(description ?? "");
  // A line break counts as one character, as on the server (the textarea holds LF).
  const descriptionTooLong = tabDescription.length > MAX_DESCRIPTION_LEN;
  // The server enforces this too; disabling the options only saves a round trip.
  const lockedCurrencies = new Set(
    CURRENCIES.filter((code) => !canChangeCurrency(currency, code, hasMoney)),
  );
  const currencyHint = settled
    ? copy.details.currencySettledHint
    : hasMoney
      ? copy.details.currencyLockedHint
      : null;
  const [dates, setDates] = useState(() => draftFromEvent(startsOn, endsOn));
  const submitted = submittedDates(dates);
  // Unlike /create, the date error shows as soon as the dates are invalid: Save
  // sits far below the date fields, so an error revealed on submit goes unseen.
  const datesInvalid = dateDraftError(dates) !== null;

  function blockInvalidSubmit(e: FormEvent<HTMLFormElement>) {
    if (datesInvalid || descriptionTooLong) e.preventDefault();
  }

  return (
    <>
      <form action={updateEventSettingsAction} onSubmit={blockInvalidSubmit}>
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
            className="input-ink mt-1.5"
          />
          <div className="mt-6">
            <label htmlFor="settings-description" className="label-mono text-stone-500">
              {copy.details.description}
            </label>
            <p id="settings-description-hint" className="mt-1 text-sm text-stone-500">
              {copy.details.descriptionHint}
            </p>
            <textarea
              id="settings-description"
              name="description"
              rows={3}
              value={tabDescription}
              onChange={(e) => setTabDescription(e.target.value)}
              aria-describedby="settings-description-hint settings-description-count"
              className="input-ink mt-1.5"
            />
            <p
              id="settings-description-count"
              className={`mt-1 text-sm tabular-nums ${descriptionTooLong ? "text-debit" : "text-stone-500"}`}
            >
              {fill(common.description.count, {
                count: tabDescription.length,
                max: MAX_DESCRIPTION_LEN,
              })}
            </p>
          </div>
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
            <CurrencySelect
              id="settings-currency"
              name="currency"
              defaultValue={currency}
              disabled={settled}
              disabledCodes={lockedCurrencies}
              aria-describedby={currencyHint ? "settings-currency-hint" : undefined}
              className="mt-1 disabled:cursor-not-allowed disabled:opacity-50"
            />
            {/* A disabled select submits nothing, and a save needs a currency. */}
            {settled && <input type="hidden" name="currency" value={currency} />}
            {currencyHint && (
              <p id="settings-currency-hint" className="mt-1 text-sm text-stone-500">
                {currencyHint}
              </p>
            )}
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
          </div>
        </SectionCard>

        <SectionCard heading={copy.sharing.heading}>
          <div className="divide-y divide-dashed divide-foreground/15">
            <SettingRow
              label={copy.sharing.link}
              hint={copy.sharing.regenerateHint}
              note={common.comingLater}
            >
              <div className="flex flex-wrap items-center gap-3">
                <code className="font-mono text-sm text-stone-600">/e/{token}</code>
                <button type="button" disabled className={`btn-ghost btn-sm ${PLANNED}`}>
                  {copy.sharing.regenerate}
                </button>
              </div>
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
            disabled={datesInvalid || descriptionTooLong}
          >
            {common.actions.saveChanges}
          </SubmitButton>
        </div>
      </form>
      <SettleTabForm token={token} settled={settled} hasUnpaid={hasUnpaid} />
      <TransferOwnerForm token={token} ownerName={ownerName} candidates={ownerCandidates} />
    </>
  );
}
