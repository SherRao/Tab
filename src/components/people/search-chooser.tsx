"use client";

import { useEffect, useRef, useState } from "react";
import { useAccountSearch, type AccountMatch } from "./use-account-search";
import { isValidEmail } from "@/lib/account-rules";
import { resolveAvatar, type AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";
import { fill } from "@/content/format";
import { people } from "@/content/en/people";

const copy = people.chooser;

export type EntryChoice =
  | { mode: "account"; userId: number; label: string; avatar: AvatarSource }
  | { mode: "guest"; name: string; email?: string; label: string }
  | { mode: "invite"; name: string; email: string; label: string };

function buildChoices(raw: string, matches: AccountMatch[]): EntryChoice[] {
  const text = raw.trim();
  if (!text) return [];
  const choices: EntryChoice[] = [];
  for (const m of matches) {
    choices.push({
      mode: "account",
      userId: m.id,
      label: fill(copy.account, { username: m.username, displayName: m.displayName }),
      avatar: resolveAvatar({ userId: m.id, avatar: m.avatar, name: m.displayName }),
    });
  }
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
  const boxRef = useRef<HTMLDivElement>(null);

  const { matches, loading, error: searchError } = useAccountSearch(raw, true);
  const choices = buildChoices(raw, matches);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <input
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        aria-label={inputLabel}
        className="input-ink w-full"
        autoComplete="off"
      />
      {open && raw.trim().length >= 2 && (
        <ul className="paper-card absolute z-20 mt-1 max-h-64 w-full overflow-auto p-1">
          {loading && <li className="label-mono px-3 py-2 text-stone-500">{copy.searching}</li>}
          {searchError && <li className="label-mono px-3 py-2 text-red-700">{searchError}</li>}
          {choices.map((c, i) => {
            const disabled = c.mode === "account" && addedUserIds.has(c.userId);
            return (
              <li key={`${c.mode}-${i}`}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setOpen(false);
                    setRaw("");
                    onSelect(c);
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    disabled
                      ? "cursor-not-allowed text-stone-400"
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
        </ul>
      )}
    </div>
  );
}
