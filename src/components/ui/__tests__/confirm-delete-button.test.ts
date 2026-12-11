import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmDeleteButton } from "../confirm-delete-button";

const status = vi.hoisted(() => ({ pending: false }));
vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  useFormStatus: () => status,
}));

afterEach(() => {
  status.pending = false;
  vi.unstubAllGlobals();
});

const render = () => renderToStaticMarkup(createElement(ConfirmDeleteButton, { message: "Sure?" }));

/** With `useFormStatus` mocked there are no real hooks, so the component can be called. */
function click(confirmed: boolean) {
  const confirm = vi.fn(() => confirmed);
  vi.stubGlobal("window", { confirm });
  const button = ConfirmDeleteButton({ message: "Sure?" }) as ReactElement<{
    onClick: (e: { preventDefault: () => void }) => void;
  }>;
  const preventDefault = vi.fn();
  button.props.onClick({ preventDefault });
  return { confirm, preventDefault };
}

describe("ConfirmDeleteButton", () => {
  it("renders an enabled submit button labelled Delete", () => {
    expect(render()).toBe(
      '<button type="submit" class="label-mono px-1 py-0.5 transition-colors hover:text-red-700 hover:underline disabled:cursor-not-allowed">Delete</button>',
    );
  });

  it("is disabled and shows an ellipsis while the form is pending", () => {
    status.pending = true;
    expect(render()).toMatch(/^<button type="submit" disabled="" [^>]*>…<\/button>$/);
  });

  it("cancels the submit when the confirmation is declined", () => {
    const { confirm, preventDefault } = click(false);
    expect(confirm).toHaveBeenCalledWith("Sure?");
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("lets the submit through when confirmed", () => {
    expect(click(true).preventDefault).not.toHaveBeenCalled();
  });
});
