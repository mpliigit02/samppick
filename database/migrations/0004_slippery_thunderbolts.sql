ALTER TABLE "couriers" ADD COLUMN "is_sharing_location" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "couriers" ADD COLUMN "last_lat" double precision;--> statement-breakpoint
ALTER TABLE "couriers" ADD COLUMN "last_lng" double precision;--> statement-breakpoint
ALTER TABLE "couriers" ADD COLUMN "last_location_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "route_order" integer;
