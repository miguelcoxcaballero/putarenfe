"""Carrocerías: jaula de control → superficie de subdivisión → corte exacto.

1. `Jaula` reúne parches rectangulares de puntos medidos (mitad x ≥ 0). Los puntos
   están SOBRE la superficie: la jaula de Catmull-Clark se resuelve para que el
   límite pase por ellos.
2. Blender subdivide el conjunto simétrico; cada parche vuelve como rejilla densa
   `Piel` con sus normales, continuas entre parches.
3. Los huecos y las juntas se dibujan en alzado, planta o testero, se llevan a la
   superficie y se cortan con Delaunay con restricciones (mismo método que el casco
   de tools/trenes3d/_casco.py). Las normales salen de la superficie densa, no de
   los triángulos: el reflejo no se arruga aunque la malla sea ligera.
"""
import math
import numpy as np
import shapely
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, box
from exterior_nucleo import Malla, Trozo, _unit, suavizar

TOL = {0: (.0028, 11., .75), 1: (.013, 24., 2.4), 2: (.06, 55., 9.)}      # flecha, giro, paso
TOL_BORDE = {0: .0012, 1: .007, 2: .045}
VISTAS = {'lateral': (np.array([0, 0, 1.]), np.array([0, 1., 0]), np.array([1., 0, 0])),
          'frontal': (np.array([1., 0, 0]), np.array([0, 1., 0]), np.array([0, 0, 1.])),
          'trasera': (np.array([1., 0, 0]), np.array([0, 1., 0]), np.array([0, 0, -1.])),
          'superior': (np.array([0, 0, 1.]), np.array([1., 0, 0]), np.array([0, 1., 0]))}


class Jaula:
    def __init__(self):
        self.parches, self.aristas, self.deforma = {}, [], []

    def parche(self, nombre, P):
        self.parches[nombre] = np.asarray(P, float)
        return self

    def arista(self, puntos, peso):
        """Pliegue (0-1) a lo largo de una fila de puntos de la jaula."""
        self.aristas.append((np.asarray(puntos, float), peso))
        return self

    def resolver(self, nivel=4, vueltas=6, freno=.8):
        import bpy
        V, idx, caras, uvs = [], {}, [], []

        def vert(p, s):
            q = (round(p[0] * s * 1e5) + 0, round(p[1] * 1e5) + 0, round(p[2] * 1e5) + 0)
            if q not in idx:
                idx[q] = len(V)
                V.append((p[0] * s, p[1], p[2]))
            return idx[q]
        nombres = list(self.parches)
        for k, n in enumerate(nombres):
            P = self.parches[n].copy()
            P[np.abs(P[..., 0]) < 1e-6, 0] = 0
            nu, nv = P.shape[:2]
            for s in (1, -1):
                for i in range(nu - 1):
                    for j in range(nv - 1):
                        f = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                        ids = [vert(P[a], s) for a in f]
                        u = [(a + 200 * k + (0 if s > 0 else 100), b) for a, b in f]
                        if s < 0:
                            ids, u = ids[::-1], u[::-1]
                        # caras con vértices repetidos: triángulo
                        lim = [(a, b) for q, (a, b) in enumerate(zip(ids, u)) if a != ids[q - 1]]
                        if len(lim) < 3:
                            continue
                        caras.append([a for a, _ in lim])
                        uvs.append([b for _, b in lim])
        X = np.array(V, float)
        me = bpy.data.meshes.new('jaula')
        me.from_pydata(X.tolist(), [], caras)
        capa = me.uv_layers.new(name='UV')
        capa.data.foreach_set('uv', np.array([c for f in uvs for c in f], np.float32).ravel())
        # pliegues
        cr = np.zeros(len(me.edges))
        par = {tuple(sorted(e.vertices)): e.index for e in me.edges}
        for pts, peso in self.aristas:
            for s in (1, -1):
                v = [idx.get((round(p[0] * s * 1e5) + 0, round(p[1] * 1e5) + 0, round(p[2] * 1e5) + 0)) for p in pts]
                for a, b in zip(v[:-1], v[1:]):
                    e = par.get(tuple(sorted((a, b)))) if a is not None and b is not None else None
                    if e is not None:
                        cr[e] = peso
        me.attributes.new('crease_edge', 'FLOAT', 'EDGE').data.foreach_set('value', cr.astype(np.float32))
        o = bpy.data.objects.new('jaula', me)
        bpy.context.scene.collection.objects.link(o)
        md = o.modifiers.new('s', 'SUBSURF')
        md.uv_smooth, md.boundary_smooth, md.use_limit_surface = 'NONE', 'PRESERVE_CORNERS', True

        def evalua(niv):
            md.levels = niv
            o.update_tag()
            bpy.context.view_layer.update()
            ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
            m2 = ev.to_mesh()
            q = np.zeros(len(m2.vertices) * 3)
            m2.vertices.foreach_get('co', q)
            fl = np.zeros(len(m2.loops), int)
            m2.loops.foreach_get('vertex_index', fl)
            uv = np.zeros(len(m2.loops) * 2)
            m2.uv_layers[0].data.foreach_get('uv', uv)
            ev.to_mesh_clear()
            return q.reshape(-1, 3), fl, uv.reshape(-1, 2)
        # el límite pasa por los puntos medidos
        C = X.copy()
        for _ in range(vueltas):
            q, _, _ = evalua(2)
            d = X - q[:len(X)]                     # los vértices de la jaula van los primeros
            C += d * freno
            me.vertices.foreach_set('co', C.astype(np.float32).ravel())
            me.update()
        q, fl, uv = evalua(nivel)
        self.error = float(np.abs(X - q[:len(X)]).max())
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        for f in self.deforma:
            q = f(q)
        fq = fl.reshape(-1, 4)
        n = np.cross(q[fq[:, 2]] - q[fq[:, 0]], q[fq[:, 3]] - q[fq[:, 1]])
        N = np.zeros_like(q)
        for k in range(4):
            np.add.at(N, fq[:, k], n)
        N = _unit(N)
        # la x crece hacia fuera en la mitad derecha: orientación por el signo medio
        r, m = {}, 2 ** nivel
        cen = q.mean(0)
        if ((q - cen) * N).sum() < 0:
            N = -N
        for k, nom in enumerate(nombres):
            nu, nv = self.parches[nom].shape[:2]
            G, NG = np.zeros(((nu - 1) * m + 1, (nv - 1) * m + 1, 3)), np.zeros(((nu - 1) * m + 1, (nv - 1) * m + 1, 3))
            s = (uv[:, 0] >= 200 * k - .01) & (uv[:, 0] <= 200 * k + nu - 1 + .01)
            i, j = np.round((uv[s, 0] - 200 * k) * m).astype(int), np.round(uv[s, 1] * m).astype(int)
            G[i, j], NG[i, j] = q[fl[s]], N[fl[s]]
            r[nom] = (G, NG)
        return r


class Region:
    def __init__(self, nombre, poli, material, hundido=0., canto=None, orden=5, vacio=False, fondo=.06, jamba=None, capas=(), lados='ambos', **k):
        self.nombre, self.poli, self.material, self.hundido = nombre, np.asarray(poli, float), material, hundido
        self.canto, self.orden, self.vacio, self.fondo, self.jamba, self.capas = canto or material, orden, vacio, fondo, jamba, capas
        self.lados, self.k = lados, k


class Piel:
    """Un parche denso. Coordenadas (u, v) = índices de la rejilla."""

    def __init__(self, G, NG, nivel=0, material='pintura', clave='pintura', tol=1., m=16, sucio=None):
        self.G, self.NG, self.nivel, self.material, self.clave, self.m = G, NG, nivel, material, clave, m
        self.nu, self.nv = G.shape[0] - 1, G.shape[1] - 1
        self.regiones, self.lineas_u, self.lineas_v, self.tol, self.sucio = [], [], [], tol, sucio
        self._arb = {}
        # sentido: +1 si dG/du × dG/dv sale hacia fuera
        i, j = self.nu // 2, self.nv // 2
        d = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1))
        self.signo = 1 if (d * NG).sum() > 0 else -1

    def _bil(self, A, q):
        q = np.asarray(q, float)
        u, v = np.clip(q[..., 0], 0, self.nu), np.clip(q[..., 1], 0, self.nv)
        i, j = np.minimum(u.astype(int), self.nu - 1), np.minimum(v.astype(int), self.nv - 1)
        f, g = (u - i)[..., None], (v - j)[..., None]
        return (A[i, j] * (1 - f) + A[i + 1, j] * f) * (1 - g) + (A[i, j + 1] * (1 - f) + A[i + 1, j + 1] * f) * g

    def S(self, q):
        return self._bil(self.G, q)

    def normal(self, q):
        return _unit(self._bil(self.NG, q))

    def _jac(self, q):
        h = .5
        a, b = np.array([h, 0]), np.array([0, h])
        q = np.asarray(q, float)
        lim = np.array([self.nu, self.nv], float)
        qa, qb, qc, qd = np.minimum(q + a, lim), np.maximum(q - a, 0), np.minimum(q + b, lim), np.maximum(q - b, 0)
        return ((self.S(qa) - self.S(qb)) / (qa - qb)[..., :1], (self.S(qc) - self.S(qd)) / (qc - qd)[..., 1:])

    def a_uv(self, pts, vista='lateral'):
        pts = np.asarray(pts, float).reshape(-1, 2)
        ea, eb, eo = VISTAS[vista]
        if vista not in self._arb:
            ve = (self.NG @ eo) > .03
            ij = np.argwhere(ve)
            A = np.stack([self.G[ve] @ ea, self.G[ve] @ eb], -1)
            self._arb[vista] = cKDTree(A), ij
        arb, ij = self._arb[vista]
        _, k = arb.query(pts)
        q = ij[k].astype(float)
        for _ in range(14):
            p = self.S(q)
            r = np.stack([p @ ea, p @ eb], -1) - pts
            pu, pv = self._jac(q)
            a, b, c, d = pu @ ea, pv @ ea, pu @ eb, pv @ eb
            det = a * d - b * c
            det = np.where(np.abs(det) < 1e-10, 1e-10, det)
            du, dv = (d * r[:, 0] - b * r[:, 1]) / det, (-c * r[:, 0] + a * r[:, 1]) / det
            q = np.clip(q - np.clip(np.stack([du, dv], 1), -3, 3), 0, [self.nu, self.nv])
        return q

    def en(self, a, b, vista='lateral', fuera=0.):
        q = self.a_uv([(a, b)], vista)
        n = self.normal(q)[0]
        return self.S(q)[0] + n * fuera, n

    def linea(self, pts, vista='lateral', fuera=0., paso=.05):
        P = np.asarray(pts, float)
        Q = [P[0]]
        for a, b in zip(P[:-1], P[1:]):
            n = max(1, int(np.linalg.norm(b - a) / paso))
            Q += [a + (b - a) * k / n for k in range(1, n + 1)]
        q = self.a_uv(Q, vista)
        return self.S(q) + self.normal(q) * fuera, self.normal(q)

    def poligono(self, C, vista='lateral', paso=.03):
        """Contorno 2D de una vista → polígono denso en (u, v). En testeros y planta
        el contorno puede cruzar x = 0: se recorta a la mitad x ≥ 0."""
        C = np.asarray(C, float)
        ix = {'frontal': 0, 'trasera': 0, 'superior': 1}.get(vista)
        if vista == 'uv':
            return C * self.m
        if ix is not None and C[:, ix].min() < -1e-7:
            semi = box(0, -50, 50, 50) if ix == 0 else box(-50, 0, 50, 50)
            pol = Polygon(C).buffer(0).intersection(semi)
            if pol.geom_type != 'Polygon':
                pol = max(pol.geoms, key=lambda g: g.area)
            C = np.array(pol.exterior.coords)[:-1]
        Q = []
        for a, b in zip(C, np.roll(C, -1, 0)):
            n = max(1, int(np.ceil(np.linalg.norm(b - a) / paso)))
            Q += [a + (b - a) * k / n for k in range(n)]
        Q = np.array(Q)
        uv = self.a_uv(Q, vista)
        if ix is not None:                       # sobre el eje: borde exacto del parche
            e = np.abs(Q[:, ix]) < 1e-6
            for i in np.nonzero(e)[0]:
                c = [uv[i, 0], self.nu - uv[i, 0], uv[i, 1], self.nv - uv[i, 1]]
                b = int(np.argmin(c))
                uv[i, b // 2] = (0, self.nu, 0, self.nv)[b]
        return uv

    def _paso(self, uv, D):
        """Desplaza puntos (u, v) el vector tangente D (metros)."""
        pu, pv = self._jac(uv)
        A, B, C = (pu * pu).sum(1), (pu * pv).sum(1), (pv * pv).sum(1)
        x, y = (pu * D).sum(1), (pv * D).sum(1)
        det = np.maximum(A * C - B * B, 1e-14)
        return np.clip(uv + np.stack([(C * x - B * y) / det, (A * y - B * x) / det], 1), 0, [self.nu, self.nv])

    def encoger(self, uv, d):
        """Encoge (d > 0) o agranda (d < 0) un polígono, medido sobre la piel."""
        uv = np.asarray(uv, float)
        a = np.sum(uv[:, 0] * np.roll(uv[:, 1], -1) - np.roll(uv[:, 0], -1) * uv[:, 1])
        if a < 0:
            uv = uv[::-1]
        lim = [self.nu, self.nv]
        borde = np.stack([(uv[:, k] < 1e-9) * 1 + (uv[:, k] > lim[k] - 1e-9) * 2 for k in (0, 1)], 1)
        sig = np.roll(uv, -1, 0)
        en_borde = np.zeros(len(uv), bool)
        for k in (0, 1):
            en_borde |= (borde[:, k] > 0) & (np.roll(borde[:, k], -1) == borde[:, k])
        P, n = self.S(uv), self.normal(uv) * self.signo
        e = np.roll(P, -1, 0) - P
        le = np.linalg.norm(e, axis=1)
        e = _unit(e)
        nn = _unit(n + np.roll(n, -1, 0))
        m = np.cross(nn, e)                       # hacia dentro del polígono antihorario
        m0, ej0 = np.roll(m, 1, 0), np.roll(en_borde, 1)
        s = m + m0
        den = np.maximum(.35, 1 + (m * m0).sum(1))
        D = s / den[:, None] * d
        for i in np.nonzero(en_borde | ej0)[0]:
            if en_borde[i] and ej0[i]:
                D[i] = 0
            else:
                no = m0[i] if en_borde[i] else m[i]
                b = e[i] if en_borde[i] else -np.roll(e, 1, 0)[i]
                k = max(.35, abs(b @ no))
                D[i] = b * (d / k) * (1 if b @ no > 0 else -1)
        q = self._paso(uv, D)
        for k in (0, 1):
            f = (en_borde | ej0) & (borde[:, k] > 0)
            q[f, k] = np.where(borde[f, k] == 1, 0, lim[k])
        pol = Polygon(q)
        if not pol.is_valid:
            pol = pol.buffer(0)
            if pol.geom_type != 'Polygon':
                pol = max(pol.geoms, key=lambda g: g.area)
            q = np.array(pol.exterior.coords)[:-1]
        return q

    # --- cortes -----------------------------------------------------------
    def region(self, nombre, uv, material, **k):
        self.regiones.append(Region(nombre, uv, material, **k))
        return uv

    def abrir(self, contorno, vista='lateral', material='negro', nombre='hueco', encoge=0., **k):
        uv = self.poligono(contorno, vista)
        if encoge:
            uv = self.encoger(uv, encoge)
        return self.region(nombre, uv, material, **k)

    def panel(self, contorno, vista='lateral', ancho=.005, hondo=.007, material=None, orden=3, junta='negro', nombre='panel', **k):
        """Puerta, capó o tapa: chapa enrasada rodeada de una ranura real."""
        if self.nivel > 0:
            return None
        uv = self.poligono(contorno, vista)
        a = self.encoger(uv, -ancho / 2)
        self.region(nombre + ':junta', a, junta, hundido=hondo, canto=k.pop('canto', junta), orden=orden, **k)
        b = self.encoger(uv, ancho / 2)
        self.region(nombre, b, material or self.material, hundido=0., canto=junta, orden=orden + .1, clave=self.clave if not material else None, **k)
        return uv

    def ranura(self, pts, vista='lateral', ancho=.005, hondo=.006, material='negro', orden=6, **k):
        """Ranura abierta a lo largo de una línea."""
        if self.nivel > 0:
            return
        P = np.asarray(pts, float)
        Q = [P[0]]
        for a, b in zip(P[:-1], P[1:]):
            n = max(1, int(np.ceil(np.linalg.norm(b - a) / .03)))
            Q += [a + (b - a) * i / n for i in range(1, n + 1)]
        uv = self.a_uv(Q, vista)
        ix = {'frontal': 0, 'trasera': 0, 'superior': 1}.get(vista)
        if ix is not None:
            for i in np.nonzero(np.abs(np.array(Q)[:, ix]) < 1e-6)[0]:
                c = [uv[i, 0], self.nu - uv[i, 0], uv[i, 1], self.nv - uv[i, 1]]
                b = int(np.argmin(c))
                uv[i, b // 2] = (0, self.nu, 0, self.nv)[b]
        self.ranura_uv(uv, ancho, hondo, material, orden, **k)

    def ranura_uv(self, uv, ancho=.005, hondo=.006, material='negro', orden=6, **k):
        P, n = self.S(uv), self.normal(uv)
        m = _unit(np.cross(n, _unit(np.gradient(P, axis=0))))
        lim = [self.nu, self.nv]
        b = []
        for s in (1, -1):
            q = self._paso(uv, m * s * ancho / 2)
            for c in (0, 1):
                f0, f1 = uv[:, c] < 1e-9, uv[:, c] > lim[c] - 1e-9
                q[f0, c], q[f1, c] = 0, lim[c]
            b.append(q)
        self.region('ranura', np.vstack([b[0], b[1][::-1]]), material, hundido=hondo, canto=material, orden=orden, **k)

    # --- mallado ----------------------------------------------------------
    def _lineas(self):
        tol, ang, paso = TOL[self.nivel]
        tol *= self.tol
        cos = math.cos(math.radians(ang))

        def elige(P, N, forzar):
            n, sal, i = len(P) - 1, [0], 0
            while i < n:
                k = i + 1
                while k < n:
                    if any(i < f <= k + 1e-9 for f in forzar):
                        break
                    c = k + 1
                    a = P[i]
                    d = P[c] - a
                    L = np.linalg.norm(d, axis=-1, keepdims=True)
                    if np.quantile(L, .9) > paso:
                        break
                    dd = d / np.maximum(L, 1e-9)
                    r = P[i + 1:c] - a
                    e = np.linalg.norm(r - (r * dd).sum(-1, keepdims=True) * dd, axis=-1)
                    if np.quantile(e.max(0), .97) > tol or np.quantile((N[i] * N[c]).sum(-1), .04) < cos:
                        break
                    k = c
                sal.append(k)
                i = k
            return np.array(sal, float)
        lu = elige(self.G, self.NG, self.lineas_u)
        lv = elige(self.G.transpose(1, 0, 2), self.NG.transpose(1, 0, 2), self.lineas_v)
        return lu, lv

    def _simplifica(self, uv, lu, lv):
        Q, fijo = [], []
        for a, b in zip(uv, np.roll(uv, -1, 0)):
            Q.append(a)
            fijo.append(False)
            cortes = []
            for eje, lin in ((0, lu), (1, lv)):
                lo, hi = sorted((a[eje], b[eje]))
                if hi - lo < 1e-9:
                    continue
                for v in lin[(lin > lo + 1e-6) & (lin < hi - 1e-6)]:
                    cortes.append(((v - a[eje]) / (b[eje] - a[eje]), eje, v))
            for f, eje, v in sorted(cortes):
                p = a + (b - a) * f
                p[eje] = v
                Q.append(p)
                fijo.append(True)
        Q, fijo = np.array(Q), np.array(fijo)
        for eje, lin in ((0, lu), (1, lv)):
            c = lin[np.argmin(np.abs(Q[:, eje, None] - lin[None]), 1)]
            m = np.abs(Q[:, eje] - c) < 1e-3
            Q[m, eje] = c[m]
        P = self.S(Q)
        n = len(Q)
        d1, d0 = _unit(np.roll(P, -1, 0) - P), _unit(P - np.roll(P, 1, 0))
        fijo = fijo & (self.nivel == 0)            # de cerca los cruces con la retícula se respetan
        fijo = fijo | ((d1 * d0).sum(1) < math.cos(math.radians(26)))
        if not fijo.any():
            fijo[0] = True
        # los cruces no hacen falta: se simplifica por flecha y luego Delaunay cose
        tol = TOL_BORDE[self.nivel]
        queda = (d1 * d0).sum(1) < math.cos(math.radians(26))
        if not queda.any():
            queda[0] = True
        an = list(np.nonzero(queda)[0])
        for a, b in zip(an, an[1:] + [an[0] + n]):
            pila = [(a, b)]
            while pila:
                i, j = pila.pop()
                if j - i < 2:
                    continue
                k = np.arange(i + 1, j) % n
                p, q = P[i % n], P[j % n]
                d = q - p
                L = np.linalg.norm(d)
                r = P[k] - p
                e = np.linalg.norm(r - np.outer(r @ d, d) / max(L * L, 1e-12), axis=1) if L > 1e-9 else np.linalg.norm(r, axis=1)
                m = int(np.argmax(e))
                if e[m] > tol or L > .5:
                    c = i + 1 + (m if e[m] > tol else len(k) // 2)
                    queda[c % n] = True
                    pila += [(i, c), (c, j)]
        R = Q[queda]
        s = self.S(R)
        rep = np.linalg.norm(s - np.roll(s, 1, 0), axis=1) < 4e-5
        return R[~rep] if (~rep).sum() > 2 else R

    def mallar(self, lado=1):
        """Corta y triangula. lado = −1 da el reflejo con las regiones de ese lado."""
        from mathutils import Vector
        from mathutils.geometry import delaunay_2d_cdt
        lu, lv = self._lineas()
        ku, kv = np.arange(len(lu), dtype=float), np.arange(len(lv), dtype=float)

        def ind(q):
            return np.stack([np.interp(q[:, 0], lu, ku), np.interp(q[:, 1], lv, kv)], 1)
        quien = {1: ('ambos', 'izquierdo'), -1: ('ambos', 'derecho')}[lado]      # +x es la izquierda del que conduce
        regs = sorted([r for r in self.regiones if r.lados in quien], key=lambda r: r.orden)
        polis = [ind(self._simplifica(r.poli, lu, lv)) for r in regs]
        ne = len(lv)
        V = [np.array([[i, j] for i in ku for j in kv])]
        E = [[i * ne + j, (i + 1) * ne + j] for i in range(len(lu) - 1) for j in (0, ne - 1)]
        E += [[i * ne + j, i * ne + j + 1] for i in (0, len(lu) - 1) for j in range(ne - 1)]
        b = len(V[0])
        for p in polis:
            m = len(p)
            V.append(p)
            E += [[b + i, b + (i + 1) % m] for i in range(m)]
            b += m
        V = np.concatenate(V)
        r = delaunay_2d_cdt([Vector(v) for v in V], E, [], 0, 1e-5, False)
        W, F = np.array([tuple(v) for v in r[0]]), np.array(r[2])
        a = W[F]
        ar = (a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 2, 0] - a[:, 0, 0]) * (a[:, 1, 1] - a[:, 0, 1])
        F, ar = F[np.abs(ar) > 1e-9], ar[np.abs(ar) > 1e-9]
        F = np.where(((ar < 0) if self.signo > 0 else (ar > 0))[:, None], F[:, ::-1], F)
        cen = W[F].mean(1)
        reg = np.full(len(F), -1)
        for i, p in enumerate(polis):
            pol = Polygon(p)
            if not pol.is_valid:
                pol = pol.buffer(0)
            reg[shapely.contains_xy(pol, cen[:, 0], cen[:, 1])] = i
        uv = np.stack([np.interp(W[:, 0], ku, lu), np.interp(W[:, 1], kv, lv)], 1)
        P, N = self.S(uv), self.normal(uv)
        fa = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
        ok = fa > 1e-9
        F, reg = F[ok], reg[ok]
        M = Malla()
        esp = np.array([lado, 1., 1.])
        prof = np.array([0.] + [g.hundido for g in regs])[reg + 1]
        vac = np.array([False] + [g.vacio for g in regs])[reg + 1]

        def suelta(P3, N3, mat, uvs=None, **k):
            if not len(P3):
                return
            p, n = P3.reshape(-1, 3) * esp, N3.reshape(-1, 3) * esp
            t = None if uvs is None else uvs(p.copy(), lado)
            q = np.round(np.concatenate([p / 2e-6, n * 400] + ([t * 2e5] if t is not None else []), 1)).astype(np.int64)
            _, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
            f = inv.ravel().reshape(-1, 3)
            if lado < 0:
                f = f[:, ::-1]
            k.setdefault('sucio', self.sucio)
            M.trozos.append(Trozo(p[pr], n[pr], f, mat, None if t is None else t[pr], **k))

        def prop(rg):
            if rg is None:
                return dict(clave=self.clave)
            k = dict(rg.k)
            if rg.material == self.material:
                k.setdefault('clave', self.clave)
            return k
        for i in range(-1, len(regs)):
            m = reg == i
            if not m.any() or (i >= 0 and regs[i].vacio):
                continue
            rg = regs[i] if i >= 0 else None
            k = prop(rg)
            suelta(P[F[m]] - N[F[m]] * prof[m][:, None, None], N[F[m]], rg.material if rg else self.material, k.pop('uvs', None), **k)
            for hondo, mat2 in (rg.capas if rg else ()):
                suelta(P[F[m]] - N[F[m]] * hondo, N[F[m]], mat2)
        # cantos entre regiones a distinta profundidad
        A = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        cara = np.tile(np.arange(len(F)), 3)
        cl = np.sort(A, 1)
        cod = cl[:, 0] * (len(P) + 1) + cl[:, 1]
        o = np.argsort(cod, kind='stable')
        c = cod[o]
        par = np.nonzero(c[1:] == c[:-1])[0]
        i1, i2 = o[par], o[par + 1]
        dif = reg[cara[i1]] != reg[cara[i2]]
        grupos = {}
        for a, b in zip(i1[dif], i2[dif]):
            f1, f2 = cara[a], cara[b]
            d1, d2 = 9. if vac[f1] else prof[f1], 9. if vac[f2] else prof[f2]
            if d1 > d2:
                a, f1, f2, d1, d2 = b, f2, f1, d2, d1
            grupos.setdefault((reg[f1], reg[f2]), []).append(a)
        for (ra, rb), l in grupos.items():
            B, Ra = regs[rb] if rb >= 0 else None, regs[ra] if ra >= 0 else None
            p, q = A[l][:, 0], A[l][:, 1]
            da = Ra.hundido if Ra else 0.
            db = da + B.fondo if (B and B.vacio) else (B.hundido if B else 0.)
            muros = []
            if abs(da - db) > 1e-6 and B:
                muros.append((da, db, B.canto))
            if B and B.jamba:
                muros.append((db, db + B.jamba[0], B.jamba[1]))
            for d0, d1, mat in muros:
                a_, b_, c_, d_ = P[q] - N[q] * d0, P[p] - N[p] * d0, P[p] - N[p] * d1, P[q] - N[q] * d1
                tri = np.concatenate([np.stack([a_, b_, c_], 1), np.stack([a_, c_, d_], 1)])
                pl = tri.reshape(-1, 3)
                ps, ns, fs = suavizar(pl, np.arange(len(pl)).reshape(-1, 3), 38)
                suelta(ps[fs], ns[fs], mat, clave=self.clave if mat == self.material else None)
        return M
