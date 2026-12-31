"""Interiores que se ven por la ventana, en malla barata: suelo, paredes con
sus huecos, techo con tira de luz, butacas, mesas, maleteros y puesto de mando."""
import numpy as np
from _malla import Malla


def butaca(m, x, y, z, sentido=1, ancho=.47, alto=1.16, mat='tapizado:asiento', cabezal='tapizado:asiento2', brazo=True):
    """Butaca con el respaldo inclinado. sentido=+1 mira hacia el morro (−z)."""
    s = sentido
    m.caja(x, y + .40, z - s * .06, ancho, .13, .47, mat)
    m.caja(x, y + .18, z, ancho * .5, .32, .22, 'gris_oscuro')
    m.caja(x, y + .40 + (alto - .40) / 2, z + s * .245, ancho, alto - .40, .11, mat, giro=(s * 13, 0, 0))
    m.caja(x, y + alto - .11, z + s * .315, ancho * .86, .20, .10, cabezal, giro=(s * 13, 0, 0))
    if brazo:
        m.caja(x + ancho / 2 + .025, y + .61, z - s * .03, .05, .05, .38, 'gris_oscuro')


def _anchos(v, z, ys, grosor):
    """Semiancho interior a cada altura en la cota z (también en el morro)."""
    c = v.piel
    t = np.linspace(0, 1, 801)
    u = float(np.clip(c.morro.u_de_z(z), c.u0, c.u1)) if c.morro.largo else z
    q = c.morro.punto(np.full(801, u), t)
    k = int(np.argmax(q[:, 1] > q[0, 1] + 1e-6))
    y = np.maximum.accumulate(q[k:, 1]) + np.arange(801 - k) * 1e-9
    return np.maximum(np.interp(ys, y, q[k:, 0]) - grosor, .05)


def interior_viajeros(v, z0, z1, suelo=1.25, techo=3.28, ventanas=(1.95, 2.79), huecos=None, dist='2+2', paso=.92, giro_centro=True,
                      mesas=(), maletero=True, luz=True, filas=None, grosor=.095, tabiques=(), asiento=.47, alto_butaca=1.16,
                      espacio_mesa=1.95):
    """Sala de viajeros entre z0 y z1. Sigue el estrechamiento del morro.
      ventanas  (y0, y1) del hueco visto desde dentro
      huecos    [(z0, z1), …] de cada ventana; None = banda corrida
      dist      '2+2', '2+1', '3+2', o 'metro' (asientos longitudinales)
      mesas     z de las mesas (cuatro plazas enfrentadas)
      filas     lista propia [(z, sentido)…] si no vale el reparto automático"""
    m = Malla()
    if v.lejano:
        return m
    lm = v.piel.morro.largo
    est = [z0] + [z for z in np.arange(z0 + .6, min(lm, z1) - .3, .6)] + ([lm] if z0 < lm < z1 - .1 else []) + [z1]

    def alturas(z):
        """La sección interior a la cota z: (x, y) de suelo a techo."""
        cima = float(v.piel.S(np.array([v.piel.morro.u_de_z(z) if lm else z]), np.array([1.]))[0, 1])
        te = min(techo, cima - .16)
        y = np.array([suelo, min(ventanas[0] - .03, te - .5), min(ventanas[1] + .03, te - .2), te - .14, te])
        x = _anchos(v, z, y, grosor)
        x[-1] = max(.1, min(x[-1], x[-2]) - .22)
        return x, y
    S = [alturas(z) for z in est]
    p, q = 'tapizado:pared', 'tapizado:suelo'
    huecos_ = sorted(huecos) if huecos is not None else [(z0, z1)]

    def tira(i0, f0, i1, f1, s, mat, tapa=False):
        """Banda longitudinal entre dos puntos de la sección, en el lado s."""
        P = []
        for (x, y), z in zip(S, est):
            xa = [x[0], x[1], x[2], x[3], x[4], x[4] * .5, 0.]
            ya = [y[0], y[1], y[2], y[3], y[4], y[4] + .04, y[4] + .05]
            P += [(s * xa[i0] * f0, ya[i0], z), (s * xa[i1] * f1, ya[i1], z)]
        F = []
        for k in range(len(est) - 1):
            a, b, c, d = 2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2
            if tapa:                              # la pared entre ventanas
                F_ = []
                za, zb = est[k], est[k + 1]
                u = za
                for h0, h1 in huecos_ + [(zb, zb)]:
                    if h0 > u + .02 and u < zb - .02:
                        e = min(h0, zb)
                        r = [np.array(P[a]) + (np.array(P[d]) - P[a]) * ((g - za) / (zb - za)) for g in (u, e)]
                        t = [np.array(P[b]) + (np.array(P[c]) - P[b]) * ((g - za) / (zb - za)) for g in (u, e)]
                        w = [r[0], t[0], t[1], r[1]]
                        m.cuadro(w if s < 0 else w[::-1], mat)
                    u = max(u, h1)
                continue
            F += [[a, b, c], [a, c, d]] if s < 0 else [[a, c, b], [a, d, c]]
        if F:
            m.poner(P, F, mat, angulo=25)
    for s in (-1, 1):
        tira(0, 1, 1, 1, s, p)
        tira(2, 1, 3, 1, s, p)
        tira(3, 1, 4, 1, s, p)
        tira(4, 1, 5, 1, s, p)
        tira(5, 1, 6, 1, s, 'interior_luz' if luz else p)
        tira(1, 1, 2, 1, s, p, True)
        P = [(s * x[0] * f, y[0], z) for (x, y), z in zip(S, est) for f in (0, 1)]
        F = [f for k in range(len(est) - 1) for f in ([2 * k, 2 * k + 3, 2 * k + 1], [2 * k, 2 * k + 2, 2 * k + 3])]
        m.poner(P, F if s > 0 else np.array(F)[:, ::-1], q, angulo=25)
    W = float(min(x[1] for x, _ in S)) if lm <= z0 else None
    ancho = lambda z: W if W else float(_anchos(v, z, np.array([1.8]), grosor)[0])
    for z in (z0, z1) + tuple(tabiques):
        x, y = alturas(z)
        P = np.array([(-x[1], suelo, z), (x[1], suelo, z), (x[3], y[3], z), (x[4], y[4], z), (-x[4], y[4], z), (-x[3], y[3], z)])
        F = np.array([[0, i, i + 1] for i in range(1, 5)])
        m.poner(P, F, 'tapizado:mesa', angulo=5)
        m.poner(P, F[:, ::-1], 'tapizado:mesa', angulo=5)
    if maletero:
        x, y = S[-1]
        ym, xm = y[4] - .42, x[3] - .02
        for s in (-1, 1):
            m.caja(s * (xm - .22), ym, (z0 + z1) / 2, .46, .035, z1 - z0 - .3, 'gris_claro')
            if luz:
                m.cuadro([(s * (xm - .44), ym - .022, z0 + .2), (s * (xm - .36), ym - .022, z0 + .2), (s * (xm - .36), ym - .022, z1 - .2), (s * (xm - .44), ym - .022, z1 - .2)][::s], 'interior_luz')
            if v.cerca:
                rng = np.random.default_rng(int(z0 * 100) + 7 + s)
                for zz in np.arange(z0 + .8, z1 - .6, 1.7):      # equipajes
                    if rng.random() < .6:
                        t = int(rng.choice([0x2b3a52, 0x6a2430, 0x3c3f44, 0x7b6a4e, 0x1d5a57]))
                        m.caja(s * (xm - .22), ym + .15, zz + rng.random() * .5, .36, .24, .5 + .2 * rng.random(), 'gris_oscuro', tinte=t)
    # butacas
    if v.cerca:
        izq, der = ([int(n) for n in dist.split('+')] if '+' in dist else (0, 0))
        if '+' in dist:
            if filas is None:
                filas, cen = [], (z0 + z1) / 2
                zz = z0 + .65
                mesas = sorted(mesas)
                while zz < z1 - .55:
                    cerca_mesa = [t for t in mesas if abs(t - zz) < espacio_mesa / 2 + .25]
                    if cerca_mesa:
                        t = cerca_mesa[0]
                        filas += [(t - espacio_mesa / 2 + .12, -1), (t + espacio_mesa / 2 - .12, 1)]
                        zz = t + espacio_mesa / 2 - .12 + paso
                        continue
                    filas.append((zz, 1 if (zz > cen or not giro_centro) else -1))
                    zz += paso
            for zz, s in filas:
                w = min(ancho(zz - .3), ancho(zz + .3)) if lm > z0 else ancho(zz)
                for lado, n in ((-1, izq), (1, der)):
                    for i in range(n):
                        x = w - .05 - asiento * (i + .5) - .035 * i
                        if x > asiento * .5 + .1:
                            butaca(m, lado * x, suelo, zz, s, asiento - .02, alto_butaca, brazo=i == n - 1)
            for t in mesas:
                for lado, n in ((-1, izq), (1, der)):
                    w = asiento * n - .05
                    m.caja(lado * (ancho(t) - .04 - w / 2), suelo + .72, t, w, .035, .62, 'tapizado:mesa')
                    m.caja(lado * (ancho(t) - .10), suelo + .36, t, .06, .70, .30, 'gris_claro')
        elif dist == 'metro':
            for lado in (-1, 1):
                for a, b in (filas or [(z0 + .4, z1 - .4)]):
                    w = ancho((a + b) / 2)
                    m.caja(lado * (w - .24), suelo + .42, (a + b) / 2, .44, .08, b - a, 'tapizado:asiento')
                    m.caja(lado * (w - .05), suelo + .78, (a + b) / 2, .07, .62, b - a, 'tapizado:asiento')
    m.marcar(interior=True)
    v.malla.añadir(m)
    return m


def vestibulo(v, z0, z1, suelo, techo=3.25, grosor=.10, barras_=True, luz=True, pared='tapizado:pared', papelera=True, puerta_sala=(1, 1)):
    """Plataforma: suelo, tabiques con puerta de vidrio a la sala, techo con
    foco, pasamanos junto a las puertas y papelera."""
    m = Malla()
    if v.cerca:
        c = v.piel
        y = np.linspace(suelo, techo, 7)
        x = np.minimum(c.seccion(c.seccion.t_de_y(np.minimum(y, v.alto - .05)))[:, 0] - grosor, 9)
        m.cuadro([(-x[0], suelo, z0), (-x[0], suelo, z1), (x[0], suelo, z1), (x[0], suelo, z0)], 'tapizado:suelo')
        q = [(-x[-1], techo, z0), (x[-1], techo, z0), (x[-1], techo, z1), (-x[-1], techo, z1)]
        m.cuadro(q, pared, doble=True)
        if luz:
            m.caja(0, techo - .008, (z0 + z1) / 2, .55, .016, min(.5, z1 - z0 - .2), 'interior_luz')
        pol = [(-a, b) for a, b in zip(x, y)] + [(a, b) for a, b in zip(x[::-1], y[::-1])]
        pol = np.array(pol[::-1])
        for z, s, pu in ((z0, 1, puerta_sala[0]), (z1, -1, puerta_sala[1])):
            if pu is None:
                # Coches urbanos de salones abiertos, sin mampara divisoria.
                continue
            ag = [np.array([(-.42, suelo + .001), (.42, suelo + .001), (.42, suelo + 1.98), (-.42, suelo + 1.98)])] if pu else []
            m.prisma(pol, 'z', z - .02, z + .02, pared, agujeros=[a[::-1] for a in ag])
            if pu:
                m.cuadro([(-.42, suelo, z), (.42, suelo, z), (.42, suelo + 1.98, z), (-.42, suelo + 1.98, z)][::-s], 'vidrio_claro', doble=True)
                m.caja(0, suelo + 1.0, z + s * .02, .035, .5, .03, 'aluminio')
        pu = [p for p in v.ficha['puertas'] if z0 <= p['z'] <= z1]
        for p in pu:
            w = p['ancho'] / 2
            # La hoja enrasada llega más alto que el falso techo y más bajo
            # que el piso del coche. Cerrar ambos retornos evita ver a través
            # del coche cuando la hoja está abierta.
            def retorno(ya, yb, lado):
                if yb - ya < .001:
                    return
                ya, yb = max(.26, ya), min(v.alto - .04, yb)
                y_med = (ya + yb) / 2
                xx = c.seccion(c.seccion.t_de_y(np.array([ya, yb])))[:, 0] - .095
                a, b = p['z'] - w, p['z'] + w
                borde = [(lado * xx[0], ya, a), (lado * xx[1], yb, a), (lado * xx[1], yb, b), (lado * xx[0], ya, b)]
                m.cuadro(borde, 'tapizado:pared', doble=True)
                m.caja(lado * (xx.mean() + .008), y_med, p['z'], .016, (yb - ya) * .68, 2 * w - .03, 'gris_oscuro')
            for lado in {'ambos': (1, -1), 'derecho': (1,), 'izquierdo': (-1,)}[p['lados']]:
                retorno(techo, p['y1'], lado)
                retorno(p['y0'], suelo, lado)
                # pared a los lados del hueco
                for a, b in ((z0, p['z'] - w), (p['z'] + w, z1)):
                    if b - a < .02:
                        continue
                    for i in range(6):
                        r = [(lado * x[i], y[i], a), (lado * x[i + 1], y[i + 1], a), (lado * x[i + 1], y[i + 1], b), (lado * x[i], y[i], b)]
                        m.cuadro(r if lado < 0 else r[::-1], pared, doble=True)
                xx = lado * (x[2] - .06)
                if barras_:
                    for s in (-1, 1):
                        zz = p['z'] + s * (w + .05)
                        m.tubo([(xx + lado * .05, suelo + .75, zz), (xx, suelo + .80, zz), (xx, suelo + 1.65, zz), (xx + lado * .05, suelo + 1.70, zz)], .015, 'tapizado:pasamanos', 6)
                m.caja(lado * (x[0] + .02), suelo + .006, p['z'], .16, .012, 2 * w, 'antideslizante')
                m.caja(lado * (x[0] - .036), suelo + .013, p['z'], .028, .003, 2 * w - .04, 'amarillo')
                # Pasamanos curvos accesibles desde el borde del andén.
                for s in (-1, 1):
                    zz = p['z'] + s * (w - .072)
                    pts = [(xx, suelo + a, zz + s * b) for a,b in
                           ((.58,.13),(.63,.035),(.70,0),(1.54,0),(1.62,.035),(1.68,.13))]
                    m.tubo(pts,.019, 'aluminio', 8)
                    for q in (pts[0],pts[-1]):
                        m.cilindro(q, (q[0] + lado * .075, q[1], q[2]), .031, 'gris_oscuro', 8)
                # Dos luminarias bajo el dintel, a la altura de la entrada.
                m.caja(lado * (x[-1] - .09), techo - .032, p['z'], .11, .055, w * 1.24, 'gris_oscuro')
                m.caja(lado * (x[-1] - .085), techo - .061, p['z'], .065, .008, w * 1.15, 'interior_luz')
        # Extintor con soporte metálico en el rincón interior de la plataforma.
        if papelera and z1 - z0 > 1.10:
            xx, zz = .79, z1 - .147
            m.caja(xx, suelo + .52, zz + .076, .21, .53, .048, 'gris_oscuro')
            m.cilindro((xx, suelo + .19, zz), (xx, suelo + .66, zz), .076, 'rojo', 12)
            m.cilindro((xx, suelo + .66, zz), (xx, suelo + .71, zz), .076, 'rojo', 12, r2=.036)
            m.caja(xx, suelo + .735, zz, .145, .034, .05, 'gris_oscuro')
            m.caja(xx, suelo + .53, zz - .074, .076, .09, .009, 'blanco')
            m.cilindro((xx, suelo + .33, zz), (xx, suelo + .38, zz), .079, 'aluminio', 12)
            m.tubo([(xx, suelo + .70, zz), (xx - .096, suelo + .74, zz), (xx - .107, suelo + .32, zz)], .012, 'goma', 5)

        m.marcar(interior=True)
        v.malla.añadir(m)
    return m


def barras(v, zs, suelo=1.0, techo=3.1, xs=(-.45, .45), mat='tapizado:pasamanos', horizontal=True):
    """Barras de agarre de cercanías."""
    m = Malla()
    if not v.cerca:
        return m
    for z in zs:
        for x in xs:
            m.cilindro((x, suelo, z), (x, techo, z), .017, mat, 6, tapas=False)
    if horizontal and len(zs) > 1:
        for x in xs:
            m.cilindro((x, techo - .25, min(zs)), (x, techo - .25, max(zs)), .015, mat, 6, tapas=False)
    m.marcar(interior=True)
    v.malla.añadir(m)
    return m


def cabina(v, z0, z1, suelo=1.45, ancho=1.0, pupitre=2.0, asiento_z=None, techo=None, mat='gris_oscuro', x_asiento=0.):
    """Puesto de conducción: suelo, tabique trasero, pupitre con pantallas,
    palancas y butaca. z0 = frente del pupitre, z1 = tabique."""
    m = Malla()
    if not v.cerca:
        return m
    m.cuadro([(-ancho, suelo, z0 - .1), (-ancho, suelo, z1), (ancho, suelo, z1), (ancho, suelo, z0 - .1)], 'negro')
    te = techo or (v.alto - .35)
    y = np.linspace(suelo, te, 5)
    xs = _anchos(v, z1, y, .09)
    P = np.array([(-a, b, z1) for a, b in zip(xs, y)] + [(a, b, z1) for a, b in zip(xs[::-1], y[::-1])])
    F = np.array([[0, i, i + 1] for i in range(1, len(P) - 1)])
    m.poner(P, F, 'gris_oscuro', angulo=5)
    m.poner(P, F[:, ::-1], 'gris_oscuro', angulo=5)
    zp = z0 + .30
    m.prisma([(z0, suelo), (z0 + .5, suelo), (z0 + .52, pupitre - .16), (z0 + .66, pupitre - .10), (z0 + .64, pupitre - .06), (z0 + .26, pupitre), (z0 + .16, pupitre + .10), (z0, pupitre + .10)],
             'x', -ancho * .8, ancho * .8, mat, bisel=.02)
    for i, x in enumerate((-.42, -.14, .14, .42)):
        m.caja(x, pupitre + .055, zp - .085, .23, .16, .02, 'negro', giro=(-38, 0, 0))
        m.caja(x, pupitre + .064, zp - .076, .19, .125, .008, 'vidrio_oscuro' if i % 2 else 'interior_luz', giro=(-38, 0, 0))
    for x in (-.55, .52):
        m.cilindro((x, pupitre - .08, z0 + .54), (x, pupitre + .05, z0 + .52), .014, 'aluminio', 6)
        m.esfera(x, pupitre + .06, z0 + .52, .025, .025, .025, 'negro', 8, 4)
    butaca(m, x_asiento, suelo - .05, asiento_z or (z0 + 1.15), 1, .52, 1.2, 'gris_oscuro', 'negro')
    m.marcar(interior=True)
    v.malla.añadir(m)
    return m
