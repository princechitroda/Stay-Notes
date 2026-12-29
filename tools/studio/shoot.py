"""Photographs the sets and writes the site's pictures. Needs Python 3.13 with `pip install bpy pillow` (Blender, about
400 MB), and the labels from labels.mjs. About a minute for each picture on four processor cores.

    python shoot.py paper|scene|backdrop|all ["Perfume name" ...]     the finished pictures, into src/assets
    python shoot.py --proof folder paper|scene|backdrop|all [...]     small quick ones, to judge a set

paper is a perfume in the shop, on a sheet of the colour set in src/data/themes.js. scene is its large picture, in a set
of its own. backdrop is the empty sheet behind the 3D bottles on the first screen: one wide, one tall, for all perfumes."""
import os
import re
import sys
import time

import bpy
from PIL import Image, ImageEnhance

import sets
from kit import bottles, camera, plate_camera, render, reset, softbox

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src')
SIZES = dict(paper=(960, 1200), scene=(960, 1200), wide=(2048, 1024), tall=(1080, 1620))  # wide and tall as in src/data/plates.js
SOFT = ('Millionaire', 'Player', 'Apple Rush')  # lights behind that should melt into discs
with open(f'{SRC}/data/themes.js') as themes:
    PAPER = {name.strip("'"): color for name, color in re.findall(r"^  ('[^']+'|\w+): look\('[^']+', '(#\w+)'", themes.read(), re.M)}


def shoot(name, kind, path, scale, samples):
    reset()
    liquid = sets.SETS[name][1] if name else '#f4d9a0'
    if kind == 'scene':
        sets.SETS[name][0]()
        bottles(name, liquid)
        camera(fstop=.2 if name in SOFT else .42)
        softbox((-3.5, -13, 5), (0, -.5, 1.8), 3, 230, '#fff8ee')
    elif kind == 'paper':
        sets.calm(PAPER[name])
        bottles(name, liquid)
        camera(fstop=.6)
        softbox((-3.5, -13, 5), (0, -.5, 1.8), 3, 120, '#fff8ee')
    else:
        sets.calm('#c9c9c9', wide=True)
        # The site stands its own bottles here. These leave only their shadows.
        for part in bottles('Rebel', liquid): part.visible_camera = False
        plate_camera(kind, .17)
    width, height = SIZES[kind]
    render(path, int(width * scale), int(height * scale), samples, exposure=0 if kind == 'scene' else -.1)


def publish(shot, slug, kind):
    picture = Image.open(shot).convert('RGB')
    if kind == 'scene':
        for size, width in (('small', 560), ('large', 960)):
            picture.resize((width, width * 5 // 4), Image.LANCZOS).save(f'{SRC}/assets/products/{slug}-{size}.webp', quality=80, method=6)
    elif kind == 'paper':
        picture.resize((640, 800), Image.LANCZOS).save(f'{SRC}/assets/products/{slug}-paper.webp', quality=82, method=6)
    else:  # nearly grey: the site gives it each perfume's colour
        ImageEnhance.Color(picture).enhance(.45).save(f'{SRC}/assets/backdrop/{kind}.webp', quality=84, method=6)


def main(args):
    proof = args.pop(0) == '--proof' and os.path.abspath(args.pop(0)) if args[0] == '--proof' else None
    kind, names = args[0], args[1:] or list(PAPER)
    jobs = [(None, shape) for shape in ('wide', 'tall')] if kind in ('backdrop', 'all') else []
    jobs += [(name, k) for k in ('paper', 'scene') if kind in (k, 'all') for name in names]
    for name, k in jobs:
        started, slug = time.time(), (name or 'backdrop').lower().replace(' ', '-')
        shot = os.path.join(proof or bpy.app.tempdir, f'{slug}-{k}.png')
        shoot(name, k, shot, .3 if proof else 1, 16 if proof else 40)
        if not proof: publish(shot, slug, k)
        print(f'{name or "backdrop"}, {k}: {time.time() - started:.0f} s', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
