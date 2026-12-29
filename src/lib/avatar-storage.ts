/**
 * Where uploaded profile pictures are kept: a private Vercel Blob store. This is
 * the only file that talks to it, so another store can replace it. Its addresses
 * and the pictures' keys are never logged: a key is all it takes to see a picture.
 */
import { del, get, put } from "@vercel/blob";

/** The SDK retries for minutes on its own, and someone is waiting on these calls. */
const PUT_TIMEOUT_MS = 15_000;
const GET_TIMEOUT_MS = 10_000;
const DELETE_TIMEOUT_MS = 5_000;

const pathFor = (key: string) => `avatars/${key}.webp`;

/**
 * Whether this deployment keeps uploaded pictures. Vercel sets `BLOB_STORE_ID`
 * when a store is connected; elsewhere, set the token.
 */
export function avatarStorageEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/** Store a processed picture. Throws when storage refuses it or can't be reached. */
export async function putAvatar(key: string, webp: Buffer): Promise<void> {
  await put(pathFor(key), webp, {
    access: "private",
    contentType: "image/webp",
    abortSignal: AbortSignal.timeout(PUT_TIMEOUT_MS),
  });
}

/** A stored picture's bytes, or null when there is none or it can't be read. */
export async function getAvatar(key: string): Promise<ReadableStream<Uint8Array> | null> {
  try {
    const found = await get(pathFor(key), {
      access: "private",
      // The store's own cache can go on answering after a deletion.
      useCache: false,
      abortSignal: AbortSignal.timeout(GET_TIMEOUT_MS),
    });
    return found?.stream ?? null;
  } catch (err) {
    logFailure("read", err);
    return null;
  }
}

/** Delete a stored picture. Never throws: a leftover is unreachable from any page. */
export async function deleteAvatar(key: string): Promise<void> {
  try {
    await del(pathFor(key), { abortSignal: AbortSignal.timeout(DELETE_TIMEOUT_MS) });
  } catch (err) {
    logFailure("delete", err);
  }
}

/** Only the error's name: its message can hold the picture's address. */
export function logFailure(what: string, err: unknown): void {
  console.error(`[avatar] ${what} failed: ${err instanceof Error ? err.name : "unknown error"}`);
}
