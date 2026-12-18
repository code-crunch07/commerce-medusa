import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216170545 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "home_slide" ("id" text not null, "position" integer not null default 0, "visible" boolean not null default true, "kind" text check ("kind" in ('product', 'image', 'deals')) not null, "label" text not null, "title" text not null, "text" text not null default '', "points" jsonb not null, "tone" text check ("tone" in ('grey', 'cream')) not null default 'grey', "product_id" text null, "image_url" text null, "link" text null, "button" text not null, "starts_on" text null, "ends_on" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "home_slide_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_home_slide_deleted_at" ON "home_slide" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "home_slide" cascade;`);
  }

}
