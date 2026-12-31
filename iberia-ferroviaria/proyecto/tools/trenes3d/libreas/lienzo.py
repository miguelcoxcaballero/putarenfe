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
    chapa = None              # máscara de chapa a la vista (posiciones.py); None: no se comprueba
    corre = 3.5               # metros que puede correrse a lo largo un rótulo que pisa un hueco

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

    def _encaja(self, r, px, py, k, col, aplasta=1.0):
        """Aparta el rótulo de puertas, lunas, faros y otros rótulos: el sitio más
        cercano con chapa debajo y contraste, y algo más pequeño si no cabe."""
        f = self.e / (ET if isinstance(self, Techo) else E)          # píxeles del lienzo por píxel de lámina
        x0, y0, x1, y1 = r['caja']
        alto, ancho = self.chapa.shape
        if getattr(self, 'ocupado', None) is None:
            self.ocupado = np.zeros_like(self.chapa)

        def caja(cx, cy, e, aire=0):
            a, b = (x1 - x0) * k * e / 2 / f + aire, (y1 - y0) * k * e * aplasta / 2 / f + aire
            return np.round(cx - a).astype(int), np.round(cx + a).astype(int), int(round(cy - b)), int(round(cy + b))

        def lleno(suma, cx, cy, e, aire=0):
            i0, i1, j0, j1 = caja(cx, cy, e, aire)
            dentro = (i0 >= 0) & (i1 <= ancho) & (j0 >= 0) & (j1 <= alto)
            i0, i1 = np.clip(i0, 0, ancho), np.clip(i1, 0, ancho)
            j0, j1 = np.clip(j0, 0, alto), np.clip(j1, 0, alto)
            t = suma[j1, i1] - suma[j0, i1] - suma[j1, i0] + suma[j0, i0]
            return np.where(dentro, t / np.maximum(1, (i1 - i0) * (j1 - j0)), 0)
        integra = lambda m: np.pad(m.astype(np.int64).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
        cx, cy = px / f, py / f
        mejor = None
        q = int(round(f))
        fondo = self.bruto()[q // 2::q, q // 2::q][:alto, :ancho].astype(int)
        c = color(col)
        c = np.array([c >> 16 & 255, c >> 8 & 255, c & 255])
        legible = np.abs(fondo - c).sum(-1) > 110
        cubre = lleno(integra(self.chapa & ~self.ocupado), np.array(cx), cy, 1)
        if cubre < .97 or lleno(integra(legible), np.array(cx), cy, 1) < .85:
            i0, i1, j0, j1 = [int(min(max(0, t), n)) for t, n in zip(caja(cx, cy, 1), (ancho, ancho, alto, alto))]
            pisa = fondo[j0:j1, i0:i1].reshape(-1, 3)
            propio = np.median(pisa, 0) if len(pisa) else c          # antes que nada, sobre el mismo color
            libre = self.chapa & ~self.ocupado & legible
            m = self.e / f                                           # píxeles de lámina por metro
            dx = np.arange(-int(self.corre / .05), int(self.corre / .05) + 1) * .05
            igual = integra(libre & (np.abs(fondo - propio).sum(-1) < 90))
            for suma in (igual,) if np.abs(propio - c).sum() > 110 else (igual, integra(libre)):
                for e in (1, .92, .85, .77, .7, .62, .55):
                    for dy in np.arange(-9, 10) * .04:
                        ok = lleno(suma, cx + dx * m, cy + dy * m, e, .02 * m) > .985
                        if ok.any():
                            d = np.abs(dx) + 2 * abs(dy) + 4 * (1 - e)
                            i = np.where(ok, d, 1e9).argmin()
                            if mejor is None or d[i] < mejor[0]:
                                mejor = d[i], cx + dx[i] * m, cy + dy * m, e
                if mejor:
                    break
            print('   rótulo %s de %s: %s' % (type(self).__name__.lower(), self.veh.id, 'sin sitio' if mejor is None else
                  'se corre %.2f m, %.2f m, escala %.2f' % ((mejor[1] - cx) / m, (mejor[2] - cy) / m, mejor[3])))
            if mejor:
                cx, cy, k = mejor[1], mejor[2], k * mejor[3]
            elif cubre < .85:
                return px, py, 0                                 # partido no se lee: mejor nada
        i0, i1, j0, j1 = caja(np.array(cx), cy, 1)
        self.ocupado[max(0, j0):max(0, j1), max(0, i0):max(0, i1)] = True
        return cx * f, cy * f, k

    def _rotulo(self, r, px, py, k, col, alfa=1.0, giro=0.0, aplasta=1.0):
        """Dibuja un rótulo con su caja centrada en (px, py), en píxeles ampliados."""
        x0, y0, x1, y1 = r['caja']
        if self.chapa is not None and not giro:
            px, py, k = self._encaja(r, px, py, k, col, aplasta)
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
    corre = 0                 # de frente, solo arriba o abajo

    def __init__(self, veh, w, h, s):
        super().__init__(w, h, s)
        self.veh = veh
        e = E * s
        self.e = e
        self.m = skia.Matrix.MakeAll(-e, 0, SEMI * e, 0, -e, Y_ALTO * e, 0, 0, 1)   # (x, y)

    def rotulo(self, r, x, y, alto, col, alfa=1.0, giro=0.0, aplasta=1.0):
        k = alto * self.e / r['ref']
        self._rotulo(r, (SEMI - x) * self.e, (Y_ALTO - y) * self.e, k, col, alfa, giro, aplasta)
