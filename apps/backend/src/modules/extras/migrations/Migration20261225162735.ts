import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261225162735 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "shop_chat" add column if not exists "visitor" text null, add column if not exists "contact" text null, add column if not exists "seen" jsonb null, add column if not exists "heard_at" timestamptz null, add column if not exists "person" timestamptz null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_chat_visitor" ON "shop_chat" ("visitor") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_shop_chat_visitor";`);
    this.addSql(`alter table if exists "shop_chat" drop column if exists "visitor", drop column if exists "contact", drop column if exists "seen", drop column if exists "heard_at", drop column if exists "person";`);
  }

}
