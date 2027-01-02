"""Luz rasante y detalle del hormigón en el revelado lineal de Cycles.

Un segundo trazado de rayos contra las mallas reales separa las superficies
por material y reconstruye su posición en metros. Se reutiliza con las dos
láminas de cada tren. No depende de una silueta pintada ni del color del atlas.
"""
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from rodaje import grupos_taller, piezas

EXTERIOR, NAVE, PISO, LINEA, FOSO, LAMPARA, ACERO, MURO, VENTANA = range(9)
CHAPA, VIDRIO, FARO, EQUIPO = range(9, 13)
TALLER = {'paving': PISO, 'safety': LINEA, 'pit': FOSO, 'neon': LAMPARA,
          'steel': ACERO, 'wall': MURO, 'window': VENTANA}
TREN = {'carroceria': CHAPA, 'vidrio': VIDRIO, 'vidrio_claro': VIDRIO, 'faro': FARO}


def rayos(pose, w, h):
    """Origen y rayos con componente axial unitaria en coordenadas del juego."""
    a = np.radians(pose['giro'])
    co, si = map(np.float32, (np.cos(a), np.sin(a)))
    k = np.float32(36 / (w * pose['focal']))
    u = k * ((w - 1) / 2 - np.arange(w, dtype=np.float32))
    v = k * ((h - 1) / 2 + w * pose['desplazamiento'] - np.arange(h, dtype=np.float32))
    d = np.empty((h, w, 3), np.float32)
    d[:, :, 0] = co * u - si
    d[:, :, 1] = v[:, None]
    d[:, :, 2] = si * u + co
    return np.array(pose['posicion'], dtype=np.float32), d


class Escena:
    """Índice espacial reutilizable mientras no cambie la geometría."""
    def __init__(self, puntos, caras, clases):
        self.bvh = rtcore_scene.EmbreeScene()
        self.malla = TriangleMesh(self.bvh, np.concatenate(puntos), np.concatenate(caras))
        self.material = np.r_[np.concatenate(clases), np.uint8(EXTERIOR)]

    def trazar(self, ojo, d):
        """Obtener profundidad y clase de la primera intersección con Embree."""
        h, w, _ = d.shape
        t = np.empty((h, w), np.float32)
        ids = np.empty((h, w), np.uint8)
        for i in range(0, h, 120):
            tramo = np.ascontiguousarray(d[i:i+120].reshape(-1, 3), dtype=np.float32)
            origen = np.broadcast_to(np.asarray(ojo, dtype=np.float32), tramo.shape).copy()
            r = self.bvh.run(origen, tramo, query='INTERSECT', output=1)
            t[i:i+120] = np.minimum(130., r['tfar']).reshape(-1, w)
            ids[i:i+120] = self.material[r['primID']].reshape(-1, w)
        return t, ids


def construir(ficha, nivel, via):
    """Preparar las mallas del mismo tramo de nave que se renderiza en Cycles."""
    puntos, caras, clases = [], [], []
    n = 0

    def pieza(p, f, clase):
        nonlocal n
        puntos.append(np.asarray(p, np.float32))
        caras.append(np.asarray(f, np.int32) + n)
        clases.append(np.full(len(f), clase, np.uint8))
        n += len(p)

    for mat, p, f, _, _ in grupos_taller(60, via):
        pieza(p, f, TALLER.get(mat, NAVE))
    for _, _, grupos, M in piezas(ficha, nivel, via):
        for g in grupos:
            p = g['P'] @ M[:3, :3].T + M[:3, 3]
            if p[:, 2].min() < 79:
                pieza(p, g['F'], TREN.get(g['clase'], EQUIPO))

    return Escena(puntos, caras, clases)


def superficies(ficha, nivel, via, pose, w, h):
    return construir(ficha, nivel, via).trazar(*rayos(pose, w, h))


def suave(x, a=0., b=1.):
    v = np.clip((x-a)/(b-a), 0., 1.)
    return v*v*(3.-2.*v)


def ruido(mapa, x, y, f, semilla, ancho=1.):
    from scipy.ndimage import map_coordinates
    return map_coordinates(mapa, [x*f + semilla*47, y*(f/ancho) + semilla*11],
                           order=1, mode='grid-wrap', prefilter=False)


def brillo(ray, pendiente, altura, alfa, nx, nz):
    """Lóbulo GGX de una fuente lejana en el hormigón pulido, normalizado a uno."""
    vx, vy, vz = -ray.T / np.linalg.norm(ray, axis=1)
    c = 1. / np.sqrt(1 + pendiente**2 + altura**2)
    hx, hy, hz = vx + pendiente*c, vy + altura*c, vz + c
    cos2 = (hx*nx + hy + hz*nz)**2 / ((hx*hx + hy*hy + hz*hz)*(1 + nx*nx + nz*nz))
    a2 = alfa*alfa
    return (a2 / np.maximum(a2, 1.-(1.-a2)*cos2))**2


def hormigon(lineal, ids, p, ojo, d, mapa):
    # Escalas en metros en la losa. Una misma mancha tiene la misma posición
    # en todas las tomas aunque cambien el visor, su distancia y el ancho de vía.
    suelo = (ids == PISO) | (ids == LINEA)
    x, _, z = p[suelo].T
    ray = d[suelo]
    rgb = lineal[suelo]
    veta = ruido(mapa, x, z, 1.73, 1, 1.45)
    junta = ruido(mapa, x, z, 4.12, 2)
    poro = ruido(mapa, x, z, 12.62, 3)
    grano = ruido(mapa, x, z, 41.3, 4)
    arena = ruido(mapa, x, z, 150., 5)
    rug = suave(.7*veta + .67*junta + .43*poro + .18*grano, -.93, .69)
    patina = .83 - .16*rug + .06*veta + .07*junta + .064*poro + .07*grano + .07*arena
    rgb *= np.maximum(.25, patina[:, None])
    # La pintura de seguridad se erosiona tanto por la grava como por las
    # ruedas de los carros. Al perder la capa amarilla se ve el cemento gris.
    linea = ids[suelo] == LINEA
    desgaste = suave(.47*poro + .64*grano + .91*arena, .59, 1.47)
    amarillo = np.array((1.29, .57, .072), np.float32)
    tono = .73 + .09*grano + .12*arena
    rgb[linea] = .42*rgb[linea] + .58*tono[linea, None]*amarillo
    rgb[linea] *= 1. - .76*desgaste[linea, None]
    # Reflejos rasantes de la luz de paso junto al tren y del cielo del
    # portón. Las pendientes se calculan mirando hacia los dos vanos.
    nx = .007*junta + .014*poro + .017*grano + .012*arena
    nz = .009*ruido(mapa, x, z, 3.27, 8) + .022*ruido(mapa, x, z, 27.1, 9)
    lado = np.sign(ojo[0])
    sol = (lado*1.52-ojo[0])/(22.5-ojo[2])
    fondo = -ojo[0]/(77.-ojo[2])
    r1 = brillo(ray, sol, .141, .041 + .078*rug, nx, nz)
    r2 = brillo(ray, fondo, .118, .068 + .071*rug, nx, nz)
    fuerza = (.075 + .925*(1.-rug)**1.55)*np.clip(.95 + .13*arena, .44, 1.4)
    reflejo = r1[:, None]*np.array((1.62, .83, .31), np.float32)
    reflejo += r2[:, None]*np.array((.40, .49, .63), np.float32)
    rgb += reflejo*fuerza[:, None]
    lineal[suelo] += suave(z, 52., 14.)[:, None]*(rgb - lineal[suelo])


def material(lineal, ids, p, mapa):
    tren = (ids >= CHAPA)
    x, y, z = p[tren].T
    c = ids[tren]
    rgb = lineal[tren]
    s = .87*x + z
    bajos = suave(y, 1.63, .28)*((c == CHAPA) | (c == EQUIPO))
    base = ruido(mapa, s, y, 4., 13, 1.25)
    grava = ruido(mapa, s, y, 39., 14)
    polvo = ruido(mapa, s, y, 171., 15)
    gotas = suave(.3*grava + polvo, .84, 1.89)
    suciedad = .091 + .069*base + .036*grava + .034*polvo + .28*gotas
    rgb *= 1.-np.clip(suciedad*bajos, -.05, .69)[:, None]
    rgb += (bajos*(.79 + .17*grava + .31*polvo))[:, None]*np.array((.008, .006, .004), np.float32)
    rgb += ((c == EQUIPO)*bajos)[:, None]*np.array((.008, .007, .005), np.float32)
    # Luz de tarde que atraviesa la ventana del costado e incide también
    # sobre los montantes. La máscara conserva el vidrio y su reflexión.
    mancha = z-19.98-.14*(y-1.6)
    sol = np.exp(-.5*(mancha/.84)**2) + .26*np.exp(-.5*((mancha-2.22)/.42)**2)
    sol *= suave(np.abs(x), .91, 1.27)*suave(y, .18, 1.18)*suave(y, 4.23, 3.42)
    rgb += sol[:, None]*np.array((.67, .30, .073), np.float32)*(rgb+.096)
    lineal[tren] = rgb


def taller(lineal, ids, p, mapa):
    # Cemento y chapa muestran juntas gastadas y escorrentías verticales.
    pared = (ids == MURO) | (ids == NAVE) | (ids == FOSO)
    x, y, z = p[pared].T
    s = z + x
    raiz = ruido(mapa, s, y, 2.4, 17)
    veta = ruido(mapa, s, y, 19.2, 23, 7.)
    poro = ruido(mapa, s, y, 55., 24)
    tinte = .058*raiz + .052*veta + .052*poro
    tono = .95 + np.maximum(-.27, tinte)
    lineal[pared] *= tono[:, None]
    # Tubos de mantenimiento algo más fríos que las campanas del techo.
    inferior = (ids == LAMPARA) & (p[:, :, 1] < -.25)
    lineal[inferior] *= (.78, .97, 1.53)


def faros(lineal, ids, p, escala):
    from scipy.ndimage import gaussian_filter
    # Los focos se ven detrás del cristal protector. La máscara proviene
    # del vidrio de la cabina y de la energía que conserva el EXR.
    caja = ((ids == VIDRIO) | (ids == FARO)) & (p[:, :, 2] < 3.65)
    luces = suave(lineal[:, :, 0], 1.53, 3.35)*caja
    cerca = gaussian_filter(luces, 3.55*escala, truncate=3.)
    halo = gaussian_filter(luces, 12.35*escala, truncate=3.)
    lineal += (luces + .31*cerca + .43*halo)[..., None]*np.array((1., .48, .16), np.float32)
    lineal[:, :, 2] *= 1. - .18*luces


def detalle(lineal, pose, t, ids, vista=None):
    """Iluminación adicional en espacio lineal antes de exponer la foto."""
    h, w = ids.shape
    ojo, d = rayos(pose, w, h) if vista is None else vista
    p = ojo + d*t[..., None]
    mapa = np.random.default_rng(4332).standard_normal((1024, 1024), np.float32)
    luz = lineal.copy()
    hormigon(luz, ids, p, ojo, d, mapa)
    material(luz, ids, p, mapa)
    taller(luz, ids, p, mapa)
    faros(luz, ids, p, w/1536.)
    # Aire en el espacio entre la cabina y la grúa. No velar el portón.
    aire = suave(t, 11., 56.)*np.where(ids == EXTERIOR, np.float32(0.), np.float32(1.))
    luz = luz*(1.-.094*aire[..., None]) + aire[..., None]*np.array((.029, .033, .039), np.float32)
    return luz
