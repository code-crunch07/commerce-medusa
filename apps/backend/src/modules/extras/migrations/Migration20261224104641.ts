import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261224104641 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "shop_visit" drop constraint if exists "shop_visit_seat_unique";`);
    this.addSql(`alter table if exists "shop_gift_card_entry" drop constraint if exists "shop_gift_card_entry_key_unique";`);
    this.addSql(`alter table if exists "shop_gift_card" drop constraint if exists "shop_gift_card_key_unique";`);
    this.addSql(`alter table if exists "shop_gift_card" drop constraint if exists "shop_gift_card_code_unique";`);
    this.addSql(`create table if not exists "shop_gift_card" ("id" text not null, "code" text not null, "key" text not null, "amount" numeric not null, "blocked" boolean not null default false, "test" boolean not null default false, "expires_at" timestamptz null, "to_name" text not null default '', "to_email" text null, "from_name" text not null default '', "message" text not null default '', "send_on" timestamptz null, "sent_at" timestamptz null, "order_id" text null, "order_number" text null, "by" text null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "shop_gift_card_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_shop_gift_card_code_unique" ON "shop_gift_card" ("code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_shop_gift_card_key_unique" ON "shop_gift_card" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_gift_card_order_id" ON "shop_gift_card" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_gift_card_deleted_at" ON "shop_gift_card" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "shop_gift_card_entry" ("id" text not null, "card_id" text not null, "kind" text check ("kind" in ('issue', 'use', 'back', 'change')) not null, "state" text check ("state" in ('held', 'done', 'released')) not null default 'done', "amount" numeric not null, "key" text not null, "cart_id" text null, "order_id" text null, "order_number" text null, "note" text null, "by" text null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "shop_gift_card_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_gift_card_entry_card_id" ON "shop_gift_card_entry" ("card_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_shop_gift_card_entry_key_unique" ON "shop_gift_card_entry" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_gift_card_entry_cart_id" ON "shop_gift_card_entry" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_gift_card_entry_order_id" ON "shop_gift_card_entry" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_gift_card_entry_deleted_at" ON "shop_gift_card_entry" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "shop_visit" ("id" text not null, "status" text check ("status" in ('booked', 'done', 'missed', 'cancelled')) not null default 'booked', "kind" text check ("kind" in ('store', 'video')) not null, "starts_at" timestamptz not null, "minutes" integer not null, "seat" text null, "name" text not null, "phone" text not null, "email" text null, "product_title" text null, "product_handle" text null, "note" text null, "seen" boolean not null default false, "reminded" boolean not null default false, "cancelled_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "shop_visit_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_visit_starts_at" ON "shop_visit" ("starts_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_shop_visit_seat_unique" ON "shop_visit" ("seat") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_visit_deleted_at" ON "shop_visit" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "shop_gift_card" cascade;`);

    this.addSql(`drop table if exists "shop_gift_card_entry" cascade;`);

    this.addSql(`drop table if exists "shop_visit" cascade;`);
  }

}
