// Turns the design prototype's data into etzin-products.json, which import-products.ts reads.
// Usage: node src/data/build-products.js <path to etzin-site>
const fs = require("fs"), path = require("path"), vm = require("vm")
const site = path.resolve(process.argv[2] || "../../../etzin-site")
const read = f => fs.readFileSync(path.join(site, f), "utf8")
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(read("data.js"), ctx)
const cats = vm.runInNewContext(read("content.js").match(/const CATS=(\[[\s\S]*?\]\]);/)[1])
const slug = s => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "")
const P = ctx.window.P, seen = {}
P.forEach(p => { const h = slug(p.n); seen[h] = (seen[h] || 0) + 1 })
const gallery = g => `https://etzin.in/_next/image?url=${encodeURIComponent("/api/proxy-image?path=%2Fuploads%2F" + g)}&w=828&q=75`
const products = P.map(p => {
  const all = [...new Set(p.v.flatMap(v => Object.keys(v.a)))]
  const at = (v, k) => v.a[k] || "Standard"
  let keys = all.filter(k => new Set(p.v.map(v => at(v, k))).size > 1) // only real choices become options
  if (!keys.length && p.v.length) keys = all.slice(0, 1)
  const src = p.v.length ? p.v : [{ a: {}, p: p.p, m: p.m, d: 1 }]
  const local = fs.existsSync(path.join(site, "img", p.id + ".jpg"))
  return {
    id: p.id, title: p.n, handle: seen[slug(p.n)] > 1 ? `${slug(p.n)}-${p.id}` : slug(p.n),
    description: p.d || p.h.join("\n\n"), category: p.c, subcategory: p.s, tags: p.t, in_stock: !p.o,
    thumbnail: local ? `products/${p.id}.jpg` : null, gallery: p.g.slice(local ? 1 : 0).map(gallery),
    options: keys.length ? keys.map(k => ({ title: k, values: [...new Set(p.v.map(v => at(v, k)))] })) : [{ title: "Option", values: ["Default"] }],
    variants: src.map((v, i) => ({
      key: `${p.id}-${i + 1}`, title: Object.values(v.a).join(", ") || "Default",
      options: keys.length ? Object.fromEntries(keys.map(k => [k, at(v, k)])) : { Option: "Default" },
      price: v.p, mrp: Math.max(v.m || 0, v.p), attributes: v.a, image: v.i ? gallery(v.i) : null, is_default: !!v.d,
    })),
    metadata: { full_name: p.f, brand: p.b, badges: p.x, specs: p.k, highlights: p.h, warranty: p.w, works_with: p.e, in_the_box: p.q,
      best_seller_rank: p.bs, trending: !!p.tr, is_new: !!p.nw, listed_on: p.dt, amazon_url: p.a },
  }
})
const categories = cats.map(([handle, name, description]) => ({ handle, name, description, children: [...new Set(P.filter(p => p.c === handle).map(p => p.s))].map(n => ({ name: n, handle: `${handle}-${slug(n)}` })) }))
fs.writeFileSync(path.join(__dirname, "etzin-products.json"), JSON.stringify({ categories, products }, null, 1))
console.log(products.length, "products", products.reduce((s, p) => s + p.variants.length, 0), "variants", categories.length, "categories", categories.reduce((s, c) => s + c.children.length, 0), "subcategories", new Set(products.map(p => p.handle)).size, "handles")
