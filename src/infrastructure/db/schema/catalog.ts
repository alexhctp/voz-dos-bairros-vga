import {
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const contactChannelTypeEnum = pgEnum("contact_channel_type", [
  "email",
  "phone",
  "web",
  "other",
]);

export const neighborhoods = pgTable(
  "neighborhoods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    zone: text("zone"),
    active: boolean("active").notNull().default(true),
    source_url: text("source_url").notNull(),
    verified_at: timestamp("verified_at", { withTimezone: true }).notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("neighborhoods_name_normalized_uidx").on(sql`lower(trim(${table.name}))`),
    index("neighborhoods_active_idx").on(table.active),
  ]
);

export const serviceCategories = pgTable(
  "service_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    requires_protocol: boolean("requires_protocol").notNull().default(false),
    active: boolean("active").notNull().default(true),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("service_categories_slug_uidx").on(table.slug),
    index("service_categories_active_idx").on(table.active),
  ]
);

export const serviceContacts = pgTable(
  "service_contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    category_id: uuid("category_id")
      .notNull()
      .references(() => serviceCategories.id, { onDelete: "restrict" }),
    provider_name: text("provider_name").notNull(),
    department_name: text("department_name"),
    email: text("email"),
    channel_type: contactChannelTypeEnum("channel_type").notNull().default("other"),
    channel_value: text("channel_value"),
    protocol_rule_version: text("protocol_rule_version"),
    protocol_pattern: text("protocol_pattern"),
    source_url: text("source_url").notNull(),
    verified_at: timestamp("verified_at", { withTimezone: true }).notNull(),
    active: boolean("active").notNull().default(true),
  },
  (table) => [
    index("service_contacts_category_active_idx").on(table.category_id, table.active),
  ]
);

export type NeighborhoodRow = typeof neighborhoods.$inferSelect;
export type NewNeighborhoodRow = typeof neighborhoods.$inferInsert;
export type ServiceCategoryRow = typeof serviceCategories.$inferSelect;
export type NewServiceCategoryRow = typeof serviceCategories.$inferInsert;
export type ServiceContactRow = typeof serviceContacts.$inferSelect;
export type NewServiceContactRow = typeof serviceContacts.$inferInsert;
