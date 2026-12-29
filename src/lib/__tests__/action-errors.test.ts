import { describe, expect, it } from "vitest";
import { ActionError, actionErrorMessage, toActionResult } from "@/lib/action-errors";
import { AVATAR_MAX_BYTES } from "@/lib/avatars";

describe("toActionResult", () => {
  it("returns a code for an ActionError and the body's fields otherwise", async () => {
    await expect(
      toActionResult(async () => {
        throw new ActionError("group_in_use");
      }),
    ).resolves.toEqual({ ok: false, code: "group_in_use" });
    await expect(toActionResult(async () => ({ id: 7 }))).resolves.toEqual({ ok: true, id: 7 });
  });

  it("passes along the values an error's message needs", async () => {
    const result = await toActionResult(async () => {
      throw new ActionError("scan_daily_limit", { scans: 20 });
    });
    expect(result).toEqual({ ok: false, code: "scan_daily_limit", values: { scans: 20 } });
  });

  it("lets every other error through", async () => {
    const boom = new Error("connection refused");
    await expect(
      toActionResult(async () => {
        throw boom;
      }),
    ).rejects.toBe(boom);
  });
});

describe("actionErrorMessage", () => {
  it("shows amount limits in the tab's currency", () => {
    expect(actionErrorMessage("expense_amount_out_of_range", "CAD")).toBe(
      "Each amount must be between CA$0.00 and CA$1,000,000.00.",
    );
    expect(actionErrorMessage("payment_amount_out_of_range", "JPY")).toBe(
      "Enter an amount up to ¥100,000,000.",
    );
  });

  it("names the daily scan limit in force", () => {
    expect(actionErrorMessage("scan_daily_limit", "CAD", { scans: 5 })).toContain(
      "(5 in 24 hours)",
    );
  });

  it.each(["scan_photo_invalid", "scan_monthly_limit", "scan_busy", "scan_unavailable"] as const)(
    "points to manual entry for %s",
    (code) => {
      expect(actionErrorMessage(code, "CAD")).toContain("manually");
    },
  );

  it("names the size limit for a picture that is too large", () => {
    expect(actionErrorMessage("picture_too_large")).toContain(`${AVATAR_MAX_BYTES / 1024 ** 2} MB`);
  });
});
