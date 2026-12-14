import Link from "next/link";
import { requestSignInAction, startGoogleSignInAction } from "@/lib/auth-actions";
import { delayStyle } from "@/lib/motion";
import { GoogleMark } from "@/components/auth/google-mark";
import { ErrorNote } from "@/components/ui/error-note";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { auth } from "@/content/en/auth";
import { ownValue } from "@/content/format";

const copy = auth.signIn;

export function SignInForm({
  sent,
  error,
  next,
  googleEnabled,
}: {
  sent?: string;
  error?: string;
  next?: string;
  /** Offers Google above the email form. */
  googleEnabled: boolean;
}) {
  if (sent) {
    return (
      <div className="paper-card receipt-edge rise-in mt-10 w-full p-7" style={delayStyle(180)}>
        <span className="stamp absolute top-5 right-5">{copy.sent.stamp}</span>
        <p className="font-medium">{copy.sent.heading}</p>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-stone-600">{copy.sent.body}</p>
        <Link
          href="/"
          className="label-mono mt-4 inline-block text-accent-strong underline-offset-4 hover:underline"
        >
          {copy.sent.backHome}
        </Link>
      </div>
    );
  }

  return (
    <div
      className="paper-card receipt-edge rise-in mt-10 w-full space-y-4 p-7"
      style={delayStyle(180)}
    >
      {error && (
        <ErrorNote variant="form">
          {ownValue(copy.errors, error) ?? common.errors.generic}
        </ErrorNote>
      )}
      {googleEnabled && (
        <>
          <form action={startGoogleSignInAction}>
            <input type="hidden" name="next" value={next ?? ""} />
            <SubmitButton
              className="btn-ghost w-full gap-2.5 border-[#747775] bg-white hover:bg-stone-100"
              pendingText={copy.google.pending}
            >
              <GoogleMark />
              {copy.google.submit}
            </SubmitButton>
          </form>
          <div className="flex items-center gap-3 text-sm text-stone-500">
            <span aria-hidden="true" className="rule-dashed flex-1" />
            {copy.google.or}
            <span aria-hidden="true" className="rule-dashed flex-1" />
          </div>
        </>
      )}
      <form action={requestSignInAction} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label={copy.form.emailLabel} htmlFor="email">
          <input
            id="email"
            name="email"
            type="email"
            required
            placeholder={copy.form.emailPlaceholder}
            className="input-ink mt-1.5"
          />
        </Field>
        <SubmitButton className="btn-ink w-full" pendingText={copy.form.pending}>
          {copy.form.submit}
        </SubmitButton>
      </form>
    </div>
  );
}
