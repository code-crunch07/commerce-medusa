/** Whether the shop asks search engines to stay away. Switched in the admin under Integrations. If the shop server cannot be asked, the answer is yes: hiding by mistake is easier to undo than listing by mistake. */
export async function isHidden() {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_MEDUSA_URL}/store/features`, { headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_KEY ?? "" }, next: { revalidate: 60 } });
    return r.ok ? (await r.json()).hidden !== false : true;
  } catch { return true; }
}
