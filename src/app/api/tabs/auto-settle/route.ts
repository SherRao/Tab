import { runAutoSettle } from "@/lib/auto-settle";
import { refuseMachineCall } from "@/lib/machine-call";

/** Seconds. A run cut short is finished by the next day's. */
export const maxDuration = 60;

/**
 * The daily Vercel cron (`crons` in `vercel.json`), which sends `CRON_SECRET`
 * as a bearer token. It takes no input and answers only counts, which it also
 * logs, since nobody reads a cron's response.
 */
export async function GET(request: Request): Promise<Response> {
  const refused = refuseMachineCall(request, process.env.CRON_SECRET);
  if (refused) return refused;
  const counts = await runAutoSettle();
  console.log("[auto-settle]", JSON.stringify(counts));
  return Response.json(counts);
}
