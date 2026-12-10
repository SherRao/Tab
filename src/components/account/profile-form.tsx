import { updateProfileAction } from "@/lib/account-actions";
import {
  ACCOUNT_LIMITS,
  DISPLAY_NAME_MAX_LENGTH,
  USERNAME_INPUT_PATTERN,
} from "@/lib/account-rules";
import { AVATAR_PRESETS } from "@/lib/avatar-presets";
import { presetFromValue, presetValue, resolveAvatar, type AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { SectionCard } from "@/components/ui/section-card";
import { PLANNED, SettingRow } from "@/components/ui/setting-row";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { account } from "@/content/en/account";

const copy = account;

/** One choice in the picture grid: a visually hidden radio with the picture as its face. */
function PictureOption({
  value,
  label,
  source,
  checked,
}: {
  value: string;
  label: string;
  source: AvatarSource;
  checked: boolean;
}) {
  return (
    <label
      title={label}
      className="flex cursor-pointer justify-center rounded-lg p-1 ring-accent-strong transition-colors hover:bg-foreground/5 has-checked:ring-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
    >
      <input
        type="radio"
        name="avatar"
        value={value}
        defaultChecked={checked}
        aria-label={label}
        className="sr-only"
      />
      <Avatar source={source} size="md" />
    </label>
  );
}

/**
 * Display name, username, and picture, saved together. The upload control is
 * planned: it renders disabled with no `name`, so it's never submitted.
 */
export function ProfileForm({
  userId,
  displayName,
  username,
  avatar,
}: {
  userId: number;
  displayName: string;
  username: string;
  avatar: string | null;
}) {
  const current = presetFromValue(avatar);

  return (
    <form action={updateProfileAction}>
      <SectionCard heading={copy.profile.heading}>
        <div className="flex items-center gap-4">
          <Avatar source={resolveAvatar({ userId, avatar, name: displayName })} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{displayName}</p>
            <p className="truncate font-mono text-sm text-stone-500">
              {fill(copy.profile.handle, { username })}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <label htmlFor="account-display-name" className="label-mono text-stone-500">
            {copy.profile.displayName}
          </label>
          <input
            id="account-display-name"
            name="displayName"
            required
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            defaultValue={displayName}
            aria-describedby="account-display-name-hint"
            className="input-ink mt-1.5"
          />
          <p id="account-display-name-hint" className="mt-1 text-sm text-stone-500">
            {copy.profile.displayNameHint}
          </p>
        </div>

        <div className="mt-6">
          <label htmlFor="account-username" className="label-mono text-stone-500">
            {copy.profile.username}
          </label>
          <input
            id="account-username"
            name="username"
            required
            pattern={USERNAME_INPUT_PATTERN}
            defaultValue={username}
            autoCapitalize="none"
            autoComplete="username"
            spellCheck={false}
            aria-describedby="account-username-hint"
            className="input-ink mt-1.5 font-mono"
          />
          <p id="account-username-hint" className="mt-1 text-sm text-stone-500">
            {fill(copy.profile.usernameHint, ACCOUNT_LIMITS)}
          </p>
        </div>
      </SectionCard>

      <SectionCard heading={copy.picture.heading}>
        <fieldset>
          <legend className="text-sm text-stone-500">{copy.picture.hint}</legend>
          <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-7">
            <PictureOption
              value=""
              label={copy.picture.generated}
              source={resolveAvatar({ userId, avatar: null, name: displayName })}
              checked={current == null}
            />
            {AVATAR_PRESETS.map((slug) => (
              <PictureOption
                key={slug}
                value={slug}
                label={copy.picture.presets[slug]}
                source={resolveAvatar({ userId, avatar: presetValue(slug), name: displayName })}
                checked={current === slug}
              />
            ))}
          </div>
          <p className="mt-3 text-sm text-stone-500">{copy.picture.generatedHint}</p>
        </fieldset>

        <div className="mt-6 border-t border-dashed border-foreground/15 pt-4">
          <SettingRow
            label={copy.picture.upload}
            note={common.comingLater}
            htmlFor="account-upload"
          >
            <input
              id="account-upload"
              type="file"
              accept="image/*"
              disabled
              className={`max-w-56 text-sm ${PLANNED}`}
            />
          </SettingRow>
        </div>
      </SectionCard>

      <div className="mt-6 flex justify-end">
        <SubmitButton pendingText={common.pending.saving} className="btn-ink">
          {common.actions.saveChanges}
        </SubmitButton>
      </div>
    </form>
  );
}
