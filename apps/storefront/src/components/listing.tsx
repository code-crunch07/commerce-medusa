import Link from "next/link";
import { byRank, toCard, typesIn } from "@/lib/catalogue";
import { guidesOf, rs } from "@/lib/format";
import { inPrice, inOrder, passes, readFilters, RESOLUTIONS, SORTS, type Filters, type Multi, type Params } from "@/lib/listing";
import type { Category, Product } from "@/lib/types";
import { Filterable, FilterPanel, Results, SetButton, type Group } from "./listing-parts";
import { StyleListing, type Tab } from "./style/listing";
import { Crumb, Icon, Photo } from "./ui";
import { byStyle } from "@/lib/by-style";
import { AskUs } from "./details";
import { FACETS } from "@/lib/kind";
import { kindOf } from "@/lib/details";
import { getDetails } from "@/lib/menus";

type Props = {
  products: Product[]; categories: Category[]; params: Params; title: string; text?: string; crumbs: [string, string?][];
  /** show one category's product types, or the category strip, or the types found in these results */
  category?: string; /** Every product, for the photo of each category */ all?: Product[]; strip?: "categories" | "types"; keepOrder?: boolean; firstSort?: string; discounts?: string[];
  head?: (f: Filters) => React.ReactNode; intro?: React.ReactNode; none?: React.ReactNode;
};
export async function Listing({ products: base, categories, params, title, text, crumbs, category, all: every = base, strip, keepOrder, firstSort, discounts, head, intro, none }: Props) {
  const shop = await getDetails(), kind = kindOf(shop), PRICES = kind.prices, GUIDES = guidesOf(shop.type), f = readFilters(params, kind.deal), sort = SORTS[f.sort] ?? (keepOrder ? null : byRank);
  let list = base.filter((p) => passes(p, f)); if (sort) list = [...list].sort(sort);
  const count = (k: string, t: (p: Product) => boolean) => base.filter((p) => passes(p, f, k) && t(p)).length;
  const name = (h: string) => categories.find((c) => c.handle === h)?.name ?? h, priceName = Object.fromEntries(PRICES.map(([l, v]) => [v, l]));
  const upTo = (v: string) => { const [a, b] = v.split("-").map(Number); return !a && b ? `Up to ${rs(b)}` : v; };
  const types = category ? typesIn(base) : strip === "types" ? typesIn(base).slice(0, 9) : [], cats = strip === "categories" ? categories.map((c) => ({ c, l: base.filter((p) => p.category === c.handle) })).filter((x) => x.l.length) : [];
  const label = (k: Multi, v: string) => (k === "cat" ? name(v) : k === "price" ? priceName[v] ?? upTo(v) : k === "off" ? `${v}% off or more` : v);
  const active: { label: string; set: Record<string, string> }[] = [
    ...(f.sub ? [{ label: f.sub, set: { sub: "" } }] : []),
    ...(["off", "cat", "price", "res", ...FACETS, "setup"] as Multi[]).flatMap((k) => f[k].map((v) => ({ label: label(k, v), set: { [k]: f[k].filter((x) => x !== v).join(",") } }))),
    ...(f.deal ? [{ label: `${kind.deal}% off or more`, set: { deal: "" } }] : []), ...(f.stock ? [{ label: "In stock only", set: { stock: "" } }] : []),
  ];
  const group = (key: Multi, t: string, opts: [string, string, number][], open = true): Group | null => { const o = opts.filter((x) => x[2] || f[key].includes(x[1])); return o.length < 2 && !f[key].length ? null : { key, title: t, open, on: f[key], options: o.map(([l, v, n]) => ({ label: l, value: v, count: n })) }; };
  const groups = [
    discounts ? group("off", "Discount", discounts.map((v) => [`${v}% off or more`, v, count("off", (p) => p.best >= +v)])) : null,
    category || strip === "categories" ? null : group("cat", "Category", categories.map((c) => [c.name, c.handle, count("cat", (p) => p.category === c.handle)])),
    group("price", "Price", PRICES.map(([l, v]) => [l, v, count("price", (p) => inPrice(p, v))])),
    ...kind.facets.map(({ key, title }) => group(key, title, [...new Set(base.flatMap((p) => p.facts[key]))].sort(inOrder).map((v) => [v, v, count(key, (p) => p.facts[key].includes(v))]))),
    !kind.resolution ? null : group("res", "Resolution", Object.keys(RESOLUTIONS).map((r) => [r, r, count("res", (p) => RESOLUTIONS[r].test(p.fullName))])),
    { key: "os", title: "Offers and stock", on: [...(f.deal ? ["deal"] : []), ...(f.stock ? ["stock"] : [])], options: [...(discounts ? [] : [{ label: `${kind.deal}% off or more`, value: "deal", name: "deal", count: count("deal", (p) => p.best >= kind.deal) }]), { label: "In stock only", value: "stock", name: "stock", count: count("stock", (p) => !p.soldOut) }] },
    group("setup", kind.setupTitle, kind.setups.map(([s]) => [s, s, count("setup", (p) => p.tags.includes(s))])),
  ].filter((g): g is Group => !!g);
  const guide = category && kind.categoryGuide[category];
  const face = (l: Product[]) => l.filter((p) => p.image).sort(byRank), faces = categories.map((c) => ({ c, l: face(every.filter((p) => p.category === c.handle)) }));
  const tabs: Tab[] = [{ name: "All", href: "/products", image: face(every)[0]?.image ?? null, on: !category }, ...faces.filter((x) => x.l.length).map(({ c, l }) => ({ name: c.short, href: `/categories/${c.handle}`, image: l.find((p) => p.image2)?.image2 ?? l[0]?.image ?? null, on: c.handle === category }))];
  const sorts: [string, string][] = [["", firstSort ?? (keepOrder ? "Best match" : "Most popular")], ["low", "Price: low to high"], ["high", "Price: high to low"], ["new", "Newest"], ["off", "Biggest discount"]], ask = <AskUs title={kind.ask.list[0]} text={kind.ask.list[1]} />;
  const shown = face(base), own = { title, text, photo: shown.find((p) => p.image2)?.image2 ?? shown[0]?.image ?? null, head: head?.(f), tabs: category ? tabs : [], types: (category ? types : typesIn(base).slice(0, 9)).map((t) => t[0]), sub: f.sub, colours: [...new Set(base.flatMap((p) => p.facts.colour))].slice(0, 10), colour: f.colour, price: f.price.join(), top: Math.max(0, ...base.map((p) => p.lo)), groups, active, products: list.slice(0, f.show).map(toCard), total: list.length, sort: f.sort, sorts, build: category === "rings", help: ask };
  const styled = (s: "jewel" | "fashion") => <Filterable>{base.length ? <StyleListing s={s} {...own} /> : <>{head?.(f)}{none}</>}</Filterable>;
  return byStyle({ jewel: () => styled("jewel"), fashion: () => styled("fashion"), classic: () => <Filterable>
    {head ? head(f) : <><Crumb items={crumbs} /><div className="w lh2"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{guide && <Link className="gl2" href={`/guides/${guide}`}><span>Not sure which one?</span><b>{GUIDES[guide].title}</b></Link>}</div></>}
    {!active.length && !f.sort && intro}
    {cats.length > 1 && <div className="w"><div className="st" role="group" aria-label="Category"><SetButton set={{ cat: "" }} aria-pressed={!f.cat.length}><i><Icon n="grid" /></i><span>All</span><small>{base.length}</small></SetButton>{cats.map(({ c, l }) => <SetButton key={c.handle} set={{ cat: c.handle }} aria-pressed={f.cat.includes(c.handle)}><i><Photo src={l.find((p) => p.image)?.image ?? null} /></i><span>{c.short}</span><small>{l.length}</small></SetButton>)}</div></div>}
    {types.length > 1 && <div className="w"><div className="st" role="group" aria-label="Product type"><SetButton set={{ sub: "" }} aria-pressed={!f.sub}><i><Icon n="grid" /></i><span>All types</span><small>{base.length}</small></SetButton>{types.map(([t, n]) => { const p = base.filter((x) => x.type === t && x.image).sort(byRank)[0]; return <SetButton key={t} set={{ sub: t }} aria-pressed={f.sub === t}><i>{p && <Photo src={p.image} />}</i><span>{t}</span><small>{n}</small></SetButton>; })}</div></div>}
    {base.length ? <div className="w list"><FilterPanel groups={groups} total={list.length} active={active.length} /><div>
      <Results products={list.slice(0, f.show).map(toCard)} total={list.length} sort={f.sort} filters={active.length - (f.sub ? 1 : 0)} sorts={sorts}>
        {active.length > 0 && <div className="af">{active.map((a) => <SetButton key={a.label} set={a.set} aria-label={`Remove filter ${a.label}`}>{a.label}<Icon n="x" /></SetButton>)}<SetButton className="lk" clear>Clear all</SetButton></div>}
      </Results>
      {!list.length && <div className="nor"><h2>No products match all of these filters</h2><p>Remove one to see more products.</p><div className="row">{active.map((a) => <SetButton key={a.label} className="chip" set={a.set}>{a.label}<Icon n="x" /></SetButton>)}</div></div>}
      {ask}
    </div></div> : none}
  </Filterable> });
}
export const CategoryTiles = ({ products, categories }: { products: Product[]; categories: Category[] }) => <div className="cats">{categories.map((c) => { const l = products.filter((p) => p.category === c.handle); return <Link key={c.handle} href={`/categories/${c.handle}`}><div><Photo src={l.filter((p) => p.image).sort(byRank)[0]?.image ?? null} /></div>{c.name}<span>{l.length} products</span></Link>; })}</div>;
