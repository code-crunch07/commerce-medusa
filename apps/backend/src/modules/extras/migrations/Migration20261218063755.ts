import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261218063755 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "product_price" drop constraint if exists "product_price_product_id_unique";`);
    this.addSql(`alter table if exists "price_alert" drop constraint if exists "price_alert_key_unique";`);
    this.addSql(`create table if not exists "price_alert" ("id" text not null, "key" text not null, "customer_id" text not null, "product_id" text not null, "price" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "price_alert_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_price_alert_key_unique" ON "price_alert" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_price_alert_customer_id" ON "price_alert" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_price_alert_deleted_at" ON "price_alert" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "product_price" ("id" text not null, "product_id" text not null, "price" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_price_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_price_product_id_unique" ON "product_price" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_price_deleted_at" ON "product_price" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "price_alert" cascade;`);

    this.addSql(`drop table if exists "product_price" cascade;`);
  }

}
