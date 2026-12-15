import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmDeleteButton } from "../confirm-delete-button";

const status = vi.hoisted(() => ({ pending: false }));
vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  useFormStatus: () => status,
}));

afterEach(() => {
  status.pending = false;
});

const render = () => renderToStaticMarkup(createElement(ConfirmDeleteButton, { message: "Sure?" }));

describe("ConfirmDeleteButton", () => {
  it("renders a Delete button that opens a dialog instead of submitting", () => {
    expect(render()).toBe(
      '<button type="button" aria-haspopup="dialog" class="label-mono px-1 py-0.5 transition-colors hover:text-red-700 hover:underline disabled:cursor-not-allowed">Delete</button>',
    );
  });

  it("is disabled and shows an ellipsis while the form is pending", () => {
    status.pending = true;
    expect(render()).toMatch(
      /^<button type="button" aria-haspopup="dialog" disabled="" [^>]*>…<\/button>$/,
    );
  });
});
