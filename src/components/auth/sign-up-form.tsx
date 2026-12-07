import { completeSignUpAction } from "@/lib/auth-actions";
import { ErrorNote } from "@/components/ui/error-note";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { auth } from "@/content/en/auth";
import { ownValue } from "@/content/format";

const copy = auth.signUp;

export function SignUpForm({ error, next }: { error?: string; next?: string }) {
  return (
    <form action={completeSignUpAction} className="paper-card mt-8 space-y-4 p-6">
      {error && (
        <ErrorNote variant="form">
          {ownValue(copy.errors, error) ?? common.errors.generic}
        </ErrorNote>
      )}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label={copy.form.usernameLabel} htmlFor="username">
        <input
          id="username"
          name="username"
          required
          pattern="[a-zA-Z0-9_]{2,24}"
          placeholder={copy.form.usernamePlaceholder}
          className="input-ink mt-1.5"
        />
      </Field>
      <Field label={copy.form.displayNameLabel} htmlFor="displayName">
        <input
          id="displayName"
          name="displayName"
          required
          maxLength={60}
          placeholder={copy.form.displayNamePlaceholder}
          className="input-ink mt-1.5"
        />
      </Field>
      <SubmitButton className="btn-ink w-full" pendingText={copy.form.pending}>
        {copy.form.submit}
      </SubmitButton>
    </form>
  );
}
