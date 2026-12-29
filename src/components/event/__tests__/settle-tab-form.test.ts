import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { event } from "@/content/en/event";
import { SettleTabForm } from "../settle-tab-form";

/** Makes `useState(false)` start as true, to render the open confirmation. */
const confirming = vi.hoisted(() => ({ value: false }));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useState: (initial: unknown) =>
      react.useState(initial === false && confirming.value ? true : initial),
  };
});

const copy = event.settings.settled;

const render = (settled: boolean, hasUnpaid: boolean, open = false) => {
  confirming.value = open;
  const html = renderToStaticMarkup(
    createElement(SettleTabForm, { token: "tok", settled, hasUnpaid }),
  );
  confirming.value = false;
  return html;
};

describe("SettleTabForm", () => {
  it("can't settle without the confirmation, which warns only of unpaid balances", () => {
    expect(render(false, true)).not.toContain('type="submit"');
    const unpaid = render(false, true, true);
    expect(unpaid).toContain('type="submit"');
    expect(unpaid).toContain('name="settled" value="true"');
    expect(unpaid).toContain(copy.unpaid);
    expect(render(false, false, true)).not.toContain(copy.unpaid);
  });

  it("reopens a settled tab directly", () => {
    const html = render(true, true);
    expect(html).toContain('name="settled" value="false"');
    expect(html).toContain('type="submit"');
    expect(html).toContain(copy.reopen);
  });
});
