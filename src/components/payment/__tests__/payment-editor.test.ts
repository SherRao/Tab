import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaymentEditor, editorKey, type PaymentEditorState } from "../payment-editor";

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

const transfer = (fromId: number, toId: number, amountCents: number): PaymentEditorState => ({
  open: true,
  initialFromId: fromId,
  initialToId: toId,
  initialAmountCents: amountCents,
});

describe("editorKey", () => {
  it("differs between distinct transfers so the form resets to the new one", () => {
    const keys = [
      editorKey(transfer(1, 2, 500)),
      editorKey(transfer(1, 2, 700)),
      editorKey(transfer(1, 3, 500)),
      editorKey(transfer(2, 1, 500)),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("differs between a blank new payment and a prefilled one", () => {
    expect(editorKey({ open: true })).not.toBe(editorKey(transfer(1, 2, 500)));
  });

  it("differs between editing a payment and a transfer with the same numbers", () => {
    const edit: PaymentEditorState = { ...transfer(1, 2, 500), editingPaymentId: 1 };
    expect(editorKey(edit)).not.toBe(editorKey(transfer(1, 2, 500)));
    expect(editorKey({ ...edit, editingPaymentId: 2 })).not.toBe(editorKey(edit));
  });

  it("is stable for the same opening values, so re-renders keep what was typed", () => {
    expect(editorKey(transfer(1, 2, 500))).toBe(editorKey(transfer(1, 2, 500)));
    expect(editorKey({ ...transfer(1, 2, 500), initialNote: "x" })).toBe(
      editorKey(transfer(1, 2, 500)),
    );
  });
});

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

  it("keys the open form by editorKey", () => {
    const state: PaymentEditorState = {
      open: true,
      initialFromId: 1,
      initialToId: 2,
      initialAmountCents: 500,
    };
    expect(PaymentEditor({ ...base, state })?.key).toBe(editorKey(state));
  });
});
