import { createHash } from "node:crypto";
import type { TabSnapshot } from "./queries";

/** An opaque fingerprint of a tab, which differs once anything its page shows does. */
export function tabVersion(snapshot: TabSnapshot): string {
  return createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
}
