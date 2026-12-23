"""Makes the sample clothing photos. Run: blender -b -P scripts/fashion-photos.py -- OUT_FOLDER [size] [samples] [only,these,names] [--quick]
Every piece is drawn here from curves, folds and prints, so the pictures are free to use."""
import bpy, math, os, sys
import numpy as np
from mathutils import Vector

a = [x for x in sys.argv[sys.argv.index("--") + 1:] if x != "--quick"]; QUICK = "--quick" in sys.argv
OUT, SIZE, SAMPLES = a[0], int(a[1]) if len(a) > 1 else 800, int(a[2]) if len(a) > 2 else 48
ONLY = set(a[3].split(",")) if len(a) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
pi, tau = math.pi, math.tau
AT = [0.0, 0.0, 1.0, 0.0, 0.0]  # where the next piece lies: x, y, scale, turn, height

def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def smooth(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def noise(x, y, seed=0):
    g = np.random.default_rng(seed).random((64, 64)); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = smooth(x - i), smooth(y - j); G = lambda p, q: g[p % 64, q % 64]
    return (G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v - .5
def curve(pts):
    """A smooth line through (t, value) points."""
    t, v = np.array([p[0] for p in pts], float), np.array([p[1] for p in pts], float); d = np.diff(v) / np.diff(t); m = np.concatenate([[d[0]], np.where(d[1:] * d[:-1] > 0, 2 * d[1:] * d[:-1] / np.where(d[1:] + d[:-1] == 0, 1, d[1:] + d[:-1]), 0), [d[-1]]])
    def f(x):
        x = np.clip(np.asarray(x, float), t[0], t[-1]); i = np.clip(np.searchsorted(t, x, side="right") - 1, 0, len(t) - 2); h = t[i + 1] - t[i]; s = (x - t[i]) / h
        return (2 * s**3 - 3 * s**2 + 1) * v[i] + (s**3 - 2 * s**2 + s) * h * m[i] + (-2 * s**3 + 3 * s**2) * v[i + 1] + (s**3 - s**2) * h * m[i + 1]
    return f

# ---- cloth ----
def cloth(name, rough=.88, sheen=.25, bump=.12, scale=90):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED"); new = t.nodes.new
    c, g = new("ShaderNodeAttribute"), new("ShaderNodeAttribute"); c.attribute_name = "col"; g.attribute_name = "zari"; t.links.new(c.outputs["Color"], b.inputs["Base Color"]); t.links.new(g.outputs["Fac"], b.inputs["Metallic"])
    r = new("ShaderNodeMapRange"); r.inputs[3].default_value = rough; r.inputs[4].default_value = .34; t.links.new(g.outputs["Fac"], r.inputs[0]); t.links.new(r.outputs[0], b.inputs["Roughness"]); b.inputs["Sheen Weight"].default_value = sheen
    n, k, q = new("ShaderNodeTexNoise"), new("ShaderNodeBump"), new("ShaderNodeTexCoord"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 3; k.inputs["Strength"].default_value = bump; k.inputs["Distance"].default_value = .02
    t.links.new(q.outputs["Object"], n.inputs["Vector"]); t.links.new(n.outputs[0], k.inputs["Height"]); t.links.new(k.outputs[0], b.inputs["Normal"]); return m
COTTON, KNIT, DENIM, SILK, LINEN = cloth("cotton"), cloth("knit", .95, .4, .1, 80), cloth("denim", .92, .1, .3, 120), cloth("silk", .42, .5, .03, 60), cloth("linen", .92, .15, .18, 90)
MAT = COTTON
def solid(h): c = lin(h); return lambda x, y, u, v: (np.broadcast_to(c, x.shape + (3,)).copy(), np.zeros_like(x))
def over(f, mask, h, zari=0.0):
    """Puts another colour where mask(x, y, u, v) is 1."""
    c = lin(h)
    def g(x, y, u, v): col, z = f(x, y, u, v); k = np.clip(mask(x, y, u, v), 0, 1); return col * (1 - k[..., None]) + c * k[..., None], z * (1 - k) + zari * k
    return g
def edge(d, w=.006): return np.clip(.5 - d / w, 0, 1)
def stripes(n, w=.5, axis=0): return lambda x, y, u, v: edge(np.abs(((x if axis == 0 else y) * n) % 1 - .5) / n - w / 2 / n)
def flowers(cell, r, petals=5, seed=1, jitter=.25, drop=0.0, core=False):
    def f(x, y, u, v):
        out = np.zeros_like(x); R = np.random.default_rng(seed); J, K, T = R.random((97, 89)), R.random((97, 89)), R.random((97, 89)); i0, j0 = np.floor(x / cell).astype(int), np.floor(y / cell).astype(int)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                i, j = i0 + di, j0 + dj; cx = (i + .5 + (j % 2) * .5 * (jitter < .1) + (J[i % 97, j % 89] - .5) * 2 * jitter) * cell; cy = (j + .5 + (K[i % 97, j % 89] - .5) * 2 * jitter) * cell; dx, dy = x - cx, y - cy; d = np.hypot(dx, dy); q = T[i % 97, j % 89]
                rad = r * (.25 if core else (.62 + .38 * np.cos(petals * (np.arctan2(dy, dx) + q * tau * (jitter > .1))))) * (.8 + .4 * q); out = np.maximum(out, edge(d - rad) * (q >= drop))
        return out
    return f
def band(lo, hi): return lambda x, y, u, v: edge(np.maximum(lo - v, v - hi), .004)
def zigzag(at, h, n): return lambda x, y, u, v: edge(np.abs(v - at - h * (np.abs((u * n) % 1 - .5) * 2 - .5)) - .0035, .003)
def leafs(at, h, n): return lambda x, y, u, v: edge(np.hypot(((u * n) % 1 - .5) * 1.5, (v - at) / h) - .42 - .12 * np.cos(4 * np.arctan2((v - at) / h, (u * n) % 1 - .5)), .08)

def sheet(P, col, z, puff=.05, wr=.03, seed=0, fold=None, nu=260, nv=320, way=(1.0, .45), soft=6, mat=None):
    """A piece of cloth. P(u, v) gives x and y. It is raised in the middle, wrinkled, and pleated when fold(u, v) is given."""
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); x, y = P(u, v); col_, zari = col(x, y, u, v)
    h = z + puff * (1 - np.abs(2 * u - 1) ** (soft * 3)) * (1 - np.abs(2 * v - 1) ** (soft * 5))
    wx, wy = x * way[0] + .35 * noise(x * 1.3, y * 1.3, seed + 5), y * way[1] + .35 * noise(x * 1.1 + 9, y * 1.1, seed + 6); body = np.minimum(1, 12 * np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) + .15)
    h = h + wr * body * (2.2 * noise(wx * 2.2, wy * 2.2, seed) + 1.1 * (.25 - np.abs(noise(wx * 4.2, wy * 4.2, seed + 2))) + .5 * noise(wx * 9, wy * 9, seed + 3))
    if fold is not None: h = h + fold(u, v)
    ox, oy, k, r, oz = AT; X, Y = ox + k * (x * math.cos(r) - y * math.sin(r)), oy + k * (x * math.sin(r) + y * math.cos(r)); Z = oz + np.maximum(h, .004) * k
    me = bpy.data.meshes.new("cloth"); idx = np.arange(nu * nv).reshape(nv, nu); F = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    me.from_pydata(np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(), [], F.tolist()); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    at = me.color_attributes.new("col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.concatenate([col_.reshape(-1, 3), np.ones((nu * nv, 1))], 1).astype(np.float32).ravel()); q = me.attributes.new("zari", "FLOAT", "POINT"); q.data.foreach_set("value", zari.astype(np.float32).ravel())
    me.materials.append(mat or MAT); o = bpy.data.objects.new("cloth", me); S.collection.objects.link(o); return o
def quad(tl, tr, br, bl, col, z, **k):
    p = [np.array(q, float) for q in (tl, tr, br, bl)]
    def P(u, v): f = lambda i: (p[0][i] * (1 - u) + p[1][i] * u) * (1 - v) + (p[3][i] * (1 - u) + p[2][i] * u) * v; return f(0), f(1)
    return sheet(P, col, z, **{"puff": .02, "wr": .006, "nu": 90, "nv": 90, **k})
def tube(pts, r, h, z=0.0, mat=None):
    """A rounded cord or ribbed edge along points."""
    pts = np.array(pts, float); d = np.gradient(pts, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; n = np.stack([-d[:, 1], d[:, 0]], 1); k = 13; ang = np.linspace(0, pi, k); c = lin(h)
    def P(u, v): return None
    V = [(pts[i, 0] + n[i, 0] * r * math.cos(t), pts[i, 1] + n[i, 1] * r * math.cos(t), z + r * .75 * math.sin(t)) for i in range(len(pts)) for t in ang]; F = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(len(pts) - 1) for j in range(k - 1)]
    ox, oy, s, ro, oz = AT; V = [(ox + s * (x * math.cos(ro) - y * math.sin(ro)), oy + s * (x * math.sin(ro) + y * math.cos(ro)), oz + s * w) for x, y, w in V]
    me = bpy.data.meshes.new("cord"); me.from_pydata(V, [], F); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); at = me.color_attributes.new("col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.tile(np.append(c, 1), len(V)).astype(np.float32)); me.attributes.new("zari", "FLOAT", "POINT")
    me.materials.append(mat or MAT); o = bpy.data.objects.new("cord", me); S.collection.objects.link(o)
def button(x, y, z, h, r=.035, metal=0):
    t = np.linspace(0, tau, 25); [tube([(x + q * math.cos(w), y + q * math.sin(w)) for w in t], r * .5, h, z, BRASS if metal else PLASTIC) for q in (r * .6, r * .18)]
PLASTIC, BRASS = cloth("plastic", .3, 0, 0), cloth("brass", .3, 0, 0); next(n for n in BRASS.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Metallic"].default_value = 1; [BRASS.node_tree.links.remove(l) for l in list(BRASS.node_tree.links) if l.to_socket.name == "Metallic"]

# ---- pieces of a garment ----
def torso(col, side, length, neck=(.36, .3), kind="round", slope=.28, top=0.0, z=.03, fold=None, back=None, hem=0.0, **k):
    """side: points (distance from the top, half width). neck: half width and depth."""
    half = curve(side); nw, nd = neck
    def P(u, v, nd=nd, kind=kind):
        s0 = 2 * u - 1; w0 = half(0); x0 = s0 * w0; r = np.clip(np.abs(x0) / nw, 0, 1); dip = nd * (np.sqrt(1 - r**2) if kind == "round" else 1 - r if kind == "v" else np.minimum(1, (1 - r) * 9))
        t = top - np.where(np.abs(x0) < nw, dip, slope * (np.abs(x0) - nw)); b = top - length - hem * (1 - s0**2); y = t + (b - t) * v; return s0 * half(np.clip((top - y) - slope * 0, 0, length)) if False else s0 * half(v * length), y
    if back: sheet(lambda u, v: P(u, v, .07, "round"), solid(back), z - .02, wr=.004, puff=.01, nv=200, nu=200)
    sheet(P, col, z, fold=fold, **k); s = np.linspace(-nw, nw, 121); r = np.abs(s) / nw
    return np.stack([s, top - nd * (np.sqrt(np.clip(1 - r**2, 0, 1)) if kind == "round" else 1 - r)], 1)
def sleeves(col, shoulder, pit, cuff_out, cuff_in, z=.015, bend=.05, both=True, **k):
    for m in ((1, -1) if both else (1,)):
        A, B, C, D = [np.array(p, float) for p in (shoulder, pit, cuff_in, cuff_out)]
        def P(u, v, m=m): o = [A[i] + (D[i] - A[i]) * v for i in (0, 1)]; n = [B[i] + (C[i] - B[i]) * v for i in (0, 1)]; q = bend * np.sin(pi * v); return m * (o[0] * (1 - u) + n[0] * u + q), o[1] * (1 - u) + n[1] * u + q * .5
        sheet(P, col, z, **{"puff": .06, "wr": .035, "nu": 150, "nv": 220, "seed": 11 + m, "way": (.6, 1.0), **k})
def collar(col, w, z=.1, drop=.3, stand=.1, spread=.2):
    quad((-w, .06), (w, .06), (w * .92, -stand), (-w * .92, -stand), col, z - .03)
    for m in (1, -1): quad((m * w * 1.04, .07), (m * .02, -drop * .42), (m * (.02 + spread * 1.1), -drop - .12), (m * w * 1.32, -drop * .62), col, z, puff=.035)
def placket(col, top, bottom, n, h, w=.085, z=.09, first=.12, metal=0):
    quad((-w, top), (w, top), (w, bottom), (-w, bottom), col, z, puff=.012, nv=200); [button(0, top - first - i * (top - bottom - first - .15) / max(1, n - 1), z + .02, h, metal=metal) for i in range(n)]
def pleats(n, a0, a1, start=0.0, seed=3):
    def f(u, v):
        s = np.clip((v - start) / (1 - start), 0, 1); q = u * n + .9 * noise(u * 5, v * .8, seed) + .25 * np.sin(v * 3 + u * 9); w = np.abs((q % 1) - .5) * 2; return (a0 + (a1 - a0) * s) * smooth(w) * (v >= start) * smooth(s * 8 + .15)
    return f
def dark(h, k=.7): return "#" + "".join(f"{int(int(h[i:i + 2], 16) * k):02x}" for i in (1, 3, 5))
def light(h, k=.5): return "#" + "".join(f"{int(255 - (255 - int(h[i:i + 2], 16)) * k):02x}" for i in (1, 3, 5))
GOLD = "#e0b45a"
def use(m): global MAT; MAT = m

# ---- garments ----
def tee(c, print_=None, rib=None, long=False, k=1.0):
    use(KNIT); f = print_(solid(c)) if print_ else solid(c); rib = rib or dark(c, .88)
    if long: sleeves(f, (.99, 1.24), (.98, .35), (1.72, -1.05), (1.3, -1.2)); [quad((m * 1.72, -1.02), (m * 1.3, -1.17), (m * 1.36, -1.38), (m * 1.72, -1.25), solid(rib), .03, puff=.05) for m in (1, -1)]
    else: sleeves(f, (.99, 1.24), (.98, .35), (1.72, .42), (1.38, .05), wr=.025)
    n = torso(f, [(0, 1.0), (.5, .97), (.95, 1.04), (2.0, 1.02), (3.0, 1.05)], 2.95, (.4, .3), top=1.42, back=dark(c, .6)); tube(n * [1.04, 1] + [0, -.02], .05, rib, .06); return f
def polo(c):
    f = tee(c); quad((-.08, 1.14), (.08, 1.14), (.08, .42), (-.08, .42), solid(c), .09); [button(0, y, .11, "#f3efe6", .03) for y in (.95, .72, .5)]; AT[1] += 1.42 * AT[2]; collar(solid(dark(c, .92)), .37, .11, .22, .1); AT[1] -= 1.42 * AT[2]
def shirt(c, print_=None, short=False, buttons="#f4f0e8", m=LINEN, kurta=0.0):
    use(m); f = print_(solid(c)) if print_ else solid(c); L = 3.05 + kurta
    if short: sleeves(f, (.99, 1.24), (.99, .3), (1.78, .22), (1.4, -.05), wr=.04)
    else: sleeves(f, (.99, 1.24), (.99, .3), (1.66, -1.2), (1.27, -1.3), wr=.05); [quad((s * 1.68, -1.17), (s * 1.25, -1.28), (s * 1.29, -1.55), (s * 1.69, -1.44), f, .05, puff=.045) for s in (1, -1)]
    torso(f, [(0, 1.0), (.5, .97), (.95, 1.06), (2.0, 1.03 + kurta * .05), (L, 1.08 + kurta * .16)], L, (.36, .26), "v", top=1.42, back=dark(c, .6), hem=0 if kurta else .16, wr=.05); return f
def linen_shirt(c, print_=None, short=False):
    f = shirt(c, print_, short); placket(f, 1.18, -1.68, 6, "#f4f0e8"); quad((.32, .72), (.76, .72), (.76, .22), (.32, .22), f, .1, puff=.012); AT[1] += 1.42 * AT[2]; collar(f, .36, .12); AT[1] -= 1.42 * AT[2]
def mens_kurta(c):
    f = shirt(c, None, kurta=.75); quad((-.1, 1.2), (.1, 1.2), (.1, .1), (-.1, .1), f, .1); [button(0, y, .12, GOLD, .035, 1) for y in (1.0, .7, .4)]; AT[1] += 1.42 * AT[2]; s = np.linspace(-.37, .37, 60); tube(np.stack([s, .02 - .3 * (1 - np.abs(s) / .37) ** .8], 1), .075, dark(c, .94), .07); AT[1] -= 1.42 * AT[2]
def nehru(c):
    use(LINEN); f = solid(c); torso(f, [(0, .86), (.45, .8), (.95, 1.02), (2.0, .98), (3.0, 1.06)], 2.9, (.32, .24), "v", top=1.42, back=dark(c, .6), wr=.03, puff=.08); placket(f, 1.18, -1.42, 5, GOLD, metal=1); s = np.linspace(-.34, .34, 60); tube(np.stack([s, 1.45 - .28 * (1 - np.abs(s) / .34) ** .8], 1), .09, c, .08)
    [quad((m * .3, -.55), (m * .8, -.5), (m * .8, -.6), (m * .3, -.65), solid(dark(c, .85)), .1) for m in (1, -1)]; quad((.36, .5), (.72, .54), (.72, .46), (.36, .42), solid(dark(c, .85)), .1)
def hoodie(c):
    use(KNIT); f = solid(c); sleeves(f, (1.01, 1.15), (1.02, .2), (1.78, -1.0), (1.3, -1.15), puff=.12, wr=.05); [quad((s * 1.76, -.98), (s * 1.32, -1.13), (s * 1.36, -1.36), (s * 1.72, -1.23), solid(dark(c, .88)), .06, puff=.07) for s in (1, -1)]
    torso(f, [(0, 1.02), (.5, 1.0), (.95, 1.1), (2.0, 1.1), (2.75, 1.04)], 2.72, (.42, .34), top=1.32, back=dark(c, .5), puff=.12, wr=.05); quad((-1.05, -1.36), (1.05, -1.36), (1.0, -1.62), (-1.0, -1.62), solid(dark(c, .88)), .08, puff=.08, nu=200)
    quad((-.55, -.35), (.55, -.35), (.78, -1.1), (-.78, -1.1), f, .16, puff=.03, nu=200)
    for m in (1, -1): sheet(lambda u, v, m=m: (m * (.02 + (.46 + .2 * np.sin(pi * v)) * u + .02), 1.98 - .3 * (u ** 2) - v * (1.0 - .35 * u)), f, .13, puff=.13, wr=.04, nu=140, nv=160); tube([(m * (.12 + .02 * math.sin(i / 5)), 1.0 - i * .02) for i in range(42)], .022, "#f0ece2", .27)
def trousers(c, m, wide=.0, denim=False, length=3.6, fold=None, print_=None, seam=True):
    use(m); f = print_(solid(c)) if print_ else solid(c)
    if denim: base = f; f = lambda x, y, u, v: (lambda q: (q[0] * (1 + .55 * np.exp(-((u - .5) / .2) ** 2) * smooth(v * 3) * smooth((1 - v) * 2))[..., None], q[1]))(base(x, y, u, v))
    for s in (1, -1):
        L = curve([(0, .0), (.28, -.05), (.45, .06 - wide * .1), (1, .16 - wide * .3)]); R = curve([(0, .74), (.25, .92), (.5, .86 + wide * .5), (1, .72 + wide)])
        sheet(lambda u, v, s=s: (s * (L(v) * (1 - u) + R(v) * u), 1.7 - v * length + .02 * u), f, .03 if s > 0 else .05, puff=.07, wr=.05, fold=fold, seed=20 + s, nu=200, nv=380)
        if seam: tube([(s * (R(t) - .02) if False else s * (R(t) - .035), 1.7 - t * length) for t in np.linspace(.03, 1, 80)], .012, dark(c, .75), .06)
    quad((-.76, 1.84), (.76, 1.84), (.77, 1.62), (-.77, 1.62), solid(c), .11, puff=.03, nu=200)
    if seam: tube([(.0, 1.62), (.02, 1.2), (.0, .8)], .014, dark(c, .7), .11); [tube([(s * .3, 1.6), (s * .36, 1.42), (s * .55, 1.28), (s * .84, 1.24)], .013, "#c98b3a" if denim else dark(c, .75), .115) for s in (1, -1)]; button(0, 1.73, .14, "#b98a4a" if denim else dark(c, .6), .05, denim)
    if denim: [tube([(s * .19, -1.76), (s * .7, -1.76)], .012, "#c98b3a", .145) for s in (1, -1)]
def palazzo(c): trousers(c, COTTON, .62, fold=pleats(9, .03, .13), seam=False, print_=lambda f: over(over(f, band(.93, .945), GOLD, .9), band(.955, .985), GOLD, .9))
def kurta(c, motif, trim):
    use(COTTON); f = over(over(over(solid(c), flowers(.3, .05, 5, 2, 0), motif), band(.925, .94), trim), leafs(.965, .035, 26), trim); g = over(solid(c), flowers(.3, .05, 5, 2, 0), motif)
    sleeves(over(g, band(.9, .97), trim), (.87, 1.57), (.88, .7), (1.52, -.3), (1.14, -.44), wr=.03); n = torso(f, [(0, .88), (.45, .84), (.9, .92), (1.5, .86), (2.6, 1.05), (3.9, 1.22)], 3.72, (.36, .42), top=1.72, back=dark(c, .6), wr=.04); tube(n, .035, trim, .08)
    quad((-.11, 1.28), (.11, 1.28), (.11, .42), (-.11, .42), over(solid(trim), flowers(.1, .03, 4, 4, 0), c), .1); [button(0, y, .115, c, .03) for y in (1.15, .95, .75, .55)]
def anarkali(c, trim=GOLD):
    use(SILK); f = over(over(over(over(solid(c), flowers(.34, .045, 6, 3, 0), trim, .9), band(.9, .912), trim, .95), leafs(.945, .045, 34), trim, .95), band(.972, .996), trim, .95)
    sleeves(over(solid(c), band(.86, .97), trim, .95), (.77, 1.64), (.78, .86), (1.5, -.12), (1.2, -.28), wr=.03, puff=.05); sheet(lambda u, v: ((2 * u - 1) * curve([(0, .62), (.25, .95), (.6, 1.42), (1, 1.72)])(v), .52 - v * (2.42 + .16 * (1 - (2 * u - 1) ** 2))), f, .03, puff=.05, wr=.02, fold=pleats(15, .05, .17), nu=520, nv=360)
    n = torso(over(solid(c), flowers(.17, .04, 6, 3, 0), trim, .95), [(0, .78), (.4, .74), (.8, .8), (1.24, .62)], 1.24, (.36, .4), top=1.76, back=dark(c, .6), z=.1, wr=.02); tube(n, .04, trim, .14, BRASS); quad((-.63, .58), (.63, .58), (.64, .44), (-.64, .44), over(solid(trim), leafs(.5, .5, 14), c), .15, nu=200, mat=BRASS if False else None)
def lehenga(c, blouse, trim=GOLD):
    use(SILK); f = over(over(over(over(solid(c), flowers(.36, .06, 6, 3, 0), trim, .95), band(.76, .775), trim, .95), leafs(.84, .085, 30), trim, .95), band(.92, .995), trim, .95)
    sheet(lambda u, v: ((2 * u - 1) * curve([(0, .6), (.3, 1.05), (.7, 1.55), (1, 1.84)])(v), .3 - v * (2.2 + .2 * (1 - (2 * u - 1) ** 2))), f, .03, puff=.05, wr=.02, fold=pleats(18, .05, .18), nu=560, nv=340); quad((-.62, .38), (.62, .38), (.62, .2), (-.62, .2), solid(trim), .16, nu=200, mat=BRASS)
    b = over(solid(blouse), flowers(.16, .04, 6, 5, 0), trim, .95); sleeves(over(b, band(.8, .96), trim, .95), (.73, 1.8), (.72, 1.08), (1.22, 1.02), (.96, .84), puff=.05, wr=.02); n = torso(over(b, band(.9, .99), trim, .95), [(0, .74), (.35, .7), (.7, .76), (1.12, .64)], 1.12, (.4, .42), top=1.9, back=dark(blouse, .6), z=.06, wr=.02); tube(n, .035, trim, .1, BRASS)
def saree(c, border, trim=GOLD):
    use(SILK); side = lambda f: over(over(over(f, lambda x, y, u, v: edge(np.maximum(u - .2, -u), .004), border), lambda x, y, u, v: edge(np.abs(u - .2) - .008, .004), trim, .95), lambda x, y, u, v: edge(np.hypot((u - .1) / .055, ((v * 15) % 1 - .5) * 1.5) - .55, .1), trim, .95)
    f = side(over(solid(c), flowers(.28, .05, 5, 3, 0), trim, .95))
    for i in range(3): d = .05 * i; sheet(lambda u, v, d=d: (-1.35 + d * .6 + 2.6 * u, 1.75 - d - 3.4 * v), f, .02 + i * .06, puff=.06, wr=.018, seed=i, nu=360, nv=360)
    p = over(over(over(solid(border), stripes(9, .16, 1), trim, .95), band(.86, .985), trim, .95), leafs(.925, .1, 12), border)
    sheet(lambda u, v: (.5 + (u - .5) * (.75 + .85 * v) + .12 * v, 1.95 - 3.75 * v + .1 * (2 * u - 1) ** 2), p, .22, puff=.05, wr=.012, fold=pleats(7, .1, .15), nu=360, nv=360)
def dupatta(c, trim, print_=None):
    use(SILK); f = print_(solid(c)) if print_ else over(solid(c), flowers(.3, .06, 6, 6, 0), trim, .9); f = over(over(f, band(.9, .985), trim, .95), leafs(.94, .07, 9), c)
    for s, x, L, z in ((-1, -.42, 3.6, .02), (1, .48, 3.2, .1)): sheet(lambda u, v, s=s, x=x, L=L: (x + (u - .5) * (.75 + .55 * v) + s * .22 * v, 1.8 - L * v), f, z, puff=.05, wr=.02, fold=pleats(6, .11, .1, seed=8 + s), nu=300, nv=360); [tube([(x + s * .22 + (q / 14 - .5) * 1.28, 1.8 - L + .02), (x + s * .22 + (q / 14 - .5) * 1.3, 1.8 - L - .16)], .018, trim, z) for q in range(15)]
    sheet(lambda u, v: (-.85 + 1.75 * u, 1.72 + .3 * np.sin(pi * u) - v * .5 + .1 * np.sin(pi * u) * v), f if print_ else solid(c), .2, puff=.12, wr=.03, fold=lambda u, v: .07 * smooth(np.abs((v * 4 + .5 * u) % 1 - .5) * 2), nu=260, nv=160)
def midi(c, petal, leaf):
    use(COTTON); f = over(over(over(solid(c), flowers(.42, .115, 5, 7, .22), petal), flowers(.42, .115, 5, 7, .22, core=True), "#f0c860"), flowers(.31, .05, 2, 12, .3, .35), leaf)
    [sheet(lambda u, v, y=y, a=a, b=b, L=L: ((2 * u - 1) * (a + (b - a) * smooth(v)), y - v * L - .05 * (1 - (2 * u - 1) ** 2)), f, z, puff=.05, wr=.02, fold=pleats(n, .06, .11, seed=n), nu=460, nv=200) for y, a, b, L, z, n in ((-.75, 1.12, 1.42, 1.2, .02, 15), (.35, .64, 1.14, 1.2, .06, 11))]
    sleeves(f, (.77, 1.65), (.76, .9), (1.32, .72), (1.02, .56), puff=.12, wr=.05, fold=pleats(4, .03, .05)); n = torso(f, [(0, .78), (.4, .74), (.8, .8), (1.42, .64)], 1.42, (.38, .5), "v", top=1.76, back=dark(c, .7), z=.1, wr=.03); tube(n, .03, c, .13); quad((-.65, .42), (.65, .42), (.66, .3), (-.66, .3), solid(petal), .18, nu=200)
def top(c, trim):
    use(COTTON); f = solid(c); sleeves(f, (.85, 1.23), (.86, .4), (1.62, -.05), (1.2, -.3), puff=.14, wr=.05, fold=pleats(5, .03, .07)); [tube([(m * 1.62, -.02), (m * 1.2, -.29)], .05, trim, .1) for m in (1, -1)]
    n = torso(over(f, lambda x, y, u, v: flowers(.13, .045, 5, 4, 0)(x, y, u, v) * (np.abs(x) < .42) * (y > .05), trim), [(0, .86), (.45, .8), (.9, .9), (1.6, .96), (2.4, 1.16)], 2.4, (.42, .4), top=1.36, back=dark(c, .7), wr=.05, fold=lambda u, v: pleats(11, 0, .07, .35)(u, v)); tube(n, .035, trim, .08)
def frock(c, dot, sash):
    use(COTTON); f = over(solid(c), flowers(.24, .06, 0, 7, 0), dot); sheet(lambda u, v: ((2 * u - 1) * (.72 + .85 * smooth(v)), .25 - v * 1.75 - .1 * (1 - (2 * u - 1) ** 2)), over(f, band(.93, .96), sash), .02, puff=.06, wr=.02, fold=pleats(13, .07, .15), nu=460, nv=260)
    sleeves(f, (.79, 1.38), (.78, .66), (1.24, .74), (1.0, .5), puff=.15, wr=.04, fold=pleats(4, .03, .05)); n = torso(f, [(0, .8), (.4, .76), (.8, .84), (1.3, .74)], 1.3, (.38, .3), top=1.5, back=dark(c, .7), z=.08); tube(n, .04, sash, .11); quad((-.76, .34), (.76, .34), (.77, .14), (-.77, .14), solid(sash), .17, nu=200)
    [sheet(lambda u, v, m=m: (m * (.05 + .42 * u), .24 + (v - .5) * (.1 + .32 * u)), solid(sash), .22, puff=.07, wr=.03, nu=90, nv=90) for m in (1, -1)]; button(0, .24, .32, sash, .09)
def tote(c, ink):
    use(LINEN); f = over(solid(c), lambda x, y, u, v: np.maximum(edge(np.abs(np.hypot(x, y + .45) - .52) - .02), edge(np.hypot(x, y + .45) - .36 * (.55 + .45 * np.cos(8 * np.arctan2(y + .45, x))))), ink); [tube([(m_ * .5 + .0 * t, y) if False else (.46 * math.cos(t), .75 + h * math.sin(t) ** .7) for t in np.linspace(.001, pi - .001, 80)], .065, c, z) for h, z, m_, y in ((1.15, .02, 1, 0), (1.0, .1, 1, 0))]
    sheet(lambda u, v: ((2 * u - 1) * (1.12 + .05 * np.sin(pi * v)), .78 - v * 2.35), f, .06, puff=.12, wr=.05); quad((-1.12, .8), (1.12, .8), (1.13, .58), (-1.13, .58), solid(dark(c, .94)), .15, puff=.02, nu=200); [quad((m * .54, .62), (m * .38, .62), (m * .38, .36), (m * .54, .36), solid(dark(c, .94)), .19) for m in (1, -1)]

STRIPE = lambda h, n=3.2, w=.42: (lambda f: over(f, stripes(n, w, 1), h)); CHECK = lambda h, k: (lambda f: over(over(over(f, stripes(2.6, .3, 0), h), stripes(2.6, .3, 1), h), lambda x, y, u, v: stripes(2.6, .3, 0)(x, y, u, v) * stripes(2.6, .3, 1)(x, y, u, v), k))
FINE = lambda h: (lambda f: over(f, stripes(9, .22, 0), h))
JOBS = [  # name, model with its colours, size, how far down
    ("block-print-kurta", {"indigo": lambda: kurta("#2c3f73", "#f1ead9", "#d9a441"), "rust": lambda: kurta("#b4512f", "#f6e6cf", "#33405c"), "green": lambda: kurta("#3f6650", "#f1ead9", "#e0b45a")}, 1.0, .1),
    ("festive-anarkali", {"maroon": lambda: anarkali("#7a1730"), "teal": lambda: anarkali("#0f5a5e"), "mustard": lambda: anarkali("#c98a1b", "#8c1f35")}, 1.0, .1),
    ("banarasi-saree", {"red": lambda: saree("#a3172b", "#5e0f22"), "green": lambda: saree("#1d5c43", "#7a1730"), "pink": lambda: saree("#d5467a", "#5a2a6b")}, 1.0, -.05),
    ("mirror-work-lehenga", {"pink": lambda: lehenga("#cf3d6d", "#1f4f52"), "navy": lambda: lehenga("#24315f", "#b0274a")}, 1.0, .12),
    ("zari-dupatta", {"mustard": lambda: dupatta("#d79a26", "#8f1f3a"), "pink": lambda: dupatta("#e0799a", GOLD), "teal": lambda: dupatta("#17686b", GOLD)}, 1.0, .05),
    ("floral-midi-dress", {"cream": lambda: midi("#f1e8d6", "#cf5a55", "#5f8260"), "blue": lambda: midi("#9db9d6", "#f7f1e6", "#3f5f86"), "black": lambda: midi("#26262b", "#e59aa0", "#7d9a78")}, 1.0, .1),
    ("embroidered-top", {"white": lambda: top("#f3efe7", "#3a5b8c"), "yellow": lambda: top("#e9bd52", "#f8f2e4"), "coral": lambda: top("#df7b63", "#f8f2e4")}, 1.15, -.0),
    ("pleated-maxi-skirt", {"white": lambda: palazzo("#efe9dc"), "black": lambda: palazzo("#2a2a2e"), "green": lambda: palazzo("#4c6b54")}, .96, .05),
    ("linen-shirt", {"white": lambda: linen_shirt("#f2eee5"), "blue": lambda: linen_shirt("#8eabc9"), "olive": lambda: linen_shirt("#7b7f55")}, 1.05, .1),
    ("checked-shirt", {"red": lambda: linen_shirt("#efe6d8", CHECK("#c97068", "#93302f")), "blue": lambda: linen_shirt("#eef0ee", CHECK("#7d9cc4", "#2f4d80"))}, 1.05, .1),
    ("everyday-tee", {"rust": lambda: tee("#b8583a"), "white": lambda: tee("#f4f2ed"), "black": lambda: tee("#26262a"), "green": lambda: tee("#5c7660")}, 1.1, .05),
    ("striped-tee", {"navy": lambda: tee("#f2eee4", STRIPE("#28355c"), "#28355c", True), "red": lambda: tee("#f2eee4", STRIPE("#b03a36"), "#b03a36", True)}, 1.08, .05),
    ("pique-polo", {"navy": lambda: polo("#27355a"), "maroon": lambda: polo("#74253a"), "sage": lambda: polo("#9db19a")}, 1.1, .0),
    ("straight-jeans", {"blue": lambda: trousers("#4a6a96", DENIM, .02, True), "indigo": lambda: trousers("#27375a", DENIM, .02, True), "black": lambda: trousers("#2b2c30", DENIM, .02, True)}, .98, .05),
    ("cotton-chinos", {"khaki": lambda: trousers("#c0a477", COTTON), "olive": lambda: trousers("#676b48", COTTON), "navy": lambda: trousers("#2e3a5a", COTTON)}, .98, .05),
    ("mens-festive-kurta", {"cream": lambda: mens_kurta("#efe3c8"), "maroon": lambda: mens_kurta("#7c2136"), "blue": lambda: mens_kurta("#5f86b0")}, .92, .32),
    ("nehru-jacket", {"navy": lambda: nehru("#27355a"), "olive": lambda: nehru("#686c49"), "maroon": lambda: nehru("#74253a")}, 1.12, .05),
    ("fleece-hoodie", {"grey": lambda: hoodie("#a9aaad"), "navy": lambda: hoodie("#2c3a60"), "mustard": lambda: hoodie("#d09a35")}, 1.0, -.12),
    ("kids-stripe-tee", {"yellow": lambda: tee("#f0c24f", STRIPE("#fbf3df", 2.6, .4)), "blue": lambda: tee("#6fa3cf", STRIPE("#f6f3ea", 2.6, .4))}, 1.02, .05),
    ("kids-twirl-frock", {"pink": lambda: frock("#ee9db0", "#fbf0ee", "#c23a5e"), "mint": lambda: frock("#a5d3c0", "#fbf7ee", "#e2795c")}, 1.15, .05),
    ("canvas-tote", {"natural": lambda: tote("#e6d9bd", "#2f5a50"), "black": lambda: tote("#2b2b2e", "#efe3c8")}, 1.1, -.1),
]
S.render.engine = "CYCLES"; c = S.cycles; c.samples = SAMPLES; c.use_denoising = True; c.max_bounces = 5; c.caustics_refractive = c.caustics_reflective = False
try:
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices(); [setattr(d, "use", True) for d in p.devices]; c.device = "GPU"
except Exception as e: print("CPU:", e)
S.view_settings.view_transform = "Standard"; S.render.image_settings.file_format = "PNG"; w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = (.95, .97, 1, 1); bg.inputs[1].default_value = .4
FLOOR = bpy.data.materials.new("floor"); FLOOR.use_nodes = True; next(n for n in FLOOR.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (*lin("#d9d5cd"), 1); next(n for n in FLOOR.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Roughness"].default_value = .9
def fresh():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    me = bpy.data.meshes.new("f"); me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); me.materials.append(FLOOR); S.collection.objects.link(bpy.data.objects.new("f", me))
    for loc, size, e in (((-7, 5, 5.5), 2.6, 700), ((6, -3, 8), 6, 190)): l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = size; o = bpy.data.objects.new("l", l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
def shoot(name, x=0.0, y=0.0, wide=4.6, W=SIZE, H=SIZE):
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = wide; o = bpy.data.objects.new("c", cam); S.collection.objects.link(o); o.location = (x, y, 20); S.camera = o; S.render.resolution_x, S.render.resolution_y = W, H
    S.render.filepath = os.path.join(OUT, name + ".png"); bpy.ops.render.render(write_still=True)
def lay(f, x=0.0, y=0.0, k=1.0, turn=0.0, z=0.0): AT[:] = [x, y, k, math.radians(turn), z]; f()
MODEL = {n: m for n, m, _, _ in JOBS}
for name, looks, k, down in JOBS:
    if ONLY and name not in ONLY: continue
    for i, (colour, f) in enumerate(looks.items()):
        if QUICK and i: break
        fresh(); lay(f, 0, down * .8, k); shoot(f"{name}-{colour}")
        if not i and not QUICK: shoot(f"{name}-{colour}-2", .12, .75, 2.3)
# Wide pictures for the homepage slider: the words sit on the empty left side.
def wide(name, *pieces):
    if ONLY and name not in ONLY: return
    fresh(); [lay(MODEL[n][c], *at) for n, c, *at in pieces]; shoot(name, 0, 0, 9.6, int(SIZE * 1.92), int(SIZE * .8))
wide("hero-festive", ("banarasi-saree", "green", 3.9, .1, .85, -14, 0), ("festive-anarkali", "maroon", 1.75, .1, .98, 7, .12))
wide("hero-summer", ("linen-shirt", "blue", 3.75, .1, 1.0, -9, 0), ("floral-midi-dress", "cream", 1.55, .05, .98, 6, .12))
wide("hero-everyday", ("straight-jeans", "blue", 3.8, -.1, .95, -12, 0), ("everyday-tee", "rust", 1.9, .15, 1.0, 6, .12))
