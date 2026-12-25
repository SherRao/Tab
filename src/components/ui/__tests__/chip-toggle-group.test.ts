import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChipToggleGroup } from "../chip-toggle-group";

const participants = [
  { id: 1, name: "Ana" },
  { id: 2, name: "Ben" },
];

describe("ChipToggleGroup", () => {
  it("toggles the person tapped", () => {
    const onToggle = vi.fn();
    const chips = ChipToggleGroup({ participants, selectedIds: [], onToggle });
    (chips[1].props as { onClick: () => void }).onClick();
    expect(onToggle.mock.calls).toEqual([[2]]);
  });

  it("shows a locked person as selected, still focusable, and says why", () => {
    const html = renderToStaticMarkup(
      createElement(ChipToggleGroup, {
        participants,
        selectedIds: [],
        lockedIds: [1],
        onToggle: () => {},
      }),
    );
    expect(html).toMatch(/aria-disabled="true" aria-pressed="true"[^>]*>✓ Ana</);
    expect(html).toContain("Added through a selected group");
    expect(html).not.toMatch(/ disabled/);
  });
});
