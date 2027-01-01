"""Revelado lineal de Cycles. Mantener el color de las marcas bajo luz mixta."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
import bpy


def leer_exr(ruta):
    im = bpy.data.images.load(str(Path(ruta).resolve()), check_existing=False)
    w, h = im.size
    pix = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(pix)
    bpy.data.images.remove(im)
    return pix.reshape(h, w, 4)[::-1, :, :3].copy()


def velo(color, radio):
    return gaussian_filter(color, (radio, radio, 0), mode='nearest', truncate=3.)


def revelar(lineal, exposicion=-.32, grano=1.28):
    h, w, _ = lineal.shape
    escala = w / 1536
    y, x = np.ogrid[-.667:.667:complex(0, h), -1:1:complex(0, w)]
    radio2 = (x*x + y*y).astype(np.float32)
    luz = np.clip(lineal, 0, 40) * (2**exposicion * (1 - .075 * radio2))[..., None]
    # Resplandor de los fluorescentes, el sol a través del lucernario y los faros.
    altas = np.maximum(0., luz - 1.15)
    luz += .058 * velo(altas, 4 * escala) + .022 * velo(altas, 19 * escala)
    luz *= (1.032, .995, .969)
    # Curva con hombro para las altas luces y contraste de los tonos medios.
    t = luz * .86
    positivo = t * (2.51 * t + .059) / (t * (2.43 * t + .59) + .14)
    positivo = np.maximum(positivo + .0021, 0.)
    srgb = np.where(positivo < .0031308, positivo * 12.92, 1.055 * positivo**(1/2.4) - .055)
    # Recuperar el contraste fino que suaviza el filtrado de muestras.
    micro = srgb - velo(srgb, .92)
    srgb += .29 * micro + .108 * (srgb - velo(srgb, 3.6 * escala))
    rng = np.random.default_rng(8155)
    srgb += (grano / 255.) * rng.standard_normal((h, w, 1), dtype=np.float32)
    return Image.fromarray((np.clip(srgb, 0., 1.) * 255 + .5).astype(np.uint8))


if __name__ == '__main__':
    import sys
    for arg in sys.argv[1:]:
        p = Path(arg)
        lineal = leer_exr(p)
        print(p.name, np.round(np.percentile(lineal, (5, 25, 50, 80, 95, 99)), 3))
        revelar(lineal).save(p.with_suffix('.png'))
