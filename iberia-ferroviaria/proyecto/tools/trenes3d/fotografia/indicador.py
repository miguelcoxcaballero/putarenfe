"""Soporte curvo y matriz de diodos del teleindicador frontal de la partida."""
import bpy
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from acabados import Acabado


def indicador(panel):
    # La escena del taller no asigna línea ni destino. Igual que en
    # dist/complementos/trenes/teleindicador.js se muestra «EN PRUEBAS».
    cols = max(75, round(16 * panel['ancho'] / panel['alto']))
    filas, paso = 16, 5
    blanco = Image.new('L', (800, 100))
    ImageDraw.Draw(blanco).text((5, 5), 'EN PRUEBAS', font=ImageFont.load_default(size=60),
                                stroke_width=2, fill=255)
    tinta = blanco.crop(blanco.getbbox())
    ancho = min(cols - 4, round(11 * tinta.width / tinta.height))
    letras = tinta.resize((ancho, 11), Image.Resampling.LANCZOS)
    mascara = Image.new('L', (cols, filas))
    mascara.paste(letras, ((cols - ancho) // 2, 2))
    intens = np.clip((np.asarray(mascara, dtype=np.float32) / 255. - .05) * 2.5, 0., 1.)
    y, x = np.indices((paso, paso))
    led = np.where((x-2)**2 + (y-2)**2 < 4.1, 1., .16)
    color = (np.frombuffer(bytes.fromhex(panel['color'][1:]), dtype=np.uint8) / 255.)**2.2
    rgb = np.kron(intens[::-1], led)[..., None] * color + (.005, .006, .007)
    rgba = np.ones((*rgb.shape[:2], 4), dtype=np.float32)
    rgba[..., :3] = rgb
    im = bpy.data.images.new('Teleindicador', width=cols*paso, height=filas*paso, float_buffer=True)
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    acabado = Acabado('EN PRUEBAS')
    tex = acabado.nodo('TexImage')
    tex.image = im
    acabado.geometria(.05, .39)
    acabado.emision(tex.outputs['Color'], .71)
    acabado.mat.cycles.emission_sampling = 'NONE'
    nx, ny = panel['nx'], panel['ny']
    p = np.reshape(panel['p'], (-1, 3))
    uv = np.array([(1 - i/nx, 1 - j/ny) for j in range(ny+1) for i in range(nx+1)])
    f = []
    for j in range(ny):
        for i in range(nx):
            a = j*(nx+1) + i
            f.extend([(a, a+nx+1, a+1), (a+1, a+nx+1, a+nx+2)])
    return acabado.mat, p, np.array(f), np.full_like(p, .005), uv

