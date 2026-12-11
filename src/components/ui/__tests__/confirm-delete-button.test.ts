import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmDeleteButton } from "../confirm-delete-button";

describe("ConfirmDeleteButton", () => {
  it("renders an enabled submit button labelled Delete", () => {
    expect(renderToStaticMarkup(createElement(ConfirmDeleteButton, { message: "Sure?" }))).toBe(
      '<button type="submit" class="label-mono px-1 py-0.5 transition-colors hover:text-red-700 hover:underline disabled:cursor-not-allowed">Delete</button>',
    );
  });
});
