import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReceiptStack } from "../receipt-stack";

const { currencySymbol } = vi.hoisted(() => ({ currencySymbol: vi.fn(() => "¤") }));
vi.mock("@/lib/format", () => ({ currencySymbol }));

describe("ReceiptStack", () => {
  it("takes the totals' currency symbol from the money formatters", () => {
    const html = renderToStaticMarkup(createElement(ReceiptStack));
    expect(html.match(/¤/g)).toHaveLength(3);
    expect(html).not.toContain("$");
    expect(currencySymbol).toHaveBeenCalledWith("USD");
  });
});
