import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217093744 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "stock_alert" drop constraint if exists "stock_alert_variant_id_email_unique";`);
    this.addSql(`alter table if exists "return_request" drop constraint if exists "return_request_order_id_unique";`);
    this.addSql(`alter table if exists "product_review" drop constraint if exists "product_review_product_id_customer_id_unique";`);
    this.addSql(`alter table if exists "newsletter_subscriber" drop constraint if exists "newsletter_subscriber_email_unique";`);
    this.addSql(`alter table if exists "gst_invoice" drop constraint if exists "gst_invoice_year_seq_unique";`);
    this.addSql(`alter table if exists "gst_invoice" drop constraint if exists "gst_invoice_number_unique";`);
    this.addSql(`alter table if exists "gst_invoice" drop constraint if exists "gst_invoice_order_id_unique";`);
    this.addSql(`alter table if exists "cart_reminder" drop constraint if exists "cart_reminder_cart_id_unique";`);
    this.addSql(`create table if not exists "cart_reminder" ("id" text not null, "cart_id" text not null, "email" text not null, "stopped" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cart_reminder_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cart_reminder_cart_id_unique" ON "cart_reminder" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cart_reminder_email" ON "cart_reminder" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cart_reminder_deleted_at" ON "cart_reminder" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "gst_invoice" ("id" text not null, "order_id" text not null, "year" text not null, "seq" integer not null, "number" text not null, "issued_at" timestamptz not null, "seller" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gst_invoice_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gst_invoice_order_id_unique" ON "gst_invoice" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gst_invoice_number_unique" ON "gst_invoice" ("number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_gst_invoice_deleted_at" ON "gst_invoice" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gst_invoice_year_seq_unique" ON "gst_invoice" ("year", "seq") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "newsletter_subscriber" ("id" text not null, "email" text not null, "status" text check ("status" in ('pending', 'confirmed', 'unsubscribed')) not null default 'pending', "confirmed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "newsletter_subscriber_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_newsletter_subscriber_email_unique" ON "newsletter_subscriber" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_subscriber_deleted_at" ON "newsletter_subscriber" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "product_review" ("id" text not null, "status" text check ("status" in ('pending', 'approved', 'rejected')) not null default 'pending', "product_id" text not null, "product_title" text not null, "customer_id" text not null, "order_id" text not null, "name" text not null, "rating" integer not null, "title" text null, "body" text not null, "photos" jsonb null, "reply" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_review_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_review_product_id" ON "product_review" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_review_deleted_at" ON "product_review" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_review_product_id_customer_id_unique" ON "product_review" ("product_id", "customer_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "return_request" ("id" text not null, "status" text check ("status" in ('new', 'approved', 'declined', 'done')) not null default 'new', "order_id" text not null, "order_number" text not null, "customer_id" text not null, "email" text not null, "name" text not null, "kind" text check ("kind" in ('refund', 'replace')) not null, "reason" text not null, "note" text null, "items" jsonb not null, "reply" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "return_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_return_request_order_id_unique" ON "return_request" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_return_request_deleted_at" ON "return_request" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "stock_alert" ("id" text not null, "email" text not null, "variant_id" text not null, "product_title" text not null, "option" text not null default '', "handle" text not null, "sent_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stock_alert_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_alert_deleted_at" ON "stock_alert" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_stock_alert_variant_id_email_unique" ON "stock_alert" ("variant_id", "email") WHERE sent_at IS NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cart_reminder" cascade;`);

    this.addSql(`drop table if exists "gst_invoice" cascade;`);

    this.addSql(`drop table if exists "newsletter_subscriber" cascade;`);

    this.addSql(`drop table if exists "product_review" cascade;`);

    this.addSql(`drop table if exists "return_request" cascade;`);

    this.addSql(`drop table if exists "stock_alert" cascade;`);
  }

}
