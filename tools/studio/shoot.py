"""Photographs the sets and writes the site's pictures. Needs Python 3.13 with `pip install bpy pillow` (Blender, about
400 MB), and the labels from labels.mjs. About a minute and a half for each picture on four processor cores.

    python shoot.py card|tall|wide|all ["Perfume name" ...]     the finished pictures, into src/assets
    python shoot.py --proof folder card|tall|wide|all [...]     small quick ones, to judge a set

card is the picture on a product's box; tall and wide stand behind the bottles on the first screen."""
import os
import sys
import time

import bpy
from PIL import Image

import sets
from kit import REACH, bottles, camera, plate_camera, render, reset, softbox

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets')
SIZES = dict(card=(960, 1200), wide=(2048, 1024), tall=(1080, 1620))  # tall and wide as in src/data/plates.js
REACHES = dict(card=dict(side=0, front=0), wide=dict(side=7, front=0), tall=dict(side=0, front=12))
SOFT = ('Millionaire', 'Player', 'Apple Rush')  # lights behind that should melt into discs
# Behind pale lettering a bright set is exposed for the evening rather than for noon.
DUSK = {'The beaches': -.75, 'Halo Flora': -.65, 'Pink Nectar': -.45, 'Shams': -.55, 'Apple Rush': -.35, 'Aqua Desire': -.35,
        'Aqua Frost': -.25, 'Desert aura': -.2, 'Eternal love': -.25, 'Blackwood': -.2}


def shoot(name, kind, path, scale, samples):
    reset()
    REACH.update(REACHES[kind])
    build, liquid = sets.SETS[name]
    build()
    stage = name == sets.STAGE
    glass = bottles('Rebel', liquid, at=((0, -.55, 0), (0, 40, -60))) if stage else bottles(name, liquid)
    if kind == 'card':
        camera(fstop=.2 if name in SOFT else .42)
        softbox((-3.5, -13, 5), (0, -.5, 1.8), 3, 230, '#fff8ee')
    else:
        # The site stands its own bottles here. These leave only their shadows and reflections.
        for part in glass: part.visible_camera = False
        plate_camera(kind, .26 if name in SOFT else .17, up=1.5 if stage else None, aside=-1.8 if stage and kind == 'wide' else 0)
    width, height = SIZES[kind]
    render(path, int(width * scale), int(height * scale), samples, exposure=0 if kind == 'card' else DUSK.get(name, 0))


def publish(shot, slug, kind):
    picture = Image.open(shot).convert('RGB')
    if kind == 'card':
        for size, width in (('small', 560), ('large', 960)):
            picture.resize((width, width * 5 // 4), Image.LANCZOS).save(f'{ASSETS}/products/{slug}-{size}.webp', quality=80, method=6)
    else:
        picture.save(f'{ASSETS}/scenes/{slug}-{kind}.webp', quality=78, method=6)


def main(args):
    proof = args.pop(0) == '--proof' and os.path.abspath(args.pop(0)) if args[0] == '--proof' else None
    kinds, names = args[0], args[1:] or list(sets.SETS)
    for kind in SIZES if kinds == 'all' else [kinds]:
        for name in names:
            if kind == 'card' and name == sets.STAGE: continue
            started, slug = time.time(), name.lower().replace(' ', '-')
            shot = os.path.join(proof or bpy.app.tempdir, f'{slug}-{kind}.png')
            shoot(name, kind, shot, .3 if proof else 1, 16 if proof else 48 if kind == 'card' else 32)
            if not proof: publish(shot, slug, kind)
            print(f'{name}, {kind}: {time.time() - started:.0f} s', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
