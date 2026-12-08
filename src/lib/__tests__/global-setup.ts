import postgres from "postgres";

/**
 * Vitest global setup for integration tests. When POSTGRES_URL (or
 * DATABASE_URL) is set, recreate a dedicated `<db>_test` database next to it,
 * point every test worker at it, and apply migrations once. Each run starts
 * empty, test files never race each other to migrate, and the dev database
 * named in the URL is never touched.
 */
export default async function setup() {
  const url = process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
  if (!url) return;

  const target = new URL(url);
  const baseName = decodeURIComponent(target.pathname.slice(1));
  const testName = baseName.endsWith("_test") ? baseName : `${baseName}_test`;
  if (!/^[A-Za-z0-9_]+$/.test(testName)) {
    throw new Error(`Refusing to recreate test database with unexpected name "${testName}"`);
  }

  // Connect to the maintenance database: a database can't be dropped while connected to it.
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const sql = postgres(admin.toString(), { max: 1, onnotice: () => {} });
  try {
    await sql.unsafe(`DROP DATABASE IF EXISTS "${testName}" WITH (FORCE)`);
    await sql.unsafe(`CREATE DATABASE "${testName}"`);
  } finally {
    await sql.end();
  }

  target.pathname = `/${testName}`;
  process.env.POSTGRES_URL = target.toString();
  delete process.env.DATABASE_URL;

  const { runMigrations } = await import("../../db");
  await runMigrations();
}
