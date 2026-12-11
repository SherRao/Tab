import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";
import { GroupCreateModal } from "../group-create-modal";

// The modal is called as a plain function so its buttons can be clicked without
// a DOM: state lives in `slots` by call order, so a second call is a re-render.
const state = vi.hoisted(() => ({ slots: [] as unknown[], next: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const slot = state.next++;
    if (!(slot in state.slots)) state.slots[slot] = initial;
    return [state.slots[slot], (value: unknown) => (state.slots[slot] = value)];
  },
  useId: () => "id",
}));

type ButtonProps = {
  className?: string;
  disabled?: boolean;
  onClick: () => void;
  children?: ReactNode;
};

function findButton(node: ReactNode, className: string): ButtonProps | undefined {
  if (Array.isArray(node)) return node.map((n) => findButton(n, className)).find(Boolean);
  if (!isValidElement<ButtonProps>(node)) return undefined;
  if (node.type === "button" && node.props.className?.includes(className)) return node.props;
  return findButton(node.props.children, className);
}

/** A write that stays in flight until `finish` is called. */
function deferredWrite() {
  let finish = () => {};
  const write = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  return { write, finish: () => finish() };
}

function render(write: () => Promise<void>) {
  state.next = 0;
  const modal = GroupCreateModal({
    eventName: "Trip",
    participants: [{ id: 1, name: "Ana" }],
    initialName: "Car A",
    initialMemberIds: [1],
    onSave: write,
    onDelete: write,
    onCancel: () => {},
  });
  return { save: findButton(modal, "btn-ink")!, remove: findButton(modal, "text-red-700")! };
}

describe("GroupCreateModal", () => {
  beforeEach(() => {
    state.slots.length = 0;
  });

  it.each(["save", "remove"] as const)(
    "disables Save and Delete while %s is in flight, then re-enables them",
    async (button) => {
      const { write, finish } = deferredWrite();
      expect(render(write).save.disabled).toBe(false);

      render(write)[button].onClick();
      expect(render(write).save.disabled).toBe(true);
      expect(render(write).remove.disabled).toBe(true);

      // The callers report a failure themselves and resolve, leaving the dialog open.
      finish();
      await vi.waitFor(() => expect(render(write).save.disabled).toBe(false));
      expect(render(write).remove.disabled).toBe(false);
      expect(write).toHaveBeenCalledOnce();
    },
  );
});
