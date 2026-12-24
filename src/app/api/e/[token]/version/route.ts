import { getTabSnapshot } from "@/lib/queries";
import { tabVersion } from "@/lib/tab-version";

const headers = { "Cache-Control": "no-store" };

/** The tab's version, for an open event page to notice changes. Needs only the share token. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const snapshot = await getTabSnapshot((await params).token);
  if (!snapshot) return Response.json({ error: "not_found" }, { status: 404, headers });
  return Response.json({ version: tabVersion(snapshot) }, { headers });
}
