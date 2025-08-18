CREATE TABLE IF NOT EXISTS "migrations" (
	"id" varchar(200) PRIMARY KEY,
	"applied_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ledger_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"currency" varchar(3) DEFAULT 'TWD',
	"group" varchar(50) DEFAULT '現金',
	"comment" text DEFAULT '',
	"initial_balance" double precision DEFAULT 0,
	"bill_closing_day" integer DEFAULT 31,
	"payment_due_day" integer,
	"icon_path" varchar(100) DEFAULT 'assets/accounts/coins.png',
	"icon_color" varchar(9) DEFAULT '#00aec4',
	"order" integer DEFAULT -1,
	"to_be_counted" boolean DEFAULT true,
	"to_be_shown" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"en" jsonb DEFAULT '{"title":null,"content":null}'::jsonb,
	"zh_cn" jsonb DEFAULT '{"title":null,"content":null}'::jsonb,
	"zh_tw" jsonb DEFAULT '{"title":null,"content":null}'::jsonb,
	"type" varchar(20) DEFAULT 'OTHER',
	"level" varchar(20) DEFAULT 'NORMAL',
	"start_date" date,
	"end_date" date,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ledger_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"group" varchar(50) DEFAULT '支出',
	"icon_path" varchar(100) DEFAULT 'assets/accounts/coins.png',
	"icon_color" varchar(9) DEFAULT '#00aec4',
	"order" integer DEFAULT -1,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subcategories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"order" integer DEFAULT -1,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ledgers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"currency" varchar(3) DEFAULT 'TWD',
	"initial_balance" double precision DEFAULT 0,
	"icon_path" varchar(100) DEFAULT 'assets/accounts/coins.png',
	"icon_color" varchar(9) DEFAULT '#00aec4',
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"is_default" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "periodics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ledger_id" uuid NOT NULL,
	"rrule" text NOT NULL,
	"start_date" timestamp NOT NULL,
	"saved_txn_header" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ledger_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"currency" varchar(3) DEFAULT 'TWD',
	"icon_path" varchar(100) DEFAULT 'assets/accounts/coins.png',
	"icon_color" varchar(7) DEFAULT '#00aec4',
	"periodic" jsonb DEFAULT '{"type":"每月","startDay":1}'::jsonb,
	"total_budget" double precision DEFAULT 0,
	"type_budgets" jsonb DEFAULT '{}'::jsonb,
	"threshold" double precision DEFAULT 0.3,
	"avg_per_day" varchar(20) DEFAULT '固定金額',
	"to_be_shown" boolean DEFAULT true,
	"order" integer DEFAULT -1,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "report_criteria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ledger_id" uuid NOT NULL,
	"hierarchy" jsonb DEFAULT '{"name":"Report","colorType":"yellow","children":[]}'::jsonb,
	"period_type" varchar(20) DEFAULT 'YEARLY',
	"group_type" varchar(20) DEFAULT 'ACCOUNT',
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "statistic_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ledger_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"search_text" varchar(200) DEFAULT '',
	"txn_filter_criterion" jsonb DEFAULT '{"isRange":false,"dayRange":0,"startDate":null,"endDate":null,"accountIds":[],"categoryIds":[],"projectIds":[],"lowerBound":null,"upperBound":null}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "txn_details" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"txn_header_id" uuid NOT NULL,
	"amount" double precision NOT NULL,
	"currency" varchar(3) DEFAULT 'TWD',
	"to_be_counted" boolean DEFAULT true,
	"category_id" uuid NOT NULL,
	"subcategory_id" uuid,
	"project_id" uuid,
	"account_in_id" uuid,
	"account_out_id" uuid,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "txn_headers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ledger_id" uuid NOT NULL,
	"periodic_id" uuid,
	"name" varchar(100) DEFAULT '',
	"icon_path" varchar(100) DEFAULT 'mdi:cart',
	"icon_color" varchar(7) DEFAULT '#b3cfe5',
	"datetime" timestamp NOT NULL,
	"comment" text DEFAULT '',
	"settlement_currency" varchar(3) DEFAULT 'TWD',
	"ex_rate_map" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "profile" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"display_name" varchar(100),
	"photo_url" text,
	"preferences" jsonb DEFAULT '{"firstDayOfWeek":0,"currency":"TWD","language":"zh-TW","theme":"system","agreementAgreed":"1.0.0","showBalance":true}'::jsonb,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	"last_login_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_ledger_id_ledgers_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledgers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_ledger_id_ledgers_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledgers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "periodics" ADD CONSTRAINT "periodics_ledger_id_ledgers_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledgers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_ledger_id_ledgers_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledgers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_criteria" ADD CONSTRAINT "report_criteria_ledger_id_ledgers_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledgers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "statistic_settings" ADD CONSTRAINT "statistic_settings_ledger_id_ledgers_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledgers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_details" ADD CONSTRAINT "txn_details_txn_header_id_txn_headers_id_fk" FOREIGN KEY ("txn_header_id") REFERENCES "public"."txn_headers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_details" ADD CONSTRAINT "txn_details_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_details" ADD CONSTRAINT "txn_details_subcategory_id_subcategories_id_fk" FOREIGN KEY ("subcategory_id") REFERENCES "public"."subcategories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_details" ADD CONSTRAINT "txn_details_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_details" ADD CONSTRAINT "txn_details_account_in_id_accounts_id_fk" FOREIGN KEY ("account_in_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_details" ADD CONSTRAINT "txn_details_account_out_id_accounts_id_fk" FOREIGN KEY ("account_out_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_headers" ADD CONSTRAINT "txn_headers_ledger_id_ledgers_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledgers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "txn_headers" ADD CONSTRAINT "txn_headers_periodic_id_periodics_id_fk" FOREIGN KEY ("periodic_id") REFERENCES "public"."periodics"("id") ON DELETE set null ON UPDATE no action;