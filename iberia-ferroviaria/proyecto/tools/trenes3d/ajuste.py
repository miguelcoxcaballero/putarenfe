"""Ajusta las líneas de un Morro a medidas tomadas de fotos.

    from ajuste import ajustar_morro
    lineas = ajustar_morro(seccion, largo_vehiculo, largo_morro,
        inicial=dict(techo=[…], bajo=[…], planta=[…], cintura=[…], formas=[(z, n_sup, n_inf), …]),
        puntos=[(x, y, z), …],                      # puntos medidos SOBRE la piel (foto.haces)
        eje=[(z, y), …],                            # puntos del perfil en x = 0
        siluetas=[(camara, [(px, py), …]), …])      # contorno trazado en la foto (morro convexo)
Devuelve el mismo diccionario con los valores afinados y el error medio en mm.
Las cotas z de los nudos no cambian; cambian sus alturas, anchos y exponentes.
"""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull, cKDTree
from _casco import Casco, Morro


def ajustar_morro(seccion, L, largo, inicial, puntos=(), eje=(), siluetas=(), rigidez=1., simetria=True, max_nfev=40):
    ini = {k: [tuple(map(float, p)) for p in v] for k, v in inicial.items()}
    claves = ['techo', 'bajo', 'planta', 'cintura']
    n = {k: len(ini[k]) for k in claves}
    v0 = np.concatenate([[p[1] for p in ini[k]] for k in claves] + [[f[1] for f in ini['formas']], [f[2] for f in ini['formas']]])
    A = np.abs(np.asarray(puntos, float)) * [1, 1, 1] if len(puntos) else np.zeros((0, 3))
    if len(A):
        A[:, 1:] = np.asarray(puntos, float)[:, 1:]
    U, T = np.meshgrid(np.linspace(0, np.sqrt(largo), 90), np.linspace(0, 1, 61), indexing='ij')

    def lineas(v):
        r, i = {}, 0
        for k in claves:
            r[k] = [(p[0], float(x)) for p, x in zip(ini[k], v[i:i + n[k]])]
            i += n[k]
        m = len(ini['formas'])
        r['formas'] = [(f[0], float(np.clip(a, 1.5, 6)), float(np.clip(b, 1.5, 9))) for f, a, b in zip(ini['formas'], v[i:i + m], v[i + m:])]
        y0 = r['techo'][0][1]
        r['bajo'][0] = (0., y0)
        r['cintura'][0] = (0., y0)
        r['planta'][0] = (0., 0.)
        return r

    def err(v, detalle=False):
        r = lineas(v)
        c = Casco(seccion, L, Morro(largo, r['techo'], r['bajo'], r['planta'], r['cintura'], r['formas'], tol=.002), nivel='medio')
        P = c.S(U, T).reshape(-1, 3)
        e = {}
        if len(A):
            N = c.normal(np.clip(U, 1e-3, None), np.clip(T, 1e-3, 1 - 1e-3)).reshape(-1, 3)
            _, k = cKDTree(P).query(A)
            e['puntos'] = ((A - P[k]) * N[k]).sum(1)
        if len(eje):
            E = np.asarray(eje, float)
            for nombre, col, signo in (('eje', -1, 1), ('eje_bajo', 0, -1)):
                q = c.S(U[:, col], T[:, col])
                m = E[:, 1] > r['techo'][0][1] if signo > 0 else E[:, 1] <= r['techo'][0][1]
                if m.any():
                    F = E[m]
                    tg = np.gradient(q[:, 1:], axis=0)
                    _, k = cKDTree(q[:, [2, 1]]).query(F)
                    nn = np.stack([-tg[k, 0], tg[k, 1]], 1)
                    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
                    e[nombre] = ((F - q[k][:, [2, 1]]) * nn).sum(1)
        for i, (cam, tr) in enumerate(siluetas):
            Q = np.vstack([P, P * (-1, 1, 1), c.S(np.full(61, c.u1 * .8 + .2 * c.u0), T[0]), c.S(np.full(61, c.u1 * .8), T[0]) * (-1, 1, 1)])
            h = cam.proyectar(Q)
            H = ConvexHull(h)
            d = H.equations[:, :2] @ np.asarray(tr, float).T + H.equations[:, 2:3]
            dist = np.linalg.norm(cam.pos - [0, 1.5, 2])
            e['silueta%d' % i] = d.max(0) / cam.f * dist
        if detalle:
            return e
        reg = []
        for k in claves:
            q = np.sqrt([p[0] for p in r[k]])
            y = np.array([p[1] for p in r[k]])
            yi = np.array([p[1] for p in ini[k]])
            s = np.diff(y - yi) / np.maximum(np.diff(q), .05)
            reg += list(np.diff(s) * .012 * rigidez) + list((y - yi) * .02)
        m = len(ini['formas'])
        reg += list((v[-2 * m:] - v0[-2 * m:]) * .012)
        return np.concatenate(list(e.values()) + [reg])
    r = least_squares(err, v0, loss='soft_l1', f_scale=.02, max_nfev=max_nfev, diff_step=2e-3)
    for k, d in err(r.x, True).items():
        print('%-12s error medio %.0f mm, máximo %.0f mm: %s' % (k, 1000 * np.abs(d).mean(), 1000 * np.abs(d).max(), np.round(d * 1000).astype(int)))
    sal = lineas(r.x)
    for k, v in sal.items():
        print('    %s=%s,' % (k, [tuple(round(x, 3) for x in p) for p in v]))
    return sal
