import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Client components must import a single content section, never the locale
 * lookup or the server-only email/metadata modules (they would ship to the
 * browser). This scans every "use client" module's import specifiers.
 */
const SRC = path.resolve(__dirname, "../..");
const FORBIDDEN = [
  "content",
  "content/index",
  "content/en",
  "content/en/index",
  "content/en/email",
  "content/en/meta",
].map((p) => path.join(SRC, p));

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

const isClientModule = (source: string) =>
  /^\s*(?:\/\/[^\n]*\n\s*)*["']use client["']/.test(source);

function resolveSpecifier(from: string, spec: string): string | null {
  const target = spec.startsWith("@/")
    ? path.join(SRC, spec.slice(2))
    : spec.startsWith(".")
      ? path.resolve(path.dirname(from), spec)
      : null;
  return target?.replace(/\.(ts|tsx)$/, "") ?? null;
}

function importSpecifiers(source: string): string[] {
  const specs: string[] = [];
  for (const m of source.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) specs.push(m[1]);
  return specs;
}

describe("client components and server-only content", () => {
  const clientFiles = sourceFiles(SRC).filter((f) => isClientModule(fs.readFileSync(f, "utf8")));

  it("finds the client components", () => {
    expect(clientFiles.length).toBeGreaterThan(10);
  });

  it("never import the locale lookup, email, or metadata content", () => {
    const violations = clientFiles.flatMap((file) =>
      importSpecifiers(fs.readFileSync(file, "utf8"))
        .filter((spec) => {
          const resolved = resolveSpecifier(file, spec);
          return resolved != null && FORBIDDEN.includes(resolved);
        })
        .map((spec) => `${path.relative(SRC, file)} imports ${spec}`),
    );
    expect(violations).toEqual([]);
  });

  it("detects a violation", () => {
    const fake = path.join(SRC, "components/x.tsx");
    const specs = importSpecifiers('"use client";\nimport { meta } from "@/content/en/meta";');
    expect(specs.map((s) => resolveSpecifier(fake, s))).toEqual([
      path.join(SRC, "content/en/meta"),
    ]);
    expect(FORBIDDEN).toContain(resolveSpecifier(fake, "../content/en/email"));
    expect(FORBIDDEN).toContain(resolveSpecifier(fake, "@/content"));
  });
});
