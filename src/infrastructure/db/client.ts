import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;

declare global {
  var __vozDbPool: Pool | undefined;
  var __vozDbClient: AppDatabase | undefined;
}

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("O cliente de banco de dados só pode ser usado no servidor.");
  }
}

export function createDatabaseClient(connectionString: string): {
  pool: Pool;
  db: AppDatabase;
} {
  assertServerOnly();
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });
  const db = drizzle(pool, { schema });
  return { pool, db };
}

export function getDb(): AppDatabase {
  assertServerOnly();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL não configurada. Defina a conexão PostgreSQL/Supabase no ambiente server-side."
    );
  }
  if (!globalThis.__vozDbClient) {
    const created = createDatabaseClient(connectionString);
    globalThis.__vozDbPool = created.pool;
    globalThis.__vozDbClient = created.db;
  }
  return globalThis.__vozDbClient;
}

export async function closeDb(): Promise<void> {
  if (globalThis.__vozDbPool) {
    await globalThis.__vozDbPool.end();
    globalThis.__vozDbPool = undefined;
    globalThis.__vozDbClient = undefined;
  }
}
