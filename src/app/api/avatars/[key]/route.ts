import { avatarStorageEnabled, getAvatar } from "@/lib/avatar-storage";
import { isUploadKey } from "@/lib/avatars";

/**
 * An uploaded profile picture, for anyone with its address: tabs show pictures
 * to signed-out viewers, and the key can't be guessed. Each upload has a new
 * key, so an answer never goes stale. Storage's own address is never revealed.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
): Promise<Response> {
  const { key } = await params;
  const picture = avatarStorageEnabled() && isUploadKey(key) ? await getAvatar(key) : null;
  if (!picture)
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(picture, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
