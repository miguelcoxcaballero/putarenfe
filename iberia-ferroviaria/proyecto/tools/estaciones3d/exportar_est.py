"""De un guion de estación a dist/complementos/estaciones3d/modelos/<código>/geo.bin y ficha.json.

    /home/user/herramientas/turno.sh python3 exportar_est.py 71801                # sin luz horneada: lamina -1, sondas neutras
    /home/user/herramientas/turno.sh python3 exportar_est.py 71801 --a /ruta      # otra carpeta de salida

  --a carpeta     salida (por defecto, la de modelos/<código>/)
  --sin-indice    no apunta la estación en modelos/indice.json
  --estricto      sale con error si algo pasa del presupuesto o no cuadra con el plano

hornear.py usa las mismas funciones: exporta(E, piezas, carpeta, luz=…). El formato está en CONTRATO.md (4) y FORMATO-VISOR.md.
Si ya había luz horneada para esta misma geometría (misma huella) se conserva; si la geometría ha cambiado, se quita de la ficha.
"""
import argparse
import gzip
import hashlib
import json
import math
import os
import struct
import sys
import time

T0 = time.time()
import numpy as np                                                # noqa: E402
import taller_est as t                                            # noqa: E402
import malla_est as me                                            # noqa: E402

PRESUPUESTO = {True: dict(unicos=600000, vista=2200000, llamadas=260, bytes=9e6), False: dict(unicos=120000, vista=600000, llamadas=120, bytes=2.5e6)}
FUNDE_TRI = 6000           # copias × triángulos por debajo de los cuales una repetida se funde con lo demás y ahorra una llamada


def aviso(*a):
    print('%5.1f s ·' % (time.time() - T0), *a, flush=True)


# ---------------------------------------------------------------------------
# Menos llamadas de dibujo
# ---------------------------------------------------------------------------
def _n(p):
    return len(p['P'])


def _bajo_plano(p, M):
    """Una copia de la pieza repetida, ya en su sitio."""
    r = dict(P=p['P'] @ M[:3, :3].T + M[:3, 3], U=p['U'])
    N = p['N'] @ np.linalg.inv(M[:3, :3])
    r['N'] = N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    if np.linalg.det(M[:3, :3]) < 0:
        r = {k: v[:, ::-1] for k, v in r.items()}
    if 'C' in p:
        r['C'] = p['C']
    return r


def fundir(piezas, tri=FUNDE_TRI):
    """Junta en una sola malla lo que comparte nivel, parte y material: las repetidas cortas se copian de verdad y el tinte pasa al
    color de vértice. Lo que lleva mapa de luz conserva su lámina. Devuelve la lista nueva."""
    grupos, sale = {}, []
    for p in piezas:
        if p['movil'] is not None or (p['repetida'] and _n(p) * len(p['M']) > tri):
            sale.append(p)
            continue
        ex = json.loads(p['extra'])
        if 'pantalla' in ex or 'rotulo' in ex:                    # cada pantalla la dibuja el juego por separado
            sale.append(p)
            continue
        clases = [(p, None)] if not p['repetida'] else [(p, M) for M in p['M']]
        for q, M in clases:
            r = {k: q[k] for k in ('P', 'N', 'U', 'C', 'L') if k in q} if M is None else _bajo_plano(q, M)
            grupos.setdefault((p['nivel'], p['parte'], p['material'], p['extra'], p['lamina']), []).append((r, p['tinte'] or [1., 1., 1.]))
    for (niv, par, mat, ex, lam), l in grupos.items():
        tin = np.array([x for _, x in l])
        varios = np.ptp(tin, axis=0).max() > 1e-4
        techo = np.maximum(tin.max(0), 1e-3) if varios else tin[0]
        color = varios or any('C' in r for r, _ in l)
        r = {k: np.concatenate([x[k] for x, _ in l]) for k in ('P', 'N', 'U') + (('L',) if lam >= 0 else ())}
        if color:
            cs = []
            for x, ti in l:
                c = x['C'].copy() if 'C' in x else np.ones((len(x['P']), 3, 4))
                c[..., :3] = c[..., :3] * (np.array(ti) / techo)
                cs.append(c)
            r['C'] = np.concatenate(cs)
        cen = r['P'].mean(1)
        lim = me.TROZO if len(cen) >= 3000 else me.TROZO_POBRE
        for ix in _cuadros(r['P'], cen, lim):
            sale.append(dict({k: v[ix] for k, v in r.items()}, nivel=niv, parte=par, material=mat, extra=ex, lamina=lam, movil=None, pieza=None, repetida=False,
                             tinte=None if np.allclose(techo, 1) else [round(float(c), 4) for c in techo]))
    sale.sort(key=lambda p: (str(p['nivel']), p['parte'], p['material'], p['repetida']))
    for i, p in enumerate(sale):
        p['nombre'] = '%s·%s·%s·%d' % (p['nivel'], p['parte'], p['material'], i)
    return sale


def _cuadros(P, cen, lim):
    """Índices de triángulos en trozos de menos de `lim` metros por lado."""
    sal, pila = [], [np.arange(len(P))]
    while pila:
        q = pila.pop()
        c = P[q].reshape(-1, 3)
        a, b = c.min(0), c.max(0)
        e = int(np.argmax(b - a))
        if (b - a)[e] <= lim or len(q) < 2:
            sal.append(q)
            continue
        s = cen[q, e] < (a[e] + b[e]) / 2
        if s.all() or not s.any():
            s = cen[q, e] < np.median(cen[q, e])
            if s.all() or not s.any():
                sal.append(q)
                continue
        pila += [q[s], q[~s]]
    return sal


# ---------------------------------------------------------------------------
# Codificación
# ---------------------------------------------------------------------------
def _morton(c):
    k = np.round((c - c.min(0)) / max(1e-9, np.ptp(c, axis=0).max()) * 1023).astype(np.int64)

    def abre(v):
        v = (v | (v << 16)) & 0x030000FF
        v = (v | (v << 8)) & 0x0300F00F
        v = (v | (v << 4)) & 0x030C30C3
        return (v | (v << 2)) & 0x09249249
    return abre(k[:, 0]) | (abre(k[:, 1]) << 1) | (abre(k[:, 2]) << 2)


def soldar(p):
    """Vértices únicos ya cuantizados, triángulos por cercanía. {pos,nor,uv0,uv1,col,F} con escalas."""
    P, N, U = p['P'].reshape(-1, 3), p['N'].reshape(-1, 3), p['U'].reshape(-1, 2)
    lo, hi = P.min(0), P.max(0)
    es = np.maximum((hi - lo) / 65534, 1e-6)
    q = [np.round((P - lo) / es).astype(np.int64) - 32767, np.round(N * 127).clip(-127, 127).astype(np.int64)]
    # las UV se corren por metros enteros de 48: el despiece se repite y la escala queda fina
    ulo, uhi = U.min(0), U.max(0)
    ues = np.maximum((uhi - ulo) / 65535, 1e-7)
    q.append(np.round((U - ulo) / ues).astype(np.int64))
    luz = p['lamina'] >= 0
    q.append(np.round(p['L'].reshape(-1, 2) * 65535).clip(0, 65535).astype(np.int64) if luz else np.zeros((len(P), 0), np.int64))
    q.append(np.round(p['C'].reshape(-1, 4) * 255).clip(0, 255).astype(np.int64) if 'C' in p else np.zeros((len(P), 0), np.int64))
    corte = np.cumsum([0] + [x.shape[1] for x in q])
    T, inv = np.unique(np.concatenate(q, 1), axis=0, return_inverse=True)
    F = inv.reshape(-1, 3)
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    if not len(F):
        return None
    F = F[np.argsort(_morton(T[F, :3].mean(1) * es), kind='stable')]
    u, prim = np.unique(F.ravel(), return_index=True)             # orden de primer uso
    orden = u[np.argsort(prim)]
    nuevo = np.zeros(len(T), np.int64)
    nuevo[orden] = np.arange(len(orden))
    T, F = T[orden], nuevo[F]
    a = [T[:, corte[i]:corte[i + 1]] for i in range(5)]
    return dict(pos=a[0], nor=a[1], uv0=a[2], uv1=a[3] if luz else None, col=a[4] if 'C' in p else None, F=F,
                caja=[*lo, *hi], pe=es, po=lo + 32767 * es, ue=ues, uo=ulo)


class Datos:
    """Bloque de datos alineado a 4. Lo repetido se guarda una vez."""

    def __init__(self):
        self.b, self.n, self.vistos = [], 0, {}

    def mete(self, a):
        x = np.ascontiguousarray(a).tobytes()
        h = hashlib.blake2b(x, digest_size=16).digest()
        if h not in self.vistos:
            self.vistos[h] = self.n
            x += b'\0' * (-len(x) % 4)
            self.b.append(x)
            self.n += len(x)
        return self.vistos[h]


def _r(v, n=5):
    return [round(float(x), n) for x in v]


def codificar(E, piezas):
    """(bytes comprimidos, cabecera). Orden de los campos: apartado 4 del contrato."""
    D, mallas = Datos(), []
    for p in piezas:
        s = soldar(p)
        if s is None:
            continue
        nv = len(s['pos'])
        m = dict(nombre=p['nombre'], nivel=p['nivel'], parte=p['parte'], material=p['material'], tinte=p['tinte'] or [1, 1, 1], lamina=int(p['lamina']),
                 vertices=nv, indices=int(s['F'].size), caja=_r(s['caja'], 3))
        m['pos'] = dict(en=D.mete(np.c_[s['pos'], np.zeros(nv)].astype('<i2')), escala=[float('%.9g' % x) for x in s['pe']], origen=[float('%.9g' % x) for x in s['po']])
        m['nor'] = dict(en=D.mete(np.c_[s['nor'], np.zeros(nv)].astype('i1')))
        m['uv0'] = dict(en=D.mete(s['uv0'].astype('<u2')), escala=[float('%.9g' % x) for x in s['ue']], origen=_r(s['uo'], 6))
        if s['uv1'] is not None:
            m['uv1'] = dict(en=D.mete(s['uv1'].astype('<u2')))
        if s['col'] is not None:
            m['col'] = dict(en=D.mete(s['col'].astype('u1')))
        corto = nv < 65536
        m['idx'] = dict(en=D.mete(s['F'].astype('<u2' if corto else '<u4')), tipo='u16' if corto else 'u32')
        if p['repetida']:
            m['copias'] = dict(en=D.mete(p['M'][:, :3, :4].astype('<f4')), n=len(p['M']))
        if p['movil'] is not None:
            m['movil'] = p['movil']
            if p['pieza']:
                m['pieza'] = p['pieza']
        m.update(json.loads(p['extra']))
        mallas.append(m)
    cab = dict(version=1, codigo=E.codigo, huella=hashlib.blake2b(b''.join(D.b), digest_size=8).hexdigest(), mallas=mallas)
    grupos = {}
    for s in E.sueltos:
        grupos.setdefault((s['id'], s['nivel'], s['parte'], str(s['variante']), json.dumps(s['datos'], sort_keys=True, ensure_ascii=False)), []).append(s)
    cab['objetos'] = []
    for l in grupos.values():
        a = l[0]
        cab['objetos'].append(dict(id=a['id'], nivel=a['nivel'], parte=a['parte'], variante=a['variante'], en=D.mete(np.array([q['sitio'] for q in l], '<f4')), n=len(l),
                                   **(dict(datos=a['datos']) if a['datos'] else {})))
    cab['luces'], cab['moviles'] = E.luces, E.moviles
    cab['vistas'] = [{k: v for k, v in q.items() if v is not None and k != 'foto_local'} for q in E.vistas.values()]
    usados = {m['material'] for m in mallas}
    cab['materiales'] = {k: v for k, v in E.materiales.items() if k in usados}
    j = json.dumps(cab, ensure_ascii=False, separators=(',', ':')).encode()
    j += b' ' * (-(8 + len(j)) % 4)
    return gzip.compress(b'TFE1' + struct.pack('<I', len(j)) + j + b''.join(D.b), 9, mtime=0), cab


# ---------------------------------------------------------------------------
# Comprobaciones
# ---------------------------------------------------------------------------
def _triangulos(piezas, filtro):
    r = [p['P'] if not p['repetida'] else np.concatenate([p['P'] @ M[:3, :3].T + M[:3, 3] for M in p['M']]) for p in piezas if filtro(p)]
    return np.concatenate(r) if r else np.zeros((0, 3, 3))


def comprobar_plano(E, piezas):
    """Vías y andenes contra el plano: cota del carril, posición del eje, borde y cota del andén. Devuelve la lista de fallos."""
    mal, filas = [], []
    carril = _triangulos(piezas, lambda p: p['material'].startswith('carril'))
    c = carril.reshape(-1, 3)
    for n, v in E.vias.items():
        y = E.y(v['level']) + t.CARRIL
        zm = (v['z0'] + v['z1']) / 2
        s = c[(np.abs(c[:, 0] - v['x']) < 1.1) & (np.abs(c[:, 1] - y) < .3)]
        if not len(s):
            mal.append('vía %s: no hay carriles en x=%.2f, y=%.2f' % (n, v['x'], y))
            continue
        alto, eje = float(s[:, 1].max()), float((s[:, 0].min() + s[:, 0].max()) / 2)
        filas.append(dict(via=n, eje=round(eje - v['x'], 3), carril=round(alto - y, 3), z=[round(float(s[:, 2].min()), 1), round(float(s[:, 2].max()), 1)]))
        if abs(alto - y) > .012:
            mal.append('vía %s: cabeza de carril a %+.3f m de su cota' % (n, alto - y))
        if abs(eje - v['x']) > .02:
            mal.append('vía %s: eje a %+.3f m del plano' % (n, eje - v['x']))
        if s[:, 2].min() > zm - 20 or s[:, 2].max() < zm + 20:
            mal.append('vía %s: carriles solo entre z=%.0f y %.0f' % (n, s[:, 2].min(), s[:, 2].max()))
    suelo = _triangulos(piezas, lambda p: p['parte'] in ('rails', 'base') and not p['material'].startswith(('carril', 'balasto', 'traviesa')))
    nor = np.cross(suelo[:, 1] - suelo[:, 0], suelo[:, 2] - suelo[:, 0])
    llano = suelo[nor[:, 1] > .999 * np.maximum(np.linalg.norm(nor, axis=1), 1e-12)]
    for a in E.andenes:
        y = E.y(a['level'])
        T = llano[np.abs(llano[:, :, 1] - y).max(1) < .03]
        g = math.radians(a.get('angle', 0))
        d = T[:, :, [0, 2]] - [a['x'], a['z']]
        lx, lz = d[..., 0] * math.cos(g) - d[..., 1] * math.sin(g), d[..., 0] * math.sin(g) + d[..., 1] * math.cos(g)
        ok = (np.abs(lx) < a['w'] / 2 + .6).all(1) & (np.abs(lz) < a['d'] / 2 + 6).all(1)
        q = 'andén ' + '-'.join(map(str, a.get('tracks', [])))
        if not ok.any():
            mal.append('%s: no hay suelo a su cota (%.2f)' % (q, y))
            continue
        ancho = float(lx[ok].max() - lx[ok].min())
        area = float(np.abs(np.cross(np.c_[lx[ok, 1] - lx[ok, 0], lz[ok, 1] - lz[ok, 0]], np.c_[lx[ok, 2] - lx[ok, 0], lz[ok, 2] - lz[ok, 0]])).sum() / 2)
        filas.append(dict(anden=q[6:], ancho=round(ancho - a['w'], 3), centro=round(float(lx[ok].max() + lx[ok].min()) / 2, 3), largo=round(float(np.ptp(lz[ok])) - a['d'], 2), cubierto=round(area / (a['w'] * a['d']), 3)))
        if abs(ancho - a['w']) > .06:
            mal.append('%s: ancho %+.3f m respecto al plano' % (q, ancho - a['w']))
        if area < .6 * a['w'] * a['d']:
            mal.append('%s: solo hay suelo en el %.0f %% de su planta' % (q, 100 * area / (a['w'] * a['d'])))
    return mal, filas


def resumen(piezas, cab, pesos, singular):
    """Cuentas y presupuesto. `llamadas` son las mallas del fichero más el troceo de instancias que hace el cargador."""
    unicos = vista = llamadas = 0
    por = {}
    for p in piezas:
        n, k = _n(p), len(p['M']) if p['repetida'] else 1
        unicos += n
        vista += n * k
        if p['repetida'] and k > 6:                               # pinta() reparte en celdas de 70 m
            c = np.concatenate([p['P'].reshape(-1, 3).min(0), p['P'].reshape(-1, 3).max(0)]).reshape(2, 3).mean(0)
            q = p['M'][:, :3, :3] @ c + p['M'][:, :3, 3]
            ll = len({(int(math.floor(a / 70)), int(math.floor(b / 70))) for a, b in q[:, [0, 2]]})
        else:
            ll = 1
        llamadas += ll
        f = por.setdefault(p['material'], [0, 0, 0])
        f[0] += n
        f[1] += n * k
        f[2] += ll
    r = dict(unicos=unicos, vista=vista, llamadas=llamadas, bytes=int(sum(pesos)))
    lim = PRESUPUESTO[bool(singular)]
    mal = ['presupuesto: %s %s de %s' % (k, format(r[k], ',d').replace(',', '.'), format(int(lim[k]), ',d').replace(',', '.')) for k in r if r[k] > lim[k]]
    return r, mal, por


# ---------------------------------------------------------------------------
# Escritura
# ---------------------------------------------------------------------------
def ficha_de(E, cab, cuentas, avisos, filas):
    return dict(version=1, codigo=E.codigo, nombre=E.nombre, huella=cab['huella'], singular=bool(E.singular),
                luz=dict(laminas=[]), sondas=None, reflejos=[], exactitud=E.exactitud, notas=E.notas,
                vistas=[dict(id=v['id'], nombre=v['nombre'], foto=v.get('foto')) for v in cab['vistas']], cuentas=cuentas, plano=filas, avisos=avisos)


def _escribe(ruta, b):
    with open(ruta + '.tmp', 'wb') as f:
        f.write(b)
    os.replace(ruta + '.tmp', ruta)


def exporta(E, piezas, carpeta, luz=None, indice=True):
    """Escribe geo.bin y ficha.json. luz: trozo de ficha con luz, sondas y reflejos que pone hornear.py."""
    os.makedirs(carpeta, exist_ok=True)
    geo, cab = codificar(E, piezas)
    ruta = os.path.join(carpeta, 'ficha.json')
    vieja = json.load(open(ruta)) if os.path.exists(ruta) else {}
    if luz is None and vieja.get('huella') == cab['huella']:
        luz = {k: vieja[k] for k in ('luz', 'sondas', 'reflejos') if vieja.get(k)}
    luz = luz or {}
    otros = [f for l in luz.get('luz', {}).get('laminas', []) for f in (l.get('dia'), l.get('art'))] + [luz.get('sondas')] + [r.get(k) for r in luz.get('reflejos', []) for k in ('archivo', 'archivo_art')]
    pesos = [len(geo)] + [os.path.getsize(os.path.join(carpeta, f)) for f in otros if f and os.path.exists(os.path.join(carpeta, f))]
    cuentas, avisos, por = resumen(piezas, cab, pesos, E.singular)
    fallos, filas = comprobar_plano(E, piezas)
    avisos += fallos
    ficha = dict(ficha_de(E, cab, cuentas, avisos, filas), **luz)
    _escribe(os.path.join(carpeta, 'geo.bin'), geo)
    _escribe(ruta, json.dumps(ficha, ensure_ascii=False, indent=1).encode())
    if indice:
        ri = os.path.join(t.MODELOS, 'indice.json')
        i = json.load(open(ri)) if os.path.exists(ri) else dict(version=1, estaciones={})
        i['estaciones'][E.codigo] = dict(nombre=E.nombre, huella=cab['huella'], bytes=cuentas['bytes'], luz=bool(ficha['luz'].get('laminas')))
        _escribe(ri, json.dumps(i, ensure_ascii=False, indent=1).encode())
    return cuentas, avisos, por


def cuenta(cuentas, avisos, por, cuantos=14):
    aviso('%(unicos)d triángulos únicos · %(vista)d a la vista · %(llamadas)d llamadas · %(bytes)d bytes' % cuentas)
    for m, (u, v, l) in sorted(por.items(), key=lambda q: -q[1][1])[:cuantos]:
        print('      %-34s %7d únicos %8d a la vista %4d llamadas' % (m, u, v, l))
    for a in avisos:
        print('   AVISO', a)


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('codigo')
    a.add_argument('--a')
    a.add_argument('--sin-indice', action='store_true')
    a.add_argument('--estricto', action='store_true')
    a = a.parse_args()
    E = t.cargar(a.codigo)
    aviso('guion', a.codigo, t.recuento())
    piezas = me.preparar(E)
    aviso('preparar:', len(piezas), 'piezas')
    piezas = fundir(piezas)
    aviso('fundir:', len(piezas), 'piezas')
    r = exporta(E, piezas, a.a or os.path.join(t.MODELOS, E.codigo), indice=not (a.sin_indice or a.a))
    cuenta(*r)
    aviso('hecho')
    sys.exit(1 if a.estricto and r[1] else 0)
