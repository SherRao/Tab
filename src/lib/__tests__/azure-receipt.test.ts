import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import cafe from "../__fixtures__/azure-receipts/cafe-cad.json";
import unreadable from "../__fixtures__/azure-receipts/unreadable.json";
import { readReceipt, receiptScanEnabled } from "../azure-receipt";

const ENDPOINT = "https://tab-test.cognitiveservices.azure.com";
const KEY = "azure-key";
const RESULT_URL = `${ENDPOINT}/documentintelligence/documentModels/prebuilt-receipt/analyzeResults/3b31320d?api-version=2024-11-30`;
const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" });

type Reply = Response | Error;
let replies: { POST: Reply[]; GET: Reply[]; DELETE: Reply[] };
const calls: { method: "POST" | "GET" | "DELETE"; url: string; init: RequestInit; at: number }[] =
  [];
const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

const accepted = (url = RESULT_URL, headers: Record<string, string> = {}) =>
  new Response(null, { status: 202, headers: { "Operation-Location": url, ...headers } });
const status = (code: number, message = "", headers: Record<string, string> = {}) =>
  Response.json({ error: { code: String(code), message } }, { status: code, headers });
const operation = (body: object) => Response.json(body);

/** Azure stand-in: answers each method from its queue, repeating the last reply. */
async function azure(input: URL | RequestInfo, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? "GET") as "POST" | "GET" | "DELETE";
  calls.push({ method, url: String(input), init, at: Date.now() });
  const queue = replies[method];
  const reply = queue.length > 1 ? queue.shift()! : queue[0];
  if (reply instanceof Error) throw reply;
  return reply.clone();
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", `${ENDPOINT}/`);
  vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", KEY);
  vi.stubGlobal("fetch", vi.fn(azure));
  calls.length = 0;
  errorLog.mockClear();
  replies = {
    POST: [accepted()],
    GET: [operation(cafe)],
    DELETE: [new Response(null, { status: 204 })],
  };
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  errorLog.mockRestore();
});

/** Read the photo, letting every wait pass. Resolves to the fields or the error. */
async function read() {
  const result = readReceipt(photo).catch((err: unknown) => err);
  await vi.runAllTimersAsync();
  return result;
}

const methods = () => calls.map((c) => c.method);
const deletes = () => calls.filter((c) => c.method === "DELETE").map((c) => c.url);

describe("receiptScanEnabled", () => {
  it("needs both the endpoint and the key", () => {
    expect(receiptScanEnabled()).toBe(true);
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", "");
    expect(receiptScanEnabled()).toBe(false);
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", KEY);
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", "");
    expect(receiptScanEnabled()).toBe(false);
  });
});

describe("readReceipt", () => {
  it("submits the photo, polls, and deletes the result", async () => {
    replies.GET = [
      operation({ status: "notStarted" }),
      operation({ status: "running" }),
      operation(cafe),
    ];

    expect(await read()).toEqual(cafe.analyzeResult.documents[0].fields);
    expect(methods()).toEqual(["POST", "GET", "GET", "GET", "DELETE"]);
    expect(calls[0].url).toBe(
      `${ENDPOINT}/documentintelligence/documentModels/prebuilt-receipt:analyze?api-version=2024-11-30`,
    );
    expect(calls[0].init.body).toBe(photo);
    for (const { init } of calls) {
      expect(new Headers(init.headers).get("Ocp-Apim-Subscription-Key")).toBe(KEY);
      expect(init.redirect).toBe("error");
    }
    expect(calls.slice(1, 4).map((c) => c.at)).toEqual([2000, 4000, 6000]);
    expect(deletes()).toEqual([RESULT_URL]);
  });

  it("waits longer between polls when Azure asks", async () => {
    replies.POST = [accepted(RESULT_URL, { "Retry-After": "5" })];
    await read();
    expect(calls[1].at).toBe(5000);
  });

  it("returns no fields when no receipt was found in the photo", async () => {
    replies.GET = [operation(unreadable)];
    expect(await read()).toEqual({});
  });

  it("keeps waiting through a rate limit or an outage while polling", async () => {
    replies.GET = [status(429), status(503), operation(cafe)];
    expect(await read()).toEqual(cafe.analyzeResult.documents[0].fields);
  });
});

describe("a submit Azure turns away", () => {
  it("is retried once after the wait it asks for", async () => {
    replies.POST = [status(429, "call rate limit", { "Retry-After": "4" }), accepted()];
    expect(await read()).toEqual(cafe.analyzeResult.documents[0].fields);
    expect(calls[1]).toMatchObject({ method: "POST", at: 4000 });
  });

  it("is busy after a second rate limit", async () => {
    replies.POST = [status(429, "call rate limit")];
    expect(await read()).toMatchObject({ code: "scan_busy", accepted: false });
    expect(methods()).toEqual(["POST", "POST"]);
  });

  it("is busy at once when the wait is longer than a scan may take", async () => {
    replies.POST = [status(429, "Please retry after 57 seconds.", { "Retry-After": "57" })];
    expect(await read()).toMatchObject({ code: "scan_busy", accepted: false });
    expect(methods()).toEqual(["POST"]);
    expect(Date.now()).toBe(0);
  });

  it.each([403, 429])("is over the monthly limit when a %i mentions a quota", async (code) => {
    replies.POST = [status(code, "Out of call volume quota for FormRecognizer F0 pricing tier.")];
    expect(await read()).toMatchObject({ code: "scan_monthly_limit", accepted: false });
    expect(methods()).toEqual(["POST"]);
  });

  it.each([
    ["a wrong key", status(401)],
    ["a blocked network", status(403, "Access denied due to Virtual Network rules.")],
    ["an outage", status(503)],
    ["no connection", new TypeError("fetch failed")],
  ])("is unavailable and not accepted after %s", async (_name, reply) => {
    replies.POST = [reply];
    expect(await read()).toMatchObject({ code: "scan_unavailable", accepted: false });
    expect(methods()).toEqual(["POST"]);
  });

  it("is unavailable when the endpoint isn't a URL", async () => {
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", "tab-test");
    expect(await read()).toMatchObject({ code: "scan_unavailable", accepted: false });
    expect(calls).toEqual([]);
  });
});

describe("a read that fails after Azure accepted the photo", () => {
  it.each([
    ["fails", operation({ status: "failed", error: { code: "InternalServerError" } })],
    ["is canceled", operation({ status: "canceled" })],
    ["is gone", status(404)],
    ["drops the connection", new TypeError("fetch failed")],
  ])("is unavailable and still deleted when it %s", async (_name, reply) => {
    replies.GET = [reply];
    expect(await read()).toMatchObject({ code: "scan_unavailable", accepted: true });
    expect(deletes()).toEqual([RESULT_URL]);
  });

  it("gives up by 30 seconds and still deletes", async () => {
    replies.GET = [operation({ status: "running" })];
    expect(await read()).toMatchObject({ code: "scan_unavailable", accepted: true });
    expect(deletes()).toEqual([RESULT_URL]);
    expect(calls.at(-1)!.at).toBeGreaterThan(26_000);
    expect(calls.at(-1)!.at).toBeLessThanOrEqual(30_000);
  });

  it("cuts off a poll that never answers", async () => {
    vi.stubGlobal("fetch", (url: URL, init: RequestInit) => {
      if (init.method) return azure(url, init);
      return new Promise((_resolve, reject) => {
        init.signal!.addEventListener("abort", () => reject(new DOMException("", "AbortError")));
      });
    });
    expect(await read()).toMatchObject({ code: "scan_unavailable", accepted: true });
    expect(calls.at(-1)).toMatchObject({ method: "DELETE", at: 30_000 });
  });

  it.each([
    "https://evil.test/documentintelligence/documentModels/prebuilt-receipt/analyzeResults/1",
    RESULT_URL.replace("https:", "http:"),
    "/documentintelligence/relative",
  ])("never sends the key to a result URL that isn't the endpoint's: %s", async (url) => {
    replies.POST = [accepted(url)];
    expect(await read()).toMatchObject({ code: "scan_unavailable", accepted: true });
    expect(methods()).toEqual(["POST"]);
  });
});

describe("a delete that Azure is too busy for", () => {
  it("is sent again after the wait", async () => {
    replies.DELETE = [status(429), new Response(null, { status: 204 })];
    expect(await read()).toEqual(cafe.analyzeResult.documents[0].fields);
    expect(deletes()).toEqual([RESULT_URL, RESULT_URL]);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("is left to Azure's own 24-hour deletion when the wait is long", async () => {
    replies.DELETE = [status(429, "", { "Retry-After": "50" })];
    expect(await read()).toEqual(cafe.analyzeResult.documents[0].fields);
    expect(deletes()).toEqual([RESULT_URL]);
    expect(errorLog).toHaveBeenCalledOnce();
  });
});

describe("logging", () => {
  it.each([status(404), new TypeError("fetch failed")])(
    "keeps the result when the delete fails",
    async (reply) => {
      replies.DELETE = [reply];
      expect(await read()).toEqual(cafe.analyzeResult.documents[0].fields);
      expect(errorLog).toHaveBeenCalledOnce();
    },
  );

  it("never includes the receipt or the key", async () => {
    replies.GET = [new Response("Maple Street Cafe 31.81")];
    await read();
    replies.POST = [new TypeError(`Headers.append: "${KEY}" is an invalid header value.`)];
    await read();
    const logged = errorLog.mock.calls.flat().join("\n");
    expect(logged).toContain("SyntaxError");
    expect(logged).not.toMatch(/Maple|azure-key/);
  });
});
