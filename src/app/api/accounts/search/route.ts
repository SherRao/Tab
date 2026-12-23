import { getSessionUser } from "@/lib/auth";
import { searchAccounts, suggestAccounts } from "@/lib/participants";

/** Accounts matching `q`, or with an empty `q`, people the caller shares tabs with. */
export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const accounts = q.trim() ? await searchAccounts(user.id, q) : await suggestAccounts(user.id);
  return Response.json({ accounts });
}
