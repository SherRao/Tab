"use client";

import { useRef, useState } from "react";
import { SearchChooser, type EntryChoice } from "./search-chooser";
import { fillPlural } from "@/content/format";
import { people } from "@/content/en/people";

/** Event page: pick several people, then add them all with one button. */
export function AddSomeoneControl({
  token,
  addedUserIds,
  addAction,
}: {
  token: string;
  addedUserIds: number[];
  addAction: (formData: FormData) => void | Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const entriesRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<EntryChoice[]>([]);

  return (
    <form
      ref={formRef}
      action={addAction}
      // Enter in the search box must not submit; only the button adds.
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
      className="mt-3"
    >
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="entries" ref={entriesRef} />
      <SearchChooser
        selected={selected}
        onChange={setSelected}
        onTabUserIds={new Set(addedUserIds)}
        placeholder={people.addSomeone.placeholder}
        inputLabel={people.addSomeone.inputLabel}
        confirmLabel={
          selected.length > 0 ? fillPlural(selected.length, people.chooser.addSelected) : undefined
        }
        onConfirm={() => {
          entriesRef.current!.value = JSON.stringify(selected);
          formRef.current!.requestSubmit();
          setSelected([]);
        }}
        onDismiss={() => setSelected([])}
      />
    </form>
  );
}
