import { describe, expect, it } from "vitest";
import { AVATAR_PRESETS } from "@/lib/avatar-presets";
import { CURRENCIES } from "@/lib/currency";
import { account } from "@/content/en/account";
import { auth } from "@/content/en/auth";
import { common } from "@/content/en/common";
import { create } from "@/content/en/create";
import { dashboard } from "@/content/en/dashboard";
import { event } from "@/content/en/event";
import { expense } from "@/content/en/expense";
import { landing } from "@/content/en/landing";
import { meta } from "@/content/en/meta";
import { notifications } from "@/content/en/notifications";
import { payment } from "@/content/en/payment";
import { people } from "@/content/en/people";
import { privacy } from "@/content/en/privacy";
import { tabs } from "@/content/en/tabs";

type Entry = { path: string; value: unknown };

/** Every leaf in the locale tree, with a dotted path for failure messages. */
function leaves(node: unknown, path = ""): Entry[] {
  if (node !== null && typeof node === "object") {
    return Object.entries(node).flatMap(([key, value]) =>
      leaves(value, path ? `${path}.${key}` : key),
    );
  }
  return [{ path, value: node }];
}

/** Every object in the tree that looks like a plural record. */
function pluralRecords(node: unknown, path = ""): Array<{ path: string; record: object }> {
  if (node === null || typeof node !== "object") return [];
  const keys = Object.keys(node);
  const isPlural = keys.length > 0 && keys.every((k) => k === "one" || k === "other");
  const own = isPlural ? [{ path, record: node }] : [];
  return own.concat(
    Object.entries(node).flatMap(([key, value]) =>
      pluralRecords(value, path ? `${path}.${key}` : key),
    ),
  );
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Every string section of the locale (email copy is built by functions, tested separately). */
const content = {
  common,
  meta,
  landing,
  auth,
  create,
  tabs,
  dashboard,
  event,
  expense,
  payment,
  people,
  account,
  notifications,
  privacy,
};
const strings = leaves(content).filter(
  (e): e is { path: string; value: string } => typeof e.value === "string",
);

describe("en content", () => {
  it("has display strings to check", () => {
    expect(strings.length).toBeGreaterThan(100);
  });

  it("has no empty display strings", () => {
    const empty = strings.filter((e) => e.value.trim() === "").map((e) => e.path);
    expect(empty).toEqual([]);
  });

  it("only uses well-formed {name} placeholders", () => {
    const malformed = strings
      .filter((e) => {
        const stripped = e.value.replace(/\{\w+\}/g, "");
        return stripped.includes("{") || stripped.includes("}");
      })
      .map((e) => e.path);
    expect(malformed).toEqual([]);
  });

  it("gives every plural record both forms with the same placeholders", () => {
    const records = pluralRecords(content);
    expect(records.length).toBeGreaterThanOrEqual(9);
    for (const { path, record } of records) {
      const forms = record as Record<string, unknown>;
      expect(typeof forms.one, `${path}.one`).toBe("string");
      expect(typeof forms.other, `${path}.other`).toBe("string");
      expect(placeholders(forms.one as string), path).toEqual(placeholders(forms.other as string));
    }
  });

  it("labels every preset picture, and nothing else", () => {
    const labels = account.picture.presets as Record<string, string>;
    expect(Object.keys(labels).sort()).toEqual([...AVATAR_PRESETS].sort());
  });

  it("names every currency, and nothing else", () => {
    expect(Object.keys(common.currency.names).sort()).toEqual([...CURRENCIES].sort());
  });

  it("keeps the comparison table rectangular", () => {
    const { columns, rows } = content.landing.comparison;
    for (const row of rows) expect(row.marks, row.label).toHaveLength(columns.length);
  });
});
