import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { create } from "@/content/en/create";
import { CURRENCIES } from "@/lib/currency";
import { CreateTabForm, canContinueToPeople } from "./create-tab-form";
import { dateDraftError, submittedDates } from "./event/event-date-fields";

const blank = { startsOn: "", endsOn: "", isRange: false };

describe("canContinueToPeople", () => {
  it("requires a nonblank tab name", () => {
    expect(canContinueToPeople("  ")).toBe(false);
    expect(canContinueToPeople("Cabin weekend")).toBe(true);
  });

  it("continues with no date, a single day, or a valid range", () => {
    expect(canContinueToPeople("Cabin weekend", blank)).toBe(true);
    expect(canContinueToPeople("Day trip", { ...blank, startsOn: "2026-07-04" })).toBe(true);
    expect(
      canContinueToPeople("Cabin weekend", {
        startsOn: "2026-07-04",
        endsOn: "2026-07-06",
        isRange: true,
      }),
    ).toBe(true);
  });

  it("treats a range with only a start day as a single day", () => {
    const draft = { startsOn: "2026-07-04", endsOn: "", isRange: true };
    expect(canContinueToPeople("Cabin weekend", draft)).toBe(true);
    expect(submittedDates(draft)).toEqual({ startsOn: "2026-07-04", endsOn: "" });
  });

  it("blocks a range whose end is on or before its start", () => {
    for (const endsOn of ["2026-07-04", "2026-07-03"]) {
      const draft = { startsOn: "2026-07-04", endsOn, isRange: true };
      expect(canContinueToPeople("Cabin weekend", draft)).toBe(false);
      expect(dateDraftError(draft)).toBe("endBeforeStart");
    }
  });

  it("allows a blank description and blocks one over 500 characters", () => {
    expect(canContinueToPeople("Cabin weekend", blank, "")).toBe(true);
    expect(canContinueToPeople("Cabin weekend", blank, "a".repeat(500))).toBe(true);
    expect(canContinueToPeople("Cabin weekend", blank, "a".repeat(501))).toBe(false);
  });

  it("blocks a range with an end day but no start day", () => {
    const draft = { startsOn: "", endsOn: "2026-07-06", isRange: true };
    expect(canContinueToPeople("Cabin weekend", draft)).toBe(false);
    expect(dateDraftError(draft)).toBe("startNeeded");
  });
});

describe("submittedDates", () => {
  it("drops the end day when one day is selected", () => {
    expect(
      submittedDates({ startsOn: "2026-07-04", endsOn: "2026-07-06", isRange: false }),
    ).toEqual({ startsOn: "2026-07-04", endsOn: "" });
  });
});

describe("CreateTabForm first render", () => {
  const render = (error?: string) =>
    renderToStaticMarkup(
      createElement(CreateTabForm, { action: () => {}, defaultCurrency: "CAD", error }),
    );

  it("shows the message for each error code, and the invalid one otherwise", () => {
    const text = (message: string) => message.replaceAll("'", "&#x27;");
    for (const code of ["payload", "invalid", "dates", "currency"] as const) {
      expect(render(code)).toContain(text(create.form.errors[code]));
    }
    for (const code of ["unknown", "constructor"]) {
      expect(render(code)).toContain(text(create.form.errors.invalid));
    }
    expect(render()).not.toContain(text(create.form.errors.invalid));
  });

  it("labels the step and delays the card's rise-in", () => {
    const html = render();
    expect(html).toContain(">Step 1 of 2</p>");
    expect(html).toContain('style="--delay:280ms"');
  });

  it("hides the progress bars, which repeat the step text, from assistive technology", () => {
    const html = render();
    expect(html).toContain('<div class="mt-3 flex gap-2" aria-hidden="true">');
    expect(html).not.toContain('aria-label="Step 1 of 2"');
  });
});

describe("CreateTabForm currency picker", () => {
  const render = (defaultCurrency: string) =>
    renderToStaticMarkup(createElement(CreateTabForm, { action: () => {}, defaultCurrency }));

  it("pre-selects the creator's default currency", () => {
    expect(render("CAD")).toMatch(
      /<option value="CAD" selected="">Canadian dollar \(CAD\)<\/option>/,
    );
    const eur = render("EUR");
    expect(eur).toMatch(/<option value="EUR" selected="">Euro \(EUR\)<\/option>/);
    expect(eur).not.toMatch(/value="CAD" selected/);
  });

  it("lists every supported currency", () => {
    const html = render("CAD");
    for (const code of CURRENCIES) expect(html).toContain(`value="${code}"`);
  });
});
