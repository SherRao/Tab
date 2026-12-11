"use client";

import { useId, useState } from "react";
import { ErrorNote } from "@/components/ui/error-note";
import { Modal } from "@/components/ui/modal";
import { common } from "@/content/en/common";
import { expense } from "@/content/en/expense";

const copy = expense.groups.modal;

interface GroupCreateModalProps {
  eventName: string;
  participants: { id: number; name: string }[];
  initialName?: string;
  initialMemberIds?: number[];
  error?: string | null;
  /** Resolves when the write finishes, saved or not; the buttons are disabled until then. */
  onSave: (name: string, memberIds: number[]) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel: () => void;
}

export function GroupCreateModal({
  eventName,
  participants,
  initialName = "",
  initialMemberIds = [],
  error,
  onSave,
  onDelete,
  onCancel,
}: GroupCreateModalProps) {
  const [name, setName] = useState(initialName);
  const [memberIds, setMemberIds] = useState<Set<number>>(new Set(initialMemberIds));
  const [pending, setPending] = useState(false);
  const titleId = useId();
  const nameId = useId();

  function toggleMember(id: number) {
    setMemberIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function whilePending(write: () => Promise<void>) {
    setPending(true);
    try {
      await write();
    } finally {
      setPending(false);
    }
  }

  function handleSave() {
    if (!name.trim() || memberIds.size === 0) return;
    void whilePending(() => onSave(name.trim(), Array.from(memberIds)));
  }

  return (
    <Modal titleId={titleId} onClose={onCancel}>
      <h3 id={titleId} className="text-lg font-medium">
        {initialName ? copy.editTitle : copy.newTitle}
      </h3>
      <p className="label-mono mt-1 text-stone-500">{eventName}</p>

      <div className="mt-5">
        <label htmlFor={nameId} className="label-mono block text-stone-500">
          {copy.nameLabel}
        </label>
        <input
          id={nameId}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={copy.namePlaceholder}
          className="input-ink mt-1.5"
          autoFocus
        />
      </div>

      <fieldset className="mt-5">
        <legend className="label-mono text-stone-500">{copy.membersLabel}</legend>
        <ul className="mt-2 space-y-1">
          {participants.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-md px-1 py-1 text-sm transition-colors hover:bg-foreground/5">
                <input
                  type="checkbox"
                  checked={memberIds.has(p.id)}
                  onChange={() => toggleMember(p.id)}
                  className="size-4 accent-accent"
                />
                {p.name}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      {error && (
        <ErrorNote variant="form" className="mt-4">
          {error}
        </ErrorNote>
      )}

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={pending || !name.trim() || memberIds.size === 0}
          className="btn-ink flex-1 disabled:cursor-not-allowed"
        >
          {initialName ? common.actions.saveChanges : copy.create}
        </button>
        <button type="button" onClick={onCancel} className="btn-ghost">
          {common.actions.cancel}
        </button>
      </div>

      {onDelete && (
        <button
          type="button"
          onClick={() => void whilePending(onDelete)}
          disabled={pending}
          className="label-mono mt-4 w-full py-1.5 text-red-700 underline-offset-4 transition-colors hover:underline disabled:cursor-not-allowed"
        >
          {copy.deleteGroup}
        </button>
      )}
    </Modal>
  );
}
