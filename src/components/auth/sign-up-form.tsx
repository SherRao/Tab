"use client";

import { useActionState, useRef, useState } from "react";
import { flushSync, useFormStatus } from "react-dom";
import {
  completeSignUpAction,
  type SignUpError,
  type SignUpRejection,
  type SignUpValues,
} from "@/lib/auth-actions";
import { DISPLAY_NAME_MAX_LENGTH, USERNAME_INPUT_PATTERN } from "@/lib/account-rules";
import { isPresetSlug } from "@/lib/avatar-presets";
import type { AvatarSource } from "@/lib/avatars";
import { isPaymentService, PAYMENT_SERVICES } from "@/lib/payment-handle-rules";
import { LAST_SIGN_UP_STEP, stepOfError } from "@/lib/signup-steps";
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
import { fill } from "@/content/format";

const copy = auth.signUp;
const ERRORS: Record<SignUpError, string> = { ...account.errors, ...copy.errors };

/**
 * With JavaScript off there are no steps: every one shows, with the submit
 * button and without the step controls. Being unlayered, this overrides the
 * utilities that hide them.
 */
const NO_SCRIPT_STYLE =
  ".signup-step,.signup-divider{display:block}.signup-submit{display:inline-flex}.signup-control{display:none}";

/**
 * The one signup form, shown a step at a time: username and display name,
 * picture, then an optional payment handle. The account is created with all of
 * them on the last step, so the generated picture is the default and choosing
 * nothing keeps it. A rejected form comes back filled in with what was
 * submitted, on the step with the problem.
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

  return (
    <>
      <noscript>
        <style>{NO_SCRIPT_STYLE}</style>
      </noscript>
      {/* React resets a form after its action, so each rejection mounts a new
          one that starts from the submitted values. */}
      <StepForm
        key={rejection?.attempt ?? 0}
        rejection={rejection}
        action={formAction}
        next={next}
        generated={generated}
      />
    </>
  );
}

function StepForm({
  rejection,
  action,
  next,
  generated,
}: {
  rejection: SignUpRejection | null;
  action: (formData: FormData) => void;
  next?: string;
  generated: AvatarSource;
}) {
  const values = rejection?.values;
  const avatar = values?.avatar ?? "";
  const errorStep = rejection && stepOfError(rejection.error);

  const [step, setStep] = useState(errorStep ?? 1);
  const [paymentHandle, setPaymentHandle] = useState(paymentHandleEntry(values));
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function goTo(target: number) {
    // Rendered right away, so the heading names the new step when it's focused.
    flushSync(() => setStep(target));
    headingRef.current?.focus();
  }

  function goToNext() {
    const inputs = formRef.current?.querySelectorAll<HTMLInputElement>(
      `[data-step="${step}"] input`,
    );
    if ([...(inputs ?? [])].every((input) => input.reportValidity())) goTo(step + 1);
  }

  function skip() {
    // Rendered right away, so the submitted form no longer holds the handle.
    flushSync(() => setPaymentHandle({ ...paymentHandle, label: "", handle: "" }));
    formRef.current?.requestSubmit();
  }

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={(e) => {
        // Enter in an earlier step's field moves on instead of submitting.
        if (step === LAST_SIGN_UP_STEP) return;
        e.preventDefault();
        goToNext();
      }}
      className="paper-card mt-8 flex flex-col gap-4 p-6"
    >
      {rejection && step === errorStep && (
        <div ref={focusOnMount} tabIndex={-1} role="alert" className="scroll-mt-24 rounded-md">
          <ErrorNote variant="form">{ERRORS[rejection.error]}</ErrorNote>
        </div>
      )}
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="signup-control scroll-mt-24 text-sm text-stone-500 tabular-nums outline-none"
      >
        {fill(copy.form.step, { step, total: LAST_SIGN_UP_STEP })}
      </h2>
      <input type="hidden" name="next" value={next ?? ""} />
      <Step number={1} current={step}>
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
      </Step>
      <Step number={2} current={step}>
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
      </Step>
      <Step number={3} current={step}>
        {/* Only the single page has something above to separate from. */}
        <div
          aria-hidden
          className="signup-divider hidden border-t border-dashed border-foreground/15"
        />
        <OptionalPaymentHandle value={paymentHandle} onChange={setPaymentHandle} />
      </Step>
      {step < LAST_SIGN_UP_STEP && (
        <button type="button" onClick={goToNext} className="signup-control btn-ink w-full">
          {copy.form.next}
        </button>
      )}
      {/* Always mounted: Enter only submits a form that has a submit button. */}
      <SubmitButton
        className={`signup-submit btn-ink w-full ${step === LAST_SIGN_UP_STEP ? "" : "hidden"}`}
        pendingText={copy.form.pending}
      >
        {copy.form.submit}
      </SubmitButton>
      {step > 1 && (
        <div className="signup-control flex justify-between">
          <button type="button" onClick={() => goTo(step - 1)} className="btn-ghost">
            {copy.form.back}
          </button>
          {step === LAST_SIGN_UP_STEP && <SkipButton onClick={skip} />}
        </div>
      )}
    </form>
  );
}

/** One step's fields. They stay mounted while hidden, so they're always submitted. */
function Step({
  number,
  current,
  children,
}: {
  number: number;
  current: number;
  children: React.ReactNode;
}) {
  return (
    <div
      data-step={number}
      className={`signup-step space-y-4 ${number === current ? "" : "hidden"}`}
    >
      {children}
    </div>
  );
}

function SkipButton({ onClick }: { onClick: () => void }) {
  const { pending } = useFormStatus();
  return (
    <button type="button" onClick={onClick} disabled={pending} className="btn-ghost">
      {copy.form.skip}
    </button>
  );
}

function OptionalPaymentHandle({
  value,
  onChange,
}: {
  value: PaymentHandleEntry;
  onChange: (value: PaymentHandleEntry) => void;
}) {
  return (
    <fieldset className="space-y-4">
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
        value={value}
        onChange={onChange}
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
