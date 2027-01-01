CREATE TYPE "public"."service_check_type" AS ENUM('http', 'tcp', 'redis');--> statement-breakpoint
CREATE TABLE "wall_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slot" integer NOT NULL,
	"builtin_id" text,
	"name" text,
	"check_type" "service_check_type",
	"target" text,
	"used_by" text[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wall_services_slot_unique" UNIQUE("slot"),
	CONSTRAINT "wall_services_builtin_id_unique" UNIQUE("builtin_id"),
	CONSTRAINT "wall_services_slot_range" CHECK ("wall_services"."slot" between 1 and 20),
	CONSTRAINT "wall_services_builtin_or_custom" CHECK ("wall_services"."builtin_id" is not null or ("wall_services"."name" is not null and "wall_services"."check_type" is not null and "wall_services"."target" is not null))
);
