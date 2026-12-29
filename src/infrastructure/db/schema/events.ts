import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { incidents } from "./incidents";

export const incidentEventTypeEnum = pgEnum("incident_event_type", [
  "INCIDENT_CREATED",
  "AFFECTED_JOINED",
  "PROTOCOL_ADDED",
  "EMAIL_ACTION_STARTED",
  "RESOLUTION_CONFIRMED",
  "INCIDENT_RESOLVED",
]);

export const incidentEvents = pgTable(
  "incident_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    incident_id: uuid("incident_id")
      .notNull()
      .references(() => incidents.id, { onDelete: "cascade" }),
    event_type: incidentEventTypeEnum("event_type").notNull(),
    occurred_at: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    idempotency_key: text("idempotency_key"),
    safe_metadata: jsonb("safe_metadata")
      .$type<Record<string, string | number | boolean | null>>()
      .notNull()
      .default({}),
  },
  (table) => [
    index("incident_events_incident_occurred_idx").on(table.incident_id, table.occurred_at),
    uniqueIndex("incident_events_idempotency_uidx")
      .on(table.incident_id, table.idempotency_key)
      .where(sql`${table.idempotency_key} IS NOT NULL`),
  ]
);

export type IncidentEventType = (typeof incidentEventTypeEnum.enumValues)[number];
export type IncidentEventRow = typeof incidentEvents.$inferSelect;
export type NewIncidentEventRow = typeof incidentEvents.$inferInsert;
