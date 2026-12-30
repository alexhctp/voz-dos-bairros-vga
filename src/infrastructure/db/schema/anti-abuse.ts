import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { incidents } from "./incidents";

export const antiAbuseScopeEnum = pgEnum("anti_abuse_scope", [
  "INCIDENT_CREATE",
  "PROTOCOL_CREATE",
  "AFFECTED",
  "EMAIL_PRESSURE",
  "RESOLVE_VOTE",
  "FEEDBACK_CREATE",
]);

export const antiAbuseEvents = pgTable(
  "anti_abuse_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actor_hash: text("actor_hash").notNull(),
    scope_key: antiAbuseScopeEnum("scope_key").notNull(),
    incident_id: uuid("incident_id").references(() => incidents.id, {
      onDelete: "cascade",
    }),
    occurred_at: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    expires_at: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("anti_abuse_actor_scope_expires_idx").on(
      table.actor_hash,
      table.scope_key,
      table.expires_at
    ),
    index("anti_abuse_actor_incident_scope_idx").on(
      table.actor_hash,
      table.incident_id,
      table.scope_key,
      table.expires_at
    ),
    index("anti_abuse_expires_at_idx").on(table.expires_at),
  ]
);

export type AntiAbuseScope = (typeof antiAbuseScopeEnum.enumValues)[number];
export type AntiAbuseEventRow = typeof antiAbuseEvents.$inferSelect;
export type NewAntiAbuseEventRow = typeof antiAbuseEvents.$inferInsert;
