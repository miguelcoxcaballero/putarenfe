"""Acceso de servicio a contraluz, visible al fondo del portón."""
import numpy as np


def patio(fin, via):
    rng = np.random.default_rng(1081)
    puntos, caras, colores = [], [], []
    # Suelo exterior, vía y cerramiento al otro lado del patio.
    def caja(x, y, z, w, h, d, color):
        v = len(puntos)
        puntos.extend([(x + i*w/2, y + j*h/2, z + k*d/2)
                       for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)])
        colores.extend([color] * 8)
        for a, b, c, e in ((0, 1, 3, 2), (4, 6, 7, 5), (2, 3, 7, 6), (0, 4, 5, 1),
                           (0, 2, 6, 4), (1, 5, 7, 3)):
            caras.extend([(v+a, v+b, v+c), (v+a, v+c, v+e)])

    caja(0, -.26, fin+100, 84, .16, 200, (.41, .32, .22))
    for signo in (-1, 1):
        caja(signo*(via+73)/2000, -.089, fin+100, .075, .178, 200, (.21, .22, .21))
        for i in range(18):
            caja(signo*2.9, .51, fin + 1 + 3*i, .085, 1.21, .085, (.22, .235, .24))
        for altura in (.37, .98):
            caja(signo*2.9, altura, fin+27., .065, .065, 54., (.27, .285, .29))
    # Copas irregulares en varios planos de profundidad. A esta distancia
    # basta modelar el follaje en pequeños grupos de hojas.
    hojas, tintes = [], []
    for i, (x, y, z) in enumerate([(2.54, 4., 16), (-3.7, 4.65, 24), (2.54, 3.48, 34),
                                   (-3.9, 3.1, 15), (2.62, 4.44, 52), (-2.72, 4.7, 51)]):
        centro = (x, y, fin+z)
        caja(x, y*.49, fin+z, .21, y, .21, (.13, .079, .044))
        base = rng.uniform([.13, .15, .026], [.27, .23, .063])
        for _ in range(29):
            n = 143
            radio = rng.uniform(.43, .81)
            group = centro + rng.normal(size=3) * [.59, .66, .72]
            offset = rng.normal(size=(n, 3)) * [radio*.66, radio*.55, radio*.57]
            verts = group + offset
            escala = rng.uniform(.06, .16, (n, 1, 1))
            verts = verts[:, None, :] + escala * rng.normal(size=(n, 3, 3))
            hojas.append(verts.reshape(-1, 3))
            brillo = rng.uniform(.62, 1.55, (n, 1)) * rng.uniform(.72, 1.36)
            tintes.append(np.repeat(base * brillo, 3, axis=0))
    h = np.concatenate(hojas)
    return (np.vstack([puntos, h]), np.vstack([caras, len(puntos) + np.arange(len(h)).reshape(-1, 3)]),
            np.vstack([colores, *tintes]))

