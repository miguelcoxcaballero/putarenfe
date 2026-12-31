"""Reparto y fórmulas de la lámina de librea. Implementa CONTRATO-UV.md.

Python puro: lo usan el taller (dentro de Blender), el exportador y el pintor.
    from atlas import Atlas
    a = Atlas(ficha['vehiculos'])
    px, py = a.costado('cabeza', 'izquierdo', z, y)
"""
import json
import sys

ANCHO = 4096
E = 128.0          # px/m en COSTADO y FRENTE
ET = 64.0          # px/m en TECHO
Y_BAJO, Y_ALTO = 0.30, 4.30
SEMI = 2.00        # semiancho de las zonas FRENTE y TECHO, en metros
FILA = 512
FILA_TECHO = 256
HUECO = 3584       # 28 m
MEDIO = 1792       # 14 m
LIMITE_MEDIO = 14.0
N_FRENTE = 0.80
N_TECHO = 0.82
CANTO = 0.06       # los testeros toman el color a 6 cm del borde

PALETA = ['caja', 'techo', 'faldon', 'puerta', 'testero', 'enganche', 'acento',
          'mascara', 'asiento', 'asiento2', 'mesa', 'pared', 'suelo', 'pasamanos',
          'equipo', 'fuelle']


class Hueco:
    """Sitio de un vehículo en la lámina, en píxeles."""
    __slots__ = ('id', 'largo', 'medio', 'pareja', 'x0', 'y0', 'xt', 'yt', 'cabina')

    def __repr__(self):
        return ('%s: L=%.3f %s costado (%d,%d) techo (%d,%d)' % (
            self.id, self.largo, 'medio' if self.medio else 'entero',
            self.x0, self.y0, self.xt, self.yt))


class Atlas:
    def __init__(self, vehiculos):
        """vehiculos: lista de dicts con 'id', 'largo' y, si procede, 'cabina'."""
        self.huecos = {}
        parejas, medio_libre = 0, None
        for v in vehiculos:
            # Un salón de preferente o cafetería admite su propio interior
            # compartiendo la pintura de otro coche de igual longitud.
            if v.get('misma_lamina'):
                h = self.huecos[v['misma_lamina']]
                if abs(h.largo - float(v['largo'])) > .001 or h.cabina != bool(v.get('cabina')):
                    raise ValueError('La lámina se comparte sólo con una caja de igual longitud.')
                self.huecos[v['id']] = h
                continue
            h = Hueco()
            h.id, h.largo = v['id'], float(v['largo'])
            h.cabina = bool(v.get('cabina'))
            if h.largo > 28.0:
                raise ValueError('%s mide más de 28 m' % h.id)
            h.medio = h.largo <= LIMITE_MEDIO
            if h.medio and medio_libre is not None:
                h.pareja, h.x0, medio_libre = medio_libre, MEDIO, None
            else:
                h.pareja, h.x0 = parejas, 0
                parejas += 1
                if h.medio:
                    medio_libre = h.pareja
            h.y0 = 2 * FILA * h.pareja
            self.huecos[h.id] = h
        self.parejas = parejas
        x = fila = 0
        for v in vehiculos:
            if v.get('misma_lamina'):
                continue
            h = self.huecos[v['id']]
            w = MEDIO // 2 if h.medio else HUECO // 2
            if x + w > ANCHO:
                x, fila = 0, fila + 1
            h.xt, h.yt = x, 2 * FILA * parejas + FILA_TECHO * fila
            x += w
        self.alto = 2 * FILA * parejas + FILA_TECHO * (fila + 1)
        if self.alto > 4096:
            raise ValueError('La lámina mide %d px de alto: sobran vehículos distintos' % self.alto)

    @property
    def tam(self):
        return ANCHO, self.alto

    # --- metros → píxeles -------------------------------------------------
    def costado(self, vid, lado, z, y):
        h = self.huecos[vid]
        y = min(Y_ALTO, max(Y_BAJO, y))
        if lado in ('izquierdo', -1):
            return h.x0 + z * E, h.y0 + (Y_ALTO - y) * E
        return h.x0 + (h.largo - z) * E, h.y0 + FILA + (Y_ALTO - y) * E

    def frente(self, vid, x, y):
        h = self.huecos[vid]
        y = min(Y_ALTO, max(Y_BAJO, y))
        return HUECO + (SEMI - x) * E, h.y0 + (Y_ALTO - y) * E

    def techo(self, vid, z, x):
        h = self.huecos[vid]
        return h.xt + z * ET, h.yt + (SEMI - x) * ET

    def paleta(self, nombre):
        n = PALETA.index(nombre) if isinstance(nombre, str) else int(nombre)
        return HUECO + 32 + 64 * (n % 8), FILA + 32 + 64 * (n // 8)

    # --- zona según la normal exterior ------------------------------------
    def zona(self, n, z=0.0, largo_cabina=0.0):
        nx, ny, nz = n
        if z < largo_cabina and nz < 0 and abs(nz) > N_FRENTE and abs(nz) >= abs(nx):
            return 'frente'
        if ny > N_TECHO:
            return 'techo'
        return 'costado'

    def uv(self, px, py):
        """u, v con v = 0 arriba (convenio del navegador)."""
        return px / ANCHO, py / self.alto

    # --- rectángulos (x, y, ancho, alto) para el pintor ------------------
    def rect_costado(self, vid, lado):
        h = self.huecos[vid]
        return h.x0, h.y0 + (0 if lado in ('izquierdo', -1) else FILA), \
            MEDIO if h.medio else HUECO, FILA

    def rect_frente(self, vid):
        return HUECO, self.huecos[vid].y0, FILA, FILA

    def rect_techo(self, vid):
        h = self.huecos[vid]
        return h.xt, h.yt, (MEDIO if h.medio else HUECO) // 2, FILA_TECHO

    def rect_paleta(self, nombre):
        px, py = self.paleta(nombre)
        return px - 32, py - 32, 64, 64


def plantilla(ficha, salida):
    """Dibuja la plantilla acotada de un tren, para pintar encima."""
    from PIL import Image, ImageDraw
    a = Atlas(ficha['vehiculos'])
    im = Image.new('RGB', a.tam, (24, 28, 34))
    d = ImageDraw.Draw(im)
    for v in ficha['vehiculos']:
        for lado in ('izquierdo', 'derecho'):
            x, y, w, h = a.rect_costado(v['id'], lado)
            d.rectangle([x, y, x + w - 1, y + h - 1], fill=(222, 224, 226), outline=(120, 40, 40))
            for m in range(0, int(v['largo']) + 1):
                p, _ = a.costado(v['id'], lado, m, 1)
                d.line([p, y, p, y + h], fill=(196, 200, 206) if m % 5 else (150, 156, 166))
            for m in range(1, 5):
                _, q = a.costado(v['id'], lado, 0, m)
                d.line([x, q, x + w, q], fill=(196, 200, 206))
            for campo, color in (('ventanas', (60, 70, 84)), ('puertas', (190, 120, 60))):
                for e in v.get(campo) or []:
                    if e.get('lados', 'ambos') not in ('ambos', lado):
                        continue
                    z0 = e['z0'] if 'z0' in e else e['z'] - e['ancho'] / 2
                    z1 = e['z1'] if 'z1' in e else e['z'] + e['ancho'] / 2
                    p, q = a.costado(v['id'], lado, z0, e['y1'])
                    r, s = a.costado(v['id'], lado, z1, e['y0'])
                    d.rectangle([min(p, r), q, max(p, r), s], outline=color, width=3)
            sil = v.get('silueta')
            if sil:
                pts = [a.costado(v['id'], lado, z, y) for z, y in sil]
                d.line(pts, fill=(200, 30, 60), width=3)
            d.text((x + 12, y + 8), '%s · %s · L=%.3f m' % (v['id'], lado, v['largo']), fill=(150, 20, 40))
        if v.get('cabina'):
            x, y, w, h = a.rect_frente(v['id'])
            d.rectangle([x, y, x + w - 1, y + h - 1], fill=(210, 220, 214), outline=(40, 120, 60))
            d.text((x + 12, y + 8), v['id'] + ' · frente', fill=(30, 90, 50))
        x, y, w, h = a.rect_techo(v['id'])
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=(205, 210, 226), outline=(40, 60, 140))
        d.text((x + 8, y + 6), v['id'] + ' · techo', fill=(30, 50, 120))
    for i, nombre in enumerate(PALETA):
        x, y, w, h = a.rect_paleta(i)
        d.rectangle([x, y, x + w - 1, y + h - 1], outline=(200, 200, 120))
        d.text((x + 3, y + 24), nombre[:9], fill=(230, 230, 160))
    im.save(salida)
    return a


def _pruebas():
    a = Atlas([{'id': 'cabeza', 'largo': 25.675, 'cabina': True}, {'id': 'remolque', 'largo': 24.775}])
    assert a.tam == (4096, 2304)
    assert a.costado('cabeza', 'izquierdo', 0, 4.30) == (0, 0)
    assert a.costado('cabeza', 'derecho', 25.675, 0.30) == (0, 1024)
    assert a.costado('remolque', 'izquierdo', 10, 2.30) == (1280, 1280)
    assert a.frente('cabeza', 0, 4.30) == (3840, 0)
    assert a.techo('remolque', 1, 0) == (1792 + 64, 2048 + 128)
    assert a.paleta('asiento') == (3616, 608)
    b = Atlas([{'id': 'motriz', 'largo': 20.0, 'cabina': True}, {'id': 'a', 'largo': 13.1},
               {'id': 'b', 'largo': 13.1}, {'id': 'c', 'largo': 13.1}])
    assert b.tam == (4096, 3072 + 512), b.tam
    assert (b.huecos['b'].x0, b.huecos['b'].y0) == (1792, 1024)
    assert (b.huecos['c'].x0, b.huecos['c'].y0) == (0, 2048)
    assert (b.huecos['c'].xt, b.huecos['c'].yt) == (0, 3328), repr(b.huecos['c'])
    assert a.zona((-1, 0, 0)) == 'costado' and a.zona((0, 1, 0)) == 'techo'
    assert a.zona((0, .1, -.99), 0.1, 8) == 'frente'
    for h in list(a.huecos.values()) + list(b.huecos.values()):
        print(h)
    print('Contrato UV: pruebas correctas')


if __name__ == '__main__':
    if len(sys.argv) == 3:
        with open(sys.argv[1], encoding='utf8') as f:
            print(plantilla(json.load(f), sys.argv[2]).tam)
    else:
        _pruebas()
