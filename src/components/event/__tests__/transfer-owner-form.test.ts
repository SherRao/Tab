import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TransferOwnerForm } from "../transfer-owner-form";
import { event } from "@/content/en/event";

const copy = event.settings.sharing;

describe("TransferOwnerForm", () => {
  it("offers the linked candidates and names the current owner", () => {
    const html = renderToStaticMarkup(
      createElement(TransferOwnerForm, {
        token: "tok",
        ownerName: "Owner",
        candidates: [
          { id: 4, name: "Sam" },
          { id: 7, name: "Lee" },
        ],
      }),
    );
    expect(html).toContain('name="participantId"');
    expect(html).toContain('value="4">Sam<');
    expect(html).toContain('value="7">Lee<');
    expect(html).toContain("Owner (current)");
    expect(html).toContain(`>${copy.ownerHand}<`);
    expect(html).not.toContain(copy.ownerNoCandidates);
  });

  it("explains instead of offering a control when no one else has an account", () => {
    const html = renderToStaticMarkup(
      createElement(TransferOwnerForm, { token: "tok", ownerName: "Owner", candidates: [] }),
    );
    expect(html).toContain(copy.ownerNoCandidates);
    expect(html).not.toContain('name="participantId"');
  });
});
