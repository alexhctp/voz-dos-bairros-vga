import { closeDb } from "../src/infrastructure/db/client";
import { createPostgresStore } from "../src/infrastructure/db/postgres-store";
import { purgeExpiredData } from "../src/infrastructure/db/retention/purge-expired-data";

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL não configurada. Defina a conexão PostgreSQL antes de executar a retenção.");
    process.exit(1);
  }

  const store = createPostgresStore();
  try {
    const result = await purgeExpiredData({ store });
    console.log(
      JSON.stringify({
        status: "ok",
        executedAt: new Date().toISOString(),
        ...result,
      })
    );
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error("Falha ao executar rotina de retenção:", error);
  process.exit(1);
});
