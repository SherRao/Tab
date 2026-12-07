import Link from "next/link";
import { requestSignInAction } from "@/lib/auth-actions";
import { delayStyle } from "@/lib/motion";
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
}: {
  sent?: string;
  error?: string;
  next?: string;
}) {
  if (sent) {
    return (
      <div
        className="paper-card receipt-edge rise-in mt-10 w-full p-7"
        style={delayStyle(280)}
      >
        <span className="stamp absolute top-5 right-5">{copy.sent.stamp}</span>
        <p className="font-medium">{copy.sent.heading}</p>
        <p className="mt-2 max-w-xs font-mono text-xs leading-relaxed text-stone-500">
          {copy.sent.body}
        </p>
        <Link
          href="/"
          className="label-mono mt-4 inline-block text-accent-strong hover:underline"
        >
          {copy.sent.backHome}
        </Link>
      </div>
    );
  }

  return (
    <form
      action={requestSignInAction}
      className="paper-card receipt-edge rise-in mt-10 w-full space-y-4 p-7"
      style={delayStyle(280)}
    >
      <span className="stamp absolute top-5 right-5">{copy.form.stamp}</span>
      {error && (
        // mt-6 clears the absolutely positioned "no password" stamp above.
        <ErrorNote variant="form" className="mt-6">
          {ownValue(copy.errors, error) ?? common.errors.generic}
        </ErrorNote>
      )}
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
  );
}
