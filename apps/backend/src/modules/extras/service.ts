import { InjectManager, MedusaContext, MedusaService } from "@medusajs/framework/utils";
import { BlogPost, CartReminder, GiftCard, GiftCardEntry, Invoice, PointsEntry, PriceAlert, ProductPrice, ProductStory, ReturnRequest, Review, ReviewRequest, ShopChat, StockAlert, Subscriber, Visit } from "./models/extras";

export default class ExtrasService extends MedusaService({ Review, StockAlert, Subscriber, CartReminder, ReturnRequest, Invoice, ReviewRequest, PointsEntry, ProductPrice, PriceAlert, BlogPost, ProductStory, Visit, GiftCard, GiftCardEntry, ShopChat }) {
  /** What the shopping helper has cost since a day, in US dollars. */
  @InjectManager()
  async chatCost(since: Date, @MedusaContext() ctx: any = {}): Promise<number> {
    const [r] = await ctx.manager.execute(`select coalesce(sum(cost), 0) as cost from shop_chat where updated_at >= ?`, [since]);
    return Number(r.cost) / 1_000_000;
  }
  /** How many published reviews gave each number of stars. */
  @InjectManager()
  async stars(@MedusaContext() ctx: any = {}): Promise<{ rating: number; count: number }[]> {
    const rows = await ctx.manager.execute(`select rating, count(*) as count from product_review where status = 'approved' and deleted_at is null group by rating`);
    return rows.map((r: any) => ({ rating: Number(r.rating), count: Number(r.count) }));
  }
  /** Points per customer, highest first. Customers at zero are left out. */
  @InjectManager()
  async balances(@MedusaContext() ctx: any = {}): Promise<{ customer_id: string; points: number }[]> {
    const rows = await ctx.manager.execute(`select customer_id, sum(points) as points from points_entry where state = 'done' and deleted_at is null group by customer_id having sum(points) <> 0 order by sum(points) desc, customer_id`);
    return rows.map((r: any) => ({ customer_id: r.customer_id, points: Number(r.points) }));
  }
  /** All points ever given, used and returned. */
  @InjectManager()
  async pointTotals(@MedusaContext() ctx: any = {}): Promise<Record<string, number>> {
    const rows = await ctx.manager.execute(`select kind, sum(points) as points from points_entry where state = 'done' and deleted_at is null group by kind`);
    return Object.fromEntries(rows.map((r: any) => [r.kind, Number(r.points)]));
  }
  /** Average and count of approved reviews per product. */
  @InjectManager()
  async ratings(@MedusaContext() ctx: any = {}): Promise<{ product_id: string; average: number; count: number }[]> {
    const rows = await ctx.manager.execute(`select product_id, round(avg(rating), 1) as average, count(*) as count from product_review where status = 'approved' and deleted_at is null group by product_id`);
    return rows.map((r: any) => ({ product_id: r.product_id, average: Number(r.average), count: Number(r.count) }));
  }
}
