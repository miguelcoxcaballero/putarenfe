"""Lienzos en metros para cada zona del contrato.

Un `Costado` se dibuja en coordenadas (z, y): z desde el morro, y desde el
carril. En el lado izquierdo el morro queda a la izquierda de la imagen y en el
derecho a la derecha; los trayectos se reflejan solos y los rótulos no.
"""
import numpy as np

from trazos import skia, color, relleno, pluma, rect

E, ET = 128.0, 64.0
Y_ALTO, SEMI = 4.30, 2.00


class _Zona:
    """Superficie de skia de w×h píxeles finales, pintada `s` veces más grande."""

    def __init__(self, w, h, s):
        self.w, self.h, self.s = w, h, s
        self.sup = skia.Surface(int(w * s), int(h * s))
        self.c = self.sup.getCanvas()
        self.m = skia.Matrix()

    def llena(self, col):
        self.c.clear(color(col))

    def dibuja(self, p, col, alfa=1.0, sombra=None):
        self.c.save()
        self.c.concat(self.m)
        pt = relleno(col, alfa) if isinstance(col, str) else col
        self.c.drawPath(p, pt)
        self.c.restore()

    def traza(self, p, col, grosor, alfa=1.0, cabo='recto', union='redonda'):
        self.c.save()
        self.c.concat(self.m)
        self.c.drawPath(p, pluma(col, grosor, alfa, cabo, union))
        self.c.restore()

    def matriz(self):
        """Imagen final (alto, ancho, 3) en 0..255, reducida por promedio."""
        a = np.asarray(self.sup.makeImageSnapshot().toarray(colorType=skia.ColorType.kRGBA_8888_ColorType),
                       np.float32)[..., :3]
        s = int(self.s)
        if s > 1:
            a = a.reshape(self.h, s, self.w, s, 3).mean((1, 3))
        return a

    def bruto(self):
        return np.asarray(self.sup.makeImageSnapshot().toarray(colorType=skia.ColorType.kRGBA_8888_ColorType))[..., :3]

    def pega(self, a):
        """Sustituye el contenido por una matriz del tamaño ampliado."""
        b = np.dstack([a.astype(np.uint8), np.full(a.shape[:2], 255, np.uint8)])
        self.c.drawImage(skia.Image.fromarray(np.ascontiguousarray(b), colorType=skia.ColorType.kRGBA_8888_ColorType), 0, 0)

    def _rotulo(self, r, px, py, k, col, alfa=1.0, giro=0.0, aplasta=1.0):
        """Dibuja un rótulo con su caja centrada en (px, py), en píxeles ampliados."""
        x0, y0, x1, y1 = r['caja']
        self.c.save()
        self.c.translate(px, py)
        if giro:
            self.c.rotate(giro)
        self.c.scale(k, k * aplasta)
        self.c.translate(-(x0 + x1) / 2, -(y0 + y1) / 2)
        self.c.drawPath(r['p'], relleno(col, alfa))
        self.c.restore()


class Costado(_Zona):
    def __init__(self, veh, lado, w, h, s):
        super().__init__(w, h, s)
        self.veh, self.lado = veh, lado
        self.izq = lado == 'izquierdo'
        e = E * s
        self.e = e
        if self.izq:
            self.m = skia.Matrix.MakeAll(e, 0, 0, 0, -e, Y_ALTO * e, 0, 0, 1)
        else:
            self.m = skia.Matrix.MakeAll(-e, 0, veh.L * e, 0, -e, Y_ALTO * e, 0, 0, 1)

    def px(self, z, y):
        return (z if self.izq else self.veh.L - z) * self.e, (Y_ALTO - y) * self.e

    def caja(self, z0, z1, y0, y1, col, alfa=1.0, r=0):
        self.dibuja(rect(z0, y0, z1, y1, r), col, alfa)

    def rotulo(self, r, z, y, alto, col, ancla='centro', alfa=1.0, base='centro', giro=0.0):
        """Rótulo legible. `ancla`: qué punto cae en z ('centro', 'morro' o 'cola').

        base='centro' centra la caja en y; 'linea' apoya la línea base en y.
        """
        k = alto * self.e / r['ref']
        x0, y0, x1, y1 = r['caja']
        w = (x1 - x0) * k
        px, py = self.px(z, y)
        if ancla != 'centro':
            hacia_derecha = (ancla == 'morro') == self.izq
            px += w / 2 if hacia_derecha else -w / 2
        if base == 'linea':
            py += (y0 + y1) / 2 * k
        self._rotulo(r, px, py, k, col, alfa, giro)
        return w / self.e

    def degradado(self, z0, z1, y0, y1, cols, pos=None, vertical=True):
        """Pintura de degradado lineal en coordenadas de vehículo."""
        a = skia.Point(z0, y1), skia.Point(z0 if vertical else z1, y0 if vertical else y1)
        sh = skia.GradientShader.MakeLinear(points=list(a), colors=[color(c) for c in cols], positions=pos)
        return skia.Paint(AntiAlias=True, Shader=sh)


class Techo(_Zona):
    def __init__(self, veh, w, h, s):
        super().__init__(w, h, s)
        self.veh = veh
        e = ET * s
        self.e = e
        self.m = skia.Matrix.MakeAll(e, 0, 0, 0, -e, SEMI * e, 0, 0, 1)      # (z, x)

    def caja(self, z0, z1, x0, x1, col, alfa=1.0, r=0):
        self.dibuja(rect(z0, x0, z1, x1, r), col, alfa)

    def rotulo(self, r, z, x, alto, col, alfa=1.0, giro=90.0, aplasta=1.0):
        """Con giro 90 se lee de pie delante del tren; con 0, desde el costado izquierdo."""
        k = alto * self.e / r['ref']
        self._rotulo(r, z * self.e, (SEMI - x) * self.e, k, col, alfa, giro, aplasta)


class Frente(_Zona):
    def __init__(self, veh, w, h, s):
        super().__init__(w, h, s)
        self.veh = veh
        e = E * s
        self.e = e
        self.m = skia.Matrix.MakeAll(-e, 0, SEMI * e, 0, -e, Y_ALTO * e, 0, 0, 1)   # (x, y)

    def rotulo(self, r, x, y, alto, col, alfa=1.0, giro=0.0, aplasta=1.0):
        k = alto * self.e / r['ref']
        self._rotulo(r, (SEMI - x) * self.e, (Y_ALTO - y) * self.e, k, col, alfa, giro, aplasta)
