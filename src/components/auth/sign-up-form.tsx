import { completeSignUpAction } from "@/lib/auth-actions";
import { DISPLAY_NAME_MAX_LENGTH, USERNAME_INPUT_PATTERN } from "@/lib/account-rules";
import type { AvatarSource } from "@/lib/avatars";
import { ErrorNote } from "@/components/ui/error-note";
import { Field } from "@/components/ui/field";
import { PicturePicker } from "@/components/ui/picture-picker";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { auth } from "@/content/en/auth";
import { ownValue } from "@/content/format";

const copy = auth.signUp;

/**
 * The one signup form: username, display name, and picture. The account is
 * created with all three, so the generated picture is the default and
 * choosing nothing keeps it.
 */
export function SignUpForm({
  error,
  next,
  generated,
}: {
  error?: string;
  next?: string;
  /** The picture an account gets when none is chosen. */
  generated: AvatarSource;
}) {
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
          pattern={USERNAME_INPUT_PATTERN}
          placeholder={copy.form.usernamePlaceholder}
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
          className="input-ink mt-1.5"
        />
      </Field>
      <div>
        <p className="label-mono text-stone-500">{copy.form.pictureLabel}</p>
        <div className="mt-1.5">
          <PicturePicker generated={generated} initial={null} hints={false} />
        </div>
        <p className="mt-2 text-sm text-stone-500">{copy.form.pictureHint}</p>
      </div>
      <SubmitButton className="btn-ink w-full" pendingText={copy.form.pending}>
        {copy.form.submit}
      </SubmitButton>
    </form>
  );
}
