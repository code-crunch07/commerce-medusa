import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261218090444 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "home_slide" drop constraint if exists "home_slide_kind_check";`);

    this.addSql(`alter table if exists "home_slide" add column if not exists "mobile_image_url" text null, add column if not exists "overlay" text check ("overlay" in ('none', 'left', 'center')) not null default 'none', add column if not exists "ink" text check ("ink" in ('dark', 'light')) not null default 'dark';`);
    this.addSql(`alter table if exists "home_slide" add constraint "home_slide_kind_check" check("kind" in ('product', 'image', 'deals', 'banner'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "home_slide" drop constraint if exists "home_slide_kind_check";`);

    this.addSql(`alter table if exists "home_slide" drop column if exists "mobile_image_url", drop column if exists "overlay", drop column if exists "ink";`);

    this.addSql(`alter table if exists "home_slide" add constraint "home_slide_kind_check" check("kind" in ('product', 'image', 'deals'));`);
  }

}
