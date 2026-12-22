import { parseSecrets, SIGNATURE_HEADER, TIMESTAMP_HEADER, verify } from "./admin-contract";

/**
 * Shared by every route under /api/admin/v1: the read-only API the SherRao
 * Admin panel calls (see src/lib/admin-contract.ts, a copy owned by
 * SherRao/admin). Only the panel's server calls it, never a browser, so it
 * sends no CORS headers and reads no session.
 */

const NO_STORE = { "Cache-Control": "no-store" };

/** A JSON answer that no cache keeps: every answer reflects the database at request time. */
export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: NO_STORE });

/** An answer with no body, so a refusal never says why. */
const bare = (status: number) => new Response(null, { status, headers: NO_STORE });

export const notFound = () => bare(404);
export const badRequest = () => bare(400);

/** What a signed request gives its handler: the request and its route params. */
export type Signed<P> = { request: Request; params: P };

type Context<P> = { params: Promise<P> };

/**
 * Wraps a route handler so it runs only for a request signed with one of
 * ADMIN_API_SECRETS. With no secret configured the route doesn't exist (404),
 * a preview refuses (403), and a request that fails the check gets a bare 401.
 */
export const signed =
  <P = Record<string, never>>(handler: (req: Signed<P>) => Promise<Response>) =>
  async (request: Request, context: Context<P>): Promise<Response> => {
    const secrets = parseSecrets(process.env.ADMIN_API_SECRETS);
    if (!secrets.length) return notFound();
    if (process.env.VERCEL_ENV === "preview") return bare(403);

    const body = new Uint8Array(await request.arrayBuffer());
    const ok = verify({
      secrets,
      method: request.method,
      url: request.url,
      body,
      timestamp: request.headers.get(TIMESTAMP_HEADER),
      signature: request.headers.get(SIGNATURE_HEADER),
    });
    if (!ok) return bare(401);
    return handler({ request, params: await context.params });
  };
