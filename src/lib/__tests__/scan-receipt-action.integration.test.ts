import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import cafe from "../__fixtures__/azure-receipts/cafe-cad.json";
import { ActionError } from "@/lib/action-errors";
import { ReceiptReadError } from "@/lib/azure-receipt";
import { MAX_PHOTO_BYTES } from "@/lib/image-preprocess";
import type { AzureFields } from "@/lib/receipt-draft";
import { hasDb } from "./test-db";

const SCAN_ID = 41;
const { readReceipt, reserveScan, releaseScan } = vi.hoisted(() => ({
  readReceipt: vi.fn<(photo: Blob) => Promise<AzureFields>>(),
  reserveScan: vi.fn<(userId: number) => Promise<number>>(),
  releaseScan: vi.fn<(id: number) => Promise<void>>(),
}));
vi.mock("@/lib/azure-receipt", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/azure-receipt")>()),
  readReceipt,
}));
// `scan-limits.integration.test.ts` owns the real table, whose monthly count covers every row.
vi.mock("@/lib/scan-limits", () => ({ reserveScan, releaseScan }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

let userId: number | null;
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  requireSession: async () => {
    if (userId == null) throw new Error("NEXT_REDIRECT");
    return { id: userId };
  },
}));

let scanReceiptAction: typeof import("@/lib/actions").scanReceiptAction;
let ownerId: number;
let outsiderId: number;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  if (!hasDb) return;
  ({ scanReceiptAction } = await import("@/lib/actions"));
  const { db } = await import("@/db");
  const { users } = await import("@/db/schema");
  const { createEventRecord } = await import("@/lib/queries");
  const [owner] = await db
    .insert(users)
    .values({ email: "scan-action@test.dev", username: "scanaction", displayName: "Scanner" })
    .returning();
  ownerId = owner.id;
  const [outsider] = await db
    .insert(users)
    .values({ email: "scan-outsider@test.dev", username: "scanoutsider", displayName: "Outsider" })
    .returning();
  outsiderId = outsider.id;
  for (const currency of ["CAD", "JPY"] as const) {
    const name = `Scan ${currency}`;
    const { event } = await createEventRecord(name, ["Ana"], ownerId, undefined, currency);
    tokens[currency] = event.shareToken;
  }
});

beforeEach(() => {
  vi.stubEnv(
    "AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT",
    "https://tab-test.cognitiveservices.azure.com",
  );
  vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", "azure-key");
  vi.clearAllMocks();
  userId = ownerId;
  readReceipt.mockResolvedValue(cafe.analyzeResult.documents[0].fields);
  reserveScan.mockResolvedValue(SCAN_ID);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

function photoForm(photo: Blob | string = jpeg()): FormData {
  const form = new FormData();
  form.set("photo", photo);
  return form;
}

function jpeg(bytes = 100): Blob {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff]);
  return new Blob([data], { type: "image/jpeg" });
}

function expectNothingSent() {
  expect(reserveScan).not.toHaveBeenCalled();
  expect(readReceipt).not.toHaveBeenCalled();
}

describe.skipIf(!hasDb)("scanReceiptAction", () => {
  it("counts the scan for the person and returns a draft", async () => {
    const result = await scanReceiptAction(tokens.CAD, photoForm());
    expect(result).toMatchObject({
      ok: true,
      draft: { merchant: "Maple Street Cafe", totalCents: 3181, usable: true },
    });
    expect(reserveScan).toHaveBeenCalledExactlyOnceWith(ownerId);
    expect(releaseScan).not.toHaveBeenCalled();
  });

  it("takes the currency from the tab, not the form", async () => {
    readReceipt.mockResolvedValue({ Total: { type: "currency", valueCurrency: { amount: 1200 } } });
    const form = photoForm();
    form.set("currency", "CAD");
    expect(await scanReceiptAction(tokens.JPY, form)).toMatchObject({
      draft: { totalCents: 1200 },
    });
    expect(await scanReceiptAction(tokens.CAD, form)).toMatchObject({
      draft: { totalCents: 120000 },
    });
  });

  it("refuses a signed-out person before anything is sent", async () => {
    userId = null;
    await expect(scanReceiptAction(tokens.CAD, photoForm())).rejects.toThrow("NEXT_REDIRECT");
    expectNothingSent();
  });

  it("refuses someone who isn't on the tab before anything is sent", async () => {
    userId = outsiderId;
    expect(await scanReceiptAction(tokens.CAD, photoForm())).toMatchObject({ code: "not_on_tab" });
    expectNothingSent();
  });

  it("refuses an unknown tab before anything is sent", async () => {
    expect(await scanReceiptAction("no-such-tab", photoForm())).toMatchObject({
      code: "event_not_found",
    });
    expectNothingSent();
  });

  it.each([
    ["no file", "not a file"],
    ["an empty file", new Blob([], { type: "image/jpeg" })],
    ["a PNG that claims to be a JPEG", new Blob(["\x89PNG\r\n"], { type: "image/jpeg" })],
    ["a file over the limit", jpeg(MAX_PHOTO_BYTES + 1)],
  ])("refuses %s before anything is sent", async (_name, photo) => {
    expect(await scanReceiptAction(tokens.CAD, photoForm(photo))).toMatchObject({
      code: "scan_photo_invalid",
    });
    expectNothingSent();
  });

  it("accepts a photo of exactly the limit", async () => {
    const result = await scanReceiptAction(tokens.CAD, photoForm(jpeg(MAX_PHOTO_BYTES)));
    expect(result.ok).toBe(true);
  });

  it("refuses every scan when Azure isn't set up", async () => {
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", "");
    expect(await scanReceiptAction(tokens.CAD, photoForm())).toMatchObject({
      code: "scan_unavailable",
    });
    expectNothingSent();
  });

  it("sends nothing past a limit, and says which limit applies", async () => {
    reserveScan.mockRejectedValue(new ActionError("scan_daily_limit", { scans: 5 }));
    expect(await scanReceiptAction(tokens.CAD, photoForm())).toEqual({
      ok: false,
      code: "scan_daily_limit",
      values: { scans: 5 },
    });
    expect(readReceipt).not.toHaveBeenCalled();
  });

  it("gives the scan back when Azure never took the photo", async () => {
    readReceipt.mockRejectedValue(new ReceiptReadError("scan_busy", false));
    expect(await scanReceiptAction(tokens.CAD, photoForm())).toMatchObject({ code: "scan_busy" });
    expect(releaseScan).toHaveBeenCalledExactlyOnceWith(SCAN_ID);
  });

  it("keeps the scan counted when the read failed after Azure took the photo", async () => {
    readReceipt.mockRejectedValue(new ReceiptReadError("scan_unavailable", true));
    expect(await scanReceiptAction(tokens.CAD, photoForm())).toMatchObject({
      code: "scan_unavailable",
    });
    expect(releaseScan).not.toHaveBeenCalled();
  });
});
