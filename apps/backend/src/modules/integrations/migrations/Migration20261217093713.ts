import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217093713 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "integration" drop constraint if exists "integration_key_unique";`);
    this.addSql(`create table if not exists "integration" ("id" text not null, "key" text not null, "enabled" boolean not null default false, "settings" jsonb null, "secrets" jsonb null, "updated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "integration_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_integration_key_unique" ON "integration" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_integration_deleted_at" ON "integration" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "integration" cascade;`);
  }

}
