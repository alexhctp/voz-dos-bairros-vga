import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { neighborhoods, serviceCategories, serviceContacts } from "./catalog";

export const incidentStatusEnum = pgEnum("incident_status", [
  "OPEN",
  "IN_COLLECTION",
  "RESOLVED",
]);

export const participationKindEnum = pgEnum("participation_kind", [
  "AFFECTED",
  "RESOLUTION",
]);

export const incidents = pgTable(
  "incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    neighborhood_id: uuid("neighborhood_id")
      .notNull()
      .references(() => neighborhoods.id, { onDelete: "restrict" }),
    category_id: uuid("category_id")
      .notNull()
      .references(() => serviceCategories.id, { onDelete: "restrict" }),
    street_name: text("street_name").notNull(),
    street_name_normalized: text("street_name_normalized").notNull(),
    description: text("description").notNull(),
    status: incidentStatusEnum("status").notNull().default("OPEN"),
    affected_count: integer("affected_count").notNull().default(1),
    email_pressure_count: integer("email_pressure_count").notNull().default(0),
    resolution_confirmations: integer("resolution_confirmations").notNull().default(0),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolved_at: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    index("incidents_dedup_lookup_idx").on(
      table.neighborhood_id,
      table.category_id,
      table.street_name_normalized,
      table.created_at,
      table.status
    ),
    index("incidents_status_created_idx").on(table.status, table.created_at),
    index("incidents_resolved_at_idx").on(table.resolved_at),
  ]
);

export const protocols = pgTable(
  "protocols",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    incident_id: uuid("incident_id")
      .notNull()
      .references(() => incidents.id, { onDelete: "cascade" }),
    service_contact_id: uuid("service_contact_id")
      .notNull()
      .references(() => serviceContacts.id, { onDelete: "restrict" }),
    protocol_number: text("protocol_number").notNull(),
    protocol_number_normalized: text("protocol_number_normalized").notNull(),
    validation_rule_version: text("validation_rule_version").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("protocols_incident_number_uidx").on(
      table.incident_id,
      table.protocol_number_normalized
    ),
    index("protocols_incident_id_idx").on(table.incident_id),
  ]
);

export const incidentParticipations = pgTable(
  "incident_participations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    incident_id: uuid("incident_id")
      .notNull()
      .references(() => incidents.id, { onDelete: "cascade" }),
    token_digest: text("token_digest").notNull(),
    digest_key_version: text("digest_key_version").notNull(),
    kind: participationKindEnum("kind").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expires_at: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("incident_participations_unique_token_uidx").on(
      table.incident_id,
      table.token_digest,
      table.kind
    ),
    index("incident_participations_expires_at_idx").on(table.expires_at),
  ]
);

export type IncidentStatus = (typeof incidentStatusEnum.enumValues)[number];
export type ParticipationKind = (typeof participationKindEnum.enumValues)[number];
export type IncidentRow = typeof incidents.$inferSelect;
export type NewIncidentRow = typeof incidents.$inferInsert;
export type ProtocolRow = typeof protocols.$inferSelect;
export type NewProtocolRow = typeof protocols.$inferInsert;
export type IncidentParticipationRow = typeof incidentParticipations.$inferSelect;
