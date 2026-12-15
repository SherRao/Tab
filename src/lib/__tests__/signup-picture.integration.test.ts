import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

// The signed-in identity the picture step acts for, so each test picks its user.
let currentUser = {
  id: 0,
  email: "",
  username: "",
  displayName: "",
  avatar: null as string | null,
  currency: "CAD",
};
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    requireSession: async () => ({ ...currentUser }),
  };
});

const run = Math.random().toString(36).slice(2, 7);
let actions: typeof import("@/lib/auth-actions");
let db: typeof import("@/db").db;
let schema: typeof import("@/db/schema");

beforeAll(async () => {
  if (!hasDb) return;
  db = (await import("@/db")).db;
  schema = await import("@/db/schema");
  actions = await import("@/lib/auth-actions");
});

/** A new account, as signup leaves it: generated picture, no choice yet. */
async function newAccount(label: string) {
  const [row] = await db
    .insert(schema.users)
    .values({
      email: `picture-${label}-${run}@test.dev`,
      username: `pic_${label}_${run}`,
      displayName: "Pic Tester",
    })
    .returning();
  currentUser = { ...row };
  return row;
}

async function avatarOf(id: number) {
  const [row] = await db
    .select({ avatar: schema.users.avatar })
    .from(schema.users)
    .where(eq(schema.users.id, id));
  return row.avatar;
}

function pictureForm(avatar: string, next?: string) {
  const form = new FormData();
  form.set("avatar", avatar);
  if (next !== undefined) form.set("next", next);
  return form;
}

describe.skipIf(!hasDb)("chooseSignUpPictureAction", () => {
  it("saves the chosen preset on the signed-in account and goes to the destination", async () => {
    const user = await newAccount("fox");
    await expect(actions.chooseSignUpPictureAction(pictureForm("fox", "/e/abc"))).rejects.toThrow(
      /^NEXT_REDIRECT:\/e\/abc$/,
    );
    expect(await avatarOf(user.id)).toBe("preset:fox");
  });

  it("keeps the generated picture when none is chosen", async () => {
    const user = await newAccount("gen");
    await expect(actions.chooseSignUpPictureAction(pictureForm(""))).rejects.toThrow(
      /^NEXT_REDIRECT:\/tabs$/,
    );
    expect(await avatarOf(user.id)).toBeNull();
  });

  it("refuses a preset outside the set and leaves the picture alone", async () => {
    const user = await newAccount("bad");
    await expect(
      actions.chooseSignUpPictureAction(pictureForm("not-a-preset", "/e/abc")),
    ).rejects.toThrow(/^NEXT_REDIRECT:\/auth\/welcome\?error=picture&next=%2Fe%2Fabc$/);
    expect(await avatarOf(user.id)).toBeNull();
  });

  it("does not send the person offsite", async () => {
    await newAccount("off");
    await expect(
      actions.chooseSignUpPictureAction(pictureForm("fox", "//evil.test/x")),
    ).rejects.toThrow(/^NEXT_REDIRECT:\/tabs$/);
  });
});
