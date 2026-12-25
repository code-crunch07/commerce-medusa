import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261225150020 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "shop_chat" ("id" text not null, "first" text not null, "messages" jsonb not null, "turns" integer not null default 0, "cost" integer not null default 0, "cart_id" text null, "added" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "shop_chat_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_chat_deleted_at" ON "shop_chat" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_chat_created_at" ON "shop_chat" ("created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "shop_chat" cascade;`);
  }

}
