/**
 * Azure's side of receipt scanning: send the photo to Document Intelligence's
 * `prebuilt-receipt` model, wait for the result, and have Azure delete its
 * copy. This is the only file that talks to Azure, so another reader can
 * replace it. Photos, results, and the key are never logged.
 *
 * REST reference: https://learn.microsoft.com/rest/api/aiservices/document-models
 */
import type { AzureFields } from "./receipt-draft";

const ANALYZE_PATH =
  "/documentintelligence/documentModels/prebuilt-receipt:analyze?api-version=2024-11-30";
/** For the submit and the polling together. */
const READ_TIMEOUT_MS = 30_000;
const DELETE_TIMEOUT_MS = 5_000;
/** Azure asks callers not to poll more often than this. */
const MIN_WAIT_MS = 2_000;

export class ReceiptReadError extends Error {
  constructor(
    readonly code: "scan_busy" | "scan_monthly_limit" | "scan_unavailable",
    /** Whether Azure took the photo first, which uses up one of its pages. */
    readonly accepted: boolean,
  ) {
    super(code);
    this.name = "ReceiptReadError";
  }
}

/** The parts of Azure's `AnalyzeOperation` that Tab reads. */
interface AnalyzeOperation {
  status: "notStarted" | "running" | "succeeded" | "failed" | "canceled" | "skipped";
  analyzeResult?: { documents?: { fields?: AzureFields }[] };
}

function credentials(): { endpoint: string; key: string } | null {
  const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT;
  const key = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;
  return endpoint && key ? { endpoint, key } : null;
}

/** Whether this deployment offers receipt scanning. */
export function receiptScanEnabled(): boolean {
  return credentials() != null;
}

/** A call to Azure carrying the key, to a URL already known to be Azure's. */
function callAzure(key: string, url: URL, init: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: { ...init.headers, "Ocp-Apim-Subscription-Key": key },
    cache: "no-store",
    // Following a redirect would send the key to wherever it points.
    redirect: "error",
  });
}

function waitMs(response: Response): number {
  const seconds = Number(response.headers.get("Retry-After"));
  return Math.max(Number.isFinite(seconds) ? seconds * 1000 : 0, MIN_WAIT_MS);
}

/**
 * Microsoft doesn't document the reply for a used-up monthly quota. Services on
 * the same gateway send a 403 saying "Out of call volume quota"; a passing rate
 * limit is a 429 that never says "quota".
 */
async function isQuotaError(response: Response): Promise<boolean> {
  if (response.status !== 403 && response.status !== 429) return false;
  return /quota/i.test(await response.clone().text());
}

/**
 * Read a receipt photo (a JPEG) and return the fields found on it, empty when
 * none were. Throws a `ReceiptReadError` for every failure.
 */
export async function readReceipt(photo: Blob): Promise<AzureFields> {
  const creds = credentials();
  if (!creds) throw new ReceiptReadError("scan_unavailable", false);
  const { endpoint, key } = creds;

  const deadline = Date.now() + READ_TIMEOUT_MS;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), READ_TIMEOUT_MS);
  let resultUrl: URL | null = null;
  let accepted = false;

  /** Wait as long as Azure asked, or return false at once if that passes the deadline. */
  async function waitFor(response: Response): Promise<boolean> {
    const ms = waitMs(response);
    if (Date.now() + ms >= deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, ms));
    return true;
  }

  function unavailable(reason: string): ReceiptReadError {
    console.error(`[receipt-scan] ${reason}`);
    return new ReceiptReadError("scan_unavailable", accepted);
  }

  function send(): Promise<Response> {
    return callAzure(key, new URL(ANALYZE_PATH, endpoint), {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: photo,
      signal: timeout.signal,
    });
  }

  try {
    let response = await send();
    // The free tier takes one photo a second, so a collision is worth one retry.
    if (response.status === 429 && !(await isQuotaError(response)) && (await waitFor(response))) {
      response = await send();
    }
    if (response.status !== 202) {
      if (await isQuotaError(response)) throw new ReceiptReadError("scan_monthly_limit", false);
      if (response.status === 429) throw new ReceiptReadError("scan_busy", false);
      throw unavailable(`submit answered ${response.status}`);
    }

    accepted = true;
    const location = new URL(response.headers.get("Operation-Location") ?? "");
    // The key goes to this URL, so it must be the configured resource.
    if (location.origin !== new URL(endpoint).origin) throw unavailable("unexpected result URL");
    resultUrl = location;

    while (await waitFor(response)) {
      response = await callAzure(key, resultUrl, { signal: timeout.signal });
      // Too many polls across everyone, or a brief outage: the result is still coming.
      if (response.status === 429 || response.status >= 500) continue;
      if (!response.ok) throw unavailable(`result answered ${response.status}`);
      const operation = (await response.json()) as AnalyzeOperation;
      if (operation.status === "succeeded") {
        return operation.analyzeResult?.documents?.[0]?.fields ?? {};
      }
      if (operation.status !== "notStarted" && operation.status !== "running") {
        throw unavailable(`reading ended as ${operation.status}`);
      }
    }
    throw unavailable("reading timed out");
  } catch (err) {
    if (err instanceof ReceiptReadError) throw err;
    // Only the name: a JSON or header error's message can quote the receipt or the key.
    throw unavailable(err instanceof Error ? err.name : "unknown error");
  } finally {
    clearTimeout(timer);
    if (resultUrl) await deleteResult(key, resultUrl);
  }
}

/** Never throws: if this fails, Azure deletes its copy within 24 hours anyway. */
async function deleteResult(key: string, resultUrl: URL): Promise<void> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), DELETE_TIMEOUT_MS);
  const send = () => callAzure(key, resultUrl, { method: "DELETE", signal: timeout.signal });
  try {
    let response = await send();
    // Someone else's scan can use up the free tier's calls for this second.
    const ms = waitMs(response);
    if (response.status === 429 && ms < DELETE_TIMEOUT_MS) {
      await new Promise((resolve) => setTimeout(resolve, ms));
      response = await send();
    }
    if (!response.ok) console.error(`[receipt-scan] delete answered ${response.status}`);
  } catch {
    console.error("[receipt-scan] delete failed");
  } finally {
    clearTimeout(timer);
  }
}
