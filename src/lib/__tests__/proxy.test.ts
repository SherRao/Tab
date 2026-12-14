import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, proxy } from "@/proxy";

const request = (method: string, cookie?: string) =>
  new NextRequest("https://tab.test/tabs", { method, headers: cookie ? { cookie } : {} });

describe("session cookie renewal", () => {
  it("restarts the cookie's 30 days on a page load, keeping its value", () => {
    const cookie = proxy(request("GET", "tab_session=abc")).cookies.get("tab_session");
    expect(cookie).toMatchObject({
      value: "abc",
      maxAge: 30 * 24 * 60 * 60,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("sets nothing for a signed-out visitor", () => {
    expect(proxy(request("GET")).cookies.getAll()).toEqual([]);
  });

  it("leaves the cookie to the action on a POST, so signing out sticks", () => {
    expect(proxy(request("POST", "tab_session=abc")).cookies.getAll()).toEqual([]);
  });

  it.each([
    ["/", true],
    ["/tabs", true],
    ["/e/V1StGXR8_Z5jdHi6", true],
    ["/e/V1StGXR8_Z5jdHi6/expenses/new", true],
    ["/auth/verify", false],
    ["/auth/oauth/google/callback", false],
    ["/api/accounts/search", false],
    ["/_next/static/chunks/main.js", false],
    ["/avatars/otter.webp", false],
  ])("runs on %s: %s", (url, runs) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url })).toBe(runs);
  });
});
