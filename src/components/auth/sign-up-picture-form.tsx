import Link from "next/link";
import { chooseSignUpPictureAction } from "@/lib/auth-actions";
import type { AvatarSource } from "@/lib/avatars";
import { PicturePicker } from "@/components/account/picture-picker";
import { ErrorNote } from "@/components/ui/error-note";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { auth } from "@/content/en/auth";
import { ownValue } from "@/content/format";

const copy = auth.signUp.picture;

/**
 * The picture step's form. The generated picture starts selected. Saving
 * writes the choice; skipping is a plain link to the destination, so it
 * never writes anything.
 */
export function SignUpPictureForm({
  error,
  next,
  generated,
}: {
  error?: string;
  /** Where to go afterwards: the step's destination, already checked. */
  next: string;
  generated: AvatarSource;
}) {
  return (
    <form action={chooseSignUpPictureAction} className="paper-card mt-8 space-y-6 p-6">
      {error && (
        <ErrorNote variant="form">
          {ownValue(copy.errors, error) ?? common.errors.generic}
        </ErrorNote>
      )}
      <input type="hidden" name="next" value={next} />
      <PicturePicker generated={generated} initial={null} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={next} className="btn-ghost">
          {copy.form.skip}
        </Link>
        <SubmitButton className="btn-ink" pendingText={copy.form.pending}>
          {copy.form.submit}
        </SubmitButton>
      </div>
    </form>
  );
}
