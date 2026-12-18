/**
 * Cleans the HTML written in the admin's editor before it is saved, so only plain formatting reaches the website:
 * headings, paragraphs, bold, italic, lists, quotes, links and pictures. Everything else is dropped, scripts and styles with their content.
 */
const KEEP: Record<string, string[]> = {
  p: [], br: [], h2: [], h3: [], h4: [], strong: [], b: [], em: [], i: [], u: [], ul: [], ol: [], li: [], blockquote: [], hr: [],
  a: ["href"], img: ["src", "alt"], figure: [], figcaption: [], table: [], thead: [], tbody: [], tr: [], th: [], td: [],
};
const VOID = new Set(["br", "hr", "img"]);
const RENAME: Record<string, string> = { b: "strong", i: "em", h1: "h2", h5: "h4", h6: "h4", div: "p" };
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|noscript|template|svg|math|textarea|select|head|title)\b[\s\S]*?<\/\1\s*>/gi;
const esc = (s: string) => s.replace(/&(?!(#\d+|#x[\da-f]+|[a-z]+);)/gi, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const safeUrl = (u: string, picture: boolean) => {
  const v = u.replace(/&amp;/g, "&").trim();
  if (picture) return /^https?:\/\/[^\s"'<>]+$/i.test(v) ? v : null;
  return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)[^\s"'<>]*$/i.test(v) ? v : null;
};

export function cleanHtml(html: string, max = 200_000): string {
  if (html.length > max) throw new Error("This text is too long. Split it into smaller parts.");
  let s = html.replace(/<!--[\s\S]*?-->/g, "").replace(DROP_WITH_CONTENT, "");
  const out: string[] = [], open: string[] = [];
  const re = /<\s*(\/?)\s*([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)|(<)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m[4] !== undefined) { out.push(esc(m[4])); continue; }
    if (m[5]) { out.push("&lt;"); continue; }
    const closing = !!m[1], raw = m[2].toLowerCase(), tag = RENAME[raw] ?? raw;
    if (!(tag in KEEP)) continue;
    if (closing) {
      if (VOID.has(tag)) continue;
      const at = open.lastIndexOf(tag);
      if (at < 0) continue;
      while (open.length > at) out.push(`</${open.pop()}>`);
      continue;
    }
    const attrs: string[] = [];
    for (const a of m[3].matchAll(/([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      const name = a[1].toLowerCase(), value = a[3] ?? a[4] ?? a[5] ?? "";
      if (!KEEP[tag].includes(name)) continue;
      if (name === "href" || name === "src") { const u = safeUrl(value, name === "src"); if (u) attrs.push(`${name}="${esc(u)}"`); }
      else attrs.push(`${name}="${esc(value.slice(0, 200))}"`);
    }
    if (tag === "img" && !attrs.some((a) => a.startsWith("src="))) continue;
    if (tag === "a") { if (!attrs.some((a) => a.startsWith("href="))) continue; if (/href="https?:/.test(attrs.join(" "))) attrs.push('rel="noopener nofollow"'); }
    if (tag === "img") attrs.push('loading="lazy"');
    out.push(`<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>`);
    if (!VOID.has(tag)) open.push(tag);
  }
  while (open.length) out.push(`</${open.pop()}>`);
  return out.join("").replace(/<p>(\s|<br>|&nbsp;)*<\/p>/g, "").trim();
}
/** The words of some cleaned HTML, for search results and short previews. */
export const plainText = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
