"use client";

import { useState, useEffect } from "react";
import { SearchChooser, selectedLabel, type EntryChoice } from "./search-chooser";
import { people } from "@/content/en/people";

const copy = people.createInput;

/** Create-tab form: collect multiple entries into a participantsJson payload. */
export function CreateEventPeopleInput({ onChange }: { onChange?: (count: number) => void }) {
  const [entries, setEntries] = useState<EntryChoice[]>([]);
  useEffect(() => {
    onChange?.(entries.length);
  }, [entries, onChange]);

  return (
    <>
      <input type="hidden" name="participantsJson" value={JSON.stringify(entries)} />
      <div className="mt-1.5">
        <SearchChooser
          selected={entries}
          onChange={setEntries}
          placeholder={copy.placeholder}
          inputLabel={copy.inputLabel}
          confirmLabel={people.chooser.done}
        />
      </div>
      {entries.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {entries.map((e, i) => (
            <li key={i}>
              <span className="label-mono inline-flex items-center gap-2 rounded-md border border-foreground/20 bg-paper px-2.5 py-1">
                {selectedLabel(e)}
                <span className="text-stone-500">{people.chooser.badges[e.mode]}</span>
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
