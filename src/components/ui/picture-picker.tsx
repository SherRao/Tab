"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AVATAR_PRESETS, type AvatarPreset } from "@/lib/avatar-presets";
import { presetSource, type AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/ui/modal";
import { PLANNED, SettingNote } from "@/components/ui/setting-row";
import { account } from "@/content/en/account";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";

const copy = account.picture;

interface PictureChoice {
  /** The preset, or null for the generated picture. */
  slug: AvatarPreset | null;
  label: string;
  source: AvatarSource;
}

const PRESET_CHOICES: PictureChoice[] = AVATAR_PRESETS.map((slug) => ({
  slug,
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

/**
 * The grid of pictures in a dialog, filtered by name. Picking one closes it.
 * The upload button is planned: it renders disabled and does nothing.
 */
function PickerDialog({
  choices,
  selected,
  onPick,
  onClose,
}: {
  choices: PictureChoice[];
  selected: AvatarPreset | null;
  onPick: (slug: AvatarPreset | null) => void;
  onClose: () => void;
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
              const isSelected = choice.slug === selected;
              return (
                <li key={choice.slug ?? ""}>
                  <button
                    type="button"
                    ref={isSelected ? selectedRef : undefined}
                    title={choice.label}
                    aria-label={choice.label}
                    aria-pressed={isSelected}
                    onClick={() => onPick(choice.slug)}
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
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-foreground/15 pt-4">
        <div className="flex items-center">
          <button type="button" disabled className={`btn-ghost ${PLANNED}`}>
            {copy.upload}
          </button>
          <SettingNote>{common.comingLater}</SettingNote>
        </div>
        <button type="button" onClick={onClose} className="btn-ghost ml-auto">
          {common.actions.close}
        </button>
      </div>
    </Modal>
  );
}

/**
 * The chosen picture with a button that opens the picker. The choice travels
 * with the profile form as `avatar`: a preset slug, or empty for the generated
 * picture.
 */
export function PicturePicker({
  generated,
  initial,
  hints = true,
}: {
  /** The account's generated picture. */
  generated: AvatarSource;
  /** The saved preset, or null for the generated picture. */
  initial: AvatarPreset | null;
  /**
   * Whether to explain the choice under the picture. The account page turns
   * this on ("save changes"); a form that creates the account turns it off,
   * since its own copy already says what happens.
   */
  hints?: boolean;
}) {
  const [selected, setSelected] = useState(initial);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const choices: PictureChoice[] = [
    { slug: null, label: copy.generated, source: generated },
    ...PRESET_CHOICES,
  ];
  const current = choices.find((c) => c.slug === selected) ?? choices[0];
  let hint: string | null = null;
  if (hints) {
    if (selected !== initial) hint = copy.unsaved;
    else if (selected == null) hint = copy.generatedHint;
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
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
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className="btn-ghost btn-sm mt-2"
        >
          {copy.choose}
        </button>
      </div>
      {open && (
        <PickerDialog
          choices={choices}
          selected={selected}
          onPick={(slug) => {
            setSelected(slug);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
