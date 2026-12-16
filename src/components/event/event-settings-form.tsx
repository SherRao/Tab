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
import { TransferOwnerForm } from "@/components/event/transfer-owner-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { CurrencySelect } from "@/components/ui/currency-select";
import { CURRENCIES, canChangeCurrency } from "@/lib/currency";
import { common } from "@/content/en/common";
import { event } from "@/content/en/event";

const copy = event.settings;

/**
 * The owner's settings form: name, date, currency, and simplified payments
 * save together. Planned settings render disabled with no `name`, so they are never
 * submitted. The Owner control is its own form below, so saving never transfers.
 */
export function EventSettingsForm({
  token,
  eventName,
  startsOn,
  endsOn,
  simplifyDebts,
  currency,
  hasMoney,
  ownerName,
  ownerCandidates,
}: {
  token: string;
  eventName: string;
  startsOn: string | null;
  endsOn: string | null;
  simplifyDebts: boolean;
  currency: string;
  /** The tab has expenses or payments, so only same-decimal currencies can be picked. */
  hasMoney: boolean;
  ownerName: string;
  /** Participants who may receive the tab: linked to an account, not the owner. */
  ownerCandidates: { id: number; name: string }[];
}) {
  const [name, setName] = useState(eventName);
  // The server enforces this too; disabling the options only saves a round trip.
  const lockedCurrencies = new Set(
    CURRENCIES.filter((code) => !canChangeCurrency(currency, code, hasMoney)),
  );
  const [dates, setDates] = useState(() => draftFromEvent(startsOn, endsOn));
  const submitted = submittedDates(dates);
  // Unlike /create, the date error shows as soon as the dates are invalid: Save
  // sits far below the date fields, so an error revealed on submit goes unseen.
  const datesInvalid = dateDraftError(dates) !== null;

  function blockInvalidDates(e: FormEvent<HTMLFormElement>) {
    if (datesInvalid) e.preventDefault();
  }

  return (
    <>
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
            className="input-ink mt-1.5"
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
            <CurrencySelect
              id="settings-currency"
              name="currency"
              defaultValue={currency}
              disabledCodes={lockedCurrencies}
              aria-describedby={hasMoney ? "settings-currency-hint" : undefined}
              className="mt-1"
            />
            {hasMoney && (
              <p id="settings-currency-hint" className="mt-1 text-sm text-stone-500">
                {copy.details.currencyLockedHint}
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
            <SettingRow
              label={copy.settleUp.settled}
              hint={copy.settleUp.settledHint}
              note={common.comingLater}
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
            <SettingRow
              label={copy.sharing.link}
              hint={copy.sharing.regenerateHint}
              note={common.comingLater}
            >
              <div className="flex items-center gap-3">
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
            disabled={datesInvalid}
          >
            {common.actions.saveChanges}
          </SubmitButton>
        </div>
      </form>
      <TransferOwnerForm token={token} ownerName={ownerName} candidates={ownerCandidates} />
    </>
  );
}
