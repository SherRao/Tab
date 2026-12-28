import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SignUpForm } from "../sign-up-form";

vi.mock("@/lib/auth-actions", () => ({ completeSignUpAction: async () => null }));

describe("SignUpForm", () => {
  it("describes the handle field with who sees it and what not to enter", () => {
    const html = renderToStaticMarkup(
      createElement(SignUpForm, { generated: { kind: "initial", letter: "S" } }),
    );
    expect(html).toContain('aria-describedby="payment-handle-hint payment-handle-no-cards"');
    expect(html).toMatch(/id="payment-handle-no-cards"[^>]*>Don&#x27;t enter bank account or card/);
  });
});
