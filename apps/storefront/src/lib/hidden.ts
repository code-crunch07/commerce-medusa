import { isDemo } from "./design";
/** A demo website is always hidden. Otherwise: whether the shop asks search engines to stay away. Switched in the admin under Integrations. If the shop server cannot be asked, the answer is yes: hiding by mistake is easier to undo than listing by mistake. */
export async function isHidden() {
  if (isDemo()) return true;
  try {
    const r = await fetch(`${process.env.MEDUSA_URL || process.env.NEXT_PUBLIC_MEDUSA_URL}/store/features`, { headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_KEY ?? "" }, next: { revalidate: 60 } });
    return r.ok ? (await r.json()).hidden !== false : true;
  } catch { return true; }
}
