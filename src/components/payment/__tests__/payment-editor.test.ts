import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaymentEditor } from "../payment-editor";

const base = {
  token: "tok",
  onClose: () => {},
  participants: [
    { id: 1, displayName: "Sam" },
    { id: 2, displayName: "Alex" },
  ],
  recordableSenderIds: [1],
  recipientsBySender: { 1: [2] },
  defaultSenderId: 1,
  claimHref: "/signin",
  currency: "CAD",
};

describe("PaymentEditor", () => {
  it("renders nothing while closed", () => {
    const html = renderToStaticMarkup(
      createElement(PaymentEditor, { ...base, state: { open: false } }),
    );
    expect(html).toBe("");
  });

  it("opens as a labelled modal dialog when open", () => {
    const html = renderToStaticMarkup(
      createElement(PaymentEditor, { ...base, state: { open: true } }),
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("fixed inset-0");
  });

  it("uses the modal for the sign-in prompt too", () => {
    const html = renderToStaticMarkup(
      createElement(PaymentEditor, {
        ...base,
        recordableSenderIds: [],
        defaultSenderId: null,
        state: { open: true },
      }),
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('href="/signin"');
  });
});
