import type { Metadata } from "next";
import { fill } from "@/content/format";
import { getEventNameByToken } from "./queries";

/**
 * Metadata for a page under `/e/[token]`: `template` filled with the tab's
 * name (`{eventName}`), or `missing` when the token matches no tab. Callers
 * pass copy from `content/en/meta`.
 */
export async function eventPageMetadata(
  params: Promise<{ token: string }>,
  template: string,
  missing: string,
): Promise<Metadata> {
  const { token } = await params;
  const eventName = await getEventNameByToken(token);
  return { title: eventName ? fill(template, { eventName }) : missing };
}
