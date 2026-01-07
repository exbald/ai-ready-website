CREATE TYPE "public"."scan_status" AS ENUM('pending', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."tier" AS ENUM('free', 'logged_in', 'paid');--> statement-breakpoint
CREATE TABLE "ai_analysis" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scan_id" uuid NOT NULL,
	"overall_insight" text,
	"top_priorities" jsonb,
	"llms_txt_suggestion" text,
	"structured_data_suggestion" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ai_analysis_scan_id_unique" UNIQUE("scan_id")
);
--> statement-breakpoint
CREATE TABLE "generated_file" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scan_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"file_type" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url" text NOT NULL,
	"normalized_url" text NOT NULL,
	"user_id" text,
	"tier" "tier" DEFAULT 'free' NOT NULL,
	"status" "scan_status" DEFAULT 'pending' NOT NULL,
	"overall_score" integer,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "scan_result" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scan_id" uuid NOT NULL,
	"check_id" text NOT NULL,
	"score" integer NOT NULL,
	"weight" integer NOT NULL,
	"status" text NOT NULL,
	"details" jsonb,
	"recommendations" jsonb
);
--> statement-breakpoint
ALTER TABLE "ai_analysis" ADD CONSTRAINT "ai_analysis_scan_id_scan_id_fk" FOREIGN KEY ("scan_id") REFERENCES "public"."scan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_file" ADD CONSTRAINT "generated_file_scan_id_scan_id_fk" FOREIGN KEY ("scan_id") REFERENCES "public"."scan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_file" ADD CONSTRAINT "generated_file_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan" ADD CONSTRAINT "scan_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_result" ADD CONSTRAINT "scan_result_scan_id_scan_id_fk" FOREIGN KEY ("scan_id") REFERENCES "public"."scan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "generated_file_scan_id_idx" ON "generated_file" USING btree ("scan_id");--> statement-breakpoint
CREATE INDEX "generated_file_user_id_idx" ON "generated_file" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "scan_user_id_idx" ON "scan" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "scan_normalized_url_idx" ON "scan" USING btree ("normalized_url");--> statement-breakpoint
CREATE INDEX "scan_status_idx" ON "scan" USING btree ("status");--> statement-breakpoint
CREATE INDEX "scan_result_scan_id_idx" ON "scan_result" USING btree ("scan_id");