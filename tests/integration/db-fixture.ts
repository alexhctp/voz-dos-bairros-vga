import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { createDatabaseClient } from "@/infrastructure/db/client";
import {
  createInMemoryStore,
  type InMemoryStoreInstance,
} from "@/infrastructure/db/memory-store";
import { createPostgresStore } from "@/infrastructure/db/postgres-store";
import {
  setPersistenceStoreForTest,
  type PersistenceStore,
} from "@/infrastructure/db/store";
import { setTurnstileVerifierForTest } from "@/infrastructure/anti-abuse/turnstile";
import { runSeed } from "../../drizzle/seed";

export interface TestDbFixture {
  mode: "postgres" | "memory";
  store: PersistenceStore;
  memoryStore?: InMemoryStoreInstance;
  cleanup: () => Promise<void>;
}

/**
 * Sets up a clean test persistence fixture.
 * When TEST_DATABASE_URL is configured, runs migrations, seeds the verified catalog,
 * and cleans mutable tables against real PostgreSQL.
 * Otherwise, activates the transactional in-memory store with identical lock/constraint semantics.
 */
export async function setupTestDbFixture(): Promise<TestDbFixture> {
  setTurnstileVerifierForTest(async (token) => ({
    success: token === "valid-turnstile-token" || token.startsWith("valid-"),
    errorCodes: token === "valid-turnstile-token" || token.startsWith("valid-") ? [] : ["invalid-input-response"],
  }));

  const pgUrl = process.env.TEST_DATABASE_URL;
  if (pgUrl) {
    const { pool, db } = createDatabaseClient(pgUrl);
    await migrate(db, { migrationsFolder: "drizzle/migrations" });
    await db.execute(
      sql`TRUNCATE TABLE anti_abuse_events, incident_events, incident_participations, protocols, incidents RESTART IDENTITY CASCADE`
    );
    await runSeed(pgUrl);
    const store = createPostgresStore(db);
    setPersistenceStoreForTest(store);

    return {
      mode: "postgres",
      store,
      cleanup: async () => {
        setPersistenceStoreForTest(null);
        setTurnstileVerifierForTest(null);
        await db.execute(
          sql`TRUNCATE TABLE anti_abuse_events, incident_events, incident_participations, protocols, incidents RESTART IDENTITY CASCADE`
        );
        await pool.end();
      },
    };
  }

  const memoryStore = createInMemoryStore({ seedCatalog: true });
  setPersistenceStoreForTest(memoryStore);

  return {
    mode: "memory",
    store: memoryStore,
    memoryStore,
    cleanup: async () => {
      setPersistenceStoreForTest(null);
      setTurnstileVerifierForTest(null);
    },
  };
}
