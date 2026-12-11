import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TotalSharesPanel } from "../total-shares-panel";

describe("TotalSharesPanel", () => {
  it("shows percent shares with up to two decimals and no trailing zeros", () => {
    const basisPoints = [1250, 3333, 5000];
    const html = renderToStaticMarkup(
      createElement(TotalSharesPanel, {
        participants: basisPoints.map((_, i) => ({ id: i, name: `P${i}` })),
        shares: basisPoints.map((weightValue, participantId) => ({
          participantId,
          weightType: "percent" as const,
          weightValue,
        })),
        totalCents: 1000,
        onChange: () => {},
        currency: "CAD",
      }),
    );
    expect(html.match(/>[\d.]+%</g)).toEqual([">12.5%<", ">33.33%<", ">50%<"]);
  });
});
