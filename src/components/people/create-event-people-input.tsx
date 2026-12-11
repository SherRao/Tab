"use client";

import { useState, useEffect } from "react";
import { SearchChooser, type EntryChoice } from "./search-chooser";
import { fill } from "@/content/format";
import { people } from "@/content/en/people";

const copy = people.createInput;

/** Landing page: collect multiple entries into a participantsJson payload. */
export function CreateEventPeopleInput({ onChange }: { onChange?: (count: number) => void }) {
  const [entries, setEntries] = useState<EntryChoice[]>([]);
  const addedUserIds = new Set(entries.map((e) => (e.mode === "account" ? e.userId : -1)));

  useEffect(() => {
    onChange?.(entries.length);
  }, [entries, onChange]);

  function addEntry(choice: EntryChoice) {
    if (choice.mode === "account" && addedUserIds.has(choice.userId)) return;
    setEntries((prev) => {
      const next = [...prev, choice];
      return next;
    });
  }

  return (
    <>
      <input type="hidden" name="participantsJson" value={JSON.stringify(entries)} />
      <div className="mt-1.5">
        <SearchChooser
          addedUserIds={addedUserIds}
          placeholder={copy.placeholder}
          inputLabel={copy.inputLabel}
          onSelect={addEntry}
        />
      </div>
      {entries.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {entries.map((e, i) => (
            <li key={i}>
              <span className="label-mono inline-flex items-center gap-2 rounded-md border border-foreground/20 bg-paper px-2.5 py-1">
                {e.mode === "guest" && e.email
                  ? fill(copy.guestWithEmail, { name: e.name, email: e.email })
                  : e.label}
                <span className="text-stone-500">{copy.badges[e.mode]}</span>
                <button
                  type="button"
                  aria-label={copy.remove}
                  onClick={() => setEntries((prev) => prev.filter((_, j) => j !== i))}
                  className="text-stone-500 transition-colors hover:text-red-700"
                >
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {entries.length < 1 && <p className="label-mono mt-2 text-stone-500">{copy.needOne}</p>}
    </>
  );
}
