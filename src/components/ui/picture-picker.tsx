"use client";

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { actionErrorMessage, type ActionResult, type PictureErrorCode } from "@/lib/action-errors";
import { AVATAR_PRESETS, type AvatarPreset } from "@/lib/avatar-presets";
import { AVATAR_MAX_BYTES, KEEP_UPLOAD, presetSource, type AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { ErrorNote } from "@/components/ui/error-note";
import { Modal } from "@/components/ui/modal";
import { account } from "@/content/en/account";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";

const copy = account.picture;

/** A preset, the account's stored upload, or null for the generated picture. */
export type PictureValue = AvatarPreset | typeof KEEP_UPLOAD | null;

/** Stores the `picture` file in the form as the account's picture, at once. */
type UploadAction = (formData: FormData) => Promise<ActionResult<object, PictureErrorCode>>;

interface PictureChoice {
  value: PictureValue;
  label: string;
  source: AvatarSource;
}

const PRESET_CHOICES: PictureChoice[] = AVATAR_PRESETS.map((slug) => ({
  value: slug,
  label: copy.presets[slug],
  source: presetSource(slug),
}));

/**
 * Whether a picture's name matches the search. Matches the start of a word, so
 * "cat" finds "Orange cat" and "ox" doesn't find "Fox". An empty query matches all.
 */
export function matchesQuery(label: string, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  return ` ${label.toLocaleLowerCase()}`.includes(` ${needle}`);
}

/** The upload button with its hint, and the hidden file input it opens. */
function UploadControl({ pending, onFile }: { pending: boolean; onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  return (
    <div className="min-w-0 flex-1">
      {/* No name: the picture is sent on its own, never with the profile form. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // So that picking the same file again counts as a change.
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        disabled={pending}
        aria-describedby={hintId}
        onClick={() => inputRef.current?.click()}
        className="btn-ghost disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? copy.uploading : copy.upload}
      </button>
      <p id={hintId} className="mt-1.5 text-sm text-stone-500">
        {copy.uploadHint}
      </p>
    </div>
  );
}

/** The grid of pictures in a dialog, filtered by name. Picking one closes it. */
function PickerDialog({
  choices,
  selected,
  onPick,
  onClose,
  error,
  children,
}: {
  choices: PictureChoice[];
  selected: PictureValue;
  onPick: (value: PictureValue) => void;
  onClose: () => void;
  /** Why the last upload failed. */
  error: string | null;
  /** The upload control, where uploading is offered. */
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const titleId = useId();
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "center" });
  }, []);

  const shown = choices.filter((c) => matchesQuery(c.label, query));

  return (
    <Modal titleId={titleId} onClose={onClose} width="lg">
      <h3 id={titleId} className="text-lg font-medium">
        {copy.picker.title}
      </h3>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        // The dialog sits inside the profile form; Enter here mustn't submit it.
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
        }}
        aria-label={copy.picker.search}
        placeholder={copy.picker.searchPlaceholder}
        className="input-ink mt-4 [&::-webkit-search-cancel-button]:appearance-none"
        autoFocus
      />
      <div className="mt-4 h-[min(24rem,55vh)] overflow-y-auto">
        {shown.length === 0 ? (
          <p className="flex h-full items-center justify-center text-center text-sm text-stone-500">
            {fill(copy.picker.noMatches, { query: query.trim() })}
          </p>
        ) : (
          <ul className="grid grid-cols-5 gap-1 p-1 sm:grid-cols-7">
            {shown.map((choice) => {
              const isSelected = choice.value === selected;
              return (
                <li key={choice.value ?? ""}>
                  <button
                    type="button"
                    ref={isSelected ? selectedRef : undefined}
                    title={choice.label}
                    aria-label={choice.label}
                    aria-pressed={isSelected}
                    onClick={() => onPick(choice.value)}
                    className="flex w-full justify-center rounded-xl p-1 transition-colors hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Avatar
                      source={choice.source}
                      size="grid"
                      className={
                        isSelected ? "ring-2 ring-foreground ring-offset-2 ring-offset-paper" : ""
                      }
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {error && (
        <div role="alert" className="mt-4">
          <ErrorNote variant="form">{error}</ErrorNote>
        </div>
      )}
      <div className="mt-4 flex items-start gap-4 border-t border-dashed border-foreground/15 pt-4">
        {children}
        <button type="button" onClick={onClose} className="btn-ghost ml-auto">
          {common.actions.close}
        </button>
      </div>
    </Modal>
  );
}

/**
 * The chosen picture with a button that opens the picker. The choice travels
 * with the profile form as `avatar`: a preset slug, `KEEP_UPLOAD` for the stored
 * upload, or empty for the generated picture. An upload is saved at once,
 * without the form.
 */
export function PicturePicker({
  generated,
  uploaded = null,
  initial,
  onUpload,
  hints = true,
}: {
  /** The account's generated picture. */
  generated: AvatarSource;
  /** The account's stored upload, if it has one. */
  uploaded?: Extract<AvatarSource, { kind: "upload" }> | null;
  /** The saved picture. The choice goes back to it when it changes. */
  initial: PictureValue;
  /** Offers uploading. Left out at signup and where picture storage isn't configured. */
  onUpload?: UploadAction;
  /**
   * Whether to explain the choice under the picture. The account page turns
   * this on ("save changes"); a form that creates the account turns it off,
   * since its own copy already says what happens.
   */
  hints?: boolean;
}) {
  const [selected, setSelected] = useState(initial);
  const [open, setOpen] = useState(false);
  const [pending, startUpload] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  /** `open` as an upload that finishes later sees it. */
  const openRef = useRef(false);

  // Followed here rather than by remounting, so an upload keeps the form's unsaved edits.
  const saved = uploaded?.src ?? initial;
  const [followed, setFollowed] = useState(saved);
  if (saved !== followed) {
    setFollowed(saved);
    setSelected(initial);
  }

  const choices: PictureChoice[] = [
    ...(uploaded ? [{ value: KEEP_UPLOAD, label: copy.uploaded, source: uploaded } as const] : []),
    { value: null, label: copy.generated, source: generated },
    ...PRESET_CHOICES,
  ];
  const current = choices.find((c) => c.value === selected) ?? choices[0];
  let hint: string | null = null;
  if (hints) {
    if (selected !== initial) hint = uploaded ? copy.unsavedOverUpload : copy.unsaved;
    else if (selected == null) hint = copy.generatedHint;
  }

  function close() {
    // Already closed while an upload ran: the focus is somewhere else by now.
    if (!openRef.current) return;
    openRef.current = false;
    setOpen(false);
    triggerRef.current?.focus();
  }

  function upload(action: UploadAction, file: File) {
    setError(null);
    // The server decides; this only spares a request that would fail without a reason.
    if (file.size > AVATAR_MAX_BYTES) {
      setError(actionErrorMessage("picture_too_large"));
      return;
    }
    const formData = new FormData();
    formData.set("picture", file);
    startUpload(async () => {
      try {
        const result = await action(formData);
        if (result.ok) close();
        else setError(actionErrorMessage(result.code));
      } catch (e) {
        unstable_rethrow(e);
        setError(actionErrorMessage("picture_unavailable"));
      }
    });
  }

  return (
    <div className="flex items-center gap-4">
      <input type="hidden" name="avatar" value={selected ?? ""} />
      <Avatar source={current.source} size="lg" />
      <div className="min-w-0">
        <p className="font-medium">{current.label}</p>
        {hint && <p className="mt-0.5 text-sm text-stone-500">{hint}</p>}
        <button
          ref={triggerRef}
          type="button"
          onClick={() => {
            setError(null);
            openRef.current = true;
            setOpen(true);
          }}
          aria-haspopup="dialog"
          className="btn-ghost btn-sm mt-2"
        >
          {copy.choose}
        </button>
        {/* An upload can fail after the dialog that started it was closed. */}
        {!open && error && (
          <div role="alert" className="mt-3">
            <ErrorNote variant="form">{error}</ErrorNote>
          </div>
        )}
      </div>
      {open && (
        <PickerDialog
          choices={choices}
          selected={selected}
          onPick={(value) => {
            setSelected(value);
            close();
          }}
          onClose={close}
          error={error}
        >
          {onUpload && (
            <UploadControl pending={pending} onFile={(file) => upload(onUpload, file)} />
          )}
        </PickerDialog>
      )}
    </div>
  );
}
