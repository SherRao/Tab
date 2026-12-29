import postgres from "postgres";

export const hasDb = !!(process.env.POSTGRES_URL || process.env.DATABASE_URL);

/**
 * Gives a test file its own migrated database (`<test db>_<suffix>`), for writes
 * that reach every row and so can't be scoped to the file's own. Call it before
 * anything loads `@/db`; it returns what drops the database again.
 */
export async function useOwnDatabase(suffix: string): Promise<() => Promise<void>> {
  const url = new URL(process.env.POSTGRES_URL!);
  const name = `${decodeURIComponent(url.pathname.slice(1))}_${suffix}`;
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Unexpected database name ${name}`);
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const run = async (...statements: string[]) => {
    const sql = postgres(admin.toString(), { max: 1, onnotice: () => {} });
    try {
      for (const statement of statements) await sql.unsafe(statement);
    } finally {
      await sql.end();
    }
  };
  const drop = `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`;
  await run(drop, `CREATE DATABASE "${name}"`);
  url.pathname = `/${name}`;
  process.env.POSTGRES_URL = url.toString();
  await (await import("@/db")).runMigrations();
  return () => run(drop);
}
