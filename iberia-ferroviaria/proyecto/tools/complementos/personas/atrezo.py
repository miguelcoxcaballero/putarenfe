"""Equipaje y objetos de mano: maletas, mochila, bolso, carrito, móvil, bastón y silla de ruedas.

    python3 atrezo.py /carpeta/de/trabajo

Todos comparten una tesela de 512 px pintada aquí. Cada pieza cuelga de un solo hueso
(maleta, objeto, mochila, bolso o base) y usa el mismo material que los cuerpos.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter

L, S, K = 512, 2, .6
HUESO = dict(maleta=23, objeto=24, mochila=25, bolso=26, base=27)
BLANCO, ACENTO = 0, 7
# Recortes de la tesela, en píxeles: x0, y0, x1, y1.
R = dict(casco=(4, 4, 196, 300), canto=(204, 4, 284, 300), mochila=(292, 4, 508, 300), rueda=(4, 308, 132, 436), pantalla=(140, 308, 212, 452),
         bolso=(220, 308, 400, 440), lona=(408, 308, 508, 408), metal=(140, 460, 168, 508), negro=(176, 460, 204, 508), goma=(212, 460, 240, 508),
         claro=(248, 460, 276, 508), tapa=(284, 448, 400, 508), carga=(408, 416, 508, 508), rueda2=(4, 444, 68, 508), blanco=(76, 444, 132, 508))


def tesela(sal):
    n = L * S
    C = np.ones((n, n, 3))
    H = np.zeros((n, n))
    Y, X = np.mgrid[0:n, 0:n] / S
    rng = np.random.default_rng(4)
    gr = gaussian_filter(rng.random((n, n)), 1.2)
    gr = (gr - gr.mean()) / gr.std()

    def zona(k):
        a, b, c, d = R[k]
        m = (X >= a - 3) & (X < c + 3) & (Y >= b - 3) & (Y < d + 3)
        return m, (X - a) / (c - a), (Y - b) / (d - b)
    ls = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    # Casco rígido: nervios verticales y marco.
    m, u, v = zona('casco')
    ner = np.cos(u * np.pi * 2 * 7) * .5 + .5
    den = ls(.06, .10, u) * ls(.94, .90, u) * ls(.05, .08, v) * ls(.95, .92, v)
    H += m * den * ner ** .6 * 3.2
    C[m] = (1 - .17 * (den * (1 - ner) ** 3)[m])[:, None]
    m, u, v = zona('canto')
    cr = np.exp(-((u - .5) / .035) ** 2)
    H -= m * cr * 2.4
    C[m] = (1 - .62 * cr[m])[:, None]
    for q in (.22, .78):
        k = m & (abs(v - q) < .028) & (abs(u - .5) < .20)
        C[k] = .30
        H[k] += 2
    m, u, v = zona('tapa')
    k = m & (abs(u - .5) < .26) & (abs(v - .5) < .16)
    C[k] = .22
    H[k] += 3
    # Mochila: cuerpo de lona, bolsillo grande con cremallera, bolsillo bajo.
    m, u, v = zona('mochila')
    C[m] = (1 + .035 * gr[m])[:, None]
    def caja(u0, v0, u1, v1, r=.06):
        qx, qy = abs(u - (u0 + u1) / 2) - (u1 - u0) / 2 + r, abs(v - (v0 + v1) / 2) - (v1 - v0) / 2 + r
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    for q in ((.10, .52, .90, .93), (.16, .13, .84, .46)):
        d = caja(*q)
        H += m * ls(.012, -.03, d) * 4
        z = np.exp(-((d + .03) / .009) ** 2) * (v < q[1] + (q[3] - q[1]) * .45)
        C[m] *= (1 - .62 * z[m])[:, None]
        C[m] *= (1 - .22 * np.exp(-(d[m] / .014) ** 2))[:, None]
    for q in (.30, .70):
        k = m & (abs(u - q) < .028)
        C[k] *= .72
        H[k] += 1.2
    k = m & (abs(u - .5) < .055) & (abs(v - .10) < .045)
    C[k] *= .5
    # Bolso.
    m, u, v = zona('bolso')
    C[m] = (1 + .025 * gr[m])[:, None]
    d = caja(.03, .04, .97, .97, .08)
    pun = np.exp(-((d + .035) / .010) ** 2) * (np.sin((u + v) * 190) > 0)
    C[m] *= (1 - .3 * pun[m])[:, None]
    H += m * (ls(.52, .47, v) * 3)
    C[m] *= (1 - .25 * np.exp(-((v[m] - .50) / .018) ** 2))[:, None]
    k = m & (np.hypot((u - .5) * 1.36, v - .47) < .055)
    C[k] = [1.05, .92, .55]
    H[k] += 3
    for k_, val, g in (('lona', 1., .05), ('metal', (.86, .88, .90), 0), ('negro', .20, .02), ('goma', .13, .01), ('claro', .95, 0), ('blanco', 1., 0), ('carga', 1., .03)):
        m, u, v = zona(k_)
        C[m] = np.array(val) * (1 + g * gr[m])[:, None]
    m, u, v = zona('lona')
    H += m * (np.sin(X * 3.1) * np.sin(Y * 3.1)) * .3
    # Rueda grande de la silla: goma, aro, llanta, radios.
    for k_, nr in (('rueda', 24), ('rueda2', 5)):
        m, u, v = zona(k_)
        x, y = u * 2 - 1, v * 2 - 1
        r = np.hypot(x, y)
        a = np.arctan2(y, x)
        C[m] = .06
        if nr == 24:
            ra = abs(np.sin(a * nr / 2 + r * .8 * np.sign(np.sin(a * 6)))) * r
            k = m & (ra < .022) & (r < .86)
            C[k] = [.80, .82, .85]
        else:
            k = m & (abs(np.sin(a * nr / 2)) * r < .13) & (r < .7)
            C[k] = .42
        k = m & (r > .80) & (r < .88)
        C[k] = [.72, .74, .77]
        k = m & (r > .88)
        C[k] = .12
        k = m & (r < .13)
        C[k] = [.62, .64, .67]
        H += m * (r > .80) * 2
    # Pantalla encendida: barra, foto y líneas de texto.
    m, u, v = zona('pantalla')
    C[m] = .05
    d = caja(.05, .025, .95, .975, .06)
    k = m & (d < 0)
    C[k] = [.80, .88, .98]
    k = m & (d < 0) & (v < .14)
    C[k] = [.18, .42, .55]
    k = m & (abs(u - .5) < .38) & (v > .19) & (v < .46)
    C[k] = np.stack([.45 + .4 * v, .62 + .1 * u, .72 - .3 * v], -1)[k]
    for i in range(6):
        k = m & (u > .12) & (u < .12 + [.72, .60, .76, .40, .70, .52][i]) & (abs(v - .53 - i * .065) < .013)
        C[k] = [.32, .38, .48]
    gy, gx = np.gradient(gaussian_filter(H, .8))
    N = np.stack([-gx * .55, gy * .55, np.ones_like(gx)], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    red = lambda I: I.reshape(L, S, L, S, -1).mean((1, 3))
    C, N = red(C), red(N)
    Image.fromarray((np.clip(C * K, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{sal}/atrezo-color.png')
    Image.fromarray((np.clip(np.stack([N[..., 0] * .5 + .5, N[..., 1] * .5 + .5, np.ones((L, L))], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{sal}/atrezo-relieve.png')


class Pieza:
    def __init__(s, nombre, hueso):
        s.nombre, s.h = nombre, HUESO[hueso]
        s.v, s.n, s.uv, s.t, s.z = [], [], [], [], []

    def caras(s, v, n, uv, t, zona):
        o = len(s.v)
        s.v += list(v)
        s.n += list(n)
        s.uv += list(uv)
        s.t += [[a + o for a in q] for q in t]
        s.z += [zona] * len(t)

    @staticmethod
    def rec(k, u, v):
        a, b, c, d = R[k]
        u, v = np.clip(u, 0, 1), np.clip(v, 0, 1)
        return np.stack([(a + .5 + (c - a - 1) * u) / L, 1 - (b + .5 + (d - b - 1) * (1 - v)) / L], -1)

    def caja(s, c, t, r=0, frente='negro', lado=None, arriba=None, zona=ACENTO, zl=None, seg=2, panza=0, estrecha=0):
        """Caja de cantos redondos: malla de cubo proyectada a caja redondeada."""
        c, h = np.array(c, float), np.array(t, float) / 2
        lado, arriba = lado or frente, arriba or lado or frente
        r = min(r, h.min() * .98)
        for eje in range(3):
            for sg in (-1, 1):
                a, b = [(2, 1), (0, 2), (0, 1)][eje]
                if r:
                    co = [np.unique(np.concatenate([np.linspace(-h[q], -h[q] + r, seg + 1), np.linspace(h[q] - r, h[q], seg + 1)])) for q in (a, b)]
                    # medio círculo repartido entre las dos caras que se tocan
                    co = [np.where(abs(q) > h[e] - r, np.sign(q) * (h[e] - r + r * np.tan((abs(q) - h[e] + r) / r * np.pi / 4)), q) for q, e in zip(co, (a, b))]
                else:
                    co = [np.array([-h[a], h[a]]), np.array([-h[b], h[b]])]
                A, B = np.meshgrid(*co)
                P = np.zeros(A.shape + (3,))
                P[..., a], P[..., b], P[..., eje] = A, B, sg * h[eje]
                q = np.clip(P, -(h - r), h - r)
                d = P - q
                nl = np.linalg.norm(d, axis=-1, keepdims=True)
                n = np.where(nl > 1e-9, d / np.maximum(nl, 1e-9), np.eye(3)[eje] * sg)
                if r:
                    P = q + n * r
                else:
                    n = np.broadcast_to(np.eye(3)[eje] * sg, P.shape)
                U, V_ = P[..., a] / (2 * h[a]) + .5, P[..., b] / (2 * h[b]) + .5
                if panza:
                    k = (1 - (2 * U - 1) ** 2) * (1 - (2 * V_ - 1) ** 2) if eje == 2 and sg < 0 else 0
                    P = P.copy()
                    P[..., 2] -= panza * k
                if estrecha:
                    P = P.copy()
                    P[..., 0] *= 1 - estrecha * np.clip((P[..., 1] / h[1]), -1, 1) ** 2 * (P[..., 1] > 0)
                    P[..., 2] *= 1 - estrecha * np.clip((P[..., 1] / h[1]), -1, 1) ** 2 * (P[..., 1] > 0)
                k = [lado, arriba, frente][eje]
                if eje == 2 and sg < 0:
                    U = 1 - U
                if eje == 0 and sg > 0:
                    U = 1 - U
                w, al = A.shape[1], A.shape[0]
                f = []
                giro = sg * [-1, -1, 1][eje]
                for j in range(al - 1):
                    for i in range(w - 1):
                        q = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]
                        if giro < 0:
                            q = q[::-1]
                        f += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
                zz = zona if zl is None or eje == 2 else zl
                s.caras((P + c).reshape(-1, 3), n.reshape(-1, 3), s.rec(k, U, V_).reshape(-1, 2), f, zz)

    def tubo(s, pts, r, k='metal', lados=5, zona=BLANCO, tapas=False):
        pts = np.array(pts, float)
        d = np.gradient(pts, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        ref = np.array([1., 0, 0]) if abs(d[0][0]) < .8 else np.array([0, 0, 1.])
        P, N, U = [], [], []
        for p, q, j in zip(pts, d, range(len(pts))):
            x = np.cross(ref, q)
            x /= np.linalg.norm(x)
            y = np.cross(q, x)
            for i in range(lados + 1):
                a = i / lados * 2 * np.pi
                n = x * np.cos(a) + y * np.sin(a)
                P.append(p + n * r)
                N.append(n)
                U.append((i / lados, j / (len(pts) - 1)))
        f = []
        w = lados + 1
        for j in range(len(pts) - 1):
            for i in range(lados):
                q = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]
                f += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        U = np.array(U)
        s.caras(P, N, s.rec(k, .2 + .6 * U[:, 0], .2 + .6 * U[:, 1]), f, zona)
        if tapas:
            for j, sg in ((0, -1), (len(pts) - 1, 1)):
                c = [pts[j]] + [P[j * w + i] for i in range(lados)]
                f = [[0, i + 1, (i + 1) % lados + 1] if sg > 0 else [0, (i + 1) % lados + 1, i + 1] for i in range(lados)]
                s.caras(c, [d[j] * sg] * len(c), s.rec(k, np.full(len(c), .5), np.full(len(c), .5)), f, zona)

    def rueda(s, c, r, g, k='rueda', lados=18, inclina=0):
        """Disco con dibujo por las dos caras y banda de rodadura."""
        c = np.array(c, float)
        a = np.arange(lados + 1) / lados * 2 * np.pi
        ci = np.stack([0 * a, np.sin(a) * r, np.cos(a) * r], 1)
        for sg in (-1, 1):
            P = np.concatenate([[[sg * g * .25, 0, 0]], ci[:-1] + [sg * g / 2, 0, 0]])
            N = np.concatenate([[[sg, 0, 0]], np.repeat([[sg, 0, 0]], lados, 0)])
            U = np.concatenate([[.5], .5 + .5 * np.cos(a[:-1])]), np.concatenate([[.5], .5 + .5 * np.sin(a[:-1])])
            f = [[0, i + 1, (i + 1) % lados + 1][:: sg * -1] for i in range(lados)]
            s.caras(P + c, N, s.rec(k, *U), f, BLANCO)
        P = np.concatenate([ci + [-g / 2, 0, 0], ci + [g / 2, 0, 0]])
        N = np.concatenate([ci, ci]) / r
        w = lados + 1
        f = []
        for i in range(lados):
            q = [i, i + w, i + w + 1, i + 1]
            f += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        s.caras(P + c, N, s.rec('goma', np.full(2 * w, .5), np.full(2 * w, .5)), f, BLANCO)

    def guardar(s, sal):
        v, n, uv, t = map(np.array, (s.v, s.n, s.uv, s.t))
        # Orientación coherente con la normal.
        g = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        mal = np.einsum('ij,ij->i', g, n[t].mean(1)) < 0
        t[mal] = t[mal][:, ::-1]
        ar = np.linalg.norm(g, axis=1)
        k = ar > 1e-10
        t, z = t[k], np.array(s.z)[k]
        W = np.zeros((len(v), 28))
        W[:, s.h] = 1
        np.savez(f'{sal}/{s.nombre}.npz', v=v, N=n, W=W, t=t, uv=uv[t], zona=z, pieza=np.zeros(len(t), int))
        print(s.nombre, len(t), 'triángulos', v.min(0).round(2), v.max(0).round(2))


def maleta(nombre, w, h, d):
    p = Pieza(nombre, 'maleta')
    T = .985
    y0 = -T + .045
    p.caja((0, y0 + h / 2, -.012 - d / 2), (w, h, d), .045, 'casco', 'canto', 'tapa')
    for x in (-1, 1):
        p.tubo([(x * w * .24, y0 + h - .02, -.030), (x * w * .24, -.012, -.004)], .0075, 'metal', 4)
        for z in (-.045, -d + .02):
            p.rueda((x * (w / 2 - .045), -T, z), .042, .030, 'rueda2', 8)
            p.caja((x * (w / 2 - .045), -T + .046, z), (.055, .04, .06), 0, 'negro', zona=BLANCO)
    p.caja((0, 0, -.004), (w * .48 + .03, .026, .032), .010, 'negro', zona=BLANCO, seg=1)
    p.caja((0, y0 + h + .016, -.012 - d / 2), (.15, .02, .035), .008, 'negro', zona=BLANCO, seg=1)
    return p


def mochila():
    p = Pieza('mochila', 'mochila')
    p.caja((0, -.055, -.085), (.305, .45, .17), .055, 'mochila', 'lona', 'lona', panza=.03, estrecha=.16, seg=2)
    p.caja((0, -.13, -.195), (.215, .19, .055), .024, 'lona', 'lona', 'lona', panza=.01, seg=1)
    p.tubo([(-.035, .165, -.06), (-.03, .20, -.055), (.03, .20, -.055), (.035, .165, -.06)], .007, 'negro', 4)
    return p


def bolso():
    p = Pieza('bolso', 'bolso')
    # Plano del bolso pegado a la cadera: el frente mira a +X.
    q = Pieza('x', 'bolso')
    q.caja((0, -.12, 0), (.30, .23, .10), .028, 'bolso', 'lona', 'lona', panza=0, estrecha=.10, seg=1)
    v = np.array(q.v)
    n = np.array(q.n)
    g = lambda a: np.stack([-a[:, 2], a[:, 1], a[:, 0]], 1)
    p.caras(g(v) + [.055, 0, 0], g(n), q.uv, q.t, ACENTO)
    return p


def movil():
    p = Pieza('movil', 'objeto')
    p.caja((0, 0, 0), (.073, .150, .009), 0, 'negro', zona=BLANCO)
    a = np.array([[-.0345, -.073, .0052], [.0345, -.073, .0052], [.0345, .073, .0052], [-.0345, .073, .0052]])
    p.caras(a, [[0, 0, 1]] * 4, p.rec('pantalla', np.array([0, 1, 1, 0]), np.array([0, 0, 1, 1])), [[0, 1, 2], [0, 2, 3]], BLANCO)
    return p


def baston():
    p = Pieza('baston', 'objeto')
    p.tubo([(0, -.85, 0), (0, -.80, 0)], .013, 'goma', 6, tapas=True)
    p.tubo([(0, -.81, 0), (0, -.03, 0), (0, -.004, .004)], .0095, 'negro', 6)
    p.tubo([(0, .004, -.055), (0, .008, -.02), (0, .004, .02), (0, -.004, .06)], .0125, 'carga', 6, zona=ACENTO, tapas=True)
    return p


def silla():
    p = Pieza('silla', 'base')
    rz, R_ = .01, .305
    for x in (-1, 1):
        p.rueda((x * .295, R_, rz), R_, .032, 'rueda', 20)
        p.tubo([(x * .322, R_ + .268 * np.sin(a), rz + .268 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 17)], .008, 'metal', 4)
        p.rueda((x * .215, .072, .44), .072, .03, 'rueda2', 10)
        p.tubo([(x * .215, .15, .44), (x * .215, .28, .42)], .012, 'metal', 5)
        p.tubo([(x * .225, .97, -.31), (x * .225, .955, -.225), (x * .225, .46, -.205), (x * .225, .44, .36), (x * .20, .36, .43), (x * .185, .17, .56)], .012, 'metal', 5)
        p.tubo([(x * .225, .972, -.34), (x * .225, .965, -.27)], .017, 'goma', 5, tapas=True)
        p.tubo([(x * .225, .28, -.20), (x * .225, .27, .42)], .012, 'metal', 5)
        p.caja((x * .245, .555, .06), (.012, .17, .33), .005, 'lona', zona=ACENTO, seg=1)
        p.caja((x * .245, .66, .05), (.045, .026, .27), .01, 'negro', zona=BLANCO, seg=1)
        p.caja((x * .10, .125, .60), (.145, .012, .19), 0, 'negro', zona=BLANCO)
    p.caja((0, .475, .08), (.43, .055, .46), .02, 'lona', zona=ACENTO, seg=1)
    p.caja((0, .705, -.215), (.44, .43, .026), .01, 'lona', zona=ACENTO, seg=1)
    p.tubo([(-.225, .30, -.02), (.225, .30, -.02)], .012, 'metal', 5)
    return p


def carrito():
    p = Pieza('carrito', 'base')
    p.tubo([(-.26, 1.02, .02), (.26, 1.02, .02)], .017, 'carga', 6, zona=ACENTO, tapas=True)
    for x in (-1, 1):
        p.tubo([(x * .26, 1.02, .02), (x * .27, .93, .08), (x * .26, .22, .20), (x * .17, .20, .95)], .014, 'metal', 5)
        p.rueda((x * .24, .085, .22), .085, .04, 'rueda2', 10)
        p.tubo([(x * .24, .085, .22), (x * .25, .22, .22)], .012, 'metal', 4)
    p.rueda((0, .085, .90), .085, .04, 'rueda2', 10)
    p.tubo([(0, .10, .90), (0, .20, .90)], .014, 'metal', 4)
    p.caja((0, .21, .58), (.46, .022, .76), 0, 'metal', zona=BLANCO)
    for y in (.45, .72):
        p.tubo([(-.255, y, .20 - (y - .2) * .15), (.255, y, .20 - (y - .2) * .15)], .010, 'metal', 4)
    p.caja((0, .34, .56), (.50, .235, .68), .04, 'tapa', 'canto', 'casco', seg=1)
    p.caja((-.02, .555, .50), (.44, .19, .52), .04, 'tapa', 'canto', 'casco', zona=5, seg=1)
    p.caja((0, .85, .10), (.40, .18, .012), 0, 'blanco', zona=ACENTO)
    return p


if __name__ == '__main__':
    sal = sys.argv[1]
    tesela(sal)
    for p in (maleta('maleta', .37, .55, .23), maleta('maletaG', .47, .72, .29), mochila(), bolso(), movil(), baston(), silla(), carrito()):
        p.guardar(sal)
