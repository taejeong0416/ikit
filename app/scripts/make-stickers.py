"""입체 스티커를 만들어 assets/stickers에 webp로 저장한다. 모양을 바람 넣은 입체로 만들고 Cycles로 재질을 입힌다.

모두: uv run --python 3.13 --with bpy,scipy,shapely,pillow python scripts/make-stickers.py
하나만: 위 명령 뒤에 heart-silver처럼 모양-재질을 적는다
"""

import math
import random
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageFilter
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import Delaunay
from shapely import contains_xy
from shapely.affinity import rotate, scale
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

OUT = Path(__file__).resolve().parent.parent / "assets" / "stickers"
RES, SPP = 560, 96
ALL = {
    "silver": "heart bow spark flower A X n0 n2",
    "chrome": "heart bow spark pin n1",
    "mint": "heart flower n3",
    "blue": "heart note quotes",
    "dusk": "heart aster spark",
    "pink": "heart bow n1",
    "white": "heart A check",
    "butter": "heart flower",
    "black": "heart bow spark",
}


def soft(g, r):
    return g.buffer(-r, quad_segs=24).buffer(2 * r, quad_segs=24).buffer(-r, quad_segs=24)


def bez(*p, n=40):
    out = []
    for i in range(n + 1):
        q = [np.array(a, float) for a in p]
        while len(q) > 1:
            q = [a + (b - a) * i / n for a, b in zip(q, q[1:])]
        out.append(tuple(q[0]))
    return out


def heart(tip=2.0):
    half = bez((0, 24), (8, 46), (47, 46), (46, 12)) + bez((46, 12), (45, -10), (18, -28), (0, -46))
    return soft(Polygon(half + [(-x, y) for x, y in half[::-1]]), tip)


def spark(r=50, k=0.24):
    c = []
    for i in range(4):
        a, b = i * math.pi / 2, (i + 1) * math.pi / 2
        P = (r * math.cos(a), r * math.sin(a))
        Q = (r * math.cos(b), r * math.sin(b))
        c += bez(P, (P[0] * k, P[1] * k), (Q[0] * k, Q[1] * k), Q)
    return soft(Polygon(c).buffer(0), 1.1).buffer(1.2)


def flower(n=6):
    return soft(
        unary_union(
            [
                Point(29 * math.sin(i * 2 * math.pi / n), 29 * math.cos(i * 2 * math.pi / n)).buffer(16.5, quad_segs=32)
                for i in range(n)
            ]
            + [Point(0, 0).buffer(24)]
        ),
        1.4,
    )


def aster():
    return (
        unary_union(
            [LineString([(0, -41), (0, 41)]).buffer(7.5, quad_segs=24)]
            + [rotate(LineString([(0, -41), (0, 41)]), a, origin=(0, 0)).buffer(7.5, quad_segs=24) for a in (60, 120)]
        )
        .buffer(2)
        .buffer(-2)
    )


def note():
    g = unary_union(
        [
            Polygon([(-24, 32), (34, 44), (34, 22), (-24, 10)]),
            box(-24, -32, -15, 30),
            box(25, -20, 34, 40),
            rotate(scale(Point(-29, -33).buffer(1, quad_segs=40), 16, 12), 18),
            rotate(scale(Point(20, -21).buffer(1, quad_segs=40), 16, 12), 18),
        ]
    )
    return soft(g, 1.8)


def pin():
    c = Point(0, 14).buffer(33, quad_segs=48)
    t = Polygon([(-31, 3), (31, 3), (2, -47), (-2, -47)])
    return soft(unary_union([c, t]).convex_hull, 2).difference(Point(0, 14).buffer(14, quad_segs=48))


def bow():
    w = lambda s: Polygon(
        bez((0, 4), (s * 14, 30), (s * 38, 36), (s * 46, 24))
        + bez((s * 46, 24), (s * 50, 8), (s * 46, -14), (s * 40, -18))
        + bez((s * 40, -18), (s * 26, -20), (s * 10, -8), (0, 4))
    )
    tail = lambda s: Polygon([(0, 2), (s * 30, -44), (s * 16, -40), (s * 8, -46), (s * -3, -6)])
    return soft(unary_union([w(1), w(-1), tail(1), tail(-1), Point(0, 4).buffer(11)]), 1.5)


def quotes():
    q = lambda x: unary_union(
        [
            Point(x, -8).buffer(18, quad_segs=40),
            LineString(bez((x - 12, -6), (x - 16, 20), (x - 4, 30), (x + 10, 33))).buffer(5.5, quad_segs=24),
        ]
    )
    return soft(unary_union([q(-22), q(24)]), 1.5)


def pen(*lines, w=11.5):
    return soft(unary_union([LineString(l).buffer(w, quad_segs=32) for l in lines]), 1.2)


def arc(cx, cy, rx, ry, a, b, n=48):
    return [
        (cx + rx * math.cos(math.radians(a + (b - a) * i / n)), cy + ry * math.sin(math.radians(a + (b - a) * i / n)))
        for i in range(n + 1)
    ]


def A():
    return pen([(-31, -36), (-4, 36), (4, 36), (31, -36)], [(-22, -16), (22, -16)], w=8.8)


def X():
    return pen([(-26, -34), (26, 34)], [(-26, 34), (26, -34)])


def n1():
    return pen([(-14, 22), (4, 35), (4, -35)], w=12.5)


def n2():
    return pen(arc(0, 14, 21, 20, 165, -30) + [(-23, -34), (24, -34)])


def n3():
    return pen(arc(-1, 17, 20, 17, 150, -80) + arc(-1, -17, 23, 18, 80, -150))


def n0():
    return pen(arc(0, 0, 21, 33, 0, 360), w=12)


def ok():
    return soft(unary_union([LineString([(-30, 0), (-8, -24), (34, 28)]).buffer(11, quad_segs=32)]), 1.5)


SHAPES = dict(
    A=A,
    X=X,
    n0=n0,
    n1=n1,
    n2=n2,
    n3=n3,
    check=ok,
    heart=heart,
    spark=spark,
    flower=flower,
    aster=aster,
    note=note,
    pin=pin,
    bow=bow,
    quotes=quotes,
)


def inflate(g, puff, crimp, flat=False):
    """테두리를 0으로 묶고 바람을 넣은 높이를 유한요소로 푼다"""
    pts, edge = [], []
    for p in [g] if isinstance(g, Polygon) else g.geoms:
        for ring in [p.exterior, *p.interiors]:
            n = max(40, int(ring.length / 0.55))
            edge += [ring.interpolate(i / n, normalized=True).coords[0] for i in range(n)]
    pts += edge
    d = 0.22
    while True:
        h = g.buffer(-d)
        if h.is_empty:
            break
        gap = min(2.0, 0.5 + d * 0.28)
        for p in [h] if isinstance(h, Polygon) else h.geoms:
            for ring in [p.exterior, *p.interiors]:
                n = max(6, int(ring.length / gap))
                pts += [ring.interpolate((i + 0.5 * random.random()) / n, normalized=True).coords[0] for i in range(n)]
        d += gap * 0.8
    P = np.array(pts)
    ne = len(edge)
    T = Delaunay(P).simplices
    c = P[T].mean(1)
    T = T[contains_xy(g.buffer(0.02), c[:, 0], c[:, 1])]
    a = P[T]
    cr = (a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 1, 1] - a[:, 0, 1]) * (a[:, 2, 0] - a[:, 0, 0])
    T = T[np.abs(cr) > 1e-7]
    a = P[T]
    cr = (a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 1, 1] - a[:, 0, 1]) * (a[:, 2, 0] - a[:, 0, 0])
    T[cr < 0] = T[cr < 0][:, ::-1]
    a = P[T]
    A = np.abs(cr) / 2
    e = np.stack([a[:, 2] - a[:, 1], a[:, 0] - a[:, 2], a[:, 1] - a[:, 0]], 1)
    r, k, v = [], [], []
    for i in range(3):
        for j in range(3):
            r.append(T[:, i])
            k.append(T[:, j])
            v.append((e[:, i] * e[:, j]).sum(1) / (4 * A))
    N = len(P)
    K = coo_matrix((np.concatenate(v), (np.concatenate(r), np.concatenate(k))), (N, N)).tocsr()
    b = np.bincount(T.ravel(), np.repeat(A / 3, 3), N)
    fr = np.arange(ne, N)
    u = np.zeros(N)
    u[fr] = spsolve(K[fr][:, fr].tocsc(), b[fr])
    h = puff * np.sqrt(np.maximum(u, 0) * 2)
    if crimp:
        # 붙인 자리에서 안쪽으로 잡히는 짧은 주름
        bd = g.boundary
        rng = np.random.default_rng(3)
        L = bd.length
        S = np.array([bd.project(Point(q)) for q in P])
        dist = np.array([bd.distance(Point(q)) for q in P])
        for step, amp, reach in ((1.7, 0.5, 3.0), (4.1, 1.0, 7.5), (9.0, 0.9, 13)):
            m = int(L / step)
            k = rng.normal(0, 1, m + 1)
            k[-1] = k[0]
            w = np.interp(S / L * m, range(m + 1), k)
            long_ = np.interp(S / L * m, range(m + 1), np.abs(np.roll(k, 3)))
            h = h - crimp * amp * np.abs(w) * np.exp(-dist / (reach * (0.5 + 0.6 * long_))) * np.minimum(1, dist / 1.0)
        h = np.maximum(h, 0)
    if flat:
        # 틀에 부어 굳힌 납작한 판과 안쪽으로 판 자리
        bd = g.boundary
        dist = np.array([bd.distance(Point(q)) for q in P])
        st = lambda a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((dist - a) / (b - a), 0, 1))
        h = 11 * np.sqrt(1 - (1 - np.clip(dist / 4.5, 0, 1)) ** 2) - 3.2 * st(6.6, 8.4)
    V = np.vstack([np.c_[P, h], np.c_[P[ne:], -h[ne:]]])
    back = np.where(T < ne, T, T + N - ne)[:, ::-1]
    return V, np.vstack([T, back]), ne


def mesh(name, V, F, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata((V / 50).tolist(), [], F.tolist())
    me.update()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    o.location = loc
    bpy.context.collection.objects.link(o)
    return o


def material(kind):
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N["Principled BSDF"]

    def rgb(h):
        return [((int(h[i : i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5)] + [1]

    def node(t, **k):
        n = N.new(t)
        for a, v in k.items():
            setattr(n, a, v)
        return n

    def ramp(fac, stops, interp="EASE"):
        r = node("ShaderNodeValToRGB")
        r.color_ramp.interpolation = interp
        el = r.color_ramp.elements
        while len(el) < len(stops):
            el.new(0.5)
        for e, (p, c) in zip(el, stops):
            e.position = p
            e.color = rgb(c)
        L.new(fac, r.inputs[0])
        return r.outputs[0]

    def grain(scale_, strength, detail=2):
        n = node("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale_
        n.inputs["Detail"].default_value = detail
        u = node("ShaderNodeBump")
        u.inputs["Strength"].default_value = strength
        u.inputs["Distance"].default_value = 0.02
        L.new(n.outputs[0], u.inputs["Height"])
        L.new(u.outputs[0], b.inputs["Normal"])

    def axis(x, y, z=0, off=0.5):
        g = node("ShaderNodeTexCoord")
        d = node("ShaderNodeVectorMath", operation="DOT_PRODUCT")
        d.inputs[1].default_value = (x, y, z)
        L.new(g.outputs["Object"], d.inputs[0])
        a = node("ShaderNodeMath", operation="ADD")
        a.inputs[1].default_value = off
        L.new(d.outputs["Value"], a.inputs[0])
        return a.outputs[0]

    def put(**k):
        for a, v in k.items():
            b.inputs[a.replace("_", " ")].default_value = v

    facing = node("ShaderNodeLayerWeight")
    facing.inputs[0].default_value = 0.5
    if kind == "silver":
        put(Base_Color=rgb("#E9E9EB"), Metallic=1, Roughness=0.27)
        grain(3.2, 0.5, 5)
    if kind == "chrome":
        put(Base_Color=rgb("#C3C8CE"), Metallic=1, Roughness=0.2)
    if kind == "white":
        put(Base_Color=rgb("#F3F4F7"), Roughness=0.18, Coat_Weight=1, Coat_Roughness=0.03)
    if kind == "black":
        put(Base_Color=rgb("#1B1B1D"), Roughness=0.42, Sheen_Weight=0.25)
        grain(220, 0.1)
    if kind == "pink":
        put(Base_Color=rgb("#F0A0B6"), Metallic=0.2, Roughness=0.25, Coat_Weight=1, Coat_Roughness=0.05)
    if kind == "butter":
        put(Base_Color=rgb("#F3D27A"), Roughness=0.48, Subsurface_Weight=0.35)
        b.inputs["Subsurface Radius"].default_value = (0.25, 0.18, 0.07)
        grain(60, 0.05)
    if kind in ("mint", "blue", "dusk"):
        cs = dict(
            mint=["#E9EDC2", "#CDE6BB", "#9FD3AF", "#74BE9C", "#AFE3CB"],
            blue=["#4C86CC", "#5E9ADB", "#7FB9E6", "#6FAFE0", "#A9CBF0"],
            dusk=["#9FA6DE", "#C6A9DC", "#E9B7BE", "#EEC6B2", "#F3D3C6"],
        )[kind]
        body = ramp(axis(0, 0.5), [(0.02, cs[0]), (0.3, cs[1]), (0.58, cs[2]), (0.74, cs[3]), (0.98, cs[4])])
        mix = node("ShaderNodeMix", data_type="RGBA")
        mix.inputs[7].default_value = rgb({"mint": "#D9F7E4", "blue": "#D5E2FA", "dusk": "#F6E6F2"}[kind])
        edge = ramp(facing.outputs["Facing"], [(0.0, "#000000"), (0.5, "#000000"), (0.78, "#E8E8E8"), (1, "#FFFFFF")])
        L.new(edge, mix.inputs[0])
        L.new(body, mix.inputs[6])
        L.new(mix.outputs[2], b.inputs["Base Color"])
        L.new(mix.outputs[2], b.inputs["Emission Color"])
        put(Emission_Strength=0.26, Roughness=0.4, Coat_Weight=1, Coat_Roughness=0.09)
    return m


SOFT = [
    ((-0.55, 0.75, 0.6), 0.55, 0.97, 2.6),
    ((0.95, 0.15, 0.35), 0.8, 0.97, 2.0, (1, 0.35, 1)),
    ((0, 1, -0.1), 0.1, 1, 0.9),
]
GLASS = [
    ((-0.5, 0.66, 0.66), 0.9, 0.97, 4.2, (1, 0.8, 1)),
    ((0.93, 0.1, 0.42), 0.93, 0.985, 3.0, (1, 0.3, 1)),
    ((0, 1, -0.1), 0.2, 1, 0.35),
]
LIGHT = {
    "*": SOFT,
    "mint": GLASS,
    "blue": GLASS,
    "dusk": GLASS,
    "white": [
        ((-0.45, 0.6, 0.7), 0.9, 0.96, 1.5, (1, 0.5, 1)),
        ((0.95, 0.1, 0.35), 0.88, 0.97, 0.9, (1, 0.3, 1)),
        ((0, 1, 0.1), 0.2, 1, 0.55),
    ],
    "pink": [
        ((-0.5, 0.7, 0.62), 0.72, 0.97, 2.2),
        ((0.94, 0.2, 0.36), 0.88, 0.97, 1.9, (1, 0.3, 1)),
        ((0, 1, 0.0), 0.1, 1, 0.4),
    ],
    "silver": [
        ((-0.5, 0.7, 0.6), 0.5, 0.98, 2.3),
        ((0.9, 0.3, 0.4), 0.72, 0.97, 1.9, (1, 0.4, 1)),
        ((0.1, -0.9, 0.5), 0.6, 1, 0.5),
        ((-1, -0.1, 0.3), 0.8, 1, 1.0, (1, 0.4, 1)),
    ],
    "chrome": [
        ((-0.75, 0.35, 0.6), 0.84, 0.96, 2.6, (1, 0.3, 1)),
        ((0.8, 0.3, 0.55), 0.86, 0.97, 2.2, (1, 0.3, 1)),
        ((0, 1, 0.25), 0.75, 1, 1.3),
        ((0.1, -0.7, 0.75), 0.8, 1, 0.6),
    ],
    "butter": [((-0.6, 0.9, 0.55), 0.3, 1, 2.0), ((0.6, 0.5, 0.8), 0.2, 1, 0.4)],
    "black": [((-0.3, 0.95, 0.5), 0.3, 1, 2.6), ((0.9, 0.2, 0.3), 0.6, 1, 0.9)],
}
AMBIENT = dict(silver=0.2, chrome=0.24, butter=0.34, black=0.3, white=0.5, mint=0.36, blue=0.34, dusk=0.38, pink=0.36)


def stage(kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = SPP
    s.cycles.use_denoising = True
    s.render.resolution_x = s.render.resolution_y = RES
    s.render.film_transparent = True
    s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.cycles.max_bounces = 6
    s.render.threads_mode = "FIXED"
    s.render.threads = 5
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    N, L = nt.nodes, nt.links
    g = N.new("ShaderNodeTexCoord")
    total = None

    def math_(op, a, b):
        m = N.new("ShaderNodeMath")
        m.operation = op
        for k, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                m.inputs[k].default_value = v
            else:
                L.new(v, m.inputs[k])
        return m.outputs[0]

    def blob(d, lo, hi, power, stretch=(1, 1, 1)):
        # 방향 d를 중심으로 부드럽게 번지는 조명
        q = N.new("ShaderNodeVectorMath")
        q.operation = "MULTIPLY"
        q.inputs[1].default_value = stretch
        L.new(g.outputs["Generated"], q.inputs[0])
        n = N.new("ShaderNodeVectorMath")
        n.operation = "NORMALIZE"
        L.new(q.outputs[0], n.inputs[0])
        t = N.new("ShaderNodeVectorMath")
        t.operation = "DOT_PRODUCT"
        v = np.array(d, float) * stretch
        t.inputs[1].default_value = v / np.linalg.norm(v)
        L.new(n.outputs[0], t.inputs[0])
        r = N.new("ShaderNodeMapRange")
        r.interpolation_type = "SMOOTHSTEP"
        r.inputs[1].default_value = lo
        r.inputs[2].default_value = hi
        r.inputs[3].default_value = 0
        r.inputs[4].default_value = power
        L.new(t.outputs["Value"], r.inputs[0])
        return r.outputs[0]

    lights = LIGHT.get(kind, LIGHT["*"])
    for a in lights:
        b = blob(*a)
        total = b if total is None else math_("ADD", total, b)
    total = math_("ADD", total, AMBIENT.get(kind, 0.42))
    L.new(total, N["Background"].inputs[1])
    N["Background"].inputs[0].default_value = (0.97, 0.98, 1, 1)
    c = bpy.data.cameras.new("c")
    c.type = "ORTHO"
    c.ortho_scale = 2.14
    o = bpy.data.objects.new("c", c)
    o.location = (0, 0, 8)
    bpy.context.collection.objects.link(o)
    s.camera = o
    return s


LOOK = dict(
    silver=(0.95, 0.8),
    chrome=(0.95, 0),
    white=(1.0, 0),
    black=(1.0, 0.55),
    butter=(1, 0),
    pink=(1, 0),
    mint=(0.62, 0),
    blue=(0.62, 0),
    dusk=(0.62, 0),
)


def finish(im, out):
    # 영상 위에서 떠 보이게 옅은 그림자를 아래에 깐다
    canvas = Image.new("RGBA", (640, 640))
    shade = Image.new("RGBA", (640, 640))
    shade.paste((20, 22, 40), (40, 44), im.getchannel("A").point(lambda v: v * 0.3))
    canvas.alpha_composite(shade.filter(ImageFilter.GaussianBlur(14)))
    canvas.alpha_composite(im, (40, 28))
    canvas.save(out, quality=86, method=6)


def render(sh, kind):
    s = stage(kind)
    puff, crimp = LOOK[kind]
    random.seed(1)
    g = SHAPES[sh]()
    V, F, _ = inflate(g, puff, crimp, kind == "butter")
    o = mesh("g", V, F)
    o.data.materials.append(material(kind))
    extra = []
    if kind == "silver":
        # 풍선 둘레에 납작하게 붙은 은박
        q = g.buffer(2.5, quad_segs=16)
        A, B, _ = inflate(q, 0.02, 0)
        rng = np.random.default_rng(5)
        R = q.exterior
        k = rng.normal(0, 0.42, int(R.length / 1.3) + 1)
        k[-1] = k[0]
        z = np.interp([R.project(Point(v[:2])) / R.length * (len(k) - 1) for v in A], range(len(k)), k)
        A[:, 2] = A[:, 2] + z
        f = mesh("f", A, B)
        f.data.materials.append(o.data.materials[0])
        extra.append(f)
    for f in extra:
        f.parent = o
    o.rotation_euler = (
        math.radians(-6),
        math.radians(9),
        math.radians({"heart": -8, "spark": 6, "note": -4, "pin": 5}.get(sh, 0)),
    )
    with tempfile.TemporaryDirectory() as folder:
        s.render.filepath = str(Path(folder) / "sticker.png")
        bpy.ops.render.render(write_still=True)
        finish(Image.open(s.render.filepath).convert("RGBA"), OUT / f"{sh}-{kind}.webp")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for job in sys.argv[1:] or [f"{sh}-{kind}" for kind, shapes in ALL.items() for sh in shapes.split()]:
        render(*job.split("-"))
