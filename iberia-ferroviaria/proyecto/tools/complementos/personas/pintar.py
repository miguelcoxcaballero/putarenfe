"""Color y relieve de cada pieza, evaluados sobre la malla densa.

`color(s, m, d)` devuelve RGB lineal-sRGB (en espacio de pantalla, 0-1,7) que en el
visor MULTIPLICA el tinte de su zona; en la zona «blanco» es el color final.
`altura(s, m, P)` devuelve metros de relieve para las telas sin mapa propio.
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
import anatomia as A
from anatomia import IDX, RAIZ
from vestir import muestra, imagen, tri, brazos

liso = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
_r = np.random.default_rng(7)
_tab = _r.random((64, 64, 64)).astype(np.float32)


def ruido(P, f):
    q = P * f
    i = np.floor(q).astype(int)
    t = q - i
    t = t * t * (3 - 2 * t)
    o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
                o = o + w * _tab[(i[:, 0] + a) % 64, (i[:, 1] + b) % 64, (i[:, 2] + c) % 64]
    return o - .5


def a_lo_largo(s, P, W):
    """Coordenada a lo largo de la manga o del tronco, en metros, y si es manga."""
    b = W[:, [IDX[k + L] for k in ('brazo', 'antebrazo', 'mano') for L in 'ID']].sum(1)
    d = P[:, 1].copy()
    for L, sg in (('I', 1), ('D', -1)):
        h, c, w = s.junta('brazo' + L), s.junta('antebrazo' + L), s.junta('mano' + L)
        l1, l2 = np.linalg.norm(c - h), np.linalg.norm(w - c)
        q = (P - h) @ ((c - h) / l1)
        q = np.where(q > l1, l1 + (P - c) @ ((w - c) / l2), q)
        k = (P[:, 0] * sg > 0) & (b > .5)
        d = np.where(k, q - l1 - l2, d)   # 0 en la muñeca, negativo hacia el hombro
    return d, b > .5


def pliegue(P, esc, f):
    """Ruido con crestas: pliegue marcado arriba, valle ancho abajo."""
    n = ruido(P * esc + 5, f) + .5 * ruido(P * esc + 17, f * 2.1)
    return 1 - np.sqrt(n * n * 6 + .004)


def arrugas(s, P, W):
    """Pliegues de tela: anillos rotos en codos y rodillas, caída en el tronco."""
    h = 0.
    for L in 'ID':
        for j, r, k, e in ((s.junta('antebrazo' + L), .11, 1., (.45, 1, .45)), (s.junta('brazo' + L), .12, .8, (.6, 1, .6)),
                           (s.junta('pierna' + L), .13, .8, (.4, 1, .4)), (s.junta('muslo' + L), .12, .6, (.5, 1, .5))):
            f = np.exp(-((P - j) ** 2).sum(1) / r ** 2)
            h = h + k * f * .0042 * pliegue(P, e, 30)
    h = h + .0055 * ruido(P * [1, .40, 1], 13) + .0030 * ruido(P * [1, .5, 1] + 9, 27)
    return h


def altura(s, m, P, W):
    n = m.nombre
    d, manga = a_lo_largo(s, P, W)
    if n in ('sudadera', 'capucha'):
        h = arrugas(s, P, W) * 1.25
        if n == 'sudadera':
            pie = np.percentile(m.v[:, 1], .5) if not hasattr(m, 'pie') else m.pie
            m.pie = pie
            c = np.where(manga, liso(-.055, -.05, d), liso(pie + .062, pie + .056, P[:, 1]))
            ang = np.arctan2(P[:, 0], P[:, 2] + .02) * np.where(manga, 0, .16) + np.where(manga, np.arctan2(P[:, 2] - s.junta('manoI')[2], abs(P[:, 0]) - s.junta('manoI')[0]) * .035, 0)
            h = h * (1 - c) + c * .0011 * np.sin(ang * 2 * np.pi / .0065)
            h -= .004 * np.exp(-((np.where(manga, d + .053, P[:, 1] - pie - .06)) / .004) ** 2)
            # Bolsillo canguro.
            y0, fr = pie + .075, (P[:, 2] > 0) & ~manga
            y1, x = y0 + .17, abs(P[:, 0])
            borde = np.where(P[:, 1] > y0 + .06, .125 - (P[:, 1] - y0 - .06) * .42, .125)
            dentro = np.minimum(np.minimum(P[:, 1] - y0, y1 - P[:, 1]), borde - x)
            h += .0024 * fr * liso(-.002, .002, dentro)
            m.bol = None
        return h
    if n == 'punto':
        h = arrugas(s, P, W) * .9
        pie = getattr(m, 'pie', None)
        if pie is None:
            pie = m.pie = np.percentile(m.v[:, 1], .5)
        c = np.where(manga, liso(-.07, -.065, d), liso(pie + .072, pie + .066, P[:, 1]))
        a = np.arctan2(P[:, 0], P[:, 2] + .02) * .16
        a = np.where(manga, np.arctan2(P[:, 2] - s.junta('manoI')[2], abs(P[:, 0]) - s.junta('manoI')[0]) * .035, a)
        h += (1 - c) * .0007 * np.sin(a * 2 * np.pi / .011) + c * .0011 * np.sin(a * 2 * np.pi / .007)
        if s.nombre == 'mayor':   # rebeca abotonada
            fr = (P[:, 2] > 0) & ~manga
            h -= fr * .0035 * np.exp(-(P[:, 0] / .0022) ** 2)
            h += fr * .0016 * liso(.021, .018, abs(P[:, 0]))
            k = (P[:, 1] - pie) % .085 - .0425
            h += fr * .003 * liso(.0085, .006, np.hypot(P[:, 0] - .009, k))
        return h
    if n == 'chaleco_punto':
        fr = P[:, 2] > 0
        a = np.arctan2(P[:, 0], P[:, 2] + .02) * .16
        return arrugas(s, P, W) * .6 + .0009 * np.sin(a * 2 * np.pi / .010) * np.sin(P[:, 1] * 2 * np.pi / .012)
    if n in ('bufanda', 'panuelo'):
        return .0035 * np.sin(P[:, 1] * 190 + 6 * ruido(P, 14)) * (1 if n == 'bufanda' else .5) + .003 * ruido(P, 40)
    if n in ('plumas', 'cuello'):
        b = arrugas(s, P, W) * .6
        fr = (P[:, 2] > 0) & ~manga
        return b + .0016 * ruido(P, 60) - fr * .005 * np.exp(-(P[:, 0] / .003) ** 2)
    if n == 'chaleco':
        fr = P[:, 2] > 0
        return arrugas(s, P, W) * .55 - fr * .003 * np.exp(-(P[:, 0] / .002) ** 2)
    if n == 'boina':
        return .0012 * ruido(P, 120)
    if n == 'pelo':
        return None
    return None


def texto_en(txt, w=512, h=96, f='DejaVuSans-Bold.ttf'):
    im = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(im)
    t = h
    while True:
        fo = ImageFont.truetype(f, t)
        b = d.textbbox((0, 0), txt, font=fo)
        if b[2] - b[0] < w * .97 and b[3] - b[1] < h * .92:
            break
        t -= 2
    d.text(((w - b[2] + b[0]) / 2 - b[0], (h - b[3] + b[1]) / 2 - b[1]), txt, font=fo, fill=255)
    return np.asarray(im, np.float32) / 255


def cejas(s):
    m = A.ajustar(f'eyebrows/eyebrow{s.cejas_n}', s.V, s.W, 'pelo', textura=f'{RAIZ}/eyebrows/eyebrow{s.cejas_n}/eyebrow{s.cejas_n}.png')
    m.v = s.a_metros(m.v, m.pesos)
    from vestir import puntos_en
    t, o = tri(m.caras)
    i = np.repeat(np.arange(len(t)), 500)
    r = _r.random((len(i), 2))
    q = np.sqrt(r[:, 0])
    w = np.stack([1 - q, q * (1 - r[:, 1]), q * r[:, 1]], 1)
    P = np.einsum('ij,ijk->ik', w, m.v[t[i]])
    tu = np.array([[m.uvs[f][0], m.uvs[f][k], m.uvs[f][k + 1]] for f, k in o])
    U = np.einsum('ij,ijk->ik', w, m.vt[tu[i]])
    a = muestra(imagen(m.textura), U)[:, 3]
    return cKDTree(P[:, [0, 1]]), a, P[:, 2].mean()


def pestanas(s):
    b = A.base()
    g = np.char.find(b['grupos'].astype(str), 'eyelashes') >= 0
    k = np.unique([q for c in np.array(b['caras'], dtype=object)[g] for q in c])
    v = s.cuerpo.v[k]
    # La raíz de la pestaña: los puntos más cercanos al globo del ojo.
    out = []
    for sg in (1, -1):
        w = v[v[:, 0] * sg > 0]
        out.append(w)
    return cKDTree(np.concatenate(out))


def color(s, m, P, N, uv, tex, W):
    n = m.nombre
    g = np.ones((len(P), 3), np.float32)
    if m.zona == 'piel' or (n == 'piernas'):
        if n == 'piernas':
            return g * .92
        im = imagen(m.textura)
        c = muestra(im, uv)[:, :3]
        ref = np.median(imagen(m.textura)[300:900:7, 600:1400:7, :3].reshape(-1, 3), 0)
        if not hasattr(m, 'ref'):
            # Tono medio de la propia cara, sin labios ni cuero cabelludo.
            q = P[(abs(P[:, 0]) < .05)]
            m.ref = np.median(c[(N[:, 2] > .3)], 0) if (N[:, 2] > .3).any() else np.median(c, 0)
        g = (c / m.ref) ** .82
        if n == 'cabeza':
            lum = g.mean(1, keepdims=True)
            g = lum + (g - lum) * 1.05
            k, a, z = cejas(s) if not hasattr(s, '_c') else s._c
            s._c = (k, a, z)
            fr = P[:, 2] > z - .035
            if fr.any():
                d, i = k.query(P[fr][:, [0, 1]], k=6)
                q = (a[i] * (d < .0022)).mean(1) * (d[:, 0] < .0018)
                g[fr] *= (1 - .72 * np.clip(q * 1.25, 0, 1))[:, None] * np.array([1, .96, .92])
            kp = pestanas(s) if not hasattr(s, '_p') else s._p
            s._p = kp
            d, _ = kp.query(P)
            osc = .55 if s.V is not None and s.nombre in ('plumas', 'falda', 'gabardina', 'azafata', 'madre') else .36
            g *= (1 - osc * np.exp(-(d / .0016) ** 2))[:, None]
            # Mejillas, nariz y orejas algo más rojas; barba corta en ellos.
            e = s.ojo
            for x in (-1, 1):
                r = np.linalg.norm((P - [x * .036, e[1] - .040, P[:, 2].max() - .035]) / [1.1, .9, 1.6], axis=1)
                g *= 1 + np.exp(-(r / .020) ** 2)[:, None] * np.array([.05, -.045, -.04])
            if s.nombre in ('joven', 'cazadora', 'camisero', 'vigilante', 'operario', 'jubilado', 'abrigo'):
                y = P[:, 1] - e[1]
                b = liso(-.052, -.072, y) * liso(-.150, -.128, y) * liso(e[2] - .085, e[2] - .055, P[:, 2]) * (1 - np.exp(-(((abs(P[:, 0])) / .024) ** 2 + ((y + .074) / .0085) ** 2) ** 2))
                k_ = dict(joven=.10, cazadora=.30, camisero=.22, vigilante=.17, operario=.24, jubilado=.16, abrigo=.12)[s.nombre]
                g *= 1 - (b * k_ * (1 + .5 * ruido(P, 700)))[:, None] * np.array([.86, .95, 1.])
        return np.clip(g, .06, 1.6)
    if n.startswith('ojo'):
        q = P - m.centro
        r = np.linalg.norm(q, axis=1)
        eje = np.array([0.02 * np.sign(m.centro[0]), -.045, 1.])
        eje /= np.linalg.norm(eje)
        a = np.degrees(np.arccos(np.clip(q @ eje / r, -1, 1)))
        esc = np.array([.86, .83, .80]) * (1 - .25 * liso(35, 65, a))[:, None]
        iris = np.array(s.ojos)[None] * (.75 + .5 * (a / 26))[:, None]
        g = np.where((a < 26.5)[:, None], iris, esc)
        g = np.where((a > 23)[:, None] & (a < 27.5)[:, None], g * .55, g)
        g = np.where((a < 10.5)[:, None], .03, g)
        # Brillo del ojo.
        b = q / r[:, None] @ (np.array([.22, .30, .93]) / np.linalg.norm([.22, .30, .93]))
        g = np.where((b > np.cos(np.radians(5.5)))[:, None], .95, g)
        # Sombra del párpado superior.
        return g * (1 - .45 * liso(.002, .0065, q[:, 1]))[:, None]
    if n == 'pelo':
        return tex if tex is not None else g
    if n == 'chaleco':
        y0, y1 = np.percentile(m.v[:, 1], 1), np.percentile(m.v[:, 1], 99)
        obra = m.tipo == 'obra'
        base = np.array([1.02, .36, .05]) if obra else np.array([.88, 1.0, .10])
        g = g * base
        y = (P[:, 1] - y0) / (y1 - y0)
        plata = np.array([.74, .76, .78])
        H = y1 - y0
        ba = 0
        for c in ((.16, .30) if obra else (.14,)):
            ba = np.maximum(ba, liso(.0275 / H, .0245 / H, abs(y - c)))
        if obra:
            for x in (-1, 1):
                ba = np.maximum(ba, liso(.0275, .0245, abs(P[:, 0] - x * .105)) * (y > .30))
        g = g * (1 - ba[:, None]) + plata * ba[:, None] * (1 + .10 * np.sin(P[:, [1]] * 1400 + P[:, [0]] * 1400))
        # Cierre y ribete.
        fr = P[:, 2] > np.median(m.v[:, 2])
        g *= 1 - .6 * (fr * liso(.0035, .002, abs(P[:, 0])))[:, None]
        # Rótulo de la espalda.
        t1 = texto_en('VIGILANTE' if not obra else 'ten fe', 512, 110)
        t2 = texto_en('DE SEGURIDAD' if not obra else 'INFRAESTRUCTURA', 512, 80)
        for t, yc, h, w in ((t1, .66, .062, .29), (t2, .54, .044, .29)):
            u, v = .5 - P[:, 0] / w, .5 + (y - yc) * H / h
            k = (~fr) & (abs(u - .5) < .5) & (abs(v - .5) < .5)
            if k.any():
                a = muestra(t[:, :, None], np.stack([1 - u[k], v[k]], 1))
                g[k] = g[k] * (1 - a) + a * np.array([.06, .08, .12])
        return g
    if n == 'casco':
        c = s.junta('cabeza')
        g = g * .98
        return g
    if n == 'pantalon_obra':
        g = g * .96
        y = P[:, 1]
        for c in (.30,):
            pass
        return g
    if n == 'sudadera':
        g = g * (1 + .10 * ruido(P, 260))[:, None]
        # Cordones.
        c = s.junta('cuello')
        k = 0
        for x in (-1, 1):
            q = np.hypot(P[:, 0] - x * (.024 + .10 * (c[1] - .03 - P[:, 1]) * .15), 0)
            k = np.maximum(k, liso(.0036, .0026, q) * (P[:, 1] < c[1] - .055) * (P[:, 1] > c[1] - .20) * (P[:, 2] > 0))
        return g * (1 - k[:, None]) + k[:, None] * 1.6
    if n in ('punto', 'chaleco_punto', 'bufanda', 'boina'):
        g = g * (1 + .16 * ruido(P, 330) + .08 * ruido(P, 90))[:, None]
        if n == 'bufanda' and s.nombre in ('abrigo', 'madre'):
            g *= (1 - .32 * liso(.35, .45, abs((P[:, [0]] * 9 + P[:, [2]] * 5) % 1 - .5)))
        return g
    if n == 'panuelo':
        return g * (1 + .35 * liso(.3, .36, abs((P[:, [0]] * 28 + P[:, [1]] * 22) % 1 - .5)))
    if tex is not None:
        if not hasattr(m, 'ref'):
            m.ref = np.median(tex, 0)
            m.reg = tex.mean()
        g = tex / np.maximum(m.ref, .02)
        l = g.mean(1, keepdims=True)
        g = l + (g - l) * .5
        if n in ('chaqueta', 'uniforme', 'gabardina') or (n == 'pantalon' and 'elegant' in (m.textura or '')) or n == 'corbata':
            g = np.where(n == 'corbata', 1 + (g - 1) * .5, 1 + (g - 1) * .8)
        elif n == 'camisa' and 'casualsuit0' in m.textura:
            g = 1 + (g - 1) * (.30 if '05' in m.textura or '03' in m.textura else .8)
        elif n == 'zapatos':
            g = 1 + (g - 1) * .55
        if n == 'gabardina':
            k = liso(.028, .024, abs(P[:, 1] - m.yc)) * (~(brazos_de(W) > .3))
            g = g * (1 - .22 * k)[:, None]
            fr = (abs(P[:, 0] - .0) < .024) & (P[:, 2] > 0) & (k > .5)
            marco = fr & ((abs(P[:, 0]) > .018) | (abs(P[:, 1] - m.yc) > .019))
            g = np.where(marco[:, None], .45, g)
        if n == 'uniforme':
            # Galleta de solapa y vivo de color en la bocamanga.
            c = s.junta('cuello')
            q = np.hypot(P[:, 0] - .088, P[:, 1] - (c[1] - .155)) * 1.0
            g = np.where(((q < .0125) & (P[:, 2] > 0) & (brazos_de(W) < .3))[:, None], 4.5, g)
        return np.clip(g, .1, 1.65)
    return g


def brazos_de(W):
    return W[:, [IDX[k + L] for k in ('brazo', 'antebrazo', 'mano', 'dedos') for L in 'ID']].sum(1)
