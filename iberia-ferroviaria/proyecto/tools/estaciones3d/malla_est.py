"""Del modelo de Blender a las mallas definitivas: triángulos, islas de luz, trozos y láminas.

Lo usan hornear.py y exportar_est.py; quien modela no necesita abrirlo. Una «pieza» es un diccionario con
P (posición por esquina, n×3×3), N, U (uv en metros), I (isla de cada triángulo), L (uv de luz, 0-1), C (color) y sus propiedades.
"""
import math
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import taller_est as t

LADO = 2048
MARGEN = 2                 # píxeles por cada lado de cada isla: 4 entre vecinas
CORTE = 48.                # tamaño máximo de una isla, en metros
TROZO, TROZO_POBRE = 60., 120.


# ---------------------------------------------------------------------------
# Lectura de Blender
# ---------------------------------------------------------------------------
def leer_malla(o, dg=None):
    """Triángulos de un objeto en ejes locales del plano."""
    me = o.evaluated_get(dg).data if o.modifiers and dg else o.data
    me.calc_loop_triangles()
    n, nl, nt = len(me.vertices), len(me.loops), len(me.loop_triangles)
    V = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', V)
    lv = np.empty(nl, np.int32)
    me.loops.foreach_get('vertex_index', lv)
    tl = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get('loops', tl)
    N = np.empty(nl * 3, np.float32)
    me.corner_normals.foreach_get('vector', N)
    U = np.zeros(nl * 2, np.float32)
    if me.uv_layers:
        (me.uv_layers.get('UV') or me.uv_layers[0]).data.foreach_get('uv', U)
    V, N, U = V.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1], N.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1], U.reshape(-1, 2)
    r = dict(P=V[lv[tl]].reshape(-1, 3, 3).astype(float), N=N[tl].reshape(-1, 3, 3), U=U[tl].reshape(-1, 3, 2).astype(float), V=lv[tl].reshape(-1, 3))
    c = me.color_attributes.get('col')
    if c is not None:
        q = np.empty(len(c.data) * 4, np.float32)
        c.data.foreach_get('color', q)
        q = q.reshape(-1, 4)
        r['C'] = (q[tl] if c.domain == 'CORNER' else q[lv[tl]]).reshape(-1, 3, 4)
    a = np.cross(r['P'][:, 1] - r['P'][:, 0], r['P'][:, 2] - r['P'][:, 0])
    ok = np.linalg.norm(a, axis=1) > 1e-9
    return {k: v[ok] for k, v in r.items()}


def _recorta(r, S=CORTE):
    """Parte los triángulos grandes por múltiplos de S en sus UV: ninguna isla pasa de S metros."""
    U = r['U']
    lo, hi = U.min(1), U.max(1)
    malos = np.nonzero((np.floor(lo / S + 1e-6) < np.floor(hi / S - 1e-6)).any(1))[0]
    ext = np.ptp(U.reshape(-1, 2), axis=0).max()
    if not len(malos) or ext <= S * 1.25:
        return r
    claves = [k for k in ('P', 'N', 'U', 'C') if k in r]
    sale = {k: [] for k in claves}
    for i in malos:
        pol = [[np.concatenate([np.ravel(r[k][i][j]) for k in claves]) for j in range(3)]]
        ku = sum(r[k].shape[2] for k in claves[:claves.index('U')])
        for e in (0, 1):
            for c in range(int(math.floor(lo[i][e] / S)) + 1, int(math.ceil(hi[i][e] / S - 1e-6))):
                x, nuevos = c * S, []
                for q in pol:
                    a, b = [], []
                    for j in range(len(q)):
                        p, s = q[j], q[(j + 1) % len(q)]
                        dp, ds = p[ku + e] - x, s[ku + e] - x
                        if dp <= 1e-9:
                            a.append(p)
                        if dp >= -1e-9:
                            b.append(p)
                        if (dp < -1e-9 and ds > 1e-9) or (dp > 1e-9 and ds < -1e-9):
                            m = p + (s - p) * (dp / (dp - ds))
                            a.append(m)
                            b.append(m)
                    nuevos += [z for z in (a, b) if len(z) > 2]
                pol = nuevos
        for q in pol:
            for j in range(1, len(q) - 1):
                tri = np.stack([q[0], q[j], q[j + 1]])
                if np.linalg.norm(np.cross(tri[1, :3] - tri[0, :3], tri[2, :3] - tri[0, :3])) < 1e-8:
                    continue
                k0 = 0
                for k in claves:
                    w = r[k].shape[2]
                    sale[k].append(tri[:, k0:k0 + w])
                    k0 += w
    q = np.ones(len(U), bool)
    q[malos] = False
    n = {k: np.concatenate([r[k][q], np.array(sale[k])]) for k in claves}
    # vértices nuevos: se vuelven a soldar por posición
    _, inv = np.unique(np.round(n['P'].reshape(-1, 3) * 5000).astype(np.int64), axis=0, return_inverse=True)
    n['V'] = inv.reshape(-1, 3)
    return n


def _islas(r, S=CORTE):
    """Isla de cada triángulo: vecinos por arista con UV continuas y quiebro menor de 40°."""
    V, U = r['V'], r['U']
    n = len(V)
    g = np.cross(r['P'][:, 1] - r['P'][:, 0], r['P'][:, 2] - r['P'][:, 0])
    a = np.linalg.norm(g, axis=1)
    g = g / a[:, None]
    i0, i1 = V.ravel(), V[:, [1, 2, 0]].ravel()
    u0, u1 = U.reshape(-1, 2), U[:, [1, 2, 0]].reshape(-1, 2)
    giro = i0 > i1
    lo, hi = np.where(giro, i1, i0), np.where(giro, i0, i1)
    ul, uh = np.where(giro[:, None], u1, u0), np.where(giro[:, None], u0, u1)
    f = np.repeat(np.arange(n), 3)
    o = np.lexsort((hi, lo))
    s, q = o[:-1], o[1:]
    igual = (lo[s] == lo[q]) & (hi[s] == hi[q])
    s, q = s[igual], q[igual]
    ok = (np.abs(ul[s] - ul[q]).max(1) < 2e-4) & (np.abs(uh[s] - uh[q]).max(1) < 2e-4) & ((g[f[s]] * g[f[q]]).sum(1) > .766)
    cel = np.floor(U.mean(1) / S)
    ok &= (cel[f[s]] == cel[f[q]]).all(1)
    m = coo_matrix((np.ones(ok.sum()), (f[s[ok]], f[q[ok]])), shape=(n, n))
    return connected_components(m, directed=False)[1], a / 2, (f[s], f[q])


# ---------------------------------------------------------------------------
# Preparación
# ---------------------------------------------------------------------------
def luz_defecto(o, mat, area, ni):
    """Píxeles por metro si el guion no los fija."""
    d = t.ficha_material(mat)
    if d.get('clase', 'opaco') != 'opaco' or area / max(ni, 1) < .22:
        return 0.
    if mat in ('carril', 'carril-rodadura', 'traviesa'):
        return 0.
    if mat in ('balasto', 'zinc', 'teja', 'hierba', 'tierra', 'asfalto'):
        return 1.
    return 3. if o.get('parte') == 'cover' else 5.


def preparar(E, densidad=1.):
    """Lista de piezas definitivas. Las repetidas llevan M (matrices 4×4 en ejes del plano) y no llevan mapa de luz."""
    bpy = t.bpy
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    objs = [o for o in bpy.data.collections['estacion'].objects if o.type == 'MESH' and len(o.data.polygons)]
    cuenta = {}
    for o in objs:
        if o.get('repetido'):
            cuenta[_clave(o)] = cuenta.get(_clave(o), 0) + 1
    rep, grupos = {}, {}
    for o in objs:
        M = t._de_bl(o.matrix_world)
        k = _clave(o)
        if o.get('repetido') and cuenta[k] > 1 and o.get('movil') is None:
            if k not in rep:
                r = leer_malla(o, dg)
                rep[k] = dict(r, **_prop(o), M=[], lamina=-1, repetida=True)
            rep[k]['M'].append(M)
            continue
        r = leer_malla(o, dg)
        if not len(r['P']):
            continue
        p = _prop(o)
        if p['movil'] is not None:                        # en los ejes de su móvil
            q = E.moviles[p['movil']]
            M = np.linalg.inv(t._mat(q['x'], q['y'], q['z'], math.degrees(q['giro']))) @ M
        r['P'] = r['P'] @ M[:3, :3].T + M[:3, 3]
        r['N'] = r['N'] @ np.linalg.inv(M[:3, :3])
        r['N'] = r['N'] / np.maximum(np.linalg.norm(r['N'], axis=2, keepdims=True), 1e-9)
        r = _recorta(r)
        I, A, vec = _islas(r)
        ni = I.max() + 1
        area = np.bincount(I, A, ni)
        largo = _largos(r['U'], I, ni)
        fina = area / np.maximum(largo.max(1), 1e-6) < .03
        luz = o.get('luz')
        luz = luz_defecto(o, p['material'], area[~fina].sum(), int((~fina).sum())) if luz is None else float(luz)
        if p['movil'] is not None or t.ficha_material(p['material']).get('clase') in ('vidrio', 'emisor', 'pantalla') or fina.all():
            luz = 0.
        r.update(I=I, area=A, luz=np.full(len(I), luz * densidad), fina=fina[I], dueno=_dueno(I, ni, area, fina, vec))
        clave = (p['nivel'], p['parte'], p['material'], tuple(p['tinte'] or ()), p['movil'], p['pieza'], p['extra'], luz > 0, 'C' in r)
        grupos.setdefault(clave, []).append((r, p))
    piezas = []
    for l in grupos.values():
        base, sig = {k: [] for k in ('P', 'N', 'U', 'I', 'area', 'luz', 'fina', 'dueno') + (('C',) if 'C' in l[0][0] else ())}, 0
        for r, _ in l:
            for k in base:
                base[k].append(r[k] + sig if k in ('I', 'dueno') else r[k])
            sig += r['I'].max() + 1
        r = {k: np.concatenate(v) for k, v in base.items()}
        pobre = len(r['P']) < 3000 and not r['luz'].any()
        for ix in _trozos(r, TROZO_POBRE if pobre else TROZO, l[0][1]['movil'] is not None):
            q = {k: v[ix] for k, v in r.items()}
            _, inv = np.unique(np.concatenate([q['I'], q['dueno']]), return_inverse=True)
            q['I'], q['dueno'] = inv[:len(ix)], inv[len(ix):]
            piezas.append(dict(q, **l[0][1], lamina=-1, repetida=False))
    for r in rep.values():
        r['M'] = np.array(r['M'])
        piezas.append(r)
    piezas.sort(key=lambda p: (str(p['nivel']), p['parte'], p['material'], p['repetida']))
    for i, p in enumerate(piezas):
        p['nombre'] = '%s·%s·%s·%d' % (p['nivel'], p['parte'], p['material'], i)
    return piezas


def _prop(o):
    import json
    extra = {k: o[k] for k in ('textura', 'doble', 'sombra') if k in o}
    for k in ('pantalla', 'rotulo'):
        if k in o:
            extra[k] = json.loads(o[k]) if isinstance(o[k], str) else o[k].to_dict()
    m = o.get('movil')
    return dict(nivel=str(o.get('nivel', 'P0')), parte=o.get('parte', 'base'), material=o.get('material', 'pintura'),
                tinte=[round(float(c), 4) for c in o['tinte']] if o.get('tinte') is not None else None,
                movil=int(m) if m is not None and str(m).lstrip('-').isdigit() else None, pieza=o.get('pieza'), extra=json.dumps(extra, ensure_ascii=False, sort_keys=True))


def _clave(o):
    p = _prop(o)
    return (o.data.name, p['nivel'], p['parte'], tuple(p['tinte'] or ()), p['movil'], p['extra'])


def _largos(U, I, n):
    u = U.reshape(-1, 2)
    i = np.repeat(I, 3)
    lo, hi = np.full((n, 2), np.inf), np.full((n, 2), -np.inf)
    np.minimum.at(lo, i, u)
    np.maximum.at(hi, i, u)
    return hi - lo


def _dueno(I, n, area, fina, vec):
    """Los chaflanes toman la luz de la isla grande a la que están pegados."""
    d = np.arange(n)
    a, b = I[vec[0]], I[vec[1]]
    s = np.concatenate([a, b]), np.concatenate([b, a])
    ok = fina[s[0]] & ~fina[s[1]]
    x, y = s[0][ok], s[1][ok]
    o = np.argsort(area[y], kind='stable')
    d[x[o]] = y[o]                                        # gana la mayor
    ok = fina[s[0]] & fina[s[1]]                          # esquinas: por su vecina
    x, y = s[0][ok], s[1][ok]
    # Solo se hereda de una vecina que ya encontró una cara ancha.
    # Dos chaflanes aislados podían prestarse luz mutuamente y, tras
    # trocear el grupo, quedar ambos sin vértices para anclar sus UV.
    # Los aislados conservan su propio espacio de textura.
    sin = fina[d[x]] & ~fina[d[y]]
    if sin.any():
        i, j = x[sin], d[y[sin]]
        orden = np.argsort(area[j], kind='stable')
        d[i[orden]] = j[orden]
    return d[I]


def _trozos(r, lim, entero=False):
    """Índices de triángulos por trozos de menos de `lim` metros, sin partir islas."""
    n = len(r['P'])
    if entero:
        return [np.arange(n)]
    isla = r['dueno']
    ni = isla.max() + 1
    c = r['P'].reshape(-1, 3)
    i = np.repeat(isla, 3)
    lo, hi = np.full((ni, 3), np.inf), np.full((ni, 3), -np.inf)
    np.minimum.at(lo, i, c)
    np.maximum.at(hi, i, c)
    hay = np.unique(isla)
    sal, pila = [], [hay]
    while pila:
        q = pila.pop()
        a, b = lo[q].min(0), hi[q].max(0)
        e = int(np.argmax(b - a))
        if (b - a)[e] <= lim or len(q) < 2:
            sal.append(q)
            continue
        m = (lo[q, e] + hi[q, e]) / 2
        partes = int(math.ceil((b - a)[e] / lim))
        cor = a[e] + (b - a)[e] * (partes // 2 if partes > 1 else .5) / max(partes, 2)
        s = m < cor
        if s.all() or not s.any():
            s = m < np.median(m)
            if s.all() or not s.any():
                sal.append(q)
                continue
        pila += [q[s], q[~s]]
    cual = np.zeros(ni, int)
    for k, q in enumerate(sal):
        cual[q] = k
    k = cual[isla]
    o = np.argsort(k, kind='stable')
    return np.split(o, np.nonzero(np.diff(k[o]))[0] + 1)


# ---------------------------------------------------------------------------
# Láminas
# ---------------------------------------------------------------------------
def _estantes(w, h, lado):
    """Empaqueta rectángulos por estantes con relleno de huecos (cielo por tramos). Devuelve x, y y si caben todos."""
    o = np.lexsort((-w, -h))
    x, y = np.zeros(len(w), int), np.zeros(len(w), int)
    cielo = [[0, 0, lado]]                                # x, altura, ancho
    for i in o:
        wi, hi = int(w[i]), int(h[i])
        mejor = None
        for k in range(len(cielo)):
            x0 = cielo[k][0]
            if x0 + wi > lado:
                break
            top, q, resto = 0, k, wi
            while resto > 0:
                top = max(top, cielo[q][1])
                resto -= cielo[q][2]
                q += 1
            if top + hi <= lado and (mejor is None or top + hi < mejor[0]):
                mejor = (top + hi, k, x0, top)
        if mejor is None:
            return x, y, False
        _, k, x0, top = mejor
        x[i], y[i] = x0, top
        nuevo, fin = [x0, top + hi, wi], x0 + wi
        q = k
        while q < len(cielo) and cielo[q][0] < fin:
            s = cielo[q]
            if s[0] + s[2] <= fin:
                cielo.pop(q)
            else:
                s[2] -= fin - s[0]
                s[0] = fin
                break
        cielo.insert(k, nuevo)
        for q in (k, k - 1):                              # funde tramos de la misma altura
            if 0 <= q < len(cielo) - 1 and cielo[q][1] == cielo[q + 1][1]:
                cielo[q][2] += cielo[q + 1][2]
                cielo.pop(q + 1)
    return x, y, True


def empaquetar(piezas, laminas=3, lado=LADO):
    """Asigna lámina y uv de luz a las piezas con luz>0. Reduce la densidad solo si no cabe. Devuelve un resumen."""
    con = [p for p in piezas if not p['repetida'] and p['luz'].any()]
    if not con:
        return dict(laminas=0, factor=1., ocupacion=[])
    datos = []
    for p in con:
        gr = ~p['fina'] | (p['dueno'] == p['I'])
        ni = p['I'].max() + 1
        u, i = p['U'][gr].reshape(-1, 2), np.repeat(p['I'][gr], 3)
        lo, hi = np.full((ni, 2), np.inf), np.full((ni, 2), -np.inf)
        np.minimum.at(lo, i, u)
        np.maximum.at(hi, i, u)
        luz = np.zeros(ni)
        luz[p['I'][gr]] = p['luz'][gr]
        datos.append((lo, hi - lo, luz, np.unique(i)))
    f = 1.
    while True:
        tam = []
        for lo, d, luz, q in datos:
            s = np.zeros((len(luz), 2), int)
            s[q] = np.ceil(d[q] * luz[q, None] * f - 1e-6).astype(int) + 1 + 2 * MARGEN
            tam.append(s)
        area = np.array([s.prod(1).sum() for s in tam])
        n = max(1, min(laminas, int(math.ceil(area.sum() / (lado * lado * .90)))))
        while n <= laminas:
            # reparte por nivel y zona, con áreas parecidas
            o = sorted(range(len(con)), key=lambda i: (str(con[i]['nivel']), con[i]['parte'] == 'cover', con[i]['P'][:, 0, 2].mean()))
            ac = np.cumsum(area[o]) - area[o] / 2
            cual = np.minimum((ac / area.sum() * n).astype(int), n - 1)
            bien, pone = True, []
            for k in range(n):
                quien = [o[j] for j in range(len(o)) if cual[j] == k]
                if not quien:
                    bien = False
                    break
                w = np.concatenate([tam[i][datos[i][3]][:, 0] for i in quien])
                h = np.concatenate([tam[i][datos[i][3]][:, 1] for i in quien])
                gira = h > w                                  # tumbadas: los estantes llenan mejor
                x, y, ok = _estantes(np.where(gira, h, w), np.where(gira, w, h), lado)
                bien &= ok
                if not ok:
                    break
                pone.append((quien, x, y, gira))
            if bien:
                break
            n += 1
        if bien:
            break
        # No probar decenas de densidades que no caben siquiera por área.
        if f < .008:
            raise ValueError('Demasiadas islas para estas láminas de luz. Aumenta --lado o --laminas.')
        f *= min(.94, math.sqrt(laminas * lado**2 * .89 / max(1, area.sum())))
    ocup = []
    for k, (quien, x, y, gira) in enumerate(pone):
        a = 0
        for i in quien:
            p, (lo, d, luz, q) = con[i], datos[i]
            m = len(q)
            X, Y, G = np.zeros(len(luz)), np.zeros(len(luz)), np.zeros(len(luz), bool)
            X[q], Y[q], G[q] = x[a:a + m], y[a:a + m], gira[a:a + m]
            a += m
            I = p['I']
            # Las islas finas reciben después las UV del bisel vecino.
            ancla = np.where(np.isfinite(lo), lo, 0)
            uv = (p['U'] - ancla[I][:, None]) * (luz[I] * f)[:, None, None]
            uv = np.where(G[I][:, None, None], uv[..., ::-1], uv)
            L = uv + np.stack([X[I], Y[I]], 1)[:, None] + MARGEN + .5
            fi = p['fina'] & (p['dueno'] != I)
            if fi.any():                                      # chaflanes: el punto más próximo de su isla
                gr = ~fi
                an = np.c_[p['P'][gr].reshape(-1, 3), np.repeat(I[gr], 3) * 1e3]
                pr = np.c_[p['P'][fi].reshape(-1, 3), np.repeat(p['dueno'][fi], 3) * 1e3]
                L[fi] = L[gr].reshape(-1, 2)[cKDTree(an).query(pr)[1]].reshape(-1, 3, 2)
            p['L'], p['lamina'] = L / lado, k
        ocup.append(round(float(sum(area[i] for i in quien)) / lado / lado, 3))
    return dict(laminas=len(pone), factor=round(f, 3), ocupacion=ocup, islas=int(sum(len(q[3]) for q in datos)))
