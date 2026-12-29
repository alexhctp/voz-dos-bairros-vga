import { sql } from "drizzle-orm";
import { createDatabaseClient } from "../src/infrastructure/db/client";
import {
  neighborhoods,
  serviceCategories,
  serviceContacts,
} from "../src/infrastructure/db/schema/catalog";
import {
  SEED_CATEGORIES,
  SEED_NEIGHBORHOODS,
  SEED_SERVICE_CONTACTS,
} from "./seed-data";

export async function runSeed(connectionString: string): Promise<void> {
  const { pool, db } = createDatabaseClient(connectionString);
  try {
    await db.transaction(async (tx) => {
      for (const item of SEED_NEIGHBORHOODS) {
        await tx
          .insert(neighborhoods)
          .values({
            id: item.id,
            name: item.name,
            zone: item.zone,
            active: item.active,
            source_url: item.source_url,
            verified_at: item.verified_at,
          })
          .onConflictDoUpdate({
            target: neighborhoods.id,
            set: {
              name: item.name,
              zone: item.zone,
              active: item.active,
              source_url: item.source_url,
              verified_at: item.verified_at,
              updated_at: sql`now()`,
            },
          });
      }

      for (const item of SEED_CATEGORIES) {
        await tx
          .insert(serviceCategories)
          .values({
            id: item.id,
            slug: item.slug,
            name: item.name,
            requires_protocol: item.requires_protocol,
            active: item.active,
          })
          .onConflictDoUpdate({
            target: serviceCategories.slug,
            set: {
              name: item.name,
              requires_protocol: item.requires_protocol,
              active: item.active,
              updated_at: sql`now()`,
            },
          });
      }

      for (const item of SEED_SERVICE_CONTACTS) {
        await tx
          .insert(serviceContacts)
          .values({
            id: item.id,
            category_id: item.category_id,
            provider_name: item.provider_name,
            department_name: item.department_name,
            email: item.email,
            channel_type: item.channel_type,
            channel_value: item.channel_value,
            protocol_rule_version: item.protocol_rule_version,
            protocol_pattern: item.protocol_pattern,
            source_url: item.source_url,
            verified_at: item.verified_at,
            active: item.active,
          })
          .onConflictDoUpdate({
            target: serviceContacts.id,
            set: {
              category_id: item.category_id,
              provider_name: item.provider_name,
              department_name: item.department_name,
              email: item.email,
              channel_type: item.channel_type,
              channel_value: item.channel_value,
              protocol_rule_version: item.protocol_rule_version,
              protocol_pattern: item.protocol_pattern,
              source_url: item.source_url,
              verified_at: item.verified_at,
              active: item.active,
            },
          });
      }
    });
  } finally {
    await pool.end();
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, "/").endsWith("drizzle/seed.ts");

if (isDirectExecution) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL não definida. Configure o banco antes de executar o seed.");
    process.exit(1);
  }
  runSeed(url)
    .then(() => {
      console.log("Seed idempotente concluído com sucesso.");
    })
    .catch((err) => {
      console.error("Falha ao executar seed:", err);
      process.exit(1);
    });
}
