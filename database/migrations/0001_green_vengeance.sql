CREATE TABLE "ewallet_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"phone_number" text NOT NULL,
	"kind" text NOT NULL,
	"points_used" integer DEFAULT 0 NOT NULL,
	"amount_idr" integer NOT NULL,
	"status" text DEFAULT 'Berhasil (Beta)' NOT NULL,
	"reference" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ewallet_tx_provider_check" CHECK ("ewallet_transactions"."provider" IN ('GoPay', 'OVO', 'DANA', 'ShopeePay')),
	CONSTRAINT "ewallet_tx_kind_check" CHECK ("ewallet_transactions"."kind" IN ('redeem_points', 'withdraw_cash')),
	CONSTRAINT "ewallet_tx_amount_check" CHECK ("ewallet_transactions"."amount_idr" > 0)
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"order_id" uuid,
	"sender" text DEFAULT 'sistem' NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notifications_sender_check" CHECK ("notifications"."sender" IN ('sistem', 'driver'))
);
--> statement-breakpoint
ALTER TABLE "ewallet_transactions" ADD CONSTRAINT "ewallet_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ewallet_tx_reference_unique" ON "ewallet_transactions" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "ewallet_tx_user_id_idx" ON "ewallet_transactions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notifications_user_id_idx" ON "notifications" USING btree ("user_id");
