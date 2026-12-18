import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261218080222 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "product_story" drop constraint if exists "product_story_product_id_unique";`);
    this.addSql(`alter table if exists "blog_post" drop constraint if exists "blog_post_handle_unique";`);
    this.addSql(`create table if not exists "blog_post" ("id" text not null, "handle" text not null, "title" text not null, "summary" text not null default '', "cover" text null, "body" text not null default '', "author" text null, "published_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "blog_post_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_blog_post_handle_unique" ON "blog_post" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_blog_post_deleted_at" ON "blog_post" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "product_story" ("id" text not null, "product_id" text not null, "body" text not null default '', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_story_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_story_product_id_unique" ON "product_story" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_story_deleted_at" ON "product_story" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "blog_post" cascade;`);

    this.addSql(`drop table if exists "product_story" cascade;`);
  }

}
