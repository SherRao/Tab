import { createHash } from "node:crypto";
import type { TabSnapshot } from "./queries";

/**
 * An opaque fingerprint of a tab, which differs once anything its page shows
 * does. The auto-settle clock isn't shown, so it's left out.
 */
export function tabVersion(snapshot: TabSnapshot): string {
  const event = { ...snapshot.event, lastActivityAt: undefined, settleWarnedAt: undefined };
  return createHash("sha256")
    .update(JSON.stringify({ ...snapshot, event }))
    .digest("hex");
}
