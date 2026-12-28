"use client";

import { useActionState, useState } from "react";
import { completeSignUpAction, type SignUpError, type SignUpValues } from "@/lib/auth-actions";
import { DISPLAY_NAME_MAX_LENGTH, USERNAME_INPUT_PATTERN } from "@/lib/account-rules";
import { isPresetSlug } from "@/lib/avatar-presets";
import type { AvatarSource } from "@/lib/avatars";
import { isPaymentService, PAYMENT_SERVICES } from "@/lib/payment-handle-rules";
import { ErrorNote } from "@/components/ui/error-note";
import { Field } from "@/components/ui/field";
import {
  PaymentHandleFields,
  type PaymentHandleEntry,
} from "@/components/ui/payment-handle-fields";
import { PicturePicker } from "@/components/ui/picture-picker";
import { SubmitButton } from "@/components/ui/submit-button";
import { account } from "@/content/en/account";
import { auth } from "@/content/en/auth";

const copy = auth.signUp;
const ERRORS: Record<SignUpError, string> = { ...account.errors, ...copy.errors };

/**
 * The one signup form: username, display name, picture, and an optional payment
 * handle. The account is created with all of them, so the generated picture is
 * the default and choosing nothing keeps it. A rejected form comes back filled
 * in with what was submitted.
 */
export function SignUpForm({
  next,
  generated,
}: {
  next?: string;
  /** The picture an account gets when none is chosen. */
  generated: AvatarSource;
}) {
  const [rejection, formAction] = useActionState(completeSignUpAction, null);
  const values = rejection?.values;
  const avatar = values?.avatar ?? "";

  return (
    // React resets a form after its action, so each rejection mounts a new one
    // that starts from the submitted values.
    <form
      key={rejection?.attempt ?? 0}
      action={formAction}
      className="paper-card mt-8 space-y-4 p-6"
    >
      {rejection && (
        <div ref={focusOnMount} tabIndex={-1} role="alert" className="scroll-mt-24 rounded-md">
          <ErrorNote variant="form">{ERRORS[rejection.error]}</ErrorNote>
        </div>
      )}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label={copy.form.usernameLabel} htmlFor="username">
        <input
          id="username"
          name="username"
          required
          pattern={USERNAME_INPUT_PATTERN}
          placeholder={copy.form.usernamePlaceholder}
          defaultValue={values?.username}
          className="input-ink mt-1.5"
        />
      </Field>
      <Field label={copy.form.displayNameLabel} htmlFor="displayName">
        <input
          id="displayName"
          name="displayName"
          required
          maxLength={DISPLAY_NAME_MAX_LENGTH}
          placeholder={copy.form.displayNamePlaceholder}
          defaultValue={values?.displayName}
          className="input-ink mt-1.5"
        />
      </Field>
      <div>
        <p className="label-mono text-stone-500">{copy.form.pictureLabel}</p>
        <div className="mt-1.5">
          <PicturePicker
            generated={generated}
            initial={isPresetSlug(avatar) ? avatar : null}
            hints={false}
          />
        </div>
        <p className="mt-2 text-sm text-stone-500">{copy.form.pictureHint}</p>
      </div>
      <OptionalPaymentHandle initial={paymentHandleEntry(values)} />
      <SubmitButton className="btn-ink w-full" pendingText={copy.form.pending}>
        {copy.form.submit}
      </SubmitButton>
    </form>
  );
}

function OptionalPaymentHandle({ initial }: { initial: PaymentHandleEntry }) {
  const [entered, setEntered] = useState(initial);
  return (
    <fieldset className="space-y-4 border-t border-dashed border-foreground/15 pt-4">
      <legend className="sr-only">{copy.form.paymentHandleHeading}</legend>
      <div>
        <p aria-hidden className="text-sm font-medium">
          {copy.form.paymentHandleHeading}
        </p>
        <p id="payment-handle-hint" className="mt-0.5 text-sm text-stone-500">
          {copy.form.paymentHandleHint}
        </p>
      </div>
      <PaymentHandleFields
        value={entered}
        onChange={setEntered}
        describedBy="payment-handle-hint payment-handle-no-cards"
      />
      <p id="payment-handle-no-cards" className="text-sm text-stone-500">
        {account.preferences.paymentHandles.noCards}
      </p>
    </fieldset>
  );
}

function paymentHandleEntry(values: SignUpValues | undefined): PaymentHandleEntry {
  const { service = "", label = "", handle = "" } = values ?? {};
  return { service: isPaymentService(service) ? service : PAYMENT_SERVICES[0], label, handle };
}

/** Brings a rejection's message into view, from the submit button below it. */
function focusOnMount(element: HTMLElement | null) {
  element?.focus();
}
