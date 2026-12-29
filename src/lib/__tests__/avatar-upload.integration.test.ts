import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

let sessionUserId: number | null = null;
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  requireSession: async () => {
    if (sessionUserId == null) throw new Error("NEXT_REDIRECT:/signin");
    return { id: sessionUserId };
  },
}));

/** Every picture in storage, by key. */
const stored = new Map<string, Buffer>();
const storage = vi.hoisted(() => ({ enabled: true, putFails: false }));
vi.mock("@/lib/avatar-storage", () => ({
  avatarStorageEnabled: () => storage.enabled,
  putAvatar: async (key: string, webp: Buffer) => {
    if (storage.putFails) throw new Error("store is down");
    stored.set(key, webp);
  },
  deleteAvatar: async (key: string) => void stored.delete(key),
  logFailure: () => {},
}));

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let account: typeof import("@/lib/account");
let accountActions: typeof import("@/lib/account-actions");
let eq: typeof import("drizzle-orm").eq;

const run = Math.random().toString(36).slice(2, 7);
let seq = 0;

async function seedUser(avatar: string | null = null) {
  const n = ++seq;
  const [user] = await dbModule.db
    .insert(schema.users)
    .values({
      email: `upload-${n}-${run}@test.dev`,
      username: `up${n}${run}`,
      displayName: `Up ${n}`,
      avatar,
    })
    .returning();
  sessionUserId = user.id;
  return user;
}

async function avatarOf(id: number) {
  const [row] = await dbModule.db.select().from(schema.users).where(eq(schema.users.id, id));
  return row?.avatar;
}

async function picture(background = "#1a3cdc") {
  const png = await sharp({ create: { width: 300, height: 300, channels: 3, background } })
    .png()
    .toBuffer();
  return new File([new Uint8Array(png)], "me.png", { type: "image/png" });
}

function upload(file: File | string) {
  const form = new FormData();
  form.set("picture", file);
  return accountActions.uploadAvatarAction(form);
}

/** A user who has uploaded a picture, and its key. */
async function seedUploader() {
  const user = await seedUser();
  expect(await upload(await picture())).toEqual({ ok: true });
  const avatar = (await avatarOf(user.id))!;
  const key = avatar.replace("upload:", "");
  expect(stored.has(key)).toBe(true);
  return { user, avatar, key };
}

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  account = await import("@/lib/account");
  accountActions = await import("@/lib/account-actions");
  ({ eq } = await import("drizzle-orm"));
});

afterEach(() => {
  storage.enabled = true;
  storage.putFails = false;
});

describe.skipIf(!hasDb)("uploadAvatarAction", () => {
  it("stores the processed picture and makes it the user's, with its hue in the key", async () => {
    const { avatar, key } = await seedUploader();
    expect(avatar).toMatch(/^upload:[0-9a-f]{32}-2\d\d$/);
    expect(await sharp(stored.get(key)).metadata()).toMatchObject({ format: "webp", width: 256 });
  });

  it("deletes the upload it replaces", async () => {
    const { user, key } = await seedUploader();
    await upload(await picture("#dc1414"));
    const next = (await avatarOf(user.id))!.replace("upload:", "");
    expect(next).not.toBe(key);
    expect(stored.has(next)).toBe(true);
    expect(stored.has(key)).toBe(false);
  });

  it("leaves one stored picture after two uploads at once", async () => {
    const user = await seedUser();
    const before = stored.size;
    const [blue, red] = [await picture(), await picture("#dc1414")];
    await Promise.all([upload(blue), upload(red)]);
    expect(stored.size).toBe(before + 1);
    expect(stored.has((await avatarOf(user.id))!.replace("upload:", ""))).toBe(true);
  });

  it("stores nothing for a signed-out visitor", async () => {
    sessionUserId = null;
    const before = stored.size;
    await expect(upload(await picture())).rejects.toThrow("NEXT_REDIRECT:/signin");
    expect(stored.size).toBe(before);
  });

  it("changes nothing when the file is refused or can't be stored", async () => {
    const { user, avatar, key } = await seedUploader();
    const before = stored.size;
    const refused = async (file: File | string, code: string) => {
      expect(await upload(file)).toMatchObject({ ok: false, code });
      expect(await avatarOf(user.id)).toBe(avatar);
      expect(stored.size).toBe(before);
      expect(stored.has(key)).toBe(true);
    };
    await refused(new File(["GIF89a"], "me.png", { type: "image/png" }), "picture_type");
    await refused("not a file", "picture_type");
    storage.putFails = true;
    await refused(await picture(), "picture_unavailable");
    storage.enabled = false;
    await refused(await picture(), "picture_unavailable");
  });

  it("deletes the new picture when there is no account to give it to", async () => {
    sessionUserId = 2_000_000_000;
    const before = stored.size;
    await expect(upload(await picture())).rejects.toThrow("No account");
    expect(stored.size).toBe(before);
  });
});

describe.skipIf(!hasDb)("updateProfile with an upload", () => {
  it.each([
    ["fox", "preset:fox"],
    ["", null],
  ])("choosing %j deletes the upload", async (choice, value) => {
    const { user, key } = await seedUploader();
    expect(await account.updateProfile(user.id, { ...user, avatar: choice })).toEqual({ ok: true });
    expect(await avatarOf(user.id)).toBe(value);
    expect(stored.has(key)).toBe(false);
  });

  it("keeps it while other fields change", async () => {
    const { user, avatar, key } = await seedUploader();
    const input = { ...user, displayName: "Renamed", avatar: "upload" };
    expect(await account.updateProfile(user.id, input)).toEqual({ ok: true });
    expect(await avatarOf(user.id)).toBe(avatar);
    expect(stored.has(key)).toBe(true);
  });

  it("refuses to keep an upload the user doesn't have, or to take someone's key", async () => {
    const { avatar } = await seedUploader();
    const other = await seedUser("preset:fox");
    for (const choice of ["upload", avatar, avatar.replace("upload:", "")]) {
      expect(await account.updateProfile(other.id, { ...other, avatar: choice })).toEqual({
        ok: false,
        error: "avatar_invalid",
      });
    }
    expect(await avatarOf(other.id)).toBe("preset:fox");
  });

  it("keeps it when the save is refused for a taken username", async () => {
    const holder = await seedUser();
    const { user, avatar, key } = await seedUploader();
    const input = { ...user, username: holder.username, avatar: "fox" };
    expect(await account.updateProfile(user.id, input)).toEqual({
      ok: false,
      error: "username_taken",
    });
    expect(await avatarOf(user.id)).toBe(avatar);
    expect(stored.has(key)).toBe(true);
  });
});

describe.skipIf(!hasDb)("deleteAccount with an upload", () => {
  it("deletes the upload with the account, but not when the deletion is refused", async () => {
    const { user, key } = await seedUploader();
    const [tab] = await dbModule.db
      .insert(schema.events)
      .values({ name: "Ski", shareToken: `upload-${run}`, ownerId: user.id })
      .returning();
    expect(await account.deleteAccount(user.id, user.username)).toMatchObject({ ok: false });
    expect(stored.has(key)).toBe(true);

    await dbModule.db.delete(schema.events).where(eq(schema.events.id, tab.id));
    expect(await account.deleteAccount(user.id, user.username)).toEqual({ ok: true });
    expect(stored.has(key)).toBe(false);
  });
});
