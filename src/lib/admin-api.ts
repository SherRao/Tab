import {
  parseSecrets,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  verify,
  type Rejection,
} from "@sherrao/admin-contract";
import { admin } from "@/content/en/admin";

/**
 * Shared by every route under /api/admin/v1: the read-only API the SherRao
 * Admin panel calls. The contract is the package @sherrao/admin-contract,
 * owned by SherRao/admin. Only the panel's server calls it, never a browser,
 * so it sends no CORS headers and reads no session.
 */

const NO_STORE = { "Cache-Control": "no-store" };

/** A JSON answer that no cache keeps: every answer reflects the database at request time. */
export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: NO_STORE });

/** An answer with no body: the route doesn't exist, or the signature failed. */
const bare = (status: number) => new Response(null, { status, headers: NO_STORE });

/**
 * A refusal in the contract's shape. The panel reads every answer but a 401
 * as JSON, so a bare 400 or 404 would mark the whole project unavailable.
 */
export const refuse = (status: number, message: string) =>
  json({ ok: false, message, fieldErrors: [] } satisfies Rejection, status);

/** What a signed request gives its handler: the request and its route params. */
export type Signed<P> = { request: Request; params: P };

type Context<P> = { params: Promise<P> };

/**
 * Wraps a route handler so it runs only for a request signed with one of
 * ADMIN_API_SECRETS. With no secret configured the route doesn't exist (an
 * empty 404), a preview refuses (403), and a request that fails the check
 * gets a bare 401 that doesn't say why.
 */
export const signed =
  <P = Record<string, never>>(handler: (req: Signed<P>) => Promise<Response>) =>
  async (request: Request, context: Context<P>): Promise<Response> => {
    const secrets = parseSecrets(process.env.ADMIN_API_SECRETS);
    if (!secrets.length) return bare(404);
    if (process.env.VERCEL_ENV === "preview") return refuse(403, admin.refusals.preview);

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
