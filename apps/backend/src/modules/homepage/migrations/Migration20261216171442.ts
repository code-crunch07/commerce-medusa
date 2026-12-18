import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216171442 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "home_section" ("id" text not null, "position" integer not null default 0, "visible" boolean not null default true, "type" text not null, "title" text not null default '', "text" text not null default '', "settings" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "home_section_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_home_section_deleted_at" ON "home_section" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "home_section" cascade;`);
  }

}
