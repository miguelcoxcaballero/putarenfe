"""Medir sobre fotos: ajusta la cámara de una foto a puntos conocidos del tren
y devuelve metros a partir de píxeles.

    from foto import Camara
    c = Camara.ajustar(puntos3d, puntos2d, (ancho, alto))   # ≥ 6 puntos
    z, y = c.en_plano((px, py), 'x', 1.475)[[2, 1]]         # costado derecho
    px, py = c.proyectar([(x, y, z), …])
    c.guardar('foto.json')

Los puntos que casi siempre se conocen: centros de rueda (empate y distancia
entre pivotes salen en cualquier ficha técnica), extremos de caja, altura del
techo. `ajustar` imprime el error de cada punto: si uno se va a más de 1 % del
ancho, ese punto está mal medido o mal supuesto. Si de un punto solo se conoce
una coordenada en la foto, pon float('nan') en la otra.
Las cámaras guardadas sirven en ver.py para renderizar el modelo desde el mismo
sitio que la foto (`vista = ('foto', 'foto.json', 'foto.jpg')`).
"""
import json
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation


class Camara:
    """Cámara estenopeica. Mira hacia −z propio; ejes del juego."""

    def __init__(self, f, rot, pos, tam, k1=0.):
        self.f, self.rot, self.pos, self.tam, self.k1 = float(f), np.asarray(rot, float), np.asarray(pos, float), tuple(tam), k1

    @property
    def R(self):
        return Rotation.from_rotvec(self.rot).as_matrix()   # columnas: derecha, arriba, atrás

    def proyectar(self, P):
        q = (np.atleast_2d(np.asarray(P, float)) - self.pos) @ self.R
        w = np.where(-q[:, 2] < 1e-3, 1e-3, -q[:, 2])
        x, y = q[:, 0] / w, q[:, 1] / w
        d = 1 + self.k1 * (x * x + y * y)
        return np.stack([self.tam[0] / 2 + self.f * x * d, self.tam[1] / 2 - self.f * y * d], 1)

    def rayo(self, px):
        px = np.atleast_2d(np.asarray(px, float))
        x, y = (px[:, 0] - self.tam[0] / 2) / self.f, -(px[:, 1] - self.tam[1] / 2) / self.f
        r2 = x * x + y * y
        d = 1 / (1 + self.k1 * r2)
        v = np.stack([x * d, y * d, -np.ones(len(px))], 1) @ self.R.T
        return v / np.linalg.norm(v, axis=1, keepdims=True)

    def en_plano(self, px, eje, valor):
        """Corte del rayo de cada píxel con el plano x, y o z = valor."""
        i = 'xyz'.index(eje)
        v = self.rayo(px)
        s = (valor - self.pos[i]) / v[:, i]
        P = self.pos + v * s[:, None]
        return P if np.ndim(px[0]) else P[0]

    @classmethod
    def ajustar(cls, p3, p2, tam, distorsion=False, lado=None, avisar=True, verticales=(), nivelada=.5):
        """lado: 'izquierdo' o 'derecho', desde dónde se ve el tren (acelera).
        verticales: aristas de puerta u otras líneas verticales de z desconocida,
        [((x, y, px, py) abajo, (x, y, px, py) arriba), …]: fijan la inclinación.
        nivelada: peso de «la cámara no está ladeada» (0 = libre)."""
        p3, p2 = np.asarray(p3, float), np.asarray(p2, float)
        cen = p3.mean(0)
        mejor = None

        def err(v):
            c = cls(np.exp(v[0]) * tam[0], v[1:4], v[4:7], tam, v[7] if distorsion else 0.)
            e = [np.nan_to_num((c.proyectar(p3) - p2).ravel() / tam[0])]
            for a, b in verticales:
                z = c.en_plano(a[2:], 'x', a[0])[2]
                e.append((c.proyectar((b[0], b[1], np.clip(z, -50, 200)))[0] - b[2:])[:1] / tam[0])
            if nivelada:
                e.append([c.R[1, 0] * nivelada])
            return np.concatenate(e)
        lados = {'izquierdo': (-1,), 'derecho': (1,), None: (-1, 1)}[lado]
        for s in lados:
            for az in (12, 25, 45, 70, 90, 110):
                for dist in (25, 60, 140):
                    for f in (.9, 2.2):
                        a = np.radians(az)
                        pos = cen + dist * np.array([s * np.sin(a), .06, -np.cos(a)])
                        back = pos - cen
                        back /= np.linalg.norm(back)
                        right = np.cross([0, 1, 0], back)
                        right /= np.linalg.norm(right)
                        M = np.stack([right, np.cross(back, right), back], 1)
                        v0 = np.r_[np.log(f), Rotation.from_matrix(M).as_rotvec(), pos, 0.]
                        r = least_squares(err, v0, x_scale=np.r_[.3, .1, .1, .1, 5, 2, 5, .1], loss='soft_l1', f_scale=.004, max_nfev=120)
                        if mejor is None or r.cost < mejor.cost:
                            mejor = r
        v = mejor.x
        c = cls(np.exp(v[0]) * tam[0], v[1:4], v[4:7], tam, v[7] if distorsion else 0.)
        if avisar:
            e = np.linalg.norm(np.nan_to_num(c.proyectar(p3) - p2), axis=1)
            print('Cámara: focal %.0f px, posición %s' % (c.f, np.round(c.pos, 2)))
            for a, b, d in zip(p3, p2, e):
                print('  %s ↔ %s  error %.1f px' % (np.round(a, 2), np.round(b), d))
        return c

    def guardar(self, ruta):
        with open(ruta, 'w') as f:
            json.dump(dict(f=self.f, rot=list(self.rot), pos=list(self.pos), tam=list(self.tam), k1=self.k1), f)

    @classmethod
    def leer(cls, ruta):
        with open(ruta) as f:
            return cls(**json.load(f))


def haces(camaras, puntos, peso=1.5, avisar=True):
    """Ajuste conjunto de varias fotos: afina las cámaras y mide en 3D.
    camaras: lista de Camara (estimación inicial de `ajustar`).
    puntos: {nombre: dict(ver={0: (px, py), 1: (px, py)}, …)} y, si se sabe algo:
        fijo=(x, y, z)       punto conocido
        x=0.0 / y= / z=      una coordenada conocida (el eje del tren es x=0)
        reflejo='otro'       es el simétrico (−x) de otro punto
    Devuelve (camaras, {nombre: (x, y, z)}, {nombre: error en píxeles})."""
    noms = [n for n, d in puntos.items() if 'fijo' not in d and 'reflejo' not in d]
    ini = []
    for n in noms:
        d = puntos[n]
        A, b = np.zeros((3, 3)), np.zeros(3)
        obs = list(d['ver'].items()) + [(k, None, r) for r, e in puntos.items() if e.get('reflejo') == n for k in e['ver']]
        for o in obs:
            if len(o) == 2:
                c, px, s = camaras[o[0]], o[1], 1
            else:
                c, px, s = camaras[o[0]], puntos[o[2]]['ver'][o[0]], -1
            v = c.rayo(np.nan_to_num(np.array(px, float), nan=c.tam[1] / 2))[0] * (s, 1, 1)
            M = np.eye(3) - np.outer(v, v)
            A += M
            b += M @ (c.pos * (s, 1, 1))
        for i, e in enumerate('xyz'):
            if e in d:
                A[i, i] += 1e3
                b[i] += 1e3 * d[e]
        ini.append(np.linalg.solve(A + np.eye(3) * 1e-6, b))
    v0 = np.concatenate([np.r_[np.log(c.f / c.tam[0]), c.rot, c.pos] for c in camaras] + ini)
    nc = 7 * len(camaras)

    def abre(v):
        cs = [Camara(np.exp(v[7 * i]) * c.tam[0], v[7 * i + 1:7 * i + 4], v[7 * i + 4:7 * i + 7], c.tam) for i, c in enumerate(camaras)]
        X = {n: v[nc + 3 * i:nc + 3 * i + 3].copy() for i, n in enumerate(noms)}
        for n, d in puntos.items():
            if 'fijo' in d:
                X[n] = np.array(d['fijo'], float)
        for n, d in puntos.items():
            if 'reflejo' in d:
                X[n] = X[d['reflejo']] * (-1, 1, 1)
        return cs, X

    def err(v):
        cs, X = abre(v)
        e = []
        for n, d in puntos.items():
            for k, px in d['ver'].items():
                e.append(np.nan_to_num(cs[k].proyectar(X[n])[0] - np.array(px, float)))
            for i, s in enumerate('xyz'):
                if s in d and 'reflejo' not in d:
                    e.append([200 * (X[n][i] - d[s]), 0])
        for c in cs:
            e.append([c.R[1, 0] * 300, 0])
        return np.concatenate([np.ravel(a) for a in e])
    r = least_squares(err, v0, loss='soft_l1', f_scale=peso, max_nfev=400, x_scale='jac')
    cs, X = abre(r.x)
    E = {n: max(float(np.linalg.norm(np.nan_to_num(cs[k].proyectar(X[n])[0] - np.array(px, float)))) for k, px in d['ver'].items())
         for n, d in puntos.items()}
    if avisar:
        for i, c in enumerate(cs):
            print('Cámara %d: focal %.0f px, posición %s' % (i, c.f, np.round(c.pos, 2)))
        for n in puntos:
            print('  %-26s %-24s ±%.1f px' % (n, np.round(X[n], 3), E[n]))
    return cs, X, E


def sobre_casco(camara, casco, pixeles):
    """Píxeles de una foto calibrada → puntos 3D sobre la piel del casco, para
    calcar en la foto el contorno de un parabrisas, una junta o un faro.
    Devuelve (n, 3); NaN donde el rayo no toca. Las dos mitades cuentan: x
    negativa = lado izquierdo de la marcha."""
    from exportar import Trazador
    uu, tt, U, T, P, N = casco._denso()
    a = np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2])
    F = np.concatenate([np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:]], -1).reshape(-1, 3),
                        np.stack([a[:-1, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 3)])
    tri = P.reshape(-1, 3)[F]
    tr = Trazador(np.concatenate([tri, tri * (-1, 1, 1)]))
    sal = []
    for px in pixeles:
        o, d = camara.pos, np.asarray(camara.rayo(px), float).ravel()
        d = d / np.linalg.norm(d)
        t = tr.distancia(o[None], d[None])[0]
        sal.append(o + d * t if t < 1e8 else [np.nan] * 3)
    return np.array(sal)
