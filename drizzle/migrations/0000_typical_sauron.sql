CREATE TYPE "public"."contact_channel_type" AS ENUM('email', 'phone', 'web', 'other');--> statement-breakpoint
CREATE TYPE "public"."incident_status" AS ENUM('OPEN', 'IN_COLLECTION', 'RESOLVED');--> statement-breakpoint
CREATE TYPE "public"."participation_kind" AS ENUM('AFFECTED', 'RESOLUTION');--> statement-breakpoint
CREATE TYPE "public"."incident_event_type" AS ENUM('INCIDENT_CREATED', 'AFFECTED_JOINED', 'PROTOCOL_ADDED', 'EMAIL_ACTION_STARTED', 'RESOLUTION_CONFIRMED', 'INCIDENT_RESOLVED');--> statement-breakpoint
CREATE TYPE "public"."anti_abuse_scope" AS ENUM('INCIDENT_CREATE', 'PROTOCOL_CREATE', 'AFFECTED', 'EMAIL_PRESSURE', 'RESOLVE_VOTE');--> statement-breakpoint
CREATE TABLE "neighborhoods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"zone" text,
	"active" boolean DEFAULT true NOT NULL,
	"source_url" text NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"requires_protocol" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"provider_name" text NOT NULL,
	"department_name" text,
	"email" text,
	"channel_type" "contact_channel_type" DEFAULT 'other' NOT NULL,
	"channel_value" text,
	"protocol_rule_version" text,
	"protocol_pattern" text,
	"source_url" text NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incident_participations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"token_digest" text NOT NULL,
	"digest_key_version" text NOT NULL,
	"kind" "participation_kind" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"neighborhood_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"street_name" text NOT NULL,
	"street_name_normalized" text NOT NULL,
	"description" text NOT NULL,
	"status" "incident_status" DEFAULT 'OPEN' NOT NULL,
	"affected_count" integer DEFAULT 1 NOT NULL,
	"email_pressure_count" integer DEFAULT 0 NOT NULL,
	"resolution_confirmations" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "protocols" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"service_contact_id" uuid NOT NULL,
	"protocol_number" text NOT NULL,
	"protocol_number_normalized" text NOT NULL,
	"validation_rule_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incident_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"event_type" "incident_event_type" NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"idempotency_key" text,
	"safe_metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "anti_abuse_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_hash" text NOT NULL,
	"scope_key" "anti_abuse_scope" NOT NULL,
	"incident_id" uuid,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "service_contacts" ADD CONSTRAINT "service_contacts_category_id_service_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."service_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incident_participations" ADD CONSTRAINT "incident_participations_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_neighborhood_id_neighborhoods_id_fk" FOREIGN KEY ("neighborhood_id") REFERENCES "public"."neighborhoods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_category_id_service_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."service_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "protocols" ADD CONSTRAINT "protocols_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "protocols" ADD CONSTRAINT "protocols_service_contact_id_service_contacts_id_fk" FOREIGN KEY ("service_contact_id") REFERENCES "public"."service_contacts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incident_events" ADD CONSTRAINT "incident_events_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anti_abuse_events" ADD CONSTRAINT "anti_abuse_events_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "neighborhoods_name_normalized_uidx" ON "neighborhoods" USING btree (lower(trim("name")));--> statement-breakpoint
CREATE INDEX "neighborhoods_active_idx" ON "neighborhoods" USING btree ("active");--> statement-breakpoint
CREATE UNIQUE INDEX "service_categories_slug_uidx" ON "service_categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "service_categories_active_idx" ON "service_categories" USING btree ("active");--> statement-breakpoint
CREATE INDEX "service_contacts_category_active_idx" ON "service_contacts" USING btree ("category_id","active");--> statement-breakpoint
CREATE UNIQUE INDEX "incident_participations_unique_token_uidx" ON "incident_participations" USING btree ("incident_id","token_digest","kind");--> statement-breakpoint
CREATE INDEX "incident_participations_expires_at_idx" ON "incident_participations" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "incidents_dedup_lookup_idx" ON "incidents" USING btree ("neighborhood_id","category_id","street_name_normalized","created_at","status");--> statement-breakpoint
CREATE INDEX "incidents_status_created_idx" ON "incidents" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "incidents_resolved_at_idx" ON "incidents" USING btree ("resolved_at");--> statement-breakpoint
CREATE UNIQUE INDEX "protocols_incident_number_uidx" ON "protocols" USING btree ("incident_id","protocol_number_normalized");--> statement-breakpoint
CREATE INDEX "protocols_incident_id_idx" ON "protocols" USING btree ("incident_id");--> statement-breakpoint
CREATE INDEX "incident_events_incident_occurred_idx" ON "incident_events" USING btree ("incident_id","occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "incident_events_idempotency_uidx" ON "incident_events" USING btree ("incident_id","idempotency_key") WHERE "incident_events"."idempotency_key" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "anti_abuse_actor_scope_expires_idx" ON "anti_abuse_events" USING btree ("actor_hash","scope_key","expires_at");--> statement-breakpoint
CREATE INDEX "anti_abuse_actor_incident_scope_idx" ON "anti_abuse_events" USING btree ("actor_hash","incident_id","scope_key","expires_at");--> statement-breakpoint
CREATE INDEX "anti_abuse_expires_at_idx" ON "anti_abuse_events" USING btree ("expires_at");