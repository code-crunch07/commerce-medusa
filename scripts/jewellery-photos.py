"""Makes the sample jewellery photos. Run: blender -b -P scripts/jewellery-photos.py -- OUT_FOLDER [size] [samples] [only,these,names]
Everything is modelled here, so the pictures are free to use."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index("--") + 1:]
OUT, SIZE, SAMPLES = a[0], int(a[1]) if len(a) > 1 else 1000, int(a[2]) if len(a) > 2 else 96
ONLY = set(a[3].split(",")) if len(a) > 3 else None
pi, tau = math.pi, math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def mat(name, color, metallic=0.0, rough=0.2, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Metallic"].default_value = metallic; b.inputs["Roughness"].default_value = rough
    for k, v in kw.items():
        n = k.replace("_", " ")
        if n in b.inputs: b.inputs[n].default_value = v
    return m
def stone(name, color, ior=2.1):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o, g, r, x = t.nodes.new("ShaderNodeOutputMaterial"), t.nodes.new("ShaderNodeBsdfGlass"), t.nodes.new("ShaderNodeBsdfGlossy"), t.nodes.new("ShaderNodeMixShader")
    g.inputs["Color"].default_value = (*color, 1); g.inputs["IOR"].default_value = ior; g.inputs["Roughness"].default_value = 0
    r.inputs["Color"].default_value = (*[min(1, c * .5 + .5) for c in color], 1); r.inputs["Roughness"].default_value = .02; x.inputs[0].default_value = .28
    t.links.new(g.outputs[0], x.inputs[1]); t.links.new(r.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); return m
METAL = {"yellow": mat("yellow", (1.0, .66, .24), 1, .13), "white": mat("white", (.86, .86, .87), 1, .1), "rose": mat("rose", (.95, .55, .42), 1, .13)}
STONE = {"diamond": stone("diamond", (1, 1, 1)), "ruby": stone("ruby", (.75, .01, .05), 1.77), "emerald": stone("emerald", (.01, .45, .16), 1.6), "sapphire": stone("sapphire", (.03, .08, .6), 1.77)}
PEARL = mat("pearl", (.8, .74, .68), 0, .16, Coat_Weight=.6, Coat_Roughness=.05, Sheen_Weight=.2)
FLOOR = mat("floor", (.66, .6, .55), 0, .6)
BLACK = mat("card", (.01, .01, .01), 0, .9)
M = METAL["yellow"]

def obj(mesh, m, mtx=None, smooth=True):
    o = bpy.data.objects.new("part", mesh); S.collection.objects.link(o)
    if not mesh.materials: mesh.materials.append(m)
    if smooth:
        for p in mesh.polygons: p.use_smooth = True
    if mtx is not None: o.matrix_world = mtx
    return o
def finish(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free(); return me
def sweep(path, prof, closed=True, up=None):
    """Moves a cross-section along a path. path(t) gives a point, prof(t) a list of (x, y)."""
    n = len(path); bm = bmesh.new(); rows = []
    for i, p in enumerate(path):
        q, r = path[(i + 1) % n] if closed or i < n - 1 else p, path[i - 1] if closed or i else p
        d = (q - r).normalized(); u = (up(i) if callable(up) else Vector(up or (0, 0, 1))); s = d.cross(u).normalized(); u = s.cross(d)
        rows.append([bm.verts.new(p + s * x + u * y) for x, y in (prof(i / n) if callable(prof) else prof)])
    k = len(rows[0])
    for i in range(n if closed else n - 1):
        for j in range(k): bm.faces.new((rows[i][j], rows[i][(j + 1) % k], rows[(i + 1) % n][(j + 1) % k], rows[(i + 1) % n][j]))
    if not closed: bm.faces.new(rows[0]); bm.faces.new(rows[-1])
    return finish(bm)
def oval(w, h, k=20, p=2.0):
    f = lambda c: math.copysign(abs(c) ** (2 / p), c)
    return [(w * f(math.cos(tau * i / k)), h * f(math.sin(tau * i / k))) for i in range(k)]
def circle(R, n=160, plane="xz", c=(0, 0, 0), sq=1.0):
    c = Vector(c); P = []
    for i in range(n):
        x, y = R * math.cos(tau * i / n), R * sq * math.sin(tau * i / n)
        P.append(c + (Vector((x, 0, y)) if plane == "xz" else Vector((x, y, 0))))
    return P
def loop(R, w, h, plane="xz", c=(0, 0, 0), m=None, p=2.0, sq=1.0, n=160):
    P = circle(R, n, plane, c, sq); C = Vector(c)
    return obj(sweep(P, oval(w, h, p=p), True, (lambda i: (P[i] - C).normalized()) if plane == "xz" else (0, 0, 1)), m or M)
def ball(r, c, m, seg=40):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); return obj(finish(bm), m, Matrix.Translation(c))
_g = {}
def facing(d):
    d = Vector(d).normalized(); return d.to_track_quat("Z", "Y").to_matrix().to_4x4()
def gem(r, c, d=(0, 0, 1), m="diamond", oval_=1.0):
    if m not in _g:
        bm = bmesh.new(); n = 16; ring = lambda R, z, o=0: [bm.verts.new((R * math.cos(tau * (i + o) / n), R * math.sin(tau * (i + o) / n), z)) for i in range(n)]
        t, c1, g1, g2, p1 = ring(.56, .32), ring(.8, .2, .5), ring(1, .03), ring(1, -.03), ring(.55, -.42, .5); tip = bm.verts.new((0, 0, -.82)); bm.faces.new(t)
        for i in range(n):
            j = (i + 1) % n
            for f in ((t[i], t[j], c1[i]), (c1[i], c1[j], t[j]), (c1[i], g1[i], g1[j]), (c1[i], c1[i - 1], g1[i]), (g1[i], g1[j], g2[j], g2[i]), (g2[i], g2[j], p1[i]), (p1[i], p1[i - 1], g2[i]), (p1[i], p1[j], tip)): bm.faces.new(f)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); _g[m] = finish(bm)
    return obj(_g[m], STONE[m], Matrix.Translation(c) @ facing(d) @ Matrix.Diagonal((r, r * oval_, r, 1)), False)
def rod(p, q, r, m=None):
    p, q = Vector(p), Vector(q); d = q - p; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=r, radius2=r, depth=d.length)
    return obj(finish(bm), m or M, Matrix.Translation((p + q) / 2) @ facing(d))
def setting(r, c, d=(0, 0, 1), m="diamond", n=4, oval_=1.0, drop=1.0):
    """A stone held by claws."""
    c = Vector(c); F = Matrix.Translation(c) @ facing(d); gem(r, c, d, m, oval_)
    for i in range(n):
        t = tau * (i + .5) / n; x, y = math.cos(t), math.sin(t) * oval_
        top, bot = F @ Vector((x * r * .97, y * r * .97, r * .16)), F @ Vector((x * r * .42, y * r * .42, -r * drop)); rod(bot, top, r * .085); ball(r * .11, top, M, 16)
    P = [F @ Vector((math.cos(tau * i / 48) * r * .62, math.sin(tau * i / 48) * r * .62 * oval_, -r * .55)) for i in range(48)]
    obj(sweep(P, oval(r * .06, r * .06, 10), True, tuple(F.to_3x3() @ Vector((0, 0, 1)))), M)
def bezel(r, c, d=(0, 0, 1), m="diamond"):
    c = Vector(c); F = Matrix.Translation(c) @ facing(d); gem(r, c, d, m)
    P = [F @ Vector((math.cos(tau * i / 40) * r * 1.06, math.sin(tau * i / 40) * r * 1.06, -r * .12)) for i in range(40)]
    obj(sweep(P, oval(r * .12, r * .3, 12), True, tuple(F.to_3x3() @ Vector((0, 0, 1)))), M)
def chain(P, r=.05, closed=False, w=.012):
    """Oval links along a path, every second one turned."""
    bm = bmesh.new(); L = [Vector((math.cos(tau * i / 20) * r * 1.35, math.sin(tau * i / 20) * r * .8, 0)) for i in range(20)]; bm.free(); link = sweep(L, oval(w, w, 8), True, (0, 0, 1))
    d = [0]
    for i in range(1, len(P)): d.append(d[-1] + (P[i] - P[i - 1]).length)
    n = int(d[-1] / (r * 1.95)); j = 0
    for k in range(n + 1):
        s = d[-1] * k / n
        while j < len(P) - 2 and d[j + 1] < s: j += 1
        f = (s - d[j]) / max(1e-6, d[j + 1] - d[j]); p = P[j].lerp(P[j + 1], f); t = (P[j + 1] - P[j]).normalized(); z = Vector((0, 0, 1)); y = z.cross(t).normalized(); z = t.cross(y)
        obj(link, M, Matrix.Translation(p) @ Matrix((t, y, z)).transposed().to_4x4() @ Matrix.Rotation(pi / 4 if k % 2 else -pi / 4, 4, "X"))
def drape(w=1.55, top=1.75, low=-1.1, z=.06, n=300):
    """A necklace laid flat, closing behind the top of the picture."""
    P = []
    for i in range(n):
        t = -1 + 2 * i / (n - 1); x = w * math.sin(t * pi / 2) * (1 - .12 * abs(t) ** 6); P.append(Vector((x, low + (top - low) * abs(t) ** 2.3, z)))
    return P

# Rings stand upright; the finger goes through along y.
def r_solitaire(m="diamond"): loop(1, .1, .075); setting(.36, (0, 0, 1.36), m=m, n=6, drop=.95)
def r_halo(m="diamond"):
    loop(1, .1, .07); setting(.27, (0, 0, 1.33), m=m, n=4)
    for i in range(18): t = tau * i / 18; bezel(.052, (.385 * math.cos(t), .385 * math.sin(t), 1.33))
    pave(9, .055, .5)
def pave(n, r, a0, R=1.075):
    for s in (-1, 1):
        for i in range(n): t = pi / 2 + s * (a0 + i * r * 2.15 / R * 1.02); d = Vector((math.cos(t), 0, math.sin(t))); gem(r, d * (R - .005), d); [ball(r * .22, d * (R + .012) + Vector((math.cos(t + pi / 2), 0, math.sin(t + pi / 2))) * r * 1.07 + Vector((0, y, 0)), M, 12) for y in (-r * .75, r * .75)]
def r_band(): loop(1, .26, .07, p=3.2)
def r_eternity():
    loop(1, .14, .06, p=3)
    for i in range(34): t = tau * i / 34; d = Vector((math.cos(t), 0, math.sin(t))); gem(.092, d * 1.07, d); [ball(.022, d * 1.095 + Vector((-math.sin(t), 0, math.cos(t))) * .1 + Vector((0, y, 0)), M, 12) for y in (-.07, .07)]
def r_three(m="ruby"): loop(1, .1, .075); setting(.3, (0, 0, 1.33), m=m); [setting(.2, (s * .47, 0, 1.17), (s * .42, 0, 1)) for s in (-1, 1)]
def r_signet():
    P = circle(1, 200); obj(sweep(P, lambda t: oval(.13 + .33 * max(0, math.sin(tau * t)) ** 5, .07 + .06 * max(0, math.sin(tau * t)) ** 5, 28, 3.4), True, lambda i: P[i].normalized()), M)
def r_twist():
    for k in range(2):
        P = [Vector(((1 + .075 * math.cos(9 * t + k * pi)) * math.cos(t), .085 * math.sin(9 * t + k * pi), (1 + .075 * math.cos(9 * t + k * pi)) * math.sin(t))) for t in [tau * i / 360 for i in range(360)]]
        obj(sweep(P, oval(.068, .068, 14), True, lambda i, P=P: Vector((P[i].x, 0, P[i].z)).normalized()), M)
# Earrings are shown as a pair, seen from the front.
def pair(f, x=.85): [f(s * x) for s in (-1, 1)]
def e_studs(m="diamond"): pair(lambda x: setting(.5, (x, 0, .45), m=m, n=4), .75)
def e_hoops(): pair(lambda x: (loop(.72, .085, .085, "xy", (x, 0, .1)), ball(.1, (x, .72, .14), M)), .84)
def e_drops(): pair(lambda x: (bezel(.17, (x, .95, .2)), chain([Vector((x, .78 - i * .06, .12)) for i in range(9)], .045), ball(.36, (x, -.12, .36), PEARL, 64), ball(.075, (x, .27, .3), M)), .75)
def e_jhumka():
    def one(x):
        bezel(.16, (x, 1.15, .4), (0, -.25, 1), "ruby"); [ball(.045, (x + .25 * math.cos(tau * i / 14), 1.15 + .25 * math.sin(tau * i / 14), .37), M, 16) for i in range(14)]
        # The dome hangs down (-y); its rows of beads and pearls go round it.
        prof = [(.07, .82), (.13, .74), (.3, .62), (.46, .42), (.55, .18), (.58, 0), (.52, 0), (.4, .3), (.05, .6)]; bm = bmesh.new(); n = 72
        V = [[bm.verts.new((x + r * math.cos(tau * i / n), y - .02, .58 + r * math.sin(tau * i / n))) for i in range(n)] for r, y in prof]
        for a_, b_ in zip(V, V[1:]): [bm.faces.new((a_[i], a_[(i + 1) % n], b_[(i + 1) % n], b_[i])) for i in range(n)]
        obj(finish(bm), M); rod((x, .8, .58), (x, 1, .45), .03)
        for r, y, k, s in ((.575, .12, 44, .034), (.5, .32, 38, .03), (.35, .56, 28, .028)): [ball(s, (x + r * math.cos(tau * i / k), y, .58 + r * math.sin(tau * i / k)), M, 12) for i in range(k)]
        for i in range(24): t = tau * i / 24; ball(.07, (x + .55 * math.cos(t), -.1, .58 + .55 * math.sin(t)), PEARL, 24)
        for i in range(12): t = tau * i / 12; gem(.05, (x + .55 * math.cos(t), .22, .58 + .55 * math.sin(t)), (math.cos(t), .3, math.sin(t)), "ruby")
    pair(one, .82)
def e_huggies():
    def one(x):
        loop(.5, .12, .09, "xy", (x, 0, .13), p=3)
        for i in range(17): t = pi + pi * (i + .5) / 17; d = Vector((math.cos(t) * .6, math.sin(t) * .6, .8)); gem(.05, (x + .5 * math.cos(t), .5 * math.sin(t), .235), (d.x * .3, d.y * .3, 1))
    pair(one, .7)
# Necklaces and bracelets lie flat.
def n_solitaire(m="diamond"): chain(drape(), .042); setting(.3, (0, -1.38, .3), m=m); loop(.075, .02, .02, "xy", (0, -1.08, .1))
def n_pearl():
    P = drape(1.5, 1.8, -1.25); L = [0]; [L.append(L[-1] + (P[i] - P[i - 1]).length) for i in range(1, len(P))]; n = 45; j = 0
    for k in range(n):
        s = L[-1] * k / (n - 1)
        while j < len(P) - 2 and L[j + 1] < s: j += 1
        ball(.098, P[j] + Vector((0, 0, .05)), PEARL, 40)
def disc(r, h, c, m=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=r, radius2=r, depth=h); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6], offset=.025, segments=4, affect="EDGES"); return obj(finish(bm), m or M, Matrix.Translation(c), False)
def n_coin():
    chain(drape(), .042); loop(.08, .02, .02, "xy", (0, -1.08, .1)); disc(.42, .09, (0, -1.56, .1)); loop(.36, .025, .025, "xy", (0, -1.56, .15)); bezel(.09, (0, -1.56, .19))
    for i in range(12): t = tau * i / 12; rod((.16 * math.cos(t), -1.56 + .16 * math.sin(t), .15), ((.3 if i % 2 else .25) * math.cos(t), -1.56 + (.3 if i % 2 else .25) * math.sin(t), .15), .011)
def n_heart():
    chain(drape(), .042); loop(.075, .02, .02, "xy", (0, -1.07, .1)); P = [Vector((.026 * 16 * math.sin(t) ** 3, -1.5 + .026 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)), .1)) for t in [tau * i / 140 for i in range(140)]]
    obj(sweep(P, oval(.05, .06, 16), True, (0, 0, 1)), M); [gem(.042, P[i] + Vector((0, 0, .055))) for i in range(4, 140, 6)]
def n_mangal():
    P = drape(1.5, 1.8, -.95); black = bpy.data.materials.get("bead") or mat("bead", (.006, .006, .008), 0, .12); L = 0; last = P[0]; k = 0
    for p in P:
        if (p - last).length > .085: ball(.043 if k % 6 else .05, p, M if k % 6 == 0 else black, 20); last = p; k += 1
    for s in (-1, 1): bezel(.14, (s * .2, -1.12, .14)); [ball(.03, (s * .2 + .19 * math.cos(tau * i / 14), -1.12 + .19 * math.sin(tau * i / 14), .1), M, 12) for i in range(14)]
    setting(.17, (0, -1.42, .2), m="diamond")
def b_bangle(): [loop(1.45, .06, .06, "xy", (0, 0, .07 + i * .14), p=2.4) for i in range(3)]
def b_kada():
    loop(1.42, .1, .2, "xy", (0, 0, .22), p=4)
    for i in range(40): t = tau * i / 40; d = Vector((math.cos(t), math.sin(t), .0)); gem(.06, d * 1.535 + Vector((0, 0, .22)), d, "ruby" if i % 4 == 0 else "diamond"); [ball(.028, d * 1.52 + Vector((-math.sin(t), math.cos(t), 0)) * .12 + Vector((0, 0, .22 + z)), M, 12) for z in (-.1, .1)]
def b_tennis():
    n = 46
    for i in range(n): t = tau * i / n; setting(.088, (1.42 * math.cos(t), 1.2 * math.sin(t), .12))
    loop(1.42, .035, .03, "xy", (0, 0, .05), sq=1.2 / 1.42)
def b_chain():
    P = [Vector((1.45 * math.cos(t), 1.15 * math.sin(t), .1)) for t in [tau * i / 300 for i in range(301)]]; chain(P, .12, w=.032); ball(.17, (0, -1.15, .2), PEARL, 48)
def b_cuff():
    P = [Vector((1.45 * math.cos(t), 1.25 * math.sin(t), .18)) for t in [-pi / 2 + .28 + (tau - .56) * i / 200 for i in range(201)]]; obj(sweep(P, oval(.05, .16, 24, 3), False, (0, 0, 1)), M); [ball(.17, P[i], PEARL, 48) for i in (0, -1)]

RING, FLAT, FRONT = ((1.75, -4.9, 2.15), (0, 0, .27), 60), ((0, -3.3, 5.6), (0, -.02, 0), 58), ((0, -2.6, 5.4), (0, .02, .2), 66)
RING2, FLAT2 = ((-3.4, -3.4, 3.0), (0, 0, .4), 66), ((1.6, -3.6, 2.5), (0, -.95, .1), 62)
FLATB = ((0, -3.9, 5.1), (0, 0, .1), 62)
JOBS = [  # name, model, metals, camera, second camera, height of the model above the floor
    ("solitaire-ring", r_solitaire, "ywr", RING, RING2, 1.075), ("halo-ring", r_halo, "ywr", RING, RING2, 1.075), ("plain-band", r_band, "ywr", RING, RING2, 1.07), ("eternity-band", r_eternity, "ywr", RING, RING2, 1.16),
    ("ruby-trilogy-ring", r_three, "yr", RING, RING2, 1.075), ("signet-ring", r_signet, "yw", RING, RING2, 1.07), ("twist-ring", r_twist, "ywr", RING, RING2, 1.14), ("emerald-ring", lambda: r_solitaire("emerald"), "yw", RING, RING2, 1.075),
    ("diamond-studs", e_studs, "ywr", FRONT, None, 0), ("gold-hoops", e_hoops, "ywr", (FRONT[0], FRONT[1], FRONT[2] * .86), None, 0), ("pearl-drops", e_drops, "yw", FRONT, None, 0), ("ruby-jhumka", e_jhumka, "y", ((0, -2.4, 6.3), (0, .42, .4), 74), None, 0), ("diamond-huggies", e_huggies, "ywr", FRONT, None, 0),
    ("solitaire-pendant", n_solitaire, "ywr", FLAT, FLAT2, 0), ("pearl-strand", n_pearl, "y", FLAT, FLAT2, 0), ("sun-coin-pendant", n_coin, "yr", FLAT, FLAT2, 0), ("heart-pendant", n_heart, "ywr", FLAT, FLAT2, 0), ("sapphire-pendant", lambda: n_solitaire("sapphire"), "yw", FLAT, FLAT2, 0), ("mangalsutra", n_mangal, "y", FLAT, FLAT2, 0),
    ("stacking-bangles", b_bangle, "yr", FLATB, None, 0), ("ruby-kada", b_kada, "y", FLATB, None, 0), ("tennis-bracelet", b_tennis, "ywr", FLATB, None, 0), ("pearl-chain-bracelet", b_chain, "yw", FLATB, None, 0), ("pearl-cuff", b_cuff, "yr", FLATB, None, 0),
]

S.render.engine = "CYCLES"; c = S.cycles; c.samples = SAMPLES; c.use_denoising = True; c.max_bounces = 10; c.transmission_bounces = 8; c.glossy_bounces = 5; c.caustics_refractive = c.caustics_reflective = False
try:
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices(); [setattr(d, "use", True) for d in p.devices]; c.device = "GPU"
except Exception as e: print("CPU:", e)
S.view_settings.view_transform = "Standard"; S.render.image_settings.file_format = "PNG"; S.render.resolution_x = S.render.resolution_y = SIZE
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (1, .985, .965, 1); next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[1].default_value = .56
def stage():
    # The floor curves up behind the piece, so no edge shows.
    bm = bmesh.new(); prof = [(-40, 0), (7, 0)] + [(7 + 6 * math.sin(t * pi / 48), 6 - 6 * math.cos(t * pi / 48)) for t in range(1, 25)] + [(13, 40)]
    rows = [[bm.verts.new((x, y, z)) for x in (-40, 40)] for y, z in prof]; [bm.faces.new((p[0], p[1], q[1], q[0])) for p, q in zip(rows, rows[1:])]; obj(finish(bm), FLOOR)
    for loc, size, e in (((-4, -3, 6), 3.5, 210), ((5, 1, 5), 2, 110), ((0, 5, 4), 3, 80)):
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = size; o = bpy.data.objects.new("l", l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, .4)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    # Dark cards out of view: polished metal needs something dark to reflect.
    for loc, sx, sy in (((-3.4, -1, 1.2), .5, 2.2), ((3.2, -2.6, 1.6), .45, 2), ((0, 3.4, 1.5), 2.4, .5), ((0, -6.5, 3.6), 2.4, .5), ((-1.5, .5, 8.5), .5, 2.4), ((1.9, 1, 8.5), .4, 2.4)):
        bm = bmesh.new(); bmesh.ops.create_grid(bm, size=1, x_segments=1, y_segments=1); o = obj(finish(bm), BLACK, Matrix.Translation(loc) @ facing(Vector((0, 0, .4)) - Vector(loc)) @ Matrix.Diagonal((sx, sy, 1, 1)), False); o.visible_camera = False; o.visible_shadow = False; o.visible_diffuse = False
def shoot(name, view):
    loc, at, lens = view; cam = bpy.data.cameras.new("c"); cam.lens = lens; o = bpy.data.objects.new("c", cam); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); S.camera = o
    S.render.filepath = os.path.join(OUT, name + ".png"); bpy.ops.render.render(write_still=True)
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for x in list(bpy.data.meshes): bpy.data.meshes.remove(x)
    _g.clear()
FULL = {"y": "yellow", "w": "white", "r": "rose"}
def build(f, k, lift):
    global M
    clear(); M = METAL[FULL[k]]; f(); bpy.context.view_layer.update()
    for o in S.collection.objects: o.matrix_world = Matrix.Translation((0, 0, lift)) @ o.matrix_world
    stage()
quick = "--quick" in a
for name, f, metals, v1, v2, lift in JOBS:
    if ONLY and name not in ONLY and not (quick): continue
    up = lambda v: (tuple(Vector(v[0]) + Vector((0, 0, lift * .95))), tuple(Vector(v[1]) + Vector((0, 0, lift * .95))), v[2]) if lift else v
    for i, k in enumerate(metals[:1] if quick else metals):
        build(f, k, lift); shoot(f"{name}-{FULL[k]}", up(v1))
        if v2 and not quick and not i: shoot(f"{name}-{FULL[k]}-2", up(v2))
# Wide pictures for the homepage slider: the words sit on the empty left side.
def wide(name, f, k, lift, view):
    if ONLY and name not in ONLY or quick: return
    build(f, k, lift); S.render.resolution_x, S.render.resolution_y = int(SIZE * 1.92), int(SIZE * .8); shoot(name, view); S.render.resolution_x = S.render.resolution_y = SIZE
wide("hero-ring", r_halo, "y", 1.075, ((.4, -5.6, 2.6), (-1.75, 0, 1.2), 28))
wide("hero-necklace", n_mangal, "y", 0, ((-1.6, -4.6, 4.4), (-1.9, -.45, 0), 30))
wide("hero-bangles", b_kada, "y", 0, ((-1.6, -5.2, 3.6), (-2.0, -.05, .1), 30))
