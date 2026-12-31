"""Galleta de «ten fe» 2027 (vía y carril roto) para el pintor de libreas.

El dibujo es el de dist/red/galleta.js: se lee de ahí, no se copia. Obligatoria
en todas las libreas nuevas de la casa, nunca en las antiguas ni en operadores
rivales.

    from galleta import pintar_galleta
    pintar_galleta(lienzo, x_izq, y_arriba, lado, '#FFFFFF')   # píxeles
"""
import re
from functools import lru_cache
from pathlib import Path

import skia

ORIGEN = Path(__file__).resolve().parents[2] / 'dist/red/galleta.js'


@lru_cache(maxsize=2)
def trazado(mini=False):
    nombre = 'GALLETA_MINI' if mini else 'GALLETA'
    datos = re.search(rf"\b{nombre}='([^']+)'", ORIGEN.read_text(encoding='utf-8')).group(1)
    camino = skia.Path()
    camino.setFillType(skia.PathFillType.kEvenOdd)
    x = y = x0 = y0 = 0.0
    for orden, resto in re.findall(r'([MmLlHhVvCcZz])([^MmLlHhVvCcZz]*)', datos):
        n = [float(v) for v in re.findall(r'-?\d*\.?\d+', resto)]
        rel = orden.islower()
        o = orden.lower()
        if o == 'z':
            camino.close()
            x, y = x0, y0
        elif o in 'ml':
            for i in range(0, len(n), 2):
                x, y = (x + n[i], y + n[i + 1]) if rel else (n[i], n[i + 1])
                if o == 'm' and i == 0:
                    camino.moveTo(x, y)
                    x0, y0 = x, y
                else:
                    camino.lineTo(x, y)
        elif o in 'hv':
            for v in n:
                if o == 'h':
                    x = x + v if rel else v
                else:
                    y = y + v if rel else v
                camino.lineTo(x, y)
        elif o == 'c':
            for i in range(0, len(n), 6):
                p = [(x if j % 2 == 0 else y) * rel + n[i + j] for j in range(6)]
                camino.cubicTo(*p)
                x, y = p[4], p[5]
    return camino


def pintar_galleta(lienzo, x, y, lado, color='#5B064B'):
    """Esquina superior izquierda en (x, y); el dibujo ocupa lado × lado."""
    lienzo.save()
    lienzo.translate(x, y)
    lienzo.scale(lado / 100, lado / 100)
    r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    lienzo.drawPath(trazado(lado <= 24), skia.Paint(AntiAlias=True, Color=skia.Color(r, g, b)))
    lienzo.restore()


if __name__ == '__main__':
    import sys
    s = skia.Surface(900, 420)
    with s as c:
        c.clear(skia.ColorWHITE)
        pintar_galleta(c, 20, 10, 400)
        c.drawRect(skia.Rect(440, 0, 900, 420), skia.Paint(Color=skia.Color(0, 31, 76)))
        pintar_galleta(c, 470, 40, 200, '#FFFFFF')
        pintar_galleta(c, 700, 60, 64, '#5FCBC6')
        pintar_galleta(c, 800, 60, 24, '#5FCBC6')
    s.makeImageSnapshot().save(sys.argv[1] if len(sys.argv) > 1 else 'galleta.png', skia.kPNG)
