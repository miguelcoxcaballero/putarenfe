"""Medidas de un vehículo tal como las necesita el pintor.

Recibe el dict de `ficha.json` (véase CONTRATO-UV.md, apartado 8) y deduce las
cotas que la ficha no trae. Todo se puede forzar con `ajustes`.

Ejes: z desde el morro hacia la cola, y desde el carril, x hacia la derecha.
"""
import math

import numpy as np


def _med(v, d):
    v = sorted(v)
    return v[len(v) // 2] if v else d


class Vehiculo:
    def __init__(self, v, ajustes=None, orden=0):
        self.v = v
        self.aj = dict(v.get('librea') or {})
        self.aj.update(ajustes or {})
        self.id = v.get('id', 'vehiculo')
        self.L = float(v['largo'])
        self.W = float(v.get('ancho', 2.9))
        self.alto = float(v.get('alto', 3.95))
        self.cabina = bool(v.get('cabina'))
        self.zc = float(v.get('largo_cabina') or (4.0 if self.cabina else 0.0)) if self.cabina else 0.0
        self.yc = float(v.get('alto_cornisa') or self.alto - 0.35)
        self.orden = int(self.aj.get('orden', orden))
        self.puertas = [dict(p) for p in v.get('puertas') or []]
        for p in self.puertas:
            p['z0'], p['z1'] = p['z'] - p['ancho'] / 2, p['z'] + p['ancho'] / 2
        self.puertas.sort(key=lambda p: p['z'])
        self.ventanas = sorted((dict(w) for w in v.get('ventanas') or []), key=lambda w: w['z0'])
        # Las ventanas de pasaje son las que se repiten; las de cabina no cuentan
        # para fijar la altura de la banda.
        pas = [w for w in self.ventanas if w['z1'] > self.zc and w['z1'] - w['z0'] > .35] or self.ventanas
        self.pasaje = pas
        self.motriz = self.cabina and not [w for w in self.ventanas if w['z0'] > self.zc]
        self.yv0 = _med([w['y0'] for w in pas], 1.95)
        self.yv1 = _med([w['y1'] for w in pas], 2.75)
        # puertas de viajeros; la de servicio de la cabina solo cuenta si no hay otras
        pv = [p for p in self.puertas if p['z'] > self.zc + .1 and not self.motriz] or self.puertas
        self.de_viajeros = [] if self.motriz else pv
        self.yp0 = _med([p['y0'] for p in pv], None) if pv else None
        self.yp1 = _med([p['y1'] for p in pv], None) if pv else None
        # línea de faldón: donde acaba el costado pintado y empieza el carenado
        yf = self.yp0 + .06 if self.yp0 else 0.92
        if self.motriz:
            yf = min(yf, .90)
        self.yf = float(self.a('y_faldon', yf))
        # línea de techo: frontera de color entre costado y techo
        self.yt = float(self.a('y_techo', self.yc - .03))
        self.numero = self.aj.get('numero')
        self.color_techo = self.a('color_techo')
        self.capo_en_techo = False

    def a(self, k, d=None):
        x = self.aj.get(k)
        return d if x is None else x

    # --- contorno del morro ------------------------------------------------
    def _perfil(self):
        """Perfiles del morro: (z, alto superior, alto inferior, semiancho)."""
        zc = max(self.zc, .01)
        z = np.linspace(0, zc, 241)
        sil = self.v.get('silueta')
        yp = float(self.a('y_punta', 1.15))
        if sil and len(sil) > 3:
            s = np.array(sil, float)[:, :2]
            i = int(np.argmin(s[:, 0]))
            yp = float(s[i, 1])
            sup = s[s[:, 1] >= yp]
            inf = s[s[:, 1] <= yp]
            f = lambda q, d: np.interp(z, *q[np.argsort(q[:, 0], kind='stable')].T) if len(q) > 1 else np.full_like(z, d)
            ys, yi = f(sup, self.alto), f(inf, .4)
            ys = np.maximum.accumulate(ys)
        else:
            n = float(self.a('forma_morro', .62))
            t = z / zc
            ys = yp + (self.alto - yp) * np.sin(np.pi / 2 * np.minimum(1, t * 1.08)) ** n
            yi = yp - (yp - .35) * np.minimum(1, t * 7) ** .5
        pla = self.v.get('planta')
        if pla and len(pla) > 2:
            s = np.array(pla, float)[:, :2]
            w = np.interp(z, *s[np.argsort(s[:, 0])].T)
        else:
            # testero vertical: la planta es casi un rectángulo
            plano = float(np.interp(.9, z, ys)) > self.yc - .35
            r = min(zc, float(self.a('fondo_planta', .35 if plano else min(4.5, zc * .75))))
            t = np.minimum(1, z / r)
            w = self.W / 2 * (1 - (1 - t) ** 2.4) ** .5
        return z, ys, yi, np.maximum(w, .02)

    def estima(self):
        """Funciones z(x, y) del testero e y(z, x) del techo del morro.

        Sección de superelipse apoyada en la silueta y la planta. Sirve para dar
        a FRENTE y TECHO el mismo color que COSTADO en cada punto del morro.
        """
        zz, ys, yi, w = self._perfil()
        n = float(self.a('cuadratura', 5.0 if np.interp(.9, zz, ys) > self.yc - .35 else 2.6))

        def z_frente(x, y):
            x, y = np.broadcast_arrays(np.abs(np.asarray(x, float)), np.asarray(y, float))
            r = np.full(x.shape, zz[-1])
            falta = np.ones(x.shape, bool)
            g0, z0 = None, 0.0
            for z, a, b, c in zip(zz, ys, yi, w):
                m, h = (a + b) / 2, max((a - b) / 2, .02)
                g = np.minimum((x / c) ** n + (np.abs(y - m) / h) ** n, 1e6)
                d = falta & (g <= 1)
                if g0 is None:
                    r[d] = z
                else:                                   # cruce exacto entre dos cortes
                    r[d] = z0 + (z - z0) * ((g0 - 1) / np.maximum(g0 - g, 1e-9))[d]
                falta &= ~d
                g0, z0 = g, z
            return r

        def y_techo(z, x):
            z, x = np.broadcast_arrays(np.asarray(z, float), np.abs(np.asarray(x, float)))
            a, b, c = np.interp(z, zz, ys), np.interp(z, zz, yi), np.interp(z, zz, w)
            m, h = (a + b) / 2, (a - b) / 2
            # más allá de los hombros no hay techo: se repite el color del borde
            return m + h * np.maximum(0, 1 - np.minimum(.94, x / c) ** n) ** (1 / n)

        return z_frente, y_techo

    def silueta(self, z):
        zz, ys, _, _ = self._perfil()
        return float(np.interp(z, zz, ys))

    # --- huecos libres ------------------------------------------------------
    def de_lado(self, lista, lado):
        return [e for e in lista if e.get('lados', 'ambos') in ('ambos', lado)]

    def grupos_ventanas(self, lado, hueco=1.45):
        """Ventanas consecutivas de la misma altura, agrupadas en bandas.

        `banda_pintada` de la ficha: True une todas las que no separa una puerta; False, ninguna;
        null deja el criterio de distancia.
        """
        bp = self.v.get('banda_pintada')
        hueco = 99 if bp is True else hueco
        g = []
        for w in self.de_lado(self.pasaje, lado):
            # la última banda de su misma altura (en los de dos pisos van dos a la vez)
            u = next((q for q in reversed(g) if abs(w['y0'] - q['y0']) < .12 and abs(w['y1'] - q['y1']) < .12), None)
            if u and w['z0'] - u['z1'] < hueco and not any(u['z1'] <= p['z'] <= w['z0'] for p in self.puertas):
                u['z1'] = max(u['z1'], w['z1'])
                u['n'] += 1
            else:
                g.append(dict(z0=w['z0'], z1=w['z1'], y0=w['y0'], y1=w['y1'], n=1, radio=w.get('radio', .1)))
        return g

    def tramos_sin_puertas(self, z0, z1, aire=.12):
        """Trozos de [z0, z1] que no pisan puertas."""
        r, a = [], z0
        for p in self.puertas:
            if p['z1'] + aire < z0 or p['z0'] - aire > z1:
                continue
            if p['z0'] - aire > a:
                r.append((a, p['z0'] - aire))
            a = max(a, p['z1'] + aire)
        if a < z1:
            r.append((a, z1))
        return r

    def puerta_cabina(self):
        """Primera puerta detrás de la cabina, si está antes de las ventanas."""
        v0 = min([w['z0'] for w in self.pasaje if w['z0'] > self.zc] or [self.L])
        for p in self.puertas:
            if p['z0'] >= self.zc - 1.5 and p['z1'] <= min(v0 + .3, self.L * .62):
                return p
        return None
