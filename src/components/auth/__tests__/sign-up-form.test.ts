import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SignUpForm } from "../sign-up-form";

vi.mock("@/lib/auth-actions", () => ({ completeSignUpAction: async () => null }));

const html = renderToStaticMarkup(
  createElement(SignUpForm, { generated: { kind: "initial", letter: "S" } }),
);

/** The opening tag of a step's container. */
function stepTag(step: number): string | undefined {
  return html.match(new RegExp(`<div data-step="${step}"[^>]*>`))?.[0];
}

describe("SignUpForm", () => {
  it("renders every step's fields, so they're all submitted", () => {
    for (const name of ["username", "displayName", "avatar", "service", "handle"]) {
      expect(html).toContain(`name="${name}"`);
    }
  });

  it("opens on the first step with the later ones and the submit button hidden", () => {
    expect(html).toContain("Step 1 of 3");
    expect(stepTag(1)).not.toMatch(/\bhidden\b/);
    expect(stepTag(2)).toMatch(/\bhidden\b/);
    expect(stepTag(3)).toMatch(/\bhidden\b/);
    expect(html.match(/<button type="submit"[^>]*>/)?.[0]).toMatch(/\bhidden\b/);
  });

  it("shows the whole form and no step controls without JavaScript", () => {
    const style = html.match(/<noscript><style>(.*?)<\/style><\/noscript>/)?.[1];
    expect(style).toContain(".signup-step,.signup-divider{display:block}");
    expect(style).toContain(".signup-submit{display:inline-flex}");
    expect(style).toContain(".signup-control{display:none}");
  });

  it("describes the handle field with who sees it and what not to enter", () => {
    expect(html).toContain('aria-describedby="payment-handle-hint payment-handle-no-cards"');
    expect(html).toMatch(/id="payment-handle-no-cards"[^>]*>Don&#x27;t enter bank account or card/);
  });
});
