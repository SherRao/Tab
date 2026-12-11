"use client";

import { useState } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { actionErrorMessage } from "@/lib/action-errors";
import { createGroupAction, deleteGroupAction, updateGroupAction } from "@/lib/actions";
import { GroupCreateModal } from "@/components/expense/group-create-modal";
import type { EditorGroup } from "@/components/expense/group-pill-row";
import { CHIP_ACTION } from "@/components/ui/chip-toggle-group";
import { event } from "@/content/en/event";
import { expense } from "@/content/en/expense";

type ModalState = { mode: "create" } | { mode: "edit"; id: number } | null;

/**
 * Manage an event's groups outside the expense editor: rename, change members,
 * create, or delete. Membership edits are live — they re-scope past receipts
 * that split by the group.
 */
export function GroupManager({
  token,
  eventName,
  participants,
  groups,
  canEdit,
}: {
  token: string;
  eventName: string;
  participants: { id: number; name: string }[];
  groups: EditorGroup[];
  /** Group writes need a session; signed-out viewers see the groups only. */
  canEdit: boolean;
}) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalState>(null);
  const [error, setError] = useState<string | null>(null);

  const editing = modal?.mode === "edit" ? groups.find((g) => g.id === modal.id) : undefined;
  const nameOf = new Map(participants.map((p) => [p.id, p.name]));
  const membersOf = (g: EditorGroup) =>
    g.memberIds.map((id) => nameOf.get(id) ?? "?").join(", ") || event.groups.noMembers;

  /** Opening or closing the modal starts it without a stale error. */
  function showModal(next: ModalState) {
    setError(null);
    setModal(next);
  }

  async function handleSave(name: string, memberIds: number[]) {
    setError(null);
    try {
      const result =
        modal?.mode === "edit"
          ? await updateGroupAction(token, modal.id, name, memberIds)
          : await createGroupAction(token, name, memberIds);
      if (!result.ok) return setError(actionErrorMessage(result.code));
      setModal(null);
      router.refresh();
    } catch (e) {
      unstable_rethrow(e);
      setError(expense.groups.errors.save);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    try {
      const result = await deleteGroupAction(token, id);
      if (!result.ok) return setError(actionErrorMessage(result.code));
      setModal(null);
      router.refresh();
    } catch (e) {
      unstable_rethrow(e);
      setError(expense.groups.errors.delete);
    }
  }

  return (
    <>
      {modal && (
        <GroupCreateModal
          eventName={eventName}
          participants={participants}
          initialName={editing?.name}
          initialMemberIds={editing?.memberIds}
          error={error}
          onSave={handleSave}
          onDelete={modal.mode === "edit" ? () => handleDelete(modal.id) : undefined}
          onCancel={() => showModal(null)}
        />
      )}

      {groups.length > 0 && (
        <ul className="space-y-1.5">
          {groups.map((g) => (
            <li key={g.id}>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => showModal({ mode: "edit", id: g.id })}
                  className="group flex w-full items-baseline justify-between gap-3 border-b border-dashed border-foreground/10 py-2 text-left transition-colors hover:border-accent/40"
                >
                  <GroupRow name={g.name} members={membersOf(g)} />
                </button>
              ) : (
                <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-foreground/10 py-2">
                  <GroupRow name={g.name} members={membersOf(g)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <button
          type="button"
          onClick={() => showModal({ mode: "create" })}
          className={`${CHIP_ACTION} mt-3 text-xs`}
        >
          {expense.groups.newGroup}
        </button>
      )}
    </>
  );
}

function GroupRow({ name, members }: { name: string; members: string }) {
  return (
    <>
      <span className="font-mono text-xs font-medium group-hover:text-accent-strong">{name}</span>
      <span className="leader-dots" />
      <span className="shrink-0 font-mono text-xs text-stone-500">{members}</span>
    </>
  );
}
