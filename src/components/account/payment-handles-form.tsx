"use client";

import { useState } from "react";
import { removePaymentHandleAction, savePaymentHandleAction } from "@/lib/account-actions";
import {
  EMAIL_MAX_LENGTH,
  OTHER_HANDLE_MAX_LENGTH,
  PAYMENT_SERVICES,
  SERVICE_NAME_MAX_LENGTH,
  type PaymentHandle,
  type PaymentService,
} from "@/lib/payment-handle-rules";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";

const copy = account.preferences.paymentHandles;

/**
 * The user's saved payment handles, each with a remove button, and the form
 * that adds one or replaces the one saved for the same service.
 */
export function PaymentHandlesForm({ handles }: { handles: PaymentHandle[] }) {
  const [service, setService] = useState<PaymentService>(PAYMENT_SERVICES[0]);
  const [label, setLabel] = useState("");
  const [handle, setHandle] = useState("");
  const replacing = handles.find((h) => h.service === service);

  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <h3 className="text-sm font-medium">{copy.heading}</h3>
      <p className="mt-0.5 text-sm leading-relaxed text-stone-500">{copy.hint}</p>

      {handles.length > 0 && (
        <ul className="mt-3 divide-y divide-dashed divide-foreground/10 border-y border-dashed border-foreground/15">
          {handles.map((saved) => (
            <li key={saved.service} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm text-stone-500">{serviceName(saved)}</p>
                <p className="font-mono text-sm wrap-anywhere">{saved.handle}</p>
              </div>
              <form action={removePaymentHandleAction} className="shrink-0">
                <input type="hidden" name="service" value={saved.service} />
                <SubmitButton pendingText={copy.removing} className="btn-ghost btn-sm">
                  <span aria-hidden>{copy.remove}</span>
                  <span className="sr-only">
                    {fill(copy.removeService, { service: serviceName(saved) })}
                  </span>
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form action={savePaymentHandleAction} className="mt-4 space-y-4">
        <Field label={copy.service} htmlFor="payment-service">
          <select
            id="payment-service"
            name="service"
            value={service}
            onChange={(e) => setService(e.target.value as PaymentService)}
            className="input-ink mt-1.5"
          >
            {PAYMENT_SERVICES.map((option) => (
              <option key={option} value={option}>
                {common.paymentServices[option]}
              </option>
            ))}
          </select>
        </Field>
        {service === "other" && (
          <Field label={copy.serviceName} htmlFor="payment-label">
            <input
              id="payment-label"
              name="label"
              required
              maxLength={SERVICE_NAME_MAX_LENGTH}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="input-ink mt-1.5"
            />
          </Field>
        )}
        <Field label={copy.handleLabels[service]} htmlFor="payment-handle">
          <input
            id="payment-handle"
            name="handle"
            required
            maxLength={service === "other" ? OTHER_HANDLE_MAX_LENGTH : EMAIL_MAX_LENGTH}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            aria-describedby="payment-handle-hint"
            className="input-ink mt-1.5 font-mono text-sm"
          />
        </Field>
        <p id="payment-handle-hint" className="text-sm leading-relaxed text-stone-500">
          {copy.noCards}
          {replacing && ` ${fill(copy.replaces, { service: serviceName(replacing) })}`}
        </p>
        <SubmitButton pendingText={common.pending.saving} className="btn-ghost btn-sm">
          {copy.save}
        </SubmitButton>
      </form>
    </div>
  );
}

function serviceName({ service, label }: PaymentHandle): string {
  return label ?? common.paymentServices[service];
}
