CREATE TYPE "public"."feedback_category" AS ENUM('IMPROVEMENT', 'NEW_NEIGHBORHOOD_OR_SERVICE', 'BUG_REPORT', 'OTHER');--> statement-breakpoint
ALTER TYPE "public"."anti_abuse_scope" ADD VALUE 'FEEDBACK_CREATE';--> statement-breakpoint
CREATE TABLE "community_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" "feedback_category" NOT NULL,
	"message" text NOT NULL,
	"return_contact" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"contact_expires_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "community_feedback_created_at_idx" ON "community_feedback" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "community_feedback_expires_at_idx" ON "community_feedback" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "community_feedback_contact_expires_at_idx" ON "community_feedback" USING btree ("contact_expires_at");