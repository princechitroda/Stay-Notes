"""A code-built photo studio: bottles, surfaces, props, light and camera. Units match the site's 3D (100 ml = 5.06 tall)."""
import math, os, random
import bpy
import numpy as np
from mathutils import Vector, Euler, noise as mnoise
LABELS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'labels')
HDRI = bpy.utils.resource_path('LOCAL') + '/datafiles/studiolights/world/'

# ---------- basics
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)

def lin(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)

class Mat:
    """Principled material with a small helper for wiring nodes."""
    def __init__(self, name='m', **kw):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True
        self.t = self.m.node_tree; self.n = self.t.nodes
        self.n.clear()
        self.out = self.n.new('ShaderNodeOutputMaterial'); self.b = self.n.new('ShaderNodeBsdfPrincipled')
        self.t.links.new(self.b.outputs[0], self.out.inputs[0]); self.set(**kw)
    NAMES = dict(color='Base Color', rough='Roughness', metal='Metallic', ior='IOR', trans='Transmission Weight', coat='Coat Weight', coat_rough='Coat Roughness',
                 sheen='Sheen Weight', sheen_rough='Sheen Roughness', sheen_tint='Sheen Tint', sss='Subsurface Weight', sss_radius='Subsurface Radius', sss_scale='Subsurface Scale',
                 aniso='Anisotropic', spec='Specular IOR Level', glow='Emission Color', glow_power='Emission Strength', alpha='Alpha', normal='Normal')
    def set(self, **kw):
        for k, v in kw.items():
            s = self.b.inputs[self.NAMES[k]]
            if hasattr(v, 'node'): self.t.links.new(v, s)
            else: s.default_value = lin(v) if isinstance(v, str) else v
        return self
    def node(self, kind, ins=None, **props):
        n = self.n.new(kind)
        for k, v in props.items(): setattr(n, k, v)
        for k, v in (ins or {}).items():
            if hasattr(v, 'node'): self.t.links.new(v, n.inputs[k])
            else: n.inputs[k].default_value = lin(v) if isinstance(v, str) and v[0] == '#' else v
        return n
    def pos(self, scale=(1, 1, 1), kind='Object'):
        c = self.node('ShaderNodeTexCoord'); return self.node('ShaderNodeMapping', {'Vector': c.outputs[kind], 'Scale': scale}).outputs[0]
    def noise(self, scale, detail=6, rough=0.55, vec=None, distort=0):
        return self.node('ShaderNodeTexNoise', {'Vector': vec or self.pos(), 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': distort}).outputs[0]
    def ramp(self, fac, stops):
        r = self.node('ShaderNodeValToRGB', {'Fac': fac}); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(0.5)
        for el, (p, c) in zip(e, stops): el.position = p; el.color = lin(c) if isinstance(c, str) else (c, c, c, 1)
        return r.outputs[0]
    def mix(self, a, b, fac, mode='MIX'):
        n = self.node('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        for i, v in ((0, fac), (6, a), (7, b)):
            if hasattr(v, 'node'): self.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = lin(v) if isinstance(v, str) else v
        return n.outputs[2]
    def bump(self, height, strength=0.3, dist=0.02, normal=None):
        ins = {'Height': height, 'Strength': strength, 'Distance': dist}
        if normal: ins['Normal'] = normal
        return self.node('ShaderNodeBump', ins).outputs[0]
    def absorb(self, color, density):
        v = self.node('ShaderNodeVolumeAbsorption', {'Color': color, 'Density': density}); self.t.links.new(v.outputs[0], self.out.inputs[1]); return self

def add(name, verts, faces, mat=None, smooth=True, uvs=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if uvs is not None:
        layer = me.uv_layers.new(); layer.data.foreach_set('uv', np.asarray([uvs[l.vertex_index] for l in me.loops], dtype=np.float32).ravel())
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat.m if isinstance(mat, Mat) else mat)
    return o

def copy(o, loc, rot=(0, 0, 0), scale=1):
    c = bpy.data.objects.new(o.name, o.data); bpy.context.collection.objects.link(c)
    c.location = loc; c.rotation_euler = rot; c.scale = (scale,) * 3 if np.isscalar(scale) else scale
    return c

# ---------- bottles
def fillet(corners, steps=10):
    P = [Vector((c[0], c[1])) for c in corners]; out = []
    for i, c in enumerate(corners):
        f = c[2] if len(c) > 2 else 0
        if not f or i in (0, len(P) - 1): out.append(P[i]); continue
        a, b = P[i - 1] - P[i], P[i + 1] - P[i]
        r = min(f, a.length * .49, b.length * .49); A, B = P[i] + a.normalized() * r, P[i] + b.normalized() * r
        for s in range(steps + 1):
            t = s / steps; out.append(A * (1 - t) ** 2 + P[i] * 2 * t * (1 - t) + B * t * t)
    return out

def lathe(name, corners, mat, seg=128, raw=False):
    pts = corners if raw else fillet(corners); v, f = [], []; n = len(pts)
    for p in pts:
        for k in range(seg):
            a = k / seg * 2 * math.pi; v.append((p[0] * math.cos(a), p[0] * math.sin(a), p[1]))
    for i in range(n - 1):
        for k in range(seg):
            j = (k + 1) % seg; f.append((i * seg + k, i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k))
    o = add(name, v, f, mat)
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o

def sleeve(name, r, height, z, arc, mat, seg=160):
    """A label wrapped round the bottle, its middle facing the camera (-Y)."""
    v, f, uv = [], [], []
    for k in range(seg + 1):
        a = -math.pi / 2 + (k / seg - 0.5) * arc
        for j in (0, 1): v.append((r * math.cos(a), r * math.sin(a), z - height / 2 + j * height)); uv.append((k / seg, j))
    for k in range(seg): f.append((2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1))
    o = add(name, v, f, mat, uvs=uv); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = 0.006; m.offset = 1; return o

def paper(art, finish):
    m = Mat('paper'); uv = m.node('ShaderNodeTexCoord').outputs['UV']
    img = lambda p, data: m.node('ShaderNodeTexImage', {'Vector': uv}, image=_load(p, data), interpolation='Cubic')
    c = img(art, False).outputs[0]; s = m.node('ShaderNodeSeparateColor', {0: img(finish, True).outputs[0]})
    m.set(color=c, rough=s.outputs[1], metal=s.outputs[2], normal=m.bump(m.noise(60, 4, .6), .12, .004)); return m
def _load(p, data):
    i = bpy.data.images.load(f'{LABELS}/{p}.png', check_existing=True)
    if data: i.colorspace_settings.name = 'Non-Color'
    return i

def fill(inner, level, foot):
    pts = [p for p in fillet(inner) if p[1] <= level]; pts = [(p[0] + .004, p[1]) for p in pts]; rim = pts[0][0]
    return [(0, level - .015), (rim - .05, level - .015), (rim, level)] + pts + [(0, foot - .006)]

def bottles(name, liquid, at=((-0.68, -0.55, 0), (1.1, -0.55, 0)), turn=(0.12, 0.05)):
    slug = name.lower().replace(' ', '-')
    glass = Mat('glass', color='#ffffff', rough=0.0, trans=1.0, ior=1.5)
    juice = Mat('juice', color='#ffffff', rough=0.0, trans=1.0, ior=1.36).absorb(liquid, 0.9)
    black = Mat('cap', color='#060505', rough=0.06, coat=1.0, coat_rough=0.02); steel = Mat('steel', color='#c9c4bc', metal=1, rough=0.22); tube = Mat('tube', color='#e8e4dc', rough=0.3, trans=.6)
    big = [
        lathe('glass100', [[0, 0], [1, 0, .1], [1, 3.16, .36], [.46, 3.38, .12], [.44, 3.6, .08], [.71, 3.68, .05], [.71, 3.83, .06], [.37, 3.85, .02], [.35, 3.4, .1], [.88, 3.06, .3], [.88, .34, .14], [0, .34]], glass, 160),
        lathe('juice100', fill([[.35, 3.4, .1], [.88, 3.06, .3], [.88, .34, .14], [.05, .334]], 2.98, .34), juice, 160, raw=True),
        lathe('tube100', [[0, .45], [.03, .45], [.03, 3.8], [0, 3.8]], tube, 16),
        sleeve('label100', 1.004, 2.3, 1.62, 2.44, paper('100-' + slug, '100-finish')),
        lathe('cap100', [(max(0, math.cos(a)) * .66, 4.4 + math.sin(a) * .66) for a in np.linspace(-.97, math.pi / 2, 60)], black, 160, raw=True),
    ]
    small = [
        lathe('glass20', [[0, 0], [.5, 0, .06], [.5, 2.52, .15], [.31, 2.54, .03], [.3, 2.62], [.24, 2.62], [.24, 2.5, .03], [.435, 2.4, .1], [.435, .17, .08], [0, .17]], glass, 128),
        lathe('juice20', fill([[.24, 2.5, .03], [.435, 2.4, .1], [.435, .17, .08], [.03, .164]], 2.33, .17), juice, 128, raw=True),
        lathe('tube20', [[0, .25], [.022, .25], [.022, 2.6], [0, 2.6]], tube, 12),
        lathe('collar20', [[.0, 2.42], [.2, 2.42], [.2, 2.6], [0, 2.6]], steel, 48),
        sleeve('label20', .504, 1.97, 1.285, 2 * math.pi * .999, paper('20-' + slug, '20-finish')),
        lathe('cap20', [[0, 2.58], [.37, 2.58, .015], [.37, 3.72, .035], [0, 3.725]], black, 96),
    ]
    for parts, loc, a in ((big, at[0], turn[0]), (small, at[1], turn[1])):
        for o in parts: o.location = loc; o.rotation_euler = (0, 0, a)
    return big + small

# ---------- height fields
def perlin(x, y, seed=0):
    rng = np.random.default_rng(seed); p = rng.permutation(256); p = np.concatenate([p, p]); ang = rng.random(256) * 2 * np.pi
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); xf, yf = x - xi, y - yi; xi &= 255; yi &= 255
    u, v = xf ** 3 * (xf * (xf * 6 - 15) + 10), yf ** 3 * (yf * (yf * 6 - 15) + 10)
    def g(ix, iy, dx, dy): a = ang[p[p[ix & 255] + (iy & 255)]]; return np.cos(a) * dx + np.sin(a) * dy
    a = g(xi, yi, xf, yf) * (1 - u) + g(xi + 1, yi, xf - 1, yf) * u; b = g(xi, yi + 1, xf, yf - 1) * (1 - u) + g(xi + 1, yi + 1, xf - 1, yf - 1) * u
    return a * (1 - v) + b * v
def fbm(x, y, octaves=5, seed=0, gain=.5):
    s, a = 0, 1
    for i in range(octaves): s = s + a * perlin(x * 2 ** i, y * 2 ** i, seed + i); a *= gain
    return s

# How far the set must reach for the picture being taken: past the sides, and towards the camera.
REACH = dict(side=0, front=0)

def ground(height, mat, x=(-11, 11), y=(-6, 16), n=(1100, 900), name='ground'):
    """`height(x, y)` in world units. Denser towards the camera."""
    if x[0] > -30 and y[0] < -5: n = (int(n[0] * (1 + REACH['side'] / 14)), n[1]); x = (x[0] - REACH['side'], x[1] + REACH['side'])
    if y[0] < -5: n = (n[0], int(n[1] * (1 + REACH['front'] / 24))); y = (y[0] - REACH['front'], y[1])
    X = np.linspace(*x, n[0]); t = np.linspace(0, 1, n[1]); Y = y[0] + (y[1] - y[0]) * t ** 1.5
    gx, gy = np.meshgrid(X, Y); Z = height(gx, gy); v = np.stack([gx, gy, Z], -1).reshape(-1, 3)
    i = np.arange(n[0] * n[1]).reshape(n[1], n[0]); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel().astype(np.int32)); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32))
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(f), dtype=bool)); me.materials.append(mat.m)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def level(z, x, y, at=((-.68, -.55, 1.25), (1.1, -.55, .72)), to=0.0):
    """Flatten a height field under the bottles so that they stand properly."""
    w = np.zeros_like(x)
    for cx, cy, r in at: d = np.hypot(x - cx, y - cy); w = np.maximum(w, 1 - np.clip((d - r * .8) / (r * .7), 0, 1) ** 1)
    w = w * w * (3 - 2 * w); return z * (1 - w) + to * w

FEET = ((-.68, -.55, 1.12), (1.1, -.55, .62))
def scatter(count, area, gap, keep=FEET, seed=1, tries=4000):
    """Random spots, `gap` apart and off the bottles."""
    r = random.Random(seed); out = []
    for _ in range(tries):
        if len(out) >= count: break
        x, y = r.uniform(area[0], area[1]), r.uniform(area[2], area[3])
        if all(math.hypot(x - a, y - b) > c + gap * .5 for a, b, c in keep) and all(math.hypot(x - a, y - b) > gap for a, b in out): out.append((x, y))
    return out
def at(h, x, y): return float(h(np.array([[x]]), np.array([[y]]))[0, 0])

# ---------- props
def rock(mat, seed=0, rough=.28, flat=.7, sub=6, sharp=False):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1); o = bpy.context.object; off = Vector((seed * 7.3, seed * 3.1, seed * 1.7))
    for v in o.data.vertices:
        p = v.co.copy(); d = mnoise.fractal(p * .9 + off, 1, 2, 5) * rough
        if sharp: d += -abs(mnoise.noise(p * 1.6 + off)) * rough * 1.3
        v.co = p * (1 + d) ; v.co.z *= flat
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.materials.append(mat.m); o.location = (0, 0, -50); return o
def petal(mat, cup=.35, curl=.4, seed=0):
    r = random.Random(seed); v, f = [], []; R, S = 14, 40; v.append((0, 0, 0))
    for i in range(1, R + 1):
        for k in range(S):
            a = k / S * 2 * math.pi; lip = math.atan2(math.cos(a), math.sin(a)); out = i / R * (.5 - .05 * math.exp(-lip * lip * 7))
            y = math.sin(a) * out; t = min(1, max(0, (y + .52) / .64)); t = t * t * (3 - 2 * t); x = math.cos(a) * out * (.42 + .6 * t); L = max(0, y - .08)
            z = cup * (x * x * 2.1 + y * y * .7) - curl * L * L * 2.4 + (i / R) ** 4 * .025 * math.sin(a * 5 + seed) + .012 * math.sin(x * 26 + seed)
            v.append((x, y, z))
    for i in range(R):
        for k in range(S):
            a, b = 1 + i * S + k, 1 + i * S + (k + 1) % S
            f.append((0, a, b) if i == 0 else (a - S, a, b, b - S))
    o = add('petal', v, f, mat); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .008; o.location = (0, 0, -50); return o

# ---------- light, camera, render
def aim(o, target): o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
def softbox(loc, target, size, power, color='#ffffff', size_y=None):
    l = bpy.data.lights.new('box', 'AREA'); l.energy = power; l.color = lin(color)[:3]; l.size = size
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = bpy.data.objects.new('box', l); bpy.context.collection.objects.link(o); o.location = loc; aim(o, target); return o
def sun(direction, power, color='#fff1dc', soft=1.2):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.color = lin(color)[:3]; l.angle = math.radians(soft)
    o = bpy.data.objects.new('sun', l); bpy.context.collection.objects.link(o); o.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler(); return o
def world(hdri, power, turn=0, tint=None, seen=None):
    """An environment for light and reflections. `seen` is what the camera sees instead: one colour."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; n = t.nodes; n.clear(); L = t.links.new
    out = n.new('ShaderNodeOutputWorld'); bg = n.new('ShaderNodeBackground'); e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(HDRI + hdri + '.exr', check_existing=True)
    m = n.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, turn); c = n.new('ShaderNodeTexCoord'); L(c.outputs['Generated'], m.inputs[0]); L(m.outputs[0], e.inputs[0])
    src = e.outputs[0]
    if tint:
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = lin(tint); L(src, x.inputs[6]); src = x.outputs[2]
    L(src, bg.inputs[0]); bg.inputs[1].default_value = power
    if seen:
        b2 = n.new('ShaderNodeBackground'); b2.inputs[0].default_value = lin(seen); lp = n.new('ShaderNodeLightPath'); mx = n.new('ShaderNodeMixShader'); L(lp.outputs[0], mx.inputs[0]); L(bg.outputs[0], mx.inputs[1]); L(b2.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
    else: L(bg.outputs[0], out.inputs[0])

def leaves_gobo(direction, at_=(0, 0, 3), distance=9, seed=2, spread=5, count=26):
    """Foliage out of shot, whose soft shadow falls across the set."""
    r = random.Random(seed); d = -Vector(direction).normalized(); c = Vector(at_) + d * distance; q = d.to_track_quat('Z', 'Y'); m = Mat('leafshade', color='#101008', rough=1)
    for i in range(count):
        L, W = r.uniform(1.3, 2.6), r.uniform(.22, .42); v = [(0, 0, 0)] ; n = 14; v = []
        for k in range(n + 1): t = k / n; w = W * math.sin(math.pi * t ** .8); v += [(-w, t * L, 0), (w, t * L, 0)]
        o = add('gobo', v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(n)], m)
        o.rotation_euler = (q.to_matrix() @ Euler((r.uniform(-.4, .4), r.uniform(-.4, .4), r.uniform(-1.1, 1.1))).to_matrix()).to_euler(); o.location = c + q @ Vector((r.uniform(-spread, spread), r.uniform(-spread, spread), r.uniform(-.6, .6))); o.visible_camera = False; o.visible_glossy = False

def camera(loc=(0.12, -15.2, 3.6), target=(0.16, -.3, 2.62), fov=28, fstop=.42, focus=-1.35):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = loc; aim(o, target); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24; c.lens = 12 / math.tan(math.radians(fov) / 2)
    c.dof.use_dof = True; c.dof.focus_distance = abs(focus - loc[1]); c.dof.aperture_fstop = fstop; c.lens_unit = 'MILLIMETERS'; bpy.context.scene.camera = o; return o

def render(path, w, h, samples=96, look='AgX - Medium High Contrast', exposure=0):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 14; c.transmission_bounces = 12; c.glossy_bounces = 5; c.diffuse_bounces = 3; c.transparent_max_bounces = 10; c.caustics_reflective = False; c.caustics_refractive = True; c.blur_glossy = .6; c.sample_clamp_indirect = 6
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.film_transparent = False; s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = path; bpy.ops.render.render(write_still=True)

# ---------- larger pieces
def slab(mat, cx, cy, rx, ry, depth=1.6, seed=0, rag=.1, wobble=.02, square=3.0):
    """A broken block of stone with a level top at z = 0."""
    S, v, f = 420, [], []
    rim = []
    for k in range(S):
        a = k / S * 2 * math.pi; c, s_ = math.cos(a), math.sin(a); q = (abs(c) ** square + abs(s_) ** square) ** (-1 / square)
        rim.append((a, c * q, s_ * q))
    rows = [(t, 0) for t in np.linspace(0, .93, 40)] + [(.97, -.012), (.99, -.04), (1.0, -.09)] + [(1.0, -.09 - depth * t) for t in np.linspace(.02, 1, 46)]
    for i, (t, z) in enumerate(rows):
        for a, x, y in rim:
            p = Vector((x * 2 + seed * 5, y * 2, z * 1.6)); n = mnoise.fractal(p, 1, 2.1, 6) * rag * (t ** 6)
            if z < -.08: n += rag * .9 * (mnoise.cell(Vector((x * 1.8 + seed, y * 1.8, z * 2.6 + .4 * n))) - .5) * .5 + rag * .5 * mnoise.fractal(p * 3, 1, 2, 4)
            X, Y = cx + x * rx * (t + n), cy + y * ry * (t + n); d = min(math.hypot(X + .68, Y + .55) - 1.05, math.hypot(X - 1.1, Y + .55) - .55); w = min(1, max(0, d * 1.6))
            v.append((X, Y, z + wobble * w * mnoise.fractal(Vector((X * 1.1, Y * 1.1, seed)), 1, 2, 6)))
    for i in range(len(rows) - 1):
        for k in range(S): j = (k + 1) % S; f.append((i * S + j, i * S + k, (i + 1) * S + k, (i + 1) * S + j))
    return add('slab', v, f, mat)

def stone(dark, light, scale=1.0, rough=(.75, .55), bump=.5, speck=.35, veins=None, wet=0):
    m = Mat('stone'); big = m.noise(.7 * scale, 8, .62, distort=.6); fine = m.noise(34 * scale, 5, .7); mid = m.noise(5 * scale, 8, .65)
    c = m.mix(m.ramp(big, [(.3, dark), (.7, light)]), m.ramp(fine, [(.35, .25), (.62, 1.0)]), speck, 'MULTIPLY')
    if veins:
        color, amount, width = veins; w = m.noise(.55 * scale, 9, .6, distort=1.6); d = m.node('ShaderNodeMath', {0: w, 1: .5}, operation='SUBTRACT').outputs[0]; d = m.node('ShaderNodeMath', {0: d}, operation='ABSOLUTE').outputs[0]
        line = m.ramp(d, [(0, 1.0), (width, 0.0)]); c = m.mix(c, color, m.node('ShaderNodeMath', {0: line, 1: amount}, operation='MULTIPLY').outputs[0])
    m.set(color=c, rough=m.ramp(mid, [(.3, rough[0]), (.7, rough[1])]), normal=m.bump(fine, bump * .5, .015, m.bump(mid, bump, .06)))
    if wet: m.set(coat=wet, coat_rough=.04)
    return m
def polished(base, light, vein, amount=.9, width=.02, scale=.8, rough=.08):
    return stone(base, light, scale, (rough + .05, rough), 0.0, .1, (vein, amount, width))

def wall(mat, y=7, w=60, z=(-6, 30)): return add('wall', [(-w, y, z[0]), (w, y, z[0]), (w, y, z[1]), (-w, y, z[1])], [(0, 1, 2, 3)], mat, False)
def plaster(a, b): m = stone(a, b, .5, (.95, .9), .35, .12); return m
def backdrop(low, high, y=60, z=(-2, 30), power=1.0, clouds=None):
    m = Mat('back'); g = m.node('ShaderNodeSeparateXYZ', {0: m.pos()}).outputs[2]; f = m.node('ShaderNodeMapRange', {0: g, 1: z[0], 2: z[1]}).outputs[0]
    c = m.ramp(f, [(0, low), (1, high)])
    if clouds:
        lit, shade, cover = clouds; P = m.pos((.022, 1, .085)); n = m.noise(1.0, 10, .58, P, .5); n2 = m.noise(1.0, 10, .58, m.pos((.022, 1, .085)), .5)
        c = m.mix(c, m.ramp(m.noise(2.3, 8, .6, m.pos((.03, 1, .09))), [(.35, shade), (.68, lit)]), m.ramp(n, [(cover, 0.0), (cover + .2, .85)]))
    m.set(color='#000000', spec=0, glow=c, glow_power=power); return wall(m, y, 120, (-20, 90))
def glow(color, power): return Mat('glow', color='#000000', spec=0, glow=color, glow_power=power)
def behind_headline(x, y, z):
    """Whether a far light shows behind the words either side of the bottles, on the wide first screen."""
    p = PLATES['wide']; k = (p['far'] - .55) / (y + p['far']); return REACH['side'] and 2.0 < abs(x * k) < 7.0 and 1.7 < p['up'] + (z - p['up']) * k < 3.5
def bokeh(colors, count, y=(22, 40), x=(-22, 22), z=(-1, 15), size=(.12, .3), power=30, seed=1, quiet=False):
    r = random.Random(seed); kinds = []
    for c in colors + (colors if quiet else ()): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(0, 0, -80)); o = bpy.context.object; o.data.materials.append(glow(c, power * (.16 if len(kinds) >= len(colors) else 1)).m); kinds.append(o)
    for i in range(count):
        d = r.uniform(*y); n = r.randrange(len(colors)); spot = (r.uniform(*x) * d / 30, d, r.uniform(*z)); n += len(colors) if quiet and behind_headline(*spot) else 0
        o = copy(kinds[n], spot, scale=r.uniform(*size) * (1.6 if r.random() < .15 else 1)); o.visible_diffuse = False
def smoke(color, y=3.4, power=1.2, seed=1, scale=.28, z=(-1, 12), dense=(.46, .74)):
    m = Mat('smoke'); n = m.noise(scale, 9, .56, m.pos((1, 1, .62)), 1.4); g = m.node('ShaderNodeSeparateXYZ', {0: m.pos()}).outputs[2]
    fade = m.node('ShaderNodeMapRange', {0: g, 1: z[0], 2: z[1], 3: 1, 4: 0}).outputs[0]; a = m.node('ShaderNodeMath', {0: m.ramp(n, [(dense[0], 0.0), (dense[1], 1.0)]), 1: fade}, operation='MULTIPLY').outputs[0]
    m.set(color='#000000', spec=0, glow=color, glow_power=power, alpha=a); o = wall(m, y, 90, (-1, 16)); o.location.x = seed * 9; o.visible_shadow = False; o.visible_diffuse = False; return o
def water(color='#06222c', rough=.04, wave=.35, scale=1.1, stretch=(.6, 1.5, 1)):
    m = Mat('water', color=color, rough=rough, spec=.6); m.set(normal=m.bump(m.noise(scale, 6, .5, m.pos(stretch), .4), wave, .25)); return m
def drops(area, h, count=90, seed=2, size=(.02, .07), color=None):
    m = Mat('drop', color=color or '#ffffff', rough=0, trans=1, ior=1.33); bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1, location=(0, 0, -50)); o = bpy.context.object; o.data.materials.append(m.m); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); r = random.Random(seed)
    for x, y in scatter(count, area, .09, seed=seed): s = r.uniform(*size) ; copy(o, (x, y, at(h, x, y) + s * .25), (0, 0, r.random() * 6), (s * r.uniform(.9, 1.3), s, s * .55))
FLAT = lambda x, y: x * 0.0

# The first screen's two shapes: width, height and lower edge at the bottles, and how far away the camera stands.
PLATES = dict(wide=dict(w=17.6, h=8.8, low=-2.1, far=15.2, up=2.4), tall=dict(w=9.6, h=14.4, low=-6.0, far=27.0, up=2.4))
def plate_camera(kind, blur=.17, up=None, aside=0):
    """Level camera, shifted lens: the picture is then an exact flat view through the plane the bottles stand in."""
    p = dict(PLATES[kind]); p['up'] = up or p['up']; D = p['far'] - .55; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o)
    o.location = (0, -p['far'], p['up']); o.rotation_euler = (math.pi / 2, 0, 0); big = max(p['w'], p['h']); c.sensor_fit = 'AUTO'; c.sensor_width = 36; c.lens = 36 * D / big; c.shift_y = (p['low'] + p['h'] / 2 - p['up']) / big; c.shift_x = aside / big
    c.dof.use_dof = True; c.dof.focus_distance = D - .8; c.dof.aperture_fstop = c.lens / 1000 / blur; c.clip_end = 500; bpy.context.scene.camera = o
