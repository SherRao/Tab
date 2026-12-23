"use client";

import { useRef, useState } from "react";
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

const MAX_SUGGESTIONS = 6;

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

/** Shared search input; onSelect receives an explicit, user-chosen entry. */
export function SearchChooser({
  addedUserIds,
  placeholder,
  inputLabel,
  onSelect,
}: {
  addedUserIds: Set<number>;
  placeholder: string;
  inputLabel: string;
  onSelect: (choice: EntryChoice) => void;
}) {
  const [raw, setRaw] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { matches, loading, error: searchError } = useAccountSearch(raw);
  const { suggestions, load: loadSuggestions } = useAccountSuggestions();
  const suggesting = raw.trim() === "";
  const choices = suggesting
    ? suggestions
        .filter((m) => !addedUserIds.has(m.id))
        .slice(0, MAX_SUGGESTIONS)
        .map(accountChoice)
    : buildChoices(raw, matches);

  function openList() {
    setOpen(true);
    void loadSuggestions();
  }

  /** Focus first: focusing the input opens the list, and the last update wins. */
  function closeToInput() {
    inputRef.current?.focus();
    setOpen(false);
  }

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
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
        // A pick leaves the input focused, so a click has to reopen the list.
        onClick={openList}
        placeholder={placeholder}
        aria-label={inputLabel}
        className="input-ink w-full"
        autoComplete="off"
      />
      {open && choices.length > 0 && (
        <ul
          // Keep focus in the input. Safari doesn't focus a clicked button, so
          // the blur would close the list before the click lands.
          onMouseDown={(e) => e.preventDefault()}
          className="paper-card absolute z-20 mt-1 max-h-64 w-full overflow-auto p-1"
        >
          {suggesting && (
            <li className="label-mono px-3 py-2 text-stone-500">{copy.suggestions}</li>
          )}
          {searchError && <li className="label-mono px-3 py-2 text-red-700">{searchError}</li>}
          {choices.map((c, i) => {
            const disabled = c.mode === "account" && addedUserIds.has(c.userId);
            return (
              <li key={`${c.mode}-${i}`} className={disabled ? "cursor-not-allowed" : ""}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    closeToInput();
                    setRaw("");
                    onSelect(c);
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                    disabled
                      ? // Let the list get the mousedown; browsers differ on disabled buttons.
                        "pointer-events-none text-stone-400"
                      : "hover:bg-foreground/5 hover:text-accent-strong"
                  }`}
                >
                  {c.mode === "account" ? (
                    <span className="flex items-center gap-2 font-medium">
                      <Avatar
                        source={c.avatar}
                        size="sm"
                        className={disabled ? "opacity-40" : ""}
                      />
                      {disabled ? fill(copy.alreadyAdded, { label: c.label }) : c.label}
                    </span>
                  ) : (
                    <span>{c.label}</span>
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
