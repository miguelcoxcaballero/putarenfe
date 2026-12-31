"""Rodadura: ruedas torneadas, ejes, y bogies por familias. Todo a escala real y
con el origen en el centro del bogie (z = 0) y la cabeza del carril (y = 0).

Los ejes montados (`eje_montado`) son piezas aparte, con el origen en su centro,
para que el visor los haga girar. `Vehiculo.bogie` los coloca con `ejes`."""
import math
import numpy as np
from _malla import Malla, rect, radios, _base

VIA = {1435: .7175, 1668: .834, 1000: .5}


def rueda(r=.46, ancho=.135, via=1435, disco=False, n=26, tornillos=True, cubo=.105, mat='rueda', alma=.022):
    """Rueda monobloque torneada, a la derecha (+x). `disco`: frenos en el alma."""
    m = Malla()
    x0 = VIA[via] - .0325                       # cara interior (entre caras 1360 mm en vía UIC)
    x1 = x0 + ancho
    b = .055                                    # espesor de la llanta
    xm = (x0 + x1) / 2
    # pestaña y rodadura; brilla lo que toca el carril
    m.torno([(r + .010, x0), (r + .029, x0 + .013), (r + .004, x0 + .034)], 'x', (0, 0, 0), mat, n, angulo=60)
    m.torno([(r + .004, x0 + .034), (r - .001, x1 - .012), (r - .010, x1)], 'x', (0, 0, 0), 'rodadura', n, angulo=60)
    rd, ri = r - b - .030, cubo + .070
    if disco:
        xd = xm + alma + .036
        m.torno([(r - .010, x1), (r - b, x1), (r - b - .010, xm + alma), (rd, xm + alma)], 'x', (0, 0, 0), mat, n, angulo=30)
        m.torno([(rd, xm + alma), (rd, xd), (ri, xd), (ri, xm + alma + .012)], 'x', (0, 0, 0), 'acero', n, angulo=30)
        m.torno([(ri, xm + alma + .012), (cubo, xm + .035), (cubo, x1 + .015), (0, x1 + .02)], 'x', (0, 0, 0), mat, 18, angulo=30)
        if tornillos:
            rt = (ri + rd) / 2 - .01
            m.tornillos([(xd, rt * math.cos(a), rt * math.sin(a)) for a in np.arange(9) * 2 * np.pi / 9], (1, 0, 0), .013, .009, 'acero_oscuro')
    else:
        m.torno([(r - .010, x1), (r - b, x1), (r - b - .022, xm + alma), (cubo + .05, xm + alma + .012), (cubo, x1 + .006), (cubo - .012, x1 + .02), (0, x1 + .02)],
                'x', (0, 0, 0), mat, n, angulo=30)
    m.torno([(0, x0 - .02), (cubo, x0 - .02), (cubo + .03, xm - alma), (r - b - .02, xm - alma), (r - b, x0), (r + .010, x0)], 'x', (0, 0, 0), mat, 14, angulo=30)
    return m


def eje_montado(r=.46, via=1435, discos_rueda=False, discos_eje=0, r_disco=.32, reductora=False, nivel='cerca', mangueta=.17, ancho=.135):
    """Eje completo con origen en su centro. Es la pieza que gira."""
    m = Malla()
    if nivel == 'lejano':
        return m
    if nivel == 'medio':
        x = VIA[via] - .03
        m.torno([(0, x), (r, x), (r, x + ancho), (r - .06, x + ancho), (r - .08, x + ancho - .03), (0, x + ancho - .03)], 'x', (0, 0, 0), 'rueda', 14)
        return m.simetrica()
    m.añadir(rueda(r, ancho, via, disco=discos_rueda, tornillos=discos_rueda))
    m = m.simetrica()
    xi = VIA[via] - .05
    m.cilindro((-xi, 0, 0), (xi, 0, 0), .087, 'acero_oscuro', 10, tapas=False)
    m.cilindro((xi + ancho, 0, 0), (xi + ancho + mangueta, 0, 0), .065, 'acero_oscuro', 12)
    m.cilindro((-xi - ancho - mangueta, 0, 0), (-xi - ancho, 0, 0), .065, 'acero_oscuro', 12)
    for i in range(discos_eje):
        x = (i - (discos_eje - 1) / 2) * min(.36, 1.15 / max(1, discos_eje))
        for s in (-1, 1):
            pf = [(.10, x + s * .055), (r_disco, x + s * .055), (r_disco, x + s * .022)]
            m.torno(pf if s < 0 else pf[::-1], 'x', (0, 0, 0), 'acero', 20)
        m.torno([(r_disco - .02, x - .022), (r_disco - .02, x + .022)], 'x', (0, 0, 0), 'acero_oscuro', 12)
    if reductora:
        m.torno([(.1, .18), (.16, .18), (.16, .34), (.1, .34)], 'x', (0, 0, 0), 'acero_oscuro', 14)
    return m


# --- piezas de bogie --------------------------------------------------------
def caja_grasa(z, y, x, r=.15, fondo=.17, mat='gris_bogie', tapa='gris_bogie', tornillos=6):
    """Caja de grasa cilíndrica con tapa atornillada. x = cara exterior."""
    m = Malla()
    m.torno([(r, x - fondo), (r, x - .045), (r * .97, x - .03), (r * .80, x - .028), (r * .74, x), (0, x)],
            'x', (0, y, z), mat, 16, angulo=30)
    if tornillos:
        k = np.arange(tornillos) * 2 * np.pi / tornillos + .3
        m.tornillos([(x - .028, y + r * .885 * math.cos(a), z + r * .885 * math.sin(a)) for a in k], (1, 0, 0), .015, .013, 'laton')
    return m


def amortiguador(p, q, r=.045, mat='gris_equipo', vastago='acero', silent=True, n=None):
    """Amortiguador hidráulico: cuerpo, camisa, vástago y ojos con silentbloc."""
    m = Malla()
    n = n or (14 if r >= .05 else 9)
    p, q = np.asarray(p, float), np.asarray(q, float)
    d = (q - p) / np.linalg.norm(q - p)
    L = np.linalg.norm(q - p)
    o = Malla().torno([(0, .05), (r * .82, .05), (r * .82, L * .5), (r, L * .5), (r, L - .07), (0, L - .07)], 'z', (0, 0, 0), mat, n)
    R = _base(d)
    for t in o.trozos:
        t.P, t.N = t.P @ R.T + p, t.N @ R.T
        m.trozos.append(t)
    m.cilindro(p, q, r * .33, vastago, 6, tapas=False)
    if silent:
        for e in (p, q):
            m.cilindro(e - np.array([.045, 0, 0]), e + np.array([.045, 0, 0]), r * .72, 'gris_oscuro', 8)
    return m


def larguero(perfil, x, espesor, mat='gris_bogie', bisel=.012):
    """Viga lateral: perfil [(z, y, radio)…] extruido en x (cajón soldado)."""
    return Malla().prisma(radios(perfil, 2), 'x', x - espesor / 2, x + espesor / 2, mat, bisel=bisel, angulo=32)


def _simetrico_z(perfil):
    p = [q if len(q) > 2 else (*q, 0.) for q in perfil]
    r = [(-z, y, c) for z, y, c in p if z > 1e-6][::-1]
    return p + r[:]


def bogie_sf500(motor=True, r=.46, empate=2.5, nivel='cerca'):
    """Bogie Siemens SF 500 (ICE 3 / Velaro E, serie 103). Medido sobre fotos
    laterales con la cota de pivotes a la vista: bastidor exterior rebajado,
    brazos de guiado, doble antilazo y muelles primarios sobre la caja."""
    m, e = Malla(), empate / 2
    if nivel == 'lejano':
        return m.caja(0, .50, 0, 2.2, .52, 3.2, 'bajo')
    if nivel == 'medio':
        for s in (-1, 1):
            m.prisma([(-e - .3, .62), (-.7, .60), (-.45, .36), (.45, .36), (.7, .60), (e + .3, .62), (e + .3, .86), (-e - .3, .86)], 'x', s * .98 - .07, s * .98 + .07, 'gris_bogie')
            for z in (-e, e):
                m.cilindro((s * .92, .46, z), (s * 1.10, .46, z), .15, 'gris_bogie', 8)
        m.caja(0, .62, 0, 1.7, .3, 2.2, 'bajo')
        return m
    d = Malla()                                         # lado derecho; luego se refleja
    # largueros en cuello de cisne
    d.añadir(larguero([(-e - .36, .80, .05), (-e - .34, .70, .03), (-e - .02, .715, .1), (-.80, .70, .16), (-.55, .40, .16), (-.36, .345, .08),
                       (.36, .345, .08), (.55, .40, .16), (.80, .70, .16), (e + .02, .715, .1), (e + .34, .70, .03), (e + .36, .80, .05),
                       (e + .16, .865, .1), (.92, .87, .2), (.62, .62, .2), (.42, .565, .12), (-.42, .565, .12), (-.62, .62, .2), (-.92, .87, .2), (-e - .16, .865, .1)],
                      .955, .17))
    for s in (-1, 1):
        z = s * e
        d.añadir(caja_grasa(z, r, 1.135, .165, .20))
        # cuerpo de la caja y brazo de guiado hacia el centro
        d.prisma(radios([(z + s * .20, r - .10, .03), (z + s * .20, r + .12, .04), (z - s * .16, r + .13, .03), (z - s * .30, r + .075, .03), (z - s * .56, r + .07, .02),
                         (z - s * .70, r + .02, .05), (z - s * .70, r - .06, .05), (z - s * .55, r - .075, .02), (z - s * .28, r - .06, .03), (z - s * .15, r - .13, .03)], 2),
                 'x', .93, 1.045, 'gris_bogie', bisel=.012, angulo=32)
        d.prisma(radios([(z - s * .30, r + .035, .015), (z - s * .52, r + .035, .015), (z - s * .52, r - .03, .015), (z - s * .30, r - .03, .015)], 2),
                 'x', 1.03, 1.052, 'gris_oscuro')
        d.cilindro((.90, r - .015, z - s * .66), (1.10, r - .015, z - s * .66), .062, 'acero_oscuro')
        d.añadir(larguero([(z - s * .80, .60, .02), (z - s * .80, .40, .03), (z - s * .58, .38, .03), (z - s * .56, .60, .02)][::s], .955, .19, 'gris_bogie', .01))
        # muelle primario con su cazoleta y amortiguador vertical
        d.muelle(1.0, r + .16, .80, z, .125, .032, 4.0, 'gris_oscuro')
        d.cilindro((1.0, r + .125, z), (1.0, r + .165, z), .15, 'gris_bogie')
        d.cilindro((1.0, .795, z), (1.0, .83, z), .15, 'gris_bogie')
        d.añadir(amortiguador((1.06, r + .02, z + s * .245), (1.06, .84, z + s * .245), .036, 'gris_oscuro'))
        d.caja(1.03, r + .02, z + s * .215, .08, .06, .08, 'gris_bogie')
        # latiguillos del captador de velocidad y de la puesta a tierra
        d.tubo([(1.14, r - .05, z + s * .05), (1.17, r - .20, z + s * .16), (1.10, r - .22, z + s * .32), (1.02, .60, z + s * .40)], .012, 'cable', 5, blando=2)
        # pinzas y timonería de freno por dentro
        d.caja(.55, .52, z - s * .40, .30, .20, .13, 'gris_oscuro', bisel=.02)
        d.caja(.55, .47, z - s * .30, .06, .16, .16, 'acero_oscuro')
        d.caja(.66, .47, z - s * .30, .05, .16, .16, 'acero_oscuro')
    # mangueras de los motores: comba roja y negra por delante del eje
    d.tubo([(1.02, .78, -e - .34), (1.12, .50, -e - .44), (1.13, .34, -e - .30), (1.13, .33, -e - .02), (1.12, .52, -e + .16), (1.02, .76, -e + .20)], .019, 'cable_rojo', 5, blando=3)
    d.tubo([(1.04, .78, -e - .24), (1.15, .46, -e - .40), (1.16, .30, -e - .22), (1.15, .32, -e + .06), (1.13, .54, -e + .24), (1.02, .76, -e + .28)], .016, 'cable', 5, blando=3)
    d.tubo([(1.0, .50, -.62), (1.06, .30, -.45), (1.0, .28, -.2), (.95, .46, -.05)], .017, 'cable_rojo', 5, blando=3)
    # doble amortiguador antilazo con su ménsula
    for y in (.665, .555):
        d.añadir(amortiguador((1.165, y, -.30), (1.165, y - .015, .50), .060, 'gris_equipo', 'acero'))
    d.prisma(radios([(-.40, .45, .02), (-.22, .45, .02), (-.20, .74, .02), (-.16, .86, .01), (-.46, .86, .01), (-.42, .74, .02)], 2), 'x', 1.05, 1.20, 'gris_bogie', bisel=.012)
    for y in (.52, .61, .71):
        d.caja(1.205, y, -.31, .012, .045, .10, 'gris_oscuro')
    d.prisma(radios([(.44, .42, .02), (.56, .42, .02), (.56, .70, .02), (.44, .70, .02)], 2), 'x', 1.03, 1.12, 'gris_bogie', bisel=.01)
    # barra estabilizadora y biela vertical
    d.tubo([(1.09, .88, .74), (1.09, .47, .74)], .024, 'acero_oscuro', 5)
    for y in (.47, .85):
        d.cilindro((1.04, y, .74), (1.14, y, .74), .045, 'gris_oscuro')
    d.tubo([(1.05, .47, .74), (1.05, .44, .62), (.9, .44, .60)], .026, 'gris_bogie', 5)
    # gancho de encarrilado amarillo
    d.prisma([(.62, .37), (.66, .28), (.72, .27), (.72, .32), (.80, .32), (.80, .27), (.86, .28), (.88, .37)], 'x', 1.00, 1.03, 'amarillo', bisel=.004)
    # suspensión secundaria neumática
    d.torno([(.18, .83), (.27, .85), (.30, .89), (.28, .935), (.31, .97), (.28, 1.01), (.2, 1.03)], 'y', (.98, 0, 0), 'goma', 14, angulo=60)
    # traviesas del bastidor
    d.caja(.43, .60, -.17, .88, .20, .14, 'gris_bogie', bisel=.02)
    d.caja(.43, .60, .17, .88, .20, .14, 'gris_bogie', bisel=.02)
    d.caja(.43, .76, e + .30, .95, .08, .09, 'gris_bogie')
    m.añadir(d)
    m = m.simetrica()
    if motor:
        for s in (-1, 1):
            z = s * (e - .50)
            m.cilindro((-.36, .53, z), (.24, .53, z), .245, 'gris_oscuro', 16, bisel=.03)
            m.caja(.36, .48, s * (e - .22), .20, .44, .62, 'gris_bogie', bisel=.05)
            m.caja(-.05, .79, z, .46, .08, .30, 'gris_oscuro', bisel=.02)
    m.cilindro((0, .66, 0), (0, 1.02, 0), .12, 'gris_bogie', 14, bisel=.015)
    m.tubo([(-.35, .42, -.06), (.35, .42, .06)], .035, 'acero_oscuro', 8)
    return m


def bogie_convencional(empate=2.5, r=.445, via=1435, motor=True, nivel='cerca', primaria='doble', antilazo=True, x_largo=None,
                       caida=.16, freno_rueda=True, color='gris_bogie', caja_y=None, alto=.86, patin=False):
    """Bogie de bastidor exterior en H, la base de casi todo lo demás. Se afina
    con los parámetros y añadiendo piezas:
      primaria  'doble'  dos muelles a los lados de la caja (CAF, Alstom clásico)
                'sobre'  muelle encima de la caja con brazo de guiado (Bombardier, CAF Civia, 599)
                'cuna'   ballesta de goma tipo chevron (Alstom X'Trapolis, 465)
      caida     cuánto baja el larguero en el centro
      patin     freno electromagnético de patín"""
    m, e = Malla(), empate / 2
    X = x_largo or (VIA[via] + .27)
    yc = caja_y or r
    if nivel == 'lejano':
        return m.caja(0, .5, 0, 2 * X, .5, empate + .8, 'bajo')
    if nivel == 'medio':
        for s in (-1, 1):
            m.prisma([(-e - .35, alto - .14), (-.7, alto - .16), (-.4, alto - .2 - caida), (.4, alto - .2 - caida), (.7, alto - .16), (e + .35, alto - .14), (e + .35, alto), (-e - .35, alto)],
                     'x', s * X - .07, s * X + .07, color)
            for z in (-e, e):
                m.cilindro((s * (X - .06), yc, z), (s * (X + .13), yc, z), .14, color, 8)
        m.caja(0, .62, 0, 2 * X - .3, .3, empate - .4, 'bajo')
        return m
    d = Malla()
    yb = alto - .17
    d.añadir(larguero([(-e - .40, yb + .02, .04), (-e, yb + .035, .1), (-.78, yb, .15), (-.52, yb - caida, .15), (.52, yb - caida, .15), (.78, yb, .15),
                       (e, yb + .035, .1), (e + .40, yb + .02, .04), (e + .40, alto - .02, .05), (.85, alto, .2), (.50, alto - caida * .9, .2), (-.50, alto - caida * .9, .2),
                       (-.85, alto, .2), (-e - .40, alto - .02, .05)], X, .17, color))
    for s in (-1, 1):
        z = s * e
        d.añadir(caja_grasa(z, yc, X + .16, .145, .19, color))
        if primaria == 'doble':
            d.prisma(radios([(z - .33, yc - .07, .03), (z - .14, yc - .13, .04), (z + .14, yc - .13, .04), (z + .33, yc - .07, .03), (z + .33, yc - .01, .02), (z + .15, yc + .10, .05),
                             (z - .15, yc + .10, .05), (z - .33, yc - .01, .02)], 2), 'x', X - .05, X + .10, color, bisel=.012)
            for q in (-.245, .245):
                d.muelle(X, yc + .0, yb + .03, z + q, .088, .025, 4.2, 'gris_oscuro')
                d.cilindro((X, yc - .035, z + q), (X, yc + .005, z + q), .10, color)
                d.cilindro((X, yb + .0, z + q), (X, yb + .035, z + q), .10, color)
            d.añadir(amortiguador((X + .11, yc - .02, z + s * .37), (X + .11, alto - .02, z + s * .37), .033, 'gris_equipo'))
        elif primaria == 'sobre':
            d.prisma(radios([(z + s * .18, yc - .10, .04), (z + s * .18, yc + .10, .04), (z - s * .15, yc + .11, .04), (z - s * .55, yc + .06, .04), (z - s * .62, yc - .05, .04), (z - s * .14, yc - .12, .05)], 2),
                     'x', X - .06, X + .08, color, bisel=.012)
            d.cilindro((X - .09, yc, z - s * .55), (X + .11, yc, z - s * .55), .06, 'acero_oscuro')
            d.añadir(larguero([(z - s * .46, yb + .05, .01), (z - s * .46, yc - .06, .03), (z - s * .66, yc - .07, .03), (z - s * .68, yb + .05, .01)][::s], X, .19, color, .01))
            d.muelle(X, yc + .13, yb + .05, z, .12, .03, 3.6, 'gris_oscuro')
            d.cilindro((X, yc + .10, z), (X, yc + .14, z), .14, color)
            d.añadir(amortiguador((X + .12, yc + .02, z + s * .23), (X + .12, alto + .02, z + s * .23), .034, 'gris_equipo'))
        else:
            for q in (-1, 1):
                for k in range(3):
                    y0 = yc - .02 + k * .012
                    zz = z + q * (.17 + k * .045)
                    d.prisma([(zz - q * .022, yc - .10), (zz + q * .012, yc - .10), (zz + q * (.012 + .05), yb + .02), (zz + q * (-.022 + .05), yb + .02)][::q], 'x', X - .08, X + .09,
                             'goma' if k % 2 == 0 else 'gris_oscuro', bisel=.004)
            d.prisma(radios([(z - .16, yc - .12, .03), (z + .16, yc - .12, .03), (z + .19, yc + .16, .05), (z - .19, yc + .16, .05)], 2), 'x', X - .06, X + .08, color, bisel=.01)
        if freno_rueda:
            zf = z - s * (r + .075)
            d.caja(VIA[via] + .03, r + .02, zf, .12, .22, .09, 'acero_oscuro')
            d.tubo([(VIA[via] + .02, r + .10, zf), (VIA[via] + .02, yb + .1, zf - s * .04)], .022, 'gris_oscuro', 5)
        d.tubo([(X + .165, yc - .04, z), (X + .19, yc - .17, z + s * .10), (X + .12, yc - .10, z + s * .26), (X + .08, yb + .04, z + s * .32)], .012, 'cable', 5, blando=3)
        d.tubo([(X - .02, .13, z + s * .47), (X - .02, yb + .02, z + s * .44)], .017, 'gris_oscuro', 5)          # soporte de quitapiedras/arenero
    if antilazo:
        d.añadir(amortiguador((X + .17, yb - caida + .13, -.42), (X + .17, yb - caida + .13, .34), .050, 'gris_equipo'))
        d.caja(X + .12, yb - caida + .12, .36, .12, .16, .12, color)
        d.caja(X + .15, yb - caida + .24, -.44, .10, .36, .13, color)
    # secundaria neumática
    d.torno([(.18, alto - caida * .8), (.27, alto - caida * .8 + .02), (.30, alto - caida * .8 + .06), (.27, alto - caida * .8 + .11), (.30, alto - caida * .8 + .15), (.2, alto - caida * .8 + .2)],
            'y', (X - .03, 0, 0), 'goma', 14, angulo=60)
    d.añadir(amortiguador((X + .10, yb - caida + .05, .60), (X + .10, alto + .12, .60), .036, 'gris_equipo'))
    d.caja(X / 2, alto - caida - .10, -.16, X, .18, .13, color, bisel=.02)
    d.caja(X / 2, alto - caida - .10, .16, X, .18, .13, color, bisel=.02)
    if patin:
        d.caja(VIA[via] + .035, .11, 0, .08, .15, 1.05, 'gris_oscuro', bisel=.02)
        for q in (-.4, .4):
            d.cilindro((VIA[via] + .035, .18, q), (VIA[via] + .035, yb - caida, q), .035, 'gris_equipo', 10)
    m.añadir(d)
    m = m.simetrica()
    if motor:
        for s in (-1, 1):
            z = s * (e - .47)
            m.cilindro((-.33, r + .06, z), (.22, r + .06, z), .225, 'gris_oscuro', 14, bisel=.03)
            m.caja(.33, r + .02, s * (e - .2), .19, .40, .56, color, bisel=.05)
    m.cilindro((0, .6, 0), (0, alto + .12, 0), .11, color, 12, bisel=.012)
    return m


def bogie_locomotora(empate=2.8, r=.52, via=1435, nivel='cerca', alto=.98, color='gris_bogie', muelles=2, arenero=True):
    """Bogie motor de locomotora o cabeza motriz (252, 100, 102/112, 130, 334):
    largueros altos, muelles helicoidales a los lados de la caja, bielas de
    tracción bajas, areneros y quitapiedras."""
    m = bogie_convencional(empate, r, via, True, nivel, 'doble', True, VIA[via] + .29, .10, True, color, alto=alto)
    if nivel != 'cerca':
        return m
    e, X = empate / 2, VIA[via] + .29
    d = Malla()
    for q in (-.17, .17):
        for i in range(muelles):                          # secundaria flexicoil junto al centro
            d.muelle(X - .02, alto - .08, alto + .30, q * (1 + i), .10, .028, 4.5, 'gris_oscuro', 12, 4)
    d.tubo([(.42, .30, -e + .1), (.42, .27, 0), (.42, .30, e - .1)], .036, 'acero_oscuro', 5)
    if arenero:
        for s in (-1, 1):
            d.caja(X, alto - .16, s * (e + .62), .20, .30, .20, 'gris_oscuro', bisel=.02)
            d.tubo([(X, alto - .3, s * (e + .62)), (VIA[via] + .05, .30, s * (e + .56)), (VIA[via] + .04, .08, s * (e + .46))], .017, 'cable', 5)
            d.caja(VIA[via] + .03, .22, s * (e + .70), .10, .32, .03, 'gris_bogie')
    return m.añadir(d.simetrica())


def rodal_talgo(r=.44, via=1668, nivel='cerca', alto=2.05, ancho=.98):
    """Rodal Talgo de ruedas independientes entre dos coches: yugo, torres de
    suspensión natural altas, barras de guiado y ejecución de ancho variable.
    Origen: centro del rodal, en el hueco entre cajas."""
    m = Malla()
    x = VIA[via]
    if nivel == 'lejano':
        return m.caja(0, .45, 0, 2 * x + .2, .6, .8, 'bajo')
    if nivel == 'medio':
        for s in (-1, 1):
            m.cilindro((s * (x - .03), r, 0), (s * (x + .11), r, 0), r, 'rueda', 14)
            m.caja(s * (x + .2), .9, 0, .16, 1.2, .3, 'gris_bogie')
        return m
    d = Malla()
    # torre portante: del cojinete hasta la cabeza del muelle neumático
    d.prisma(radios([(-.30, r - .17, .06), (.30, r - .17, .06), (.32, r + .12, .1), (.20, r + .42, .1), (.17, alto - .35, .02), (-.17, alto - .35, .02), (-.20, r + .42, .1), (-.32, r + .12, .1)], 2),
             'x', x + .135, x + .255, 'gris_bogie', bisel=.015)
    d.añadir(caja_grasa(0, r, x + .33, .16, .12))
    d.torno([(.13, alto - .36), (.20, alto - .33), (.22, alto - .25), (.19, alto - .17), (.21, alto - .09), (.14, alto - .02)], 'y', (x + .16, 0, 0), 'goma', 14, angulo=60)
    d.caja(x + .16, alto + .02, 0, .42, .06, .34, 'gris_oscuro')
    # discos y pinzas
    for q in (-1, 1):
        d.tubo([(x + .20, r + .02, q * .30), (x + .20, r + .05, q * .95)], .030, 'acero_oscuro', 5)       # barra de guiado
        d.cilindro((x + .14, r + .05, q * .95), (x + .26, r + .05, q * .95), .055, 'gris_oscuro')
        d.añadir(amortiguador((x + .27, r + .25, q * .24), (x + .27, alto - .30, q * .26), .036, 'gris_equipo'))
        d.tubo([(x + .1, .30, q * .33), (x + .1, .12, q * .56)], .02, 'gris_oscuro', 5)
    d.caja(x - .16, r + .06, .36, .16, .26, .12, 'gris_oscuro', bisel=.02)
    d.tubo([(x + .33, r, .02), (x + .36, r - .16, .12), (x + .30, r + .1, .30), (x + .22, .95, .34)], .012, 'cable', 5)
    # yugo bajo
    d.prisma(radios([(x + .15, r - .14, .02), (x - .14, r - .16, .04), (x - .30, r - .26, .1), (0, r - .26), (0, r - .10), (x - .34, r - .10, .1), (x - .18, r + .02, .05), (x + .15, r + .04, .02)], 3),
             'z', -.13, .13, 'gris_bogie', bisel=.012)
    m.añadir(d)
    return m.simetrica()


def semieje_talgo(r=.44, via=1668, nivel='cerca', disco=.36):
    """Las dos ruedas independientes del rodal (pieza que gira)."""
    m = Malla()
    if nivel != 'cerca':
        return m
    m.añadir(rueda(r, .135, via, n=28))
    x = VIA[via]
    pf = [(.12, x - .20), (.12, x - .14), (disco, x - .14), (disco, x - .20)]
    m.torno([(.10, x - .22), (disco, x - .22), (disco, x - .14), (.10, x - .14)], 'x', (0, 0, 0), 'acero', 22)
    m.cilindro((x - .3, 0, 0), (x + .2, 0, 0), .06, 'acero_oscuro', 10)
    return m.simetrica()
