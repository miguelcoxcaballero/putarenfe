#!/usr/bin/env python3
"""Foto de catálogo de un tren en la estación de Delicias, con trazado de rayos.

  python3 foto_tren.py iryo etr1000 [muestras]
Escribe fototeca/train-photos/<nombre>.webp (imagen antigua) y la de 2027.
"""
import os, sys, time
import planos, rodar
serie, nombre = sys.argv[1:3]; M = int(sys.argv[3]) if len(sys.argv) > 3 else 48
k = float(os.environ.get('ESCALA', 1))
planos.CLIPS['foto'] = dict(est='04040', hora=10.4, ojo=[(-18.3, 1.62, -25.2)] * 2, mira=[(-13.3, 2.2, -12.4)] * 2, fov=36, suelo=-.3, vis=4e5, seg=1, fps=2, tam=(1296, 864),
                            claves=2, cielo_tam=(1440, 810), gente=0, tren=dict(serie=serie, x=-13.2, z=-15.5))
c = rodar.Clip('foto')
import bpy, ver_est as ve
from PIL import Image
T = time.time(); e = rodar.monta(c); rodar.coloca(c, 0)
ve.motor(round(1296 * k), round(864 * k), M, int(os.environ.get('HILOS', 2)), 6); e.render.film_transparent = False; e.view_settings.exposure = float(os.environ.get('EV', -1.5))
e.render.image_settings.file_format = 'PNG'; print('escena', round(time.time() - T), 's', flush=True)
for epoca, dir_ in (('antigua', 'train-photos'), ('nueva', '2027/train-photos')):
    for i in bpy.data.images:
        if 'libreas' in i.filepath: i.filepath = os.path.join(os.path.dirname(i.filepath), 'ave-' + epoca + '.webp'); i.reload()
    s = os.path.join(rodar.TRAB, 'fotos', f'{nombre}-{epoca}.png'); os.makedirs(os.path.dirname(s), exist_ok=True)
    T = time.time(); e.render.filepath = s; bpy.ops.render.render(write_still=True); print(s, round(time.time() - T), 's', flush=True)
    if os.environ.get('UNA'): break
    if k == 1: Image.open(s).convert('RGB').save(os.path.join(rodar.DIST, 'fototeca', dir_, nombre + '.webp'), quality=86, method=6)
