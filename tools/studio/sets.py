"""One photographed set for each perfume: a picture of its NAME, not a statement of what is in the bottle."""
from kit import *

SETS = {}
def shot(name, liquid='#f4d9a0'):
    def keep(fn): SETS[name] = (fn, liquid); return fn
    return keep

def sand(colors=('#c9a47c', '#e2c49c'), ripples=.05, scale=1.0, dunes=.25, seed=3, wind=.35):
    def h(x, y):
        w = x + .55 * fbm(x * .5, y * .5, 3, seed) ; k = y * 3.1 * scale + x * wind + 1.5 * fbm(x * .45, y * .45, 3, seed + 5)
        r = np.sin(k) * .5 + .5; r = r ** 1.4
        return level(ripples * (r - .5) * (.6 + .8 * np.clip(fbm(w * .4, y * .4, 2, seed + 9) + .5, 0, 1)) + dunes * fbm(x * .16, y * .16, 3, seed + 2) + .012 * fbm(x * 5, y * 5, 3, seed + 11), x, y, to=-.015)
    m = Mat('sand'); grain = m.noise(240, 2, .7); big = m.noise(1.2, 4)
    col = m.mix(m.ramp(big, [(.3, colors[0]), (.7, colors[1])]), m.ramp(grain, [(.35, '#7c5c3e'), (.5, '#d9bb92'), (.68, '#fff1d8')]), .38)
    m.set(color=col, rough=.95, spec=.25, normal=m.bump(grain, .55, .02)); return h, m

@shot('The beaches')
def beaches():
    h, m = sand(); flat = h; h = lambda x, y: flat(x, y) - .16 * np.maximum(0, y - 6.5) ** 1.25; ground(h, m, (-17, 17), (-10, 15))
    pearl = Mat('shell'); pearl.set(color=pearl.ramp(pearl.noise(7, 3, vec=pearl.pos((1, 1, 6))), [(.3, '#e7c3a4'), (.55, '#fbeedd'), (.75, '#d99f80')]), rough=.38, coat=.35, sss=.15, sss_radius=(.1, .06, .04))
    scallop = shell(pearl); snail = whelk(pearl)
    for x, y, s, r, o in ((-2.75, -1.5, 1.15, .35, scallop), (2.75, -1.6, 1.0, -.45, scallop), (-1.35, -2.6, .5, .8, scallop), (3.0, -.1, .8, 1.1, snail), (.4, -2.3, .4, .4, snail), (-3.5, .8, .8, 2.4, snail), (5.2, -1.6, 1.2, -.2, scallop), (-5.4, -1.9, .9, 1.3, snail)):
        copy(o, (x, y, at(h, x, y) + (.24 * s if o is scallop else .16 * s)), ((.62 if o is scallop else 0) + random.uniform(-.1, .1), random.uniform(-.1, .1), r), s)
    sea = Mat('sea', rough=.12); P = sea.pos(); Y = sea.node('ShaderNodeSeparateXYZ', {0: P}).outputs[1]; edge = sea.node('ShaderNodeMath', {0: Y, 1: sea.node('ShaderNodeMath', {0: sea.noise(.32, 6, .6), 1: 5.0}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
    near = sea.node('ShaderNodeMapRange', {0: edge, 1: 11.0, 2: 13.4, 3: 1, 4: 0}).outputs[0]; lace = sea.ramp(sea.noise(2.2, 8, .7, distort=1.2), [(.42, 0.0), (.56, 1.0)]); foam = sea.node('ShaderNodeMath', {0: near, 1: lace}, operation='MULTIPLY').outputs[0]
    depth = sea.node('ShaderNodeMapRange', {0: Y, 1: 9, 2: 34}).outputs[0]; body = sea.mix(sea.ramp(depth, [(0, '#8fd0c4'), (.3, '#2f9ba3'), (1, '#0c5570')]), '#ffffff', sea.node('ShaderNodeMath', {0: sea.ramp(sea.noise(1, 7, .65, sea.pos((.16, 1.1, 1))), [(.6, 0.0), (.72, 1.0)]), 1: .7}, operation='MULTIPLY').outputs[0])
    sea.set(color=sea.mix(body, '#ffffff', foam), rough=sea.mix((.12,) * 3 + (1,), (.9,) * 3 + (1,), foam), normal=sea.bump(sea.noise(1.6, 5, vec=sea.pos((.5, 1.6, 1))), .5, .3))
    ground(lambda x, y: -.42 + .07 * np.sin(y * 1.1 + fbm(x * .2, y * .2, 3, 4) * 3), sea, (-45, 45), (6, 74), (300, 400), 'sea')
    world('sunset', .55, 2.2, seen='#e9c9a8'); backdrop('#f6d6ae', '#5fa6c4', 75, (0, 24), .95, ('#fff1de', '#d9b8a4', .5))
    d = (.75, .62, -.55); sun(d, 5.2, '#ffd9a6', 1.6); leaves_gobo(d, (0, 0, 1.5), 10, 5, 6, 20)
    softbox((-6, -8, 6), (0, 0, 2), 5, 260, '#fff3e4')

def shell(mat):
    v, f = [], []; A, R = 132, 26
    for i in range(R + 1):
        t = i / R
        for k in range(A + 1):
            u = k / A - .5; a = u * 2.5; rib = math.cos(u * math.pi * 24); r = t * (1 + .012 * rib * t) * (1 - .1 * abs(2 * u) ** 3)
            v.append((math.sin(a) * r * .72, math.cos(a) * r * .95 - .45, .3 * math.sin(math.pi * min(1, t ** .72 * .8)) + .022 * rib * t ** .7 + .006 * math.sin(t * 34)))
    for i in range(R):
        for k in range(A): a = i * (A + 1) + k; f.append((a, a + 1, a + A + 2, a + A + 1))
    o = add('shell', v, f, mat); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .03; o.location = (0, 0, -50); return o
def whelk(mat):
    v, f = [], []; N, S = 260, 26
    for i in range(N + 1):
        t = i / N; a = t * 5.2 * 2 * math.pi; g = math.exp(-2.6 * (1 - t)); c = (g * .42 * math.cos(a), g * .42 * math.sin(a)); z = 1.1 * (1 - g); r = g * .36 * (1 + .05 * math.sin(a * 9))
        for k in range(S): b = k / S * 2 * math.pi; q = r * math.cos(b); v.append((c[0] + q * math.cos(a), c[1] + q * math.sin(a), z + r * 1.25 * math.sin(b)))
    for i in range(N):
        for k in range(S): j = (k + 1) % S; f.append((i * S + k, i * S + j, (i + 1) * S + j, (i + 1) * S + k))
    o = add('whelk', v, f, mat); o.data.transform(Euler((1.45, 0, 0)).to_matrix().to_4x4()); o.location = (0, 0, -50); return o

def planks(dark='#2a1710', light='#6b4128', gloss=.42):
    m = Mat('wood'); p = m.pos((1, 1, 1)); s = m.node('ShaderNodeSeparateXYZ', {0: p}); 
    ring = m.node('ShaderNodeTexNoise', {'Vector': m.pos((.35, 5.5, 5.5)), 'Scale': 1.3, 'Detail': 9, 'Roughness': .62, 'Distortion': 1.1}).outputs[0]
    pore = m.node('ShaderNodeTexNoise', {'Vector': m.pos((2.2, 95, 95)), 'Scale': 1.0, 'Detail': 3, 'Roughness': .6}).outputs[0]
    c = m.mix(m.ramp(ring, [(.32, dark), (.5, light), (.6, dark), (.72, light)]), m.ramp(pore, [(.36, 0.12), (.5, 1.0)]), .75, 'MULTIPLY')
    m.set(color=c, rough=m.ramp(ring, [(.3, gloss + .12), (.7, gloss - .08)]), normal=m.bump(pore, .4, .012, m.bump(ring, .25, .03)), coat=.12, coat_rough=.3); return m

@shot('Blackwood')
def blackwood():
    m = planks()
    table(m, (-8.75, 5.5))
    bark = Mat('bark'); n = bark.noise(3, 8, .7, bark.pos((1, 1, .22))); bark.set(color=bark.ramp(n, [(.35, '#120b08'), (.55, '#4a3324'), (.75, '#7b5c42')]), rough=.95, normal=bark.bump(n, 1, .25))
    ends = Mat('cut'); X = ends.node('ShaderNodeSeparateXYZ', {0: ends.pos()}); mt = lambda op, a, b=0: ends.node('ShaderNodeMath', {0: a, 1: b}, operation=op).outputs[0]
    wob = ends.noise(1.1, 4, .55); rad = mt('ADD', mt('SQRT', mt('ADD', mt('POWER', X.outputs[0], 2), mt('POWER', X.outputs[1], 2))), mt('MULTIPLY', wob, .34)); band_ = ends.node('ShaderNodeTexNoise', {'W': mt('MULTIPLY', rad, 21), 'Detail': 3}, noise_dimensions='1D').outputs[0]
    ang = mt('ARCTAN2', X.outputs[1], X.outputs[0]); ray = ends.node('ShaderNodeTexNoise', {'W': mt('MULTIPLY', ang, 34), 'Detail': 4}, noise_dimensions='1D').outputs[0]
    c = ends.mix(ends.ramp(band_, [(.32, '#4b2b17'), (.5, '#a87a50'), (.7, '#c79c6e')]), ends.ramp(ray, [(.38, .45), (.55, 1.0)]), .5, 'MULTIPLY'); heart = ends.ramp(rad, [(.25, '#7d4a2a'), (.95, '#ffffff'), (1.22, '#6b4630')]); c = ends.mix(ends.mix(c, heart, .8, 'MULTIPLY'), '#7a6250', .85, 'MULTIPLY')
    ends.set(color=c, rough=.85, normal=ends.bump(ray, .5, .03, ends.bump(band_, .4, .03)))
    r = random.Random(4)
    for x, z, s in [(-8.6, 1.0, 1.1), (7.7, 1.1, 1.15), (-10.9, 1.1, 1.15), (10.1, 1.05, 1.1), (-9.7, 3.0, 1.1), (-7.4, 3.0, 1.1), (6.4, 3.0, 1.1), (8.8, 3.1, 1.15), (-11, 5, 1.1), (-8.7, 5, 1.1), (7.7, 5, 1.1), (10, 5, 1.1), (-9.7, 6.9, 1.1), (-7.3, 6.9, 1.1), (6.5, 6.9, 1.1), (8.8, 6.9, 1.1), *[(x * 2.32 + .6 * (z % 2), 8.8 + 1.9 * z, 1.1) for z in range(3) for x in range(-5, 5)], (-12.1, 3, 1.1), (11.2, 3, 1.1), (-13.2, 1, 1.1), (12.4, 1, 1.1), (-13.3, 5, 1.1), (12.3, 5, 1.1), (-12, 6.9, 1.1), (11.1, 6.9, 1.1), (-6.3, 1.1, 1.15), (-3.9, 1.0, 1.05), (-1.7, 1.15, 1.2), (.75, 1.0, 1.05), (2.9, 1.1, 1.12), (5.3, 1.2, 1.25), (-5.1, 3.0, 1.1), (-2.8, 3.0, 1.05), (-.5, 3.1, 1.1), (1.8, 2.95, 1.0), (4.1, 3.1, 1.15), (-4, 4.95, 1.1), (-1.6, 5.0, 1.1), (.7, 5.0, 1.1), (3, 4.95, 1.05), (5.4, 5.1, 1.1), (-6.4, 5, 1.1), (-5, 6.9, 1.1), (-2.7, 6.9, 1.1), (-.4, 7, 1.1), (1.9, 6.9, 1.1), (4.2, 7, 1.1)]:
        log(bark, ends, x, 5.4 + r.uniform(-.25, .25), z, s, r.random() * 6)
    leafm = Mat('leaf'); leafm.set(color=leafm.ramp(leafm.noise(3, 4), [(.3, '#4b2a12'), (.6, '#9a5a22'), (.8, '#6d6a2c')]), rough=.6, sss=.1)
    for i, (x, y) in enumerate(scatter(9, (-3.6, 3.6, -2.7, 2.2), 1.1, seed=5)): dry_leaf(leafm, (x, y, .05), i)
    world('forest', .35, 1.2, seen='#0a0706'); d = (.8, .5, -.62); sun(d, 4.2, '#ffcf94', 2.2); leaves_gobo(d, (0, 0, 2), 9, 9, 5.5, 26)
    softbox((-5, -7, 6), (0, 0, 2), 4, 240, '#ffe7cb'); softbox((5, 3.5, 6), (0, 0, 2.5), 2.5, 260, '#ffb877')

def box(name, half, loc, mat, bevel=.03):
    bpy.ops.mesh.primitive_cube_add(size=2, location=loc); o = bpy.context.object; o.scale = half; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 3; o.data.materials.append(mat.m); return o
def log(bark, ends, x, y, z, r, seed):
    v, f = [], []; S, N = 160, 24; L = 3
    for i in range(N + 1):
        for k in range(S): a = k / S * 2 * math.pi; q = r * (1 + .05 * mnoise.fractal(Vector((math.cos(a) * 1.5 + seed, math.sin(a) * 1.5, i * .06)), 1, 2, 4) + .035 * abs(mnoise.noise(Vector((math.cos(a) * 9 + seed, math.sin(a) * 9, i * .1))))); v.append((q * math.cos(a), i / N * L, q * math.sin(a)))
    for i in range(N):
        for k in range(S): j = (k + 1) % S; f.append((i * S + k, i * S + j, (i + 1) * S + j, (i + 1) * S + k))
    o = add('log', v, f, bark); o.location = (x, y, z)
    c = add('end', [(p[0] * .965, p[2] * .965, 0) for p in v[:S]], [tuple(range(S))], ends, False); c.rotation_euler = (math.pi / 2, 0, 0); c.location = (x, y + .01, z)
def dry_leaf(mat, loc, seed):
    r = random.Random(seed); v, f = [], []; N, M = 26, 10; L, W = r.uniform(.8, 1.2), r.uniform(.22, .32); b = r.uniform(.3, .8)
    for i in range(N + 1):
        t = i / N; w = W * math.sin(math.pi * t ** .8) * (1 + .1 * math.sin(t * 40))
        for k in range(M + 1): u = k / M * 2 - 1; v.append((u * w, (t - .5) * L, abs(u) * w * b + .22 * (t - .5) ** 2 * L * 1.5 + .02 * math.sin(t * 17 + u * 3 + seed)))
    for i in range(N):
        for k in range(M): a = i * (M + 1) + k; f.append((a, a + 1, a + M + 2, a + M + 1))
    o = add('dry', v, f, mat); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .01; o.location = loc; o.rotation_euler = (r.uniform(-.15, .15), r.uniform(-.25, .25), r.uniform(0, 6.3)); return o

def drape(seed=2, amount=.5, scale=1.0, rise=True, flow=(.5, .87)):
    """Cloth lying on a table and rising behind: soft folds that run together."""
    def h(x, y):
        wx = x + 1.5 * fbm(x * .17, y * .17, 2, seed); wy = y + 1.5 * fbm(x * .17 + 7, y * .17, 2, seed + 3)
        d = wx * flow[0] + wy * flow[1]; e = -wx * flow[1] + wy * flow[0]
        amp = np.clip(.62 + 1.1 * fbm(d * .3, e * .16, 2, seed + 6), .08, 1.3)
        a = np.exp(1.9 * (np.sin(d * 2.1 * scale + 1.1 * np.sin(e * .33) + seed) - 1)); b = np.exp(2.6 * (np.sin(d * 3.7 * scale - e * .5 + seed * 2) - 1))
        z = level(amount * amp * (a + .4 * b) + .1 * fbm(x * .5, y * .5, 2, seed + 8), x, y)
        return z + (np.where(y > 2.4, (np.maximum(y, 2.4) - 2.4) ** 1.7 * .62, 0) if rise else 0)
    return h
def cloth(color, light, rough=.34, satin=True, weave=.05):
    m = Mat('cloth'); w = m.node('ShaderNodeTexNoise', {'Vector': m.pos((90, 8, 90)), 'Scale': 1.0, 'Detail': 2}).outputs[0]; w2 = m.node('ShaderNodeTexNoise', {'Vector': m.pos((8, 90, 8)), 'Scale': 1.0, 'Detail': 2}).outputs[0]
    f = m.node('ShaderNodeLayerWeight', {0: .4}).outputs[1]
    # The small creases that cloth keeps from being folded and handled.
    soft = .3 if rough < .4 else 1   # a gloss shows every one of them
    crease = m.bump(m.noise(1.1, 5, .5, m.pos((1, .4, 1)), .3), .5 * soft, .11, m.bump(m.noise(7, 4, .55, m.pos((1, .5, 1)), .2), .35 * soft, .02))
    if satin: m.set(color=m.mix(color, light, f), rough=rough, spec=.45, sheen=.5, sheen_rough=.3, sheen_tint=light, normal=m.bump(w, weave, .006, m.bump(w2, weave, .006, crease)))
    else: m.set(color=color, rough=.95, spec=.1, sheen=1.0, sheen_rough=.32, sheen_tint=light, normal=m.bump(w, .25, .008, m.bump(w2, .25, .008, crease)))
    return m
LAY = dict(x=(-15, 15), y=(-10, 10.5), n=(1250, 1000))

def petals(h, colors, count, area=(-6.5, 6.5, -5.5, 2.6), size=(.9, 1.5), seed=8):
    pm = [Mat('p', color=c, rough=.5, sheen=.3, sss=.35, sss_radius=(.4, .12, .1), sss_scale=.25) for c in colors]
    for m, c in zip(pm, colors):   # veins, and colour that gathers unevenly
        m.set(normal=m.bump(m.noise(30, 5, .65, m.pos((4, .5, 1))), .45, .02, m.bump(m.noise(4, 5, .6), .4, .05)))
        m.set(color=m.mix(c, m.mix(c, '#2a0208', .55), m.ramp(m.noise(3.2, 7, .65), [(.42, 0.0), (.72, .8)])))
    kinds = [petal(m, .4 + .14 * (i % 3), .55 - .2 * (i % 3), i) for i, m in enumerate(pm)]; r = random.Random(seed)
    for i, (x, y) in enumerate(scatter(count, area, 1.05, seed=seed)):
        s = r.uniform(*size); copy(kinds[i % len(kinds)], (x, y, at(h, x, y) + .1 * s), (r.uniform(-.3, .3) + (math.pi if r.random() < .3 else 0), r.uniform(-.3, .3), r.uniform(0, 6.3)), s)
    return pm
def rose(mats, loc, size=1.0, tilt=(0, 0), seed=0):
    """Each petal is a curved wall standing round the axis, taller and closed in the middle, opening and rolling back outside."""
    from mathutils import Matrix
    r = random.Random(seed); M = Matrix.Translation(loc) @ Euler((tilt[0], tilt[1], r.random() * 6)).to_matrix().to_4x4() @ Matrix.Scale(size, 4); N = 30
    for i in range(N):
        t = i / (N - 1); mid = i * 2.399 + r.uniform(-.2, .2); wide = 2.5 - 1.05 * t; base = .05 + .2 * t; top = .07 + .78 * t ** 1.35; tall = .62 + .2 * math.sin(t * 2.4) - .16 * t; roll = .02 + .34 * t ** 1.6; ph = r.random() * 6; v, f = [], []; U, V = 30, 18
        for a in range(V + 1):
            q = a / V
            for b in range(U + 1):
                u = b / U * 2 - 1; edge = 1 - .34 * abs(u) ** 3.2; h = q * edge; rr = base + (top - base) * h ** 1.25 + .035 * t * math.sin(u * 5 + ph) * h + .05 * (1 - u) * (1 - .5 * t); back = max(0, h - .68) / .32
                rr += roll * back ** 1.8 * .5; z = tall * h - roll * back ** 2.4 * .42 + .014 * math.sin(u * 9 + ph) * h; th = mid + u * wide * .5 * (1 - .25 * (1 - q)); v.append((rr * math.cos(th), rr * math.sin(th), z))
        for a in range(V):
            for b in range(U): k = a * (U + 1) + b; f.append((k, k + 1, k + U + 2, k + U + 1))
        o = add('rose', v, f, mats[i % len(mats)]); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .008; m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1; o.matrix_world = M
LOW = dict(area=(-6.5, 6.5, -6, 2.5))

@shot('Eternal love')
def eternal():
    h = drape(2, .5); ground(h, cloth('#4a020c', '#b0182b'), **LAY); pm = petals(h, ('#8e0a1c', '#a81428', '#6d0614'), 24)
    rose(pm, (-3.3, 1.2, 0.20), 1.56, (.5, -.3), 1); rose(pm, (3.2, 1.0, 0.15), 1.44, (.6, .4), 4)
    world('interior', .25, .5, seen='#120205'); d = (.7, .75, -.6); sun(d, 2.6, '#ffdcc0', 3); leaves_gobo(d, (0, 0, 2), 9, 12, 5, 14); softbox((-5.5, -6, 7), (0, 0, 2), 4, 380, '#fff0e4'); softbox((5, 4, 6.5), (0, 0, 2), 3, 240, '#ffb7a6')
@shot('Halo Flora')
def halo():
    h = drape(5, .42, .85); ground(h, cloth('#b98583', '#f3d3cd', .42), **LAY); pm = petals(h, ('#e6a9aa', '#f0c4bf', '#d98f95'), 20, seed=4)
    rose(pm, (-3.2, 1.3, 0.20), 1.62, (.55, -.25), 2); rose(pm, (3.3, .7, 0.15), 1.38, (.6, .45), 7); rose(pm, (4.9, 2.2, 0.35), 1.50, (.4, .2), 9)
    world('interior', .3, 1.5, tint='#ffe6df'); d = (.72, .62, -.62); sun(d, 2.6, '#ffe4cf', 2.4); leaves_gobo(d, (0, 0, 2), 9, 3, 5.5, 24); softbox((-6, -7, 6), (0, 0, 2), 5, 200, '#fff0ea')
@shot('Velvet Resin')
def velvet():
    h = drape(9, .6, .8); ground(h, cloth('#3a0510', '#b84a58', satin=False), **LAY)
    amber = Mat('amber', color='#ff9a2a', rough=.06, trans=1.0, ior=1.54).absorb('#e2690c', 1.5); amber.set(normal=amber.bump(amber.noise(2.4, 5), .35, .08))
    ks = [rock(amber, i, .3, .8, 5) for i in range(4)]; r = random.Random(6)
    for i, (x, y, s) in enumerate([(-2.5, -1.9, .5), (2.45, -1.6, .42), (2.95, -.5, .75), (-3.5, .1, .85), (-1.0, -2.5, .26), (3.9, -2.2, .5), (-4.9, -1.6, .55), (1.4, -2.3, .2), (5.6, .3, .8), (-6.2, .8, .7)]): copy(ks[i % 4], (x, y, at(h, x, y) + s * .5), (r.random() * 3, r.random() * 3, r.random() * 6), s)
    world('interior', .22, 2, tint='#ffd9b8', seen='#0e0204'); d = (.75, .6, -.5); sun(d, 3, '#ffc98e', 3); leaves_gobo(d, (0, 0, 2), 9, 15, 5, 14); softbox((-5, -6, 7), (0, 0, 2), 3.5, 330, '#ffe9d2'); softbox((4, 5, 4), (0, 0, 1.4), 3, 420, '#ffa24d')
@shot('Homme Noir')
def noir():
    h = drape(12, .55, .8, flow=(.75, .66)); ground(h, cloth('#050506', '#4a4a52', .3), **LAY); world('studio', .16, .8, seen='#030304')
    softbox((-6, 1.5, 6), (0, 0, 1.6), 1.2, 620, '#f2f4ff', 6); softbox((5.5, -3.5, 7), (0, 0, 2), 3, 200, '#fff4e6'); softbox((4, 1.5, 9.5), (0, 3, 2), 5, 380, '#c9d4ff')
@shot('Gentleman code')
def gentleman():
    h = drape(17, .34, .55, flow=(.9, .42)); m = Mat('tweed'); p = m.pos(); X = m.node('ShaderNodeSeparateXYZ', {0: p}); mt = lambda op, a, b=0: m.node('ShaderNodeMath', {0: a, 1: b}, operation=op).outputs[0]
    zig = mt('PINGPONG', X.outputs[0], .28); line = mt('FRACT', mt('MULTIPLY', mt('ADD', zig, X.outputs[1]), 9.0)); yarn = m.noise(60, 3, .7); f = m.ramp(line, [(.42, 0.0), (.58, 1.0)])
    m.set(color=m.mix(m.mix('#0c1424', '#3e4c66', f), m.ramp(yarn, [(.3, .35), (.7, 1.0)]), .6, 'MULTIPLY'), rough=.95, spec=.15, sheen=.6, sheen_rough=.45, sheen_tint='#8ea0be', normal=m.bump(yarn, .5, .015, m.bump(line, .4, .02))); ground(h, m, **LAY)
    horn = Mat('horn'); horn.set(color=horn.ramp(horn.noise(1.4, 5, .6, horn.pos((1, 5, 1)), 1), [(.35, '#1a0d06'), (.55, '#54331a'), (.75, '#a87c4c')]), rough=.22, coat=.6)
    for x, y, a in ((-2.75, -1.7, .3), (2.55, -1.75, 1), (3.6, .1, 2), (-4.4, .2, .8), (4.9, -2.4, .2)): button(horn, (x, y, at(h, x, y) + .09), a)
    world('studio', .2, 1, seen='#05070c'); d = (.7, .7, -.62); sun(d, 2.3, '#ffe2bd', 2.5); leaves_gobo(d, (0, 0, 2), 9, 21, 5, 12); softbox((-6, -5, 7), (0, 0, 2), 4, 420, '#eef3ff'); softbox((5, 4, 6), (0, 0, 2), 3, 220, '#ffd9ab')
def button(mat, loc, a):
    o = lathe('button', [[0, .03], [.36, .03, .04], [.42, .1, .05], [.52, .11, .05], [.56, .03, .04], [.52, -.04, .04], [0, -.05]], mat, 64); dark = Mat('hole', color='#050302', rough=1); o.rotation_euler = (.06, .05, a); o.location = loc
    for i in range(4): bpy.ops.mesh.primitive_cylinder_add(radius=.055, depth=.02, location=(loc[0] + .13 * math.cos(a + i * math.pi / 2), loc[1] + .13 * math.sin(a + i * math.pi / 2), loc[2] + .035)); bpy.context.object.data.materials.append(dark.m)

# ---------- stone and water
def sea(h, mat, y=(-12, 70)): ground(h, mat, (-45, 45), y, (900, 1100), 'sea')
@shot('Chill Wave')
def chill():
    st = stone('#0d1013', '#3a4046', 1.1, (.55, .22), .8, .5, wet=.7); slab(st, .2, .1, 3.7, 2.3, 1.7, 3, .16)
    k = [rock(st, i, .34, .62, 6, True) for i in range(4)]
    for i, (x, y, z, s) in enumerate([(-6.2, 2.5, -.6, 1.7), (6.4, 3.4, -.7, 2.0), (4.9, -2.9, -1.0, .9), (-5.0, -3.2, -1.0, .8), (-11, 22, -1, 4.5), (13, 30, -1, 6.5), (8.6, 27, -1.5, 3.5)]): copy(k[i % 4], (x, y, z), (0, 0, i * 1.7), (s, s, s * (1.4 if y > 20 else 1)))
    sea(lambda x, y: -.62 + .17 * np.sin(y * .85 + 1.6 * fbm(x * .14, y * .1, 3, 4)) + .12 * fbm(x * .5, y * .8, 4, 6), water('#0a2f40', .05, .55, 1.3)); drops((-3, 3.2, -2, 1.7), FLAT, 110)
    backdrop('#d98a4e', '#1f4560', 68, (-1, 17), .62, ('#ffb98a', '#3d4a63', .47)); world('sunset', .28, 1.9, tint='#bcd6ea'); softbox((8, 14, 3.5), (0, 0, 1.5), 5, 1500, '#ffab66'); softbox((-6, -6, 7), (0, 0, 2), 4, 270, '#dcecff')
@shot('Pacific Echo')
def pacific():
    st = stone('#05080c', '#252e38', 1.1, (.45, .16), .8, .5, wet=.8); slab(st, .2, 0, 3.5, 2.2, 1.7, 8, .2)
    def rings(x, y): d = np.hypot((x - .2), (y - .5)); e = np.hypot(x + 9, y - 12); return -.55 + .1 * np.sin(d * 3.3) * np.exp(-d * .07) * (d > 2) + .05 * np.sin(e * 3.8) * np.exp(-e * .08) + .02 * fbm(x * .5, y * .5, 3, 2)
    sea(rings, water('#04233c', .035, .12, 1.4)); k = [rock(st, i + 5, .34, .6, 6, True) for i in range(3)]
    for i, (x, y, z, s) in enumerate([(-6.5, 5, -.7, 1.4), (7, 7.5, -.8, 1.9), (5.6, -3.2, -.9, .7), (-11, 17, -1, 3)]): copy(k[i % 3], (x, y, z), (0, 0, i * 2.1), s)
    drops((-3, 3, -2, 1.6), FLAT, 130, 5); backdrop('#2a6f9a', '#04101f', 60, (-2, 20), .7, ('#6fa9cc', '#0b2236', .48)); world('night', .5, 1, tint='#8fc4ff'); softbox((-3, 13, 7), (0, 0, 1), 7, 380 if REACH['front'] else 1700, '#69b6ec'); softbox((-6, -6, 7), (0, 0, 2), 4, 270, '#dcebff')
@shot('Aqua Desire', '#9fdcd8')
def aqua():
    st = stone('#9fa7a0', '#dcdcd0', 1.0, (.6, .3), .5, .3, wet=.4); slab(st, .2, 0, 3.4, 2.1, 1.7, 5, .08)
    m = Mat('pool'); p = m.pos((1, 1, 0)); warp = m.node('ShaderNodeTexNoise', {'Vector': p, 'Scale': .7, 'Detail': 2}).outputs[1]; q = m.node('ShaderNodeVectorMath', {0: p, 1: m.node('ShaderNodeVectorMath', {0: warp, 3: 1.1}, operation='SCALE').outputs[0]}, operation='ADD').outputs[0]
    v = m.node('ShaderNodeTexVoronoi', {'Vector': q, 'Scale': .62}, feature='SMOOTH_F1').outputs[0]; v2 = m.node('ShaderNodeTexVoronoi', {'Vector': q, 'Scale': 1.05}, feature='SMOOTH_F1').outputs[0]; c = m.mix(m.ramp(v, [(.5, 0.0), (.86, 1.0)]), m.ramp(v2, [(.5, 0.0), (.9, 1.0)]), .4, 'ADD')
    m.set(color='#0c7f86', rough=.9, glow=m.mix('#04383f', '#c8fff2', c), glow_power=.4); add('bed', [(-60, -40, -2.4), (60, -40, -2.4), (60, 60, -2.4), (-60, 60, -2.4)], [(0, 1, 2, 3)], m, False)
    w = Mat('clear', color='#a8efe8', rough=0, trans=1, ior=1.33); w.set(normal=w.bump(w.noise(.9, 4, .5, distort=.5), .35, .25)); sea(lambda x, y: -.42 + .05 * fbm(x * .4, y * .4, 3, 3), w)
    drops((-3, 3, -2, 1.6), FLAT, 170, 4, (.02, .09)); wall(plaster('#0d5a63', '#1f8a90'), 26); world('courtyard', .35, .6, tint='#d3fbf6'); d = (.7, .6, -.7); sun(d, 2.7, '#fff3dc', 1.5); leaves_gobo(d, (0, 0, 2), 9, 31, 6, 18); softbox((-6, -7, 6), (0, 0, 2), 4, 200, '#effffb')
@shot('Aqua Frost', '#b9e0e6')
def frost():
    m = Mat('snow'); g = m.noise(120, 3, .8); m.set(color='#c9dfeb', rough=.65, sss=.4, sss_radius=(.3, .5, .7), sss_scale=.2, normal=m.bump(g, .7, .03, m.bump(m.noise(6, 8, .7), .5, .08))); h = lambda x, y: level(.22 * fbm(x * .5, y * .5, 5, 3) + .04 * fbm(x * 5, y * 5, 3, 5), x, y); ground(h, m, (-14, 14), (-10, 22))
    ice = Mat('ice', color='#eaf8ff', rough=.05, trans=1, ior=1.31).absorb('#8cc8e6', .16); n = ice.noise(1.6, 9, .7, distort=1.5); ice.set(normal=ice.bump(n, .55, .12), rough=ice.ramp(ice.noise(2.2, 6), [(.45, .02), (.7, .4)]))
    r = random.Random(3); ks = [rock(ice, i, .42, 1, 4, True) for i in range(5)]
    for o in ks: o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons))
    for i, (x, y, s) in enumerate([(-3.2, .5, 1.15), (3.2, .8, 1.35), (-2.55, -1.8, .42), (2.5, -1.9, .5), (.35, 1.9, 1.3), (-5.2, -.7, 1.0), (5.5, -.9, 1.2), (-6.6, 2.6, 1.9), (6.9, 3, 2.1), (-.9, -2.6, .24), (4, -3, .4), (-1.9, 3.4, 1.8), (2.6, 4, 2)]): copy(ks[i % 5], (x, y, at(h, x, y) + s * .45), (r.random() * 3, r.random() * 3, r.random() * 6), (s, s, s * 1.15))
    backdrop('#6f9db8', '#0f2c42', 40, (-2, 16), .55); world('studio', .28, .4, tint='#d6ecff'); softbox((4, 7, 6), (0, 0, 1), 4, 900, '#a9d8ff'); softbox((-6, -5, 7), (0, 0, 2), 4, 330, '#f2f9ff')
@shot('Rebel')
def rebel():
    st = stone('#050404', '#1d1917', 1.2, (.8, .45), 1.0, .5); slab(st, .2, .1, 3.8, 2.4, 1.8, 12, .24, .05); k = [rock(st, i + 9, .42, .72, 6, True) for i in range(4)]
    for i, (x, y, z, s) in enumerate([(-3.9, 1.9, -.2, 1.3), (3.9, 2.1, -.1, 1.5), (-5.9, -.4, -.8, 1.4), (6.1, -.6, -.7, 1.5), (-7.2, 4, -.4, 2.4), (7.6, 4.6, -.4, 2.6), (.6, 4.4, -.9, 1.9), (3.7, -3.4, -1.2, .9), (-3.7, -3.5, -1.2, .8)]): copy(k[i % 4], (x, y, z), (i, i * .7, i * 1.7), s)
    ground(lambda x, y: -1.5 + .3 * fbm(x * .6, y * .6, 6, 4), st, (-16, 16), (-10, 14)); smoke('#8a1810', 5.2, .3, 1); smoke('#d8421c', 7.5, .4, 2, .2); wall(plaster('#1a0504', '#2c0807'), 13); bokeh(('#ff4a12', '#ff7a2a'), 26, (3, 9), (-26, 26), (.2, 5), (.01, .022), 14, 5)
    world('night', .2, 0, tint='#ffb9a0'); softbox((-2, 9, 5), (0, 0, 1.6), 6, 1500, '#ff3a1c'); softbox((6, 3, 5), (0, 0, 2), 2, 520, '#ff6a3a'); softbox((-6, -6, 7), (0, 0, 2), 3.5, 330, '#ffece0')
@shot('Desert aura')
def desert():
    h, m = sand(('#a8683f', '#cf9360'), .07, 1.0, .35, 6, .5); ground(h, m, (-14, 14), (-10, 18)); far = lambda x, y: -1 + 5.2 * np.maximum(0, fbm(x * .035 + 3, y * .05, 3, 12) + .12) ** 1.2 * np.clip((y - 18) / 14, 0, 1) + np.clip((y - 16) / 6, 0, 1); ground(far, sand(('#a5613a', '#c98452'))[1], (-60, 60), (15, 75), (500, 400), 'dunes')
    st = stone('#6b3d26', '#a96d45', 1, (.9, .8), .8, .4); k = [rock(st, i + 3, .3, .6, 6, True) for i in range(3)]
    for i, (x, y, s) in enumerate([(-3.4, .7, .8), (3.5, 1.2, 1.0), (2.6, -1.9, .22), (-2.5, -2.0, .16), (-5.9, -1.2, .6), (6.3, .2, 1.1), (3.1, -1.5, .12)]): copy(k[i % 3], (x, y, at(h, x, y) + s * .15), (0, 0, i * 2), s)
    grass(h, [(-3.9, 1.6), (4.4, 2.2), (-6.8, 1), (7.2, 1.6)], '#c79a5c'); backdrop('#e08a54', '#4b2434', 80, (0, 24), .6, ('#ffb98c', '#7a3d44', .52)); world('sunset', .4, 2.4, tint='#ffd9bd'); d = (.86, .4, -.36); sun(d, 3.6, '#ffb173', 1.4); softbox((-6, -7, 6), (0, 0, 2), 4, 210, '#ffe6d2')
def grass(h, spots, color, seed=4):
    m = Mat('straw', color=color, rough=.7, sss=.1); r = random.Random(seed)
    for X, Y in spots:
        for i in range(34):
            L, a, b = r.uniform(1.6, 3.8), r.uniform(0, 6.3), r.uniform(.15, .8); x, y = X + r.gauss(0, .16), Y + r.gauss(0, .16); z = at(h, x, y) - .05; v, f = [], []
            for k in range(13): t = k / 12; w = .018 * (1 - t) + .003; q = b * t * t * L * .7; c = (x + q * math.cos(a), y + q * math.sin(a), z + L * t * (1 - .3 * b * t)); v += [(c[0] - w * math.sin(a), c[1] + w * math.cos(a), c[2]), (c[0] + w * math.sin(a), c[1] - w * math.cos(a), c[2])]
            add('blade', v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(12)], m)
@shot('Shams')
def shams():
    top = stone('#b98a52', '#dcb67e', .9, (.8, .6), .5, .35); slab(top, .2, .1, 4.6, 2.5, 1.8, 6, .05, .015, 6); wall(plaster('#8f5a26', '#c98a42'), 4.6); ground(lambda x, y: x * 0 - 1.6, top, (-16, 16), (-10, 4.6), (60, 60))
    brass = Mat('brass', color='#d99a3e', metal=1, rough=.24); v = brass.node('ShaderNodeTexVoronoi', {'Vector': brass.pos(), 'Scale': 3.4}, feature='SMOOTH_F1').outputs[0]; brass.set(normal=brass.bump(v, .55, .12)); o = lathe('disc', [[0, .1], [2.9, .1, .05], [3.0, 0, .05], [2.9, -.1, .05], [0, -.1]], brass, 200); o.rotation_euler = (math.radians(80), 0, 0); o.location = (.2, 2.7, 2.9)
    world('sunrise', .4, 1, tint='#ffe2b4'); d = (.74, .62, -.5); sun(d, 4.4, '#ffcd86', 1.4); leaves_gobo(d, (0, 0, 2.5), 10, 41, 6, 22); softbox((-6, -7, 6), (0, 0, 2), 4, 170, '#fff0d8')
@shot('Musky secret', '#f3e8c4')
def musky():
    h, m = sand(('#77717a', '#a79fa6'), .06, .9, .12, 14, .1); ground(h, m, (-14, 14), (-10, 18)); st = stone('#4b464c', '#8b8488', .8, (.55, .4), .15, .35); pale = stone('#a9a09f', '#d6cdc8', .8, (.5, .35), .12, .3)
    def pebble(s, seed, mat): o = rock(mat, seed, .09, .5, 5); return o
    a = [pebble(1, i, (st, pale)[i % 2]) for i in range(6)]
    for i, (x, y, z, s) in enumerate([(-3.3, .5, .3, 1.15), (-3.25, .5, 1.02, .8), (-3.35, .5, 1.5, .5), (3.15, -.2, .2, .7), (3.9, 1.2, .35, 1.2), (2.5, -1.9, .06, .3), (-2.5, -1.9, .08, .36), (-5.8, -1, .2, .9), (6, -1.4, .2, .8), (-7, 2.4, .5, 1.6), (7.2, 3, .5, 1.7)]): copy(a[i % 6], (x, y, z + at(h, x, y) * .5), (0, 0, i * 1.3), (s, s * .85, s))
    smoke('#9a90a6', 6, .3, 3, .16); smoke('#c7bccb', 10, .3, 1, .12); backdrop('#5d5669', '#17151d', 30, (-2, 14), .55); world('studio', .16, .8, tint='#e2dcf2'); softbox((3, 10, 8), (0, 0, 1), 4, 1000, '#d9d2f0'); softbox((-6, -5, 7), (0, 0, 2), 4, 330, '#f7f1f4')
@shot('Pink Nectar')
def nectar():
    st = stone('#a35a6b', '#d78f9b', .8, (.5, .3), .2, .15, ('#f4cdd0', .5, .03)); slab(st, .2, .1, 4.3, 2.4, 1.8, 15, .03, .006, 5); ground(lambda x, y: x * 0 - 1.75, st, (-16, 16), (-10, 6), (60, 60)); wall(plaster('#8f3d54', '#bf6479'), 5.2)
    syrup = Mat('syrup', color='#ff5f86', rough=.02, trans=.85, ior=1.45, coat=1).absorb('#e8285c', 1.1)
    def pool(x, y): n = fbm(x * .55 + 3, y * .55, 3, 21) + .16 - .1 * np.hypot(x * .32, (y + .4) * .5); s = np.clip((n + .02) / .12, 0, 1); s = np.sqrt(s * (2 - s)); edge = np.clip((np.abs(x - .2) - 3.85) / .3, 0, 1) + np.clip((np.abs(y - .1) - 2.05) / .3, 0, 1); k = level(np.ones_like(x), x, y, ((-.68, -.55, 1.18), (1.1, -.55, .66))); return -.06 + .19 * s * (edge < .05) * np.clip(k * 1.5, 0, 1)
    ground(pool, syrup, (-4.4, 4.8), (-2.4, 2.6), (900, 600), 'syrup'); r = random.Random(4); sm = Mat('bead', color='#ff6f92', rough=.02, trans=.9, ior=1.45, coat=1).absorb('#e8285c', 1.4)
    drops((-3.6, 4, -2.1, 2), FLAT, 70, 9, (.04, .13), '#ff7d9c'); petals(FLAT, ('#e78a9c', '#f3b2ba'), 5, (-3.8, 4.2, -2.1, 1.6), (.8, 1.1), 3)
    for x in (-3.4, -2.2, -.9, .5, 1.6, 2.7, 3.8): L = r.uniform(.4, 1.3); o = lathe('drip', [[0, 0], [.13, .03, .1], [.1, .35, .1], [.055, L], [0, L]], syrup, 32); o.location = (x, -2.37 + .02 * r.random(), -L - .02)
    world('interior', .28, 1.4, tint='#ffdbe0'); d = (.72, .6, -.6); sun(d, 2.9, '#ffe1cf', 2); leaves_gobo(d, (0, 0, 2.4), 9, 27, 5.5, 20); softbox((-6, -7, 6), (0, 0, 2), 4, 210, '#fff0f0'); softbox((5, 2, 5), (0, 0, 1), 2.5, 260, '#ffb3c4')

# ---------- tabletops
def table(m, y=(-9, 9)):
    for i, c in enumerate(np.arange(y[0] - 2.05 * math.ceil(REACH['front'] / 2.05), y[1], 2.05)): box('board', (16 + REACH['side'], 1.0, .25), (.7 * math.sin(i * 3), c, -.25 - (.012 * (i % 3) if abs(c + .55) > 1.7 else 0)), m, .035)
def beans(h, mat, area, count, seed=3, layers=1):
    v = []; bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=28, radius=.5, location=(0, 0, -50)); o = bpy.context.object
    for p in o.data.vertices: c = p.co; g = math.exp(-((c.x - .05 * math.sin(c.y * 7)) ** 2) / .0016) if c.z > 0 else 0; p.co = (c.x * .74, c.y * 1.05, c.z * .36 - g * .09 if c.z > 0 else c.z * .62)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.materials.append(mat.m); r = random.Random(seed)
    for x, y in scatter(count, area, .25, seed=seed, tries=60000): copy(o, (x, y, at(h, x, y) + .13), (r.gauss(0, .5) + (math.pi if r.random() < .5 else 0), r.gauss(0, .5), r.random() * 6.3), r.uniform(.4, .5))
@shot('Coffee crush', '#efe2ae')
def coffee():
    table(planks('#1a0e08', '#4a2c1b', .5)); roast = Mat('bean'); roast.set(color=roast.ramp(roast.noise(2, 4), [(.3, '#1d0c05'), (.7, '#4a2310')]), rough=.38, coat=.25, coat_rough=.25, normal=roast.bump(roast.noise(14, 5, .6), .25, .03))
    pile = lambda x, y: np.maximum(0, 1.5 * np.exp(-(((x + 3.9) / 1.5) ** 2 + ((y - 1.2) / 1.3) ** 2)) + 1.8 * np.exp(-(((x - 4.1) / 1.6) ** 2 + ((y - 1.5) / 1.4) ** 2)) + .9 * np.exp(-(((x) / 5) ** 2 + ((y - 3) / .9) ** 2)) - .03)
    ground(lambda x, y: pile(x, y) - .06, Mat('under', color='#0b0503', rough=1), (-9, 9), (-3, 6), (300, 200), 'heap'); beans(pile, roast, (-7.5, 7.5, -.6, 4.6), 1500); beans(lambda x, y: pile(x, y) + .16, roast, (-7.5, 7.5, .1, 4.2), 700, 11); beans(FLAT, roast, (-9.5, 9.5, -3.4, .8), 120, 6)
    smoke('#8a6f5c', 5, .16, 2, .22); wall(plaster('#1d110b', '#34200f'), 9); world('interior', .24, 2.2, tint='#ffe3c8'); d = (.74, .6, -.55); sun(d, 3, '#ffd09a', 2); leaves_gobo(d, (0, 0, 2), 9, 8, 5, 14); softbox((-6, -6, 7), (0, 0, 2), 4, 290, '#fff0dd'); softbox((5, 5, 5), (0, 0, 1.5), 3, 420, '#ffba7a')
@shot('Apple Rush')
def apple():
    table(planks('#3b2415', '#8a5f3c', .55)); skin = Mat('apple'); P = skin.node('ShaderNodeSeparateXYZ', {0: skin.pos()}); s = skin.noise(1.5, 5, .6, skin.pos((5, 5, .6))); dots = skin.node('ShaderNodeTexVoronoi', {'Vector': skin.pos(), 'Scale': 9}).outputs[0]
    top = skin.node('ShaderNodeMapRange', {0: P.outputs[2], 1: .25, 2: .46}).outputs[0]; c = skin.mix(skin.ramp(s, [(.3, '#6d0a0c'), (.52, '#a3141a'), (.75, '#c4502f')]), '#b79a3c', skin.node('ShaderNodeMath', {0: top, 1: .55}, operation='MULTIPLY').outputs[0]); skin.set(color=skin.mix('#e8c08a', c, skin.ramp(dots, [(.03, .45), (.07, 1.0)])), rough=.24, coat=.4, coat_rough=.12, sss=.08, sss_radius=(.3, .05, .03))
    stalk = Mat('stalk', color='#3b2614', rough=.8); lf = Mat('green'); lf.set(color=lf.ramp(lf.noise(3, 4), [(.3, '#1d3a10'), (.7, '#4d7a26')]), rough=.42, sss=.2, sss_radius=(.1, .3, .05)); r = random.Random(2)
    for i, (x, y, z, sc, t) in enumerate([(-3.5, .9, 1.3, 2.9, .15), (3.45, 1.1, 1.25, 2.8, -.2), (5.9, -.4, 1.2, 2.7, .4), (-6.2, -.2, 1.2, 2.7, -.3), (.55, 3.2, 1.3, 2.9, .1), (-5.2, 3.4, 1.3, 2.9, .3), (6.2, 3.6, 1.35, 3, .2), (-3.6, 3.2, 3.2, 2.7, .3)]): fruit(skin, stalk, lf, (x, y, z), sc, (t, t * .7, i * 1.9), i)
    for i, (x, y) in enumerate([(-2.5, -1.9), (2.6, -1.7), (4.2, -2.4), (-4.6, -2.6)]): dry_leaf(lf, (x, y, .05), i + 20)
    foliage(('#1f3f12', '#3d6a1e', '#6c9a34'), 900); backdrop('#a8c46a', '#2c4a1a', 40, (-4, 18), .55); bokeh(('#e8f4b0', '#fff3cf'), 40, (24, 32), (-24, 24), (2, 16), (.3, .6), 2.2, 3); world('forest', .4, .3); d = (.72, .62, -.6); sun(d, 3.4, '#ffe9bd', 1.8); leaves_gobo(d, (0, 0, 2), 9, 18, 5.5, 20); softbox((-6, -7, 6), (0, 0, 2), 4, 190, '#fffbe9')
def fruit(skin, stalk, lf, loc, size, rot, seed):
    o = lathe('apple', [(max(0, x), y) for x, y in spline([[0, -.36], [.07, -.42], [.18, -.45], [.32, -.33], [.43, -.1], [.485, .13], [.45, .33], [.32, .43], [.17, .4], [.07, .29], [0, .24]])], skin, 96, raw=True)
    for p in o.data.vertices: a = math.atan2(p.co.y, p.co.x); k = 1 + .035 * math.cos(a * 5) * (1 if p.co.z < 0 else .4) + .03 * math.sin(a + seed); p.co.x *= k; p.co.y *= k
    s = add('stalk', *tube([(0, 0, .24), (.02, 0, .42), (.08, .01, .56)], .017), stalk); parts = [o, s]
    if seed % 2 == 0: dry_leaf(lf, (.2, 0, .5), seed + 40); l = bpy.context.collection.objects[-1]; l.scale = (.42,) * 3; l.rotation_euler = (.3, -.5, 1.4); parts.append(l)
    from mathutils import Matrix
    M = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(size, 4); bpy.context.view_layer.update()
    for q in parts: q.matrix_world = M @ q.matrix_world
def spline(P, n=8):
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(Q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): a, b, c, d = Q[i - 1:i + 3]; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(p) for p in out] + [tuple(P[-1])]
def tube(points, r, S=12, n=10):
    C = [Vector(p) for p in spline(points, n)]; v, f = [], []
    for i, c in enumerate(C):
        d = (C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]).normalized(); a = d.orthogonal().normalized(); b = d.cross(a)
        for k in range(S): t = k / S * 2 * math.pi; v.append(tuple(c + (a * math.cos(t) + b * math.sin(t)) * r))
    for i in range(len(C) - 1):
        for k in range(S): j = (k + 1) % S; f.append((i * S + k, i * S + j, (i + 1) * S + j, (i + 1) * S + k))
    return v, f
def foliage(colors, count, seed=3):
    r = random.Random(seed); ms = [Mat('fol', color=c, rough=.5, sss=.3) for c in colors]
    for i in range(count):
        L, W = r.uniform(1.6, 3.2), r.uniform(.4, .7); v = []; n = 8
        for k in range(n + 1): t = k / n; w = W * math.sin(math.pi * t ** .8); v += [(-w, t * L, .2 * w), (0, t * L, 0), (w, t * L, .2 * w)]
        f = [q for k in range(n) for q in ((3 * k, 3 * k + 1, 3 * k + 4, 3 * k + 3), (3 * k + 1, 3 * k + 2, 3 * k + 5, 3 * k + 4))]; o = add('leaf', v, f, ms[i % len(ms)]); o.location = (r.uniform(-24, 24), r.uniform(26, 36), r.uniform(-3, 20)); o.rotation_euler = (r.uniform(0, 6), r.uniform(0, 6), r.uniform(0, 6))
@shot('Crimson fruit')
def crimson():
    st = stone('#120709', '#341a1e', 1.1, (.5, .25), .5, .4, wet=.3); slab(st, .2, .1, 6.5, 2.7, 1.8, 18, .06, .02, 6); wall(plaster('#4a0c15', '#74182a'), 6.5); ground(lambda x, y: x * 0 - 1.7 + .12 * fbm(x * .7, y * .7, 5, 3), stone('#12060a', '#33131b', 1.1, (.95, .8), .6, .4), (-16, 16), (-10, 7), (60, 60))
    ch = Mat('cherry'); ch.set(color=ch.ramp(ch.noise(1.8, 4), [(.35, '#2e0208'), (.65, '#7d0716')]), rough=.12, coat=.8, coat_rough=.05, sss=.12, sss_radius=(.3, .03, .03)); stalk = Mat('stalk', color='#5d6a26', rough=.6); lf = Mat('green', color='#2d4f18', rough=.4, sss=.15); r = random.Random(5)
    spots = [(-2.6, -1.5), (-3.5, -1.0), (-3.0, .2), (2.45, -1.6), (3.3, -1.1), (3.0, .1), (4.2, -.2), (-4.4, .1), (-2.2, 1.4), (2.6, 1.5), (3.9, 1.3), (-3.8, 1.6), (.3, 1.7), (5.1, -1.5), (-5.4, -1.3), (5.5, .8), (-5.8, .9), (1.4, 2.1), (-1.0, 2.2)]
    for i, (x, y) in enumerate(spots): cherry(ch, stalk, (x + r.uniform(-.1, .1), y + r.uniform(-.1, .1), .46), r.uniform(.88, 1.02), r.random() * 6.3, i)
    for i, (x, y, z) in enumerate([(-3.2, -.45, 1.14), (3.35, -.45, 1.12), (3.5, .75, 1.15), (-3.6, .85, 1.16)]): cherry(ch, stalk, (x, y, z), .95, i * 2, i + 30)
    for i, (x, y) in enumerate([(-1.9, -2.2), (4.6, -2.1), (-4.9, 2)]): dry_leaf(lf, (x, y, .05), i + 50)
    drops((-6, 6.4, -2.4, 2.4), FLAT, 160, 6, (.02, .08)); world('interior', .26, 1, tint='#ffe0dc', seen='#1c0307'); d = (.72, .62, -.58); sun(d, 2.8, '#ffdcc2', 2); leaves_gobo(d, (0, 0, 2), 9, 35, 5.5, 18); softbox((-6, -6, 7), (0, 0, 2), 3.5, 330, '#fff2ec'); softbox((5, 5, 5), (0, 0, 1.5), 3, 420, '#ff8a80')
def cherry(m, stalk, loc, d, a, seed):
    r = random.Random(seed); bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=.5, location=(0, 0, 0)); o = bpy.context.object
    for p in o.data.vertices: c = p.co; q = c.x * c.x + c.y * c.y; c.z -= (.16 * math.exp(-q / .02)) if c.z > 0 else 0; k = 1 + .05 * math.exp(-(math.atan2(c.y, c.x)) ** 2 / .02) * -1; c.x *= 1.04 * k; c.y *= k; c.z *= .94
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.materials.append(m.m); L = r.uniform(1.3, 1.9); b = r.uniform(.3, .8); s = add('stem', *tube([(0, 0, .3), (.1 * b, 0, .3 + L * .4), (.75 * b, .1, .3 + L * .95)], .024), stalk)
    s2 = lathe('knob', [[0, 0], [.05, .01], [.04, .05], [0, .06]], stalk, 12); s2.location = (.75 * b, .1, .28 + L * .95); R = Euler((r.uniform(.2, .9), r.uniform(-.4, .4), a)).to_matrix().to_4x4(); from mathutils import Matrix
    bpy.context.view_layer.update()
    for q in (o, s, s2): q.matrix_world = Matrix.Translation(loc) @ R @ Matrix.Scale(d, 4) @ q.matrix_world
@shot('Millionaire')
def million():
    top = polished('#060505', '#161210', '#c8933c', .95, .012, .75, .05); f = REACH['front']; box('top', (20, 3.4 + f, .3), (0, .4 - f, -.3), top, .05); brass = Mat('gold', color='#e0a94a', metal=1, rough=.2); brass.set(normal=brass.bump(brass.noise(50, 3, .6, brass.pos((1, 30, 1))), .08, .005)); box('trim', (20, .05, .12), (0, -3.02 - 2 * f, -.24), brass, .02)
    def bar(loc, a, s=1): o = add('bar', [(-1.3, -.55, 0), (1.3, -.55, 0), (1.3, .55, 0), (-1.3, .55, 0), (-1.12, -.4, .5), (1.12, -.4, .5), (1.12, .4, .5), (-1.12, .4, .5)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], brass, False); m = o.modifiers.new('b', 'BEVEL'); m.width = .05; m.segments = 4; o.location = loc; o.rotation_euler = (0, 0, a); o.scale = (s,) * 3
    for l, a in (((3.9, .9, 0), .35), ((3.8, 2.1, 0), .1), ((3.9, 1.5, .5), -.15), ((-4.0, 1.4, 0), -.4), ((-4.4, 2.5, 0), .15), ((-4.2, 2.0, .5), .5)): bar(l, a)
    bokeh(('#ffb347', '#ffd48a', '#ff8a2a', '#fff0d0'), 170, (26, 60), (-26, 26), (-2, 16), (.22, .55), 2.6, 7, quiet=True); backdrop('#2a1807', '#070504', 60, (-6, 16), .5); world('night', .35, 2, tint='#ffe0b0'); softbox((-6, -5, 7), (0, 0, 2), 3.5, 370, '#fff0dc'); back = [softbox((5, 5, 6), (0, 0, 1.4), 3, 700, '#ffbe6a'), softbox((-3, 8, 5), (0, 0, 1.6), 3, 420, '#ffa94a')]
    for o in back: o.visible_glossy = not REACH['front']   # a long polished top would mirror the lamps themselves
@shot('Player')
def player():
    top = Mat('blackglass', color='#040407', rough=.06, spec=.7, coat=.5); top.set(rough=top.ramp(top.noise(1.4, 8, .7), [(.4, .03), (.75, .22)])); f = REACH['front']; box('top', (30, 7 + f, .3), (0, 3 - f, -.3), top, .05)
    bokeh(('#ff3f9a', '#3aa0ff', '#7a4dff', '#ff8fd0', '#66e0ff'), 150, (24, 56), (-26, 26), (-1, 17), (.25, .6), 2.6, 11, quiet=True)
    for x, z, w, c in ((-9, 6.5, 3.2, '#ff2f8e'), (8, 7.6, 3.6, '#2f8bff'), (1.5, 9.2, 2.4, '#7b45ff')): o = add('neon', [(-w, 24, z), (w, 24, z), (w, 24, z + .22), (-w, 24, z + .22)], [(0, 1, 2, 3)], glow(c, 5), False); o.location.x = x
    drops((-6, 6, -3, 3), FLAT, 200, 12, (.015, .06)); backdrop('#170d33', '#05040c', 60, (-6, 18), .6); world('night', .25, 0, tint='#b7a8ff'); softbox((-7, 3, 5), (0, 0, 2), 2.2, 760, '#ff4fa6', 5); softbox((7, 3, 5), (0, 0, 2), 2.2, 760, '#3f97ff', 5); softbox((-3, -9, 7), (0, 0, 2), 3.5, 300, '#f3efff')
@shot('Intense aura')
def aura():
    st = stone('#0d0911', '#2a2033', 1.1, (.7, .4), .8, .5); slab(st, .2, .1, 6.4, 2.7, 1.8, 22, .14, .03, 5); ground(lambda x, y: x * 0 - 1.6 + .2 * fbm(x, y, 5, 3), st, (-16, 16), (-10, 9)); wall(plaster('#1d0f2b', '#3a1d50'), 9)
    q = Mat('amethyst', color='#d9a8ff', rough=.03, trans=.95, ior=1.55).absorb('#8a35d6', .75); q.set(normal=q.bump(q.noise(3, 6, .6, q.pos((1, 1, 6))), .1, .03)); r = random.Random(9)
    for cx, cy, n, S in ((-3.5, .7, 22, 1.25), (3.5, .9, 24, 1.35), (.5, 2.6, 18, 1.2), (5.9, .2, 16, 1.0), (-6.0, .1, 16, 1.0), (-2.6, -1.9, 7, .36), (2.6, -1.8, 7, .32)):
        for i in range(n): t = r.random() ** .7; a = r.random() * 6.3; crystal(q, (cx + .55 * S * t * math.cos(a), cy + .55 * S * t * math.sin(a), -.1), r.uniform(.12, .3) * S, r.uniform(.9, 2.3) * S * (1 - .45 * t), (t * .85 * math.cos(a + math.pi / 2) * -1, 0, 0), a, t)
    smoke('#8a3fc0', 6, .3, 2, .2); world('studio', .16, 1, tint='#ecd9ff'); softbox((-2, 6.5, 6), (0, 0, 1.4), 4, 1100, '#c46bff'); softbox((5.5, 3, 5), (0, 0, 2), 2.5, 520, '#ff9a6a'); softbox((-6, -6, 7), (0, 0, 2), 3.5, 330, '#f8f0ff')
def crystal(mat, loc, r, h, tilt, a, t):
    v = []; rr = random.Random(int(loc[0] * 1000 + h * 100)); 
    for z, s in ((0, .9), (h * .78, 1.0)):
        for k in range(6): q = k / 6 * 2 * math.pi; v.append((r * s * math.cos(q) * rr.uniform(.9, 1.1), r * s * math.sin(q) * rr.uniform(.9, 1.1), z))
    v.append((r * rr.uniform(-.25, .25), r * rr.uniform(-.25, .25), h * 1.12)); f = [(5, 4, 3, 2, 1, 0)] + [(k, (k + 1) % 6, 6 + (k + 1) % 6, 6 + k) for k in range(6)] + [(6 + k, 6 + (k + 1) % 6, 12) for k in range(6)]
    o = add('crystal', v, f, mat, False); o.location = loc; o.rotation_mode = 'QUATERNION'; d = Vector((math.cos(a) * t * .9, math.sin(a) * t * .9, 1)); o.rotation_quaternion = d.to_track_quat('Z', 'Y')

# The second scene's set: no perfume's own, and near grey, so that each can tint it. One 100 ml bottle stands on it.
STAGE = 'Atelier'
@shot(STAGE)
def atelier():
    st = stone('#12100f', '#4a443f', 1.0, (.95, .7), .9, .45); r = random.Random(8)
    slab(st, 0, .1, 2.15, 1.55, 1.05, 31, .13, 0, 4.5); low = slab(st, -.5, .5, 4.6, 2.7, 1.2, 37, .1, .02, 5); low.location.z = -1.0; ground(lambda x, y: -2.1 + .1 * fbm(x * .8, y * .8, 6, 9), st, (-18, 18), (-10, 8), (900, 700))
    k = [rock(st, i + 40, .34, .66, 6, True) for i in range(3)]
    for i, (x, y, z, s) in enumerate([(-3.6, -.6, -.85, .34), (-2.9, -1.1, -.9, .17), (3.1, -.3, -.85, .3), (-6.6, 1.6, -1.8, 1.2), (6.2, 1.4, -1.8, 1.0), (-5.6, -2.2, -2.0, .4), (4.6, -2.6, -2.0, .3)]): copy(k[i % 3], (x, y, z), (i, i * .6, i * 1.9), s)
    w = plaster('#3b3632', '#6a625b'); wall(w, 6.2); d = (.72, .62, -.42); sun(d, 11, '#fff0dc', 1.0)
    # A tall window out of shot, and a branch in front of it.
    c = Vector((0, 5, 3.4)) - Vector(d).normalized() * 16; q = Vector(d).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); m = Mat('frame', color='#050505', rough=1)
    from mathutils import Matrix
    for X, Y, W, H in ((-12.6, 0, 10, 24), (12.6, 0, 10, 24), (0, 12.2, 5, 8), (0, -12.6, 5, 8), (0, 0, .16, 8), (0, 1.5, 3, .13), (0, -1.6, 3, .13)): o = add('frame', [(-W, -H, 0), (W, -H, 0), (W, H, 0), (-W, H, 0)], [(0, 1, 2, 3)], m, False); o.matrix_world = Matrix.Translation(c) @ q @ Matrix.Translation((X, Y, 0)); o.visible_camera = o.visible_glossy = o.visible_diffuse = False
    leaves_gobo(d, (0, 5, 3.4), 13, 52, 4.5, 16); smoke('#b8b0a8', 4.6, .12, 2, .2); world('studio', .14, 1, seen='#050505'); softbox((-6, -5, 6), (0, 0, 0), 4, 900, '#fff6ec'); softbox((5, 4, 6), (0, 0, .5), 3, 900, '#ffffff')
