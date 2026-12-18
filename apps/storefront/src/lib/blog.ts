import { store } from "@/lib/catalogue";

export type Post = { id: string; handle: string; title: string; summary: string; cover: string | null; body: string; author: string | null; published_at: string; minutes: number };
export const posts = () => store<{ posts: Omit<Post, "body">[] }>("/store/blog").then((r) => r.posts).catch(() => []);
export const post = (handle: string) => store<{ post: Post }>(`/store/blog/${encodeURIComponent(handle)}`).then((r) => r.post).catch(() => null);
export const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
/** The description with pictures for one product, written in the admin. Empty when there is none. */
export const productStory = (id: string) => store<{ body: string }>(`/store/product-story/${encodeURIComponent(id)}`).then((r) => r.body).catch(() => "");
