"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  MIN_QUERY_LENGTH,
  useAccountSearch,
  useAccountSuggestions,
  type AccountMatch,
} from "./use-account-search";
import { isValidEmail } from "@/lib/account-rules";
import { resolveAvatar, type AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { fill } from "@/content/format";
import { people } from "@/content/en/people";

const copy = people.chooser;

const MAX_SUGGESTIONS = 20;
/** The list's tallest height (the old `max-h-80`); it shrinks to fit the room when less is free. */
const LIST_MAX_HEIGHT = 320;
const LIST_GAP = 8;

export type EntryChoice =
  | { mode: "account"; userId: number; label: string; avatar: AvatarSource }
  | { mode: "guest"; name: string; email?: string; label: string }
  | { mode: "invite"; name: string; email: string; label: string };

function accountChoice(m: AccountMatch): EntryChoice {
  return {
    mode: "account",
    userId: m.id,
    label: fill(copy.account, { username: m.username, displayName: m.displayName }),
    avatar: resolveAvatar({ userId: m.id, avatar: m.avatar, name: m.displayName }),
  };
}

function buildChoices(raw: string, matches: AccountMatch[]): EntryChoice[] {
  const text = raw.trim();
  if (text.length < MIN_QUERY_LENGTH) return [];
  const choices = matches.map(accountChoice);
  // Detect "Name email@domain.com" pattern for guest-with-email
  const nameEmailMatch = text.match(/^(.+?)\s+([^\s@]+@[^\s@]+\.[^\s@]+)$/);
  if (nameEmailMatch) {
    const [, namePart, emailPart] = nameEmailMatch;
    const email = emailPart.toLowerCase();
    choices.push({
      mode: "guest",
      name: namePart.trim(),
      email,
      label: fill(copy.guestWithEmail, { name: namePart.trim(), email }),
    });
  }

  // Bare email → invite mode
  if (isValidEmail(text)) {
    const [namePart, domain] = text.split("@");
    choices.push({
      mode: "invite",
      name: namePart.charAt(0).toUpperCase() + namePart.slice(1),
      email: `${namePart}@${domain}`.toLowerCase(),
      label: fill(copy.invite, { email: text }),
    });
  }

  // Plain guest (always last)
  choices.push({ mode: "guest", name: text, label: fill(copy.guest, { name: text }) });
  return choices;
}

/** How a picked entry reads once it's selected: on a chip, or as a checked row. */
export function selectedLabel(entry: EntryChoice): string {
  return entry.mode === "guest" && entry.email
    ? fill(copy.selectedGuest, { name: entry.name, email: entry.email })
    : entry.label;
}

interface Row {
  key: string;
  choice: EntryChoice;
  /** The picked entry this row stands for, if it's selected. */
  picked?: EntryChoice;
  /** Already on the tab, so it can't be picked. */
  onTab: boolean;
  text: string;
}

/**
 * Shared search input and multiselect list. The list stays open across picks;
 * the caller owns the selection and decides what the confirm button does.
 */
export function SearchChooser({
  selected,
  onChange,
  onTabUserIds,
  placeholder,
  inputLabel,
  confirmLabel,
  onConfirm,
  onDismiss,
}: {
  selected: EntryChoice[];
  onChange: (selected: EntryChoice[]) => void;
  onTabUserIds?: Set<number>;
  placeholder: string;
  inputLabel: string;
  /** Label of the button atop the list; no button when missing. */
  confirmLabel?: string;
  onConfirm?: () => void;
  /** The list closed without the confirm button. */
  onDismiss?: () => void;
}) {
  const [raw, setRaw] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Where the list opens: below the input, or above it when the viewport leaves
  // more room there, and how tall it may be in that space.
  const [placement, setPlacement] = useState<{ above: boolean; maxHeight: number }>({
    above: false,
    maxHeight: LIST_MAX_HEIGHT,
  });

  const { matches, loading, error: searchError } = useAccountSearch(raw);
  const { suggestions, load: loadSuggestions } = useAccountSuggestions();
  const suggesting = raw.trim() === "";

  // Measured before paint, so the list never shows in the wrong place.
  useLayoutEffect(() => {
    if (!open || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const roomBelow = window.innerHeight - rect.bottom - LIST_GAP;
    const roomAbove = rect.top - LIST_GAP;
    const above = roomBelow < LIST_MAX_HEIGHT && roomAbove > roomBelow;
    const room = above ? roomAbove : roomBelow;
    setPlacement({ above, maxHeight: Math.max(0, Math.min(LIST_MAX_HEIGHT, room)) });
  }, [open]);

  const pickedAccount = (userId: number) =>
    selected.find((e) => e.mode === "account" && e.userId === userId);

  function toRow(choice: EntryChoice, index: number): Row {
    if (choice.mode !== "account") {
      return { key: `${choice.mode}-${index}`, choice, onTab: false, text: choice.label };
    }
    const onTab = onTabUserIds?.has(choice.userId) ?? false;
    return {
      key: `account-${choice.userId}`,
      choice,
      picked: pickedAccount(choice.userId),
      onTab,
      text: onTab ? fill(copy.alreadyAdded, { label: choice.label }) : choice.label,
    };
  }

  const offered = suggestions
    .filter((m) => !onTabUserIds?.has(m.id))
    .slice(0, MAX_SUGGESTIONS)
    .map(accountChoice);
  const offeredIds = new Set(offered.map((c) => (c.mode === "account" ? c.userId : undefined)));
  // With nothing typed: the suggestions, then picks that aren't among them.
  const rows = suggesting
    ? [
        ...offered.map(toRow),
        ...selected
          .filter((e) => !(e.mode === "account" && offeredIds.has(e.userId)))
          .map((e) => ({
            key: e.mode === "account" ? `account-${e.userId}` : `picked-${selected.indexOf(e)}`,
            choice: e,
            picked: e,
            onTab: false,
            text: selectedLabel(e),
          })),
      ]
    : buildChoices(raw, matches).map(toRow);

  function openList() {
    setOpen(true);
    void loadSuggestions();
  }

  function close() {
    setOpen(false);
    onDismiss?.();
  }

  /** Focus first: focusing the input opens the list, and the last update wins. */
  function closeToInput() {
    inputRef.current?.focus();
    close();
  }

  function toggle(row: Row) {
    onChange(row.picked ? selected.filter((e) => e !== row.picked) : [...selected, row.choice]);
    // A typed pick goes back to the list of picks. A row about to vanish can't keep focus.
    if (!suggesting || !offered.includes(row.choice)) inputRef.current?.focus();
    setRaw("");
  }

  return (
    <div
      ref={wrapRef}
      className="relative"
      onBlur={(e) => {
        // Switching windows blurs too, but leaves the focused element in place.
        if (e.currentTarget.contains(document.activeElement)) return;
        if (open && !e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") closeToInput();
      }}
    >
      <input
        ref={inputRef}
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          openList();
        }}
        onFocus={openList}
        // Escape and the confirm button leave the input focused, so a click has to reopen.
        onClick={openList}
        placeholder={placeholder}
        aria-label={inputLabel}
        className="input-ink w-full"
        autoComplete="off"
      />
      {open && rows.length > 0 && (
        <ul
          // Keep focus in the input. Safari doesn't focus a clicked button, so
          // the blur would close the list before the click lands.
          onMouseDown={(e) => e.preventDefault()}
          style={{ maxHeight: placement.maxHeight }}
          className={`paper-card absolute z-20 w-full overflow-auto p-1 ${
            placement.above ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          {/* The button sits on top, where a long list can't push it off screen. Fixed height,
              so it doesn't push the rows down as it comes and goes. */}
          {((suggesting && offered.length > 0) || confirmLabel) && (
            <li className="sticky top-0 z-10 flex h-12 items-center justify-between gap-2 bg-paper px-3">
              <span className="label-mono truncate text-stone-500">
                {suggesting && offered.length > 0 && copy.suggestions}
              </span>
              {confirmLabel && (
                <button
                  type="button"
                  onClick={() => {
                    inputRef.current?.focus();
                    setOpen(false);
                    onConfirm?.();
                  }}
                  className="btn-ink btn-sm shrink-0"
                >
                  {confirmLabel}
                </button>
              )}
            </li>
          )}
          {searchError && <li className="label-mono px-3 py-2 text-red-700">{searchError}</li>}
          {rows.map((row) => {
            const { choice: c, onTab } = row;
            const checkable = suggesting || c.mode === "account";
            return (
              <li key={row.key} className={onTab ? "cursor-not-allowed" : ""}>
                <button
                  type="button"
                  disabled={onTab}
                  aria-pressed={checkable && !onTab ? Boolean(row.picked) : undefined}
                  onClick={() => toggle(row)}
                  className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                    onTab
                      ? // Let the list get the mousedown; browsers differ on disabled buttons.
                        "pointer-events-none text-stone-400"
                      : "hover:bg-foreground/5 hover:text-accent-strong"
                  }`}
                >
                  {c.mode === "account" && (
                    <Avatar source={c.avatar} size="sm" className={onTab ? "opacity-40" : ""} />
                  )}
                  <span className={c.mode === "account" ? "font-medium" : ""}>{row.text}</span>
                  {suggesting && c.mode !== "account" && (
                    <span className="text-stone-500">{copy.badges[c.mode]}</span>
                  )}
                  {checkable && !onTab && (
                    <span
                      aria-hidden="true"
                      className={`ml-auto grid size-5 shrink-0 place-items-center rounded border text-xs ${
                        row.picked
                          ? "border-accent bg-accent text-paper"
                          : "border-foreground/25 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          {/* Last and pinned, so it doesn't push the rows down as it comes and goes. */}
          {loading && (
            <li className="label-mono sticky bottom-0 bg-paper px-3 py-2 text-stone-500">
              {copy.searching}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
