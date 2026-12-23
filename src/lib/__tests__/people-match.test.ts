import { describe, expect, it } from "vitest";
import { matchTier, MATCH_TIER, parsePeopleQuery, rankMatches } from "@/lib/people-match";

function tier(raw: string, displayName: string, username = "zzz") {
  const query = parsePeopleQuery(raw);
  if (query?.kind !== "name") throw new Error(`"${raw}" is not a name query`);
  return matchTier({ username, displayName }, query);
}

describe("parsePeopleQuery", () => {
  it("trims, collapses spaces, and lowercases", () => {
    expect(parsePeopleQuery("  Priya   SHAH ")).toEqual({
      kind: "name",
      text: "priya shah",
      usernameOnly: false,
    });
  });

  it("reads a leading @ as a username-only search", () => {
    expect(parsePeopleQuery("@Sam")).toEqual({ kind: "name", text: "sam", usernameOnly: true });
  });

  it("needs two characters, not counting a leading @", () => {
    for (const raw of ["", " ", "s", "@", "@s", "@ s", "é", "e\u0301", "😀"]) {
      expect(parsePeopleQuery(raw), raw).toBeNull();
    }
    expect(parsePeopleQuery("__")).toMatchObject({ kind: "name", text: "__" });
  });

  it("finds nothing past 254 characters", () => {
    expect(parsePeopleQuery("a".repeat(254))).not.toBeNull();
    expect(parsePeopleQuery("a".repeat(255))).toBeNull();
  });

  it("searches by email only when the address is whole", () => {
    expect(parsePeopleQuery("Sam@Test.dev")).toEqual({ kind: "email", text: "sam@test.dev" });
    expect(parsePeopleQuery("@sam@test.dev")).toEqual({ kind: "email", text: "sam@test.dev" });
    for (const raw of ["sam@", "sam@test", "@@sam", "sam lee@test.dev"]) {
      expect(parsePeopleQuery(raw), raw).toBeNull();
    }
  });
});

describe("matchTier", () => {
  it("ranks exact, prefix, substring, then fuzzy", () => {
    expect(tier("sam lee", "Sam Lee")).toBe(MATCH_TIER.exact);
    expect(tier("sam", "Someone", "sam")).toBe(MATCH_TIER.exact);
    expect(tier("sam", "Sam Lee")).toBe(MATCH_TIER.prefix);
    expect(tier("sam", "Someone", "big_sam")).toBe(MATCH_TIER.prefix);
    expect(tier("ann lee", "Mary Ann Leeds")).toBe(MATCH_TIER.prefix);
    expect(tier("iya", "Priya Shah")).toBe(MATCH_TIER.substring);
    expect(tier("jonh", "John")).toBe(MATCH_TIER.fuzzy);
    expect(tier("mark", "Priya Shah")).toBeNull();
  });

  it("prefers a later word start over an earlier substring", () => {
    expect(tier("an", "Dan Anders")).toBe(MATCH_TIER.prefix);
  });

  it("takes the better of the username and display name", () => {
    expect(tier("iya", "Priya", "iyabo")).toBe(MATCH_TIER.prefix);
    expect(tier("iya", "Iyabo", "priya")).toBe(MATCH_TIER.prefix);
  });

  it("splits words on spaces, hyphens, underscores, and dots", () => {
    for (const name of ["x lee", "x-lee", "x_lee", "x.lee"]) {
      expect(tier("le", name), name).toBe(MATCH_TIER.prefix);
    }
  });

  it("ignores the display name after @", () => {
    expect(tier("@sam", "Sam")).toBeNull();
    expect(tier("@sam", "Someone", "xsam")).toBe(MATCH_TIER.substring);
  });

  it("ignores accents on either side", () => {
    expect(tier("jose", "José")).toBe(MATCH_TIER.exact);
    expect(tier("josé", "Jose")).toBe(MATCH_TIER.exact);
    expect(tier("jose", "Jose\u0301")).toBe(MATCH_TIER.exact);
  });

  it("matches separators literally and never fuzzily", () => {
    for (const raw of ["__", "..", "--"]) expect(tier(raw, "Sam Lee"), raw).toBeNull();
    expect(tier("__", "Someone", "a__b")).toBe(MATCH_TIER.substring);
    expect(tier("\u0301\u0301", "Sam Lee")).toBeNull();
  });

  it("allows no error up to 3 characters, one from 4, and two from 8", () => {
    expect(tier("sma", "Sam")).toBeNull();
    expect(tier("smay", "Samy")).toBe(MATCH_TIER.fuzzy);
    expect(tier("smya", "Samyo")).toBeNull();
    // Seven characters: one error passes, two don't.
    expect(tier("charlxe", "Charlie")).toBe(MATCH_TIER.fuzzy);
    expect(tier("chxrlxe", "Charlie")).toBeNull();
    // Eight: two pass, three don't.
    expect(tier("jxnathxn", "Jonathan")).toBe(MATCH_TIER.fuzzy);
    expect(tier("jxnxthxn", "Jonathan")).toBeNull();
  });

  it("counts a missing, extra, wrong, or swapped letter as one error each", () => {
    for (const raw of ["chrlie", "chaarli", "chorlie", "hcarlie"]) {
      expect(tier(raw, "Charlie"), raw).toBe(MATCH_TIER.fuzzy);
    }
  });

  it("compares a typo with the start of a longer word", () => {
    expect(tier("jonh", "Johnathan")).toBe(MATCH_TIER.fuzzy);
    expect(tier("jonh", "Littlejohn")).toBeNull();
  });

  it("needs every word of a longer query to match, each within its own budget", () => {
    expect(tier("shah priya", "Priya Shah")).toBe(MATCH_TIER.fuzzy);
    expect(tier("pryia shha", "Priya Shah")).toBe(MATCH_TIER.fuzzy);
    expect(tier("priya jones", "Priya Shah")).toBeNull();
    expect(tier("pryia sha", "Priya Shah")).toBe(MATCH_TIER.fuzzy);
    expect(tier("pryia sah", "Priya Shah")).toBeNull();
  });
});

describe("rankMatches", () => {
  let nextId = 1;
  const person = (username: string, displayName = "Someone") => ({
    id: nextId++,
    username,
    displayName,
  });
  const shares = (
    account: ReturnType<typeof person>,
    sharedTabs = 1,
    newestSharedTab = new Date("2026-01-01"),
  ) => ({ ...account, sharedTabs, newestSharedTab });
  const order = (
    raw: string,
    ...lists: [ReturnType<typeof shares>[], ReturnType<typeof person>[]]
  ) => rankMatches(parsePeopleQuery(raw)!, ...lists).map((a) => a.username);

  it("puts an exact username first, then shared tabs, then everyone else", () => {
    const stranger = person("sam");
    const other = person("asam");
    const friend = shares(person("zsam"));
    expect(order("sam", [friend], [stranger, other, friend])).toEqual(["sam", "zsam", "asam"]);
  });

  it("puts a stranger's exact username above a shared exact display name", () => {
    const friend = shares(person("zed", "Sam"));
    expect(order("sam", [friend], [person("sam"), friend])).toEqual(["sam", "zed"]);
  });

  it("orders shared accounts by tier, tab count, newest tab, then username", () => {
    const later = new Date("2026-06-01");
    const shared = [
      shares(person("b_sam")),
      shares(person("a_sam")),
      shares(person("c_sam"), 1, later),
      shares(person("d_sam"), 2),
      shares(person("xsam"), 9, later),
      shares(person("e", "Sam")),
      shares(person("nomatch"), 9),
    ];
    expect(order("sam", shared, [])).toEqual(["e", "d_sam", "c_sam", "a_sam", "b_sam", "xsam"]);
  });

  it("returns only the database's match for an email, once", () => {
    const friend = shares(person("friend"));
    const bystander = shares(person("bystander", "friend test.dev"));
    expect(order("friend@test.dev", [friend, bystander], [friend])).toEqual(["friend"]);
  });
});
