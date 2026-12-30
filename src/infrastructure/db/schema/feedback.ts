import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const feedbackCategoryEnum = pgEnum("feedback_category", [
  "IMPROVEMENT",
  "NEW_NEIGHBORHOOD_OR_SERVICE",
  "BUG_REPORT",
  "OTHER",
]);

export const communityFeedback = pgTable(
  "community_feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    category: feedbackCategoryEnum("category").notNull(),
    message: text("message").notNull(),
    return_contact: text("return_contact"),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    contact_expires_at: timestamp("contact_expires_at", { withTimezone: true }),
    expires_at: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("community_feedback_created_at_idx").on(table.created_at.desc()),
    index("community_feedback_expires_at_idx").on(table.expires_at),
    index("community_feedback_contact_expires_at_idx").on(table.contact_expires_at),
  ]
);

export type FeedbackCategory = (typeof feedbackCategoryEnum.enumValues)[number];
export type CommunityFeedbackRow = typeof communityFeedback.$inferSelect;
export type NewCommunityFeedbackRow = typeof communityFeedback.$inferInsert;
