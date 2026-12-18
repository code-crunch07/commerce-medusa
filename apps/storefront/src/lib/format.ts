import content from "./content.json";
import type { CardProduct } from "./types";

export const { setups: SETUPS, help: HELP, guides: GUIDES } = content as unknown as {
  setups: [string, string][];
  help: Record<string, { title: string; intro: string; icon: string; facts: [string, string][]; short: string; html: string }>;
  guides: Record<string, { title: string; intro: string; category: string; html: string }>;
};
export const rs = (n: number) =>
  "₹" + n.toLocaleString("en-IN", Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const qs = (o: Record<string, string>) => "?" + new URLSearchParams(o);
export const plural = (n: number, w: string) => `${n.toLocaleString("en-IN")} ${w}${n === 1 ? "" : "s"}`;
/** Photos still served by the current store can be asked for at a given width. */
export const sized = (url: string, w: number) => url.replace(/([?&]w=)\d+/, `$1${w}`);
export const fromPrice = (p: CardProduct) => (p.lo < p.hi ? "From " : "") + rs(p.lo);
/** Guide that helps choose within a category */
export const CATEGORY_GUIDE: Record<string, string> = {
  "hdmi-display": "hdmi-versions", "usb-c-hubs-converters": "usb-c-video", "audio-home-theatre": "earc-optical", cables: "hdmi-versions", "kvm-pro-av": "hdmi-versions",
};

/** Reward points are applied as a private code, which means nothing to a customer. */
export const isPoints = (code: string) => code.startsWith("PTS-");
export const codeName = (code: string) => (isPoints(code) ? "Reward points" : `Coupon ${code}`);
