"""Taller de modelado de trenes. Se importa desde series/<id>.py:

    from taller import *

Reúne el núcleo de mallas (_malla), el casco paramétrico (_casco), la rodadura
(_rodaje), el techo y los pantógrafos (_techo), el interior (_interior) y los
extremos de coche (_extremos), y añade las clases Tren y Vehiculo. La guía de
uso está en GUIA.md; el ejemplo completo, en series/s103.py.
"""
import argparse
import json
import os
import sys
import time
import numpy as np
import bpy                                            # noqa: F401  (carga mathutils)
import atlas as _atlas
import exportar as _exp
from _malla import *                                  # noqa: F401,F403
from _malla import _unit
import math                                           # noqa: F401
from _casco import *                                  # noqa: F401,F403
from _casco import Casco, Recto
from _rodaje import *                                 # noqa: F401,F403
from _techo import *                                  # noqa: F401,F403
from _interior import *                               # noqa: F401,F403
from _extremos import *                               # noqa: F401,F403

NIVELES = ('cerca', 'medio', 'lejano')
LIMITE = {'cerca': (45000, 28000), 'medio': (6000, 6000), 'lejano': (500, 500)}


class Vehiculo:
    """Un vehículo distinto de la serie en un nivel de detalle."""

    def __init__(self, tren, vid, nivel):
        d = tren.datos[vid]
        self.tren, self.id, self.nivel = tren, vid, nivel
        self.largo, self.cabina = d['largo'], bool(d.get('cabina'))
        self.cerca, self.medio, self.lejano = (nivel == n for n in NIVELES)
        self.malla = Malla()
        self.instancias, self.moviles = [], []
        self.hueco, self.atlas = tren.atlas.huecos[vid], tren.atlas
        self.ficha = dict(d, puertas=[], ventanas=[], bogies=[], banda_pintada=None)
        self.piel = None
        self._paso, self._moviles = {}, {}

    # --- casco ------------------------------------------------------------
    def casco(self, seccion, morro=None, **k):
        self.piel = Casco(seccion, self.largo, morro, nivel=self.nivel, **k)
        q = self.piel.seccion(np.linspace(0, 1, 1001))
        self.ancho, self.alto = float(2 * q[:, 0].max()), float(q[-1, 1])
        self.ficha.update(ancho=round(self.ancho, 3), alto=round(self.alto, 3),
                          largo_cabina=round(self.piel.morro.largo, 3))
        return self.piel

    def paso_intercirculacion(self, cual='ambos', ancho=.95, y0=1.2, y1=3.25, radio=.12, material='carroceria', dentro=0.):
        """Hueco del testero por el que se pasa de coche a coche."""
        for c in ('ini', 'fin') if cual == 'ambos' else (cual,):
            self._paso[c] = dict(paso=(ancho, y0, y1, radio) if ancho else None, material=material, dentro=dentro)

    def cerrar_casco(self):
        """Corta la piel con todo lo pedido y cierra los testeros."""
        c = self.piel
        lc = c.morro.largo if self.cabina else 0.
        if getattr(c, 'cortes', None):
            self.ficha['cortes'] = c.cortes
        d, bd = c.mallar(1, self.hueco, self.atlas, lc)
        i, bi = c.mallar(-1, self.hueco, self.atlas, lc)
        self.malla.añadir(d).añadir(i)
        for cual in ('ini', 'fin'):
            if cual == 'ini' and c.morro.largo > 0:
                continue
            p = self._paso.get(cual, dict(paso=None, material='carroceria', dentro=0.))
            self.malla.añadir(c.testero(bd, bi, cual, self.hueco, self.atlas,
                                        paso=None if self.lejano else p['paso'], material=p['material'], dentro=p['dentro']))
        # partes móviles: cada grupo que se mueve igual es una pieza en ejes del coche
        for (pz, lado), m in c.sueltas.items():
            n = pz + {1: 'd', -1: 'i', 0: ''}[lado]
            self.tren.pieza(n, m)
            self.instancias.append(dict(pieza=n, movil=len(self.moviles)))
            self.moviles.append(dict(vehiculo=self.id, malla=n, **self._moviles[(pz, lado)]))
        # cornisa: altura a la que la normal pasa a la zona TECHO
        t = np.linspace(.5, 1, 2001)
        u = np.full_like(t, c.u1 - .3 * (c.u1 - c.u0))
        n = c.normal(u, t)
        k = np.argmax(n[:, 1] > _atlas.N_TECHO)
        self.ficha['alto_cornisa'] = round(float(c.S(u[k:k + 1], t[k:k + 1])[0, 1]), 3)
        # silueta lateral para la plantilla del pintor
        z = np.r_[np.linspace(0, max(lc, .1), 30), self.largo]
        uu = np.clip(c.morro.u_de_z(z), c.u0, c.u1) if self.cabina else z
        U, T = np.meshgrid(uu, np.linspace(0, 1, 81), indexing='ij')
        P = c.S(U, T)
        a = [(P[j, :, 2][np.argmax(P[j, :, 1])], P[j, :, 1].max()) for j in range(len(uu))]
        b = [(P[j, :, 2][np.argmin(P[j, :, 1])], P[j, :, 1].min()) for j in range(len(uu))]
        self.ficha['planta'] = [[round(float(x), 3), round(float(w), 3)] for x, w in zip(P[:, 0, 2], P[:, :, 0].max(1))]
        self.ficha['silueta'] = [[round(float(x), 3), round(float(y), 3)] for x, y in b[::-1] + a]
        return self

    # --- huecos de alto nivel ---------------------------------------------
    def ventana(self, z0, z1, y0, y1, radio=.08, divisiones=(), ancho_division=.06, lados='ambos', apuntar=True, **k):
        """Ventana lateral con junta, vidrio curvo enrasado y montantes."""
        n = 5 if self.cerca else 2
        r = radio if not self.lejano else 0
        self.piel.ventana(rect(z0, y0, z1, y1, r, n), lados=lados, **k)
        if self.cerca:
            for z in divisiones:
                w = ancho_division / 2
                self.piel.abrir([(z - w, y0 + .022), (z + w, y0 + .022), (z + w, y1 - .022), (z - w, y1 - .022)],
                                material='negro', hundido=.0055, canto='negro', orden=7, lados=lados, nombre='montante')
        if apuntar:
            self.ficha['ventanas'].append(dict(z0=round(z0, 3), z1=round(z1, 3), y0=y0, y1=y1, radio=radio, lados=lados))

    def puerta(self, z, ancho, y0, y1, radio=.09, hojas=1, hundida=.002, holgura=.010, ventana=None, apertura='encajable', desliza=1,
               lados='ambos', boton='lado', altura_boton=None, tirador=True, estribo=.09, estribo_movil=False, vierteaguas=True,
               mat_estribo='aluminio', pasamanos=False, orden=3, forma=None, grosor=.045, hondo_hueco=.10, dura=2.6):
        """Puerta de viajeros completa y con las hojas sueltas para que se abran.
          z            centro de la puerta
          y0, y1       canto inferior y superior del hueco
          hojas        1 (alta velocidad) o 2 (cercanías)
          apertura     'encajable' (sale y corre por fuera) o 'corredera' (se mete en la caja;
                       entonces hundida ≥ 0,03)
          desliza      hacia dónde corre la hoja única: +1 cola, −1 morro
          hundida      cuánto queda la hoja por detrás de la piel
          ventana      dict(ancho, y0, y1, radio) por hoja, o dict(ovalo=(semiancho, semialto), y=centro)
          boton        'lado' (en la caja, junto a la puerta), 'hoja' o None
          estribo      vuelo del peldaño inferior, 0 para no ponerlo; estribo_movil lo saca al abrir
          forma        contorno propio [(z, y)…] si no es un rectángulo
        Lo que hay detrás lo pone `vestibulo`."""
        c, w = self.piel, ancho / 2
        n = 4 if self.cerca else 1
        borde = forma or rect(z - w, y0, z + w, y1, radio if not self.lejano else 0, n)
        self.ficha['puertas'].append(dict(z=round(z, 3), ancho=ancho, y0=y0, y1=y1, hojas=hojas, lados=lados))
        if self.lejano:
            return
        if self.medio:
            c.region('puerta:hoja', c.poligono(borde), 'carroceria', lados, orden=orden + .1)
            for h in range(hojas if ventana else 0):
                c.region('puerta:vidrio', c.poligono(self._hueco_ventana(ventana, z, ancho, hojas, h, 1)), 'vidrio', lados, orden=orden + .5)
            return
        uv = c.poligono(borde)
        c.region('puerta:hueco', uv, None, lados, vacio=True, fondo=hondo_hueco, canto='carroceria:puerta', orden=orden)
        marcha = .10 if apertura == 'encajable' else 0.
        sentidos = [desliza] if hojas == 1 else [-1, 1]
        ladosn = {'ambos': (1, -1), 'derecho': (1,), 'izquierdo': (-1,)}[lados]
        for h, s in enumerate(sentidos):
            pz = '%s~puerta%s%s' % (self.id, '+' if s > 0 else '-', '' if apertura == 'encajable' else 'c')
            if hojas == 1:
                hoja = c.encoger(uv, holgura)
            else:
                a, b = (z - w + holgura, z - .006) if s < 0 else (z + .006, z + w - holgura)
                q = [(a, y0 + holgura, radio if s < 0 else .004), (b, y0 + holgura, .004 if s < 0 else radio),
                     (b, y1 - holgura, .004 if s < 0 else radio), (a, y1 - holgura, radio if s < 0 else .004)]
                hoja = c.poligono(radios(q, n))
            k = dict(pieza=pz, grosor=hundida + grosor)
            c.region('puerta:hoja', hoja, 'carroceria', lados, hundido=hundida, canto='carroceria', orden=orden + .1 + h * .01, **k)
            if hojas == 2:
                a, b = (z - .034, z - .007) if s < 0 else (z + .007, z + .034)
                c.abrir([(a, y0 + holgura + .002), (b, y0 + holgura + .002), (b, y1 - holgura - .002), (a, y1 - holgura - .002)], material='goma',
                        hundido=hundida + .003, canto='goma', orden=orden + .2 + h * .01, lados=lados, nombre='puerta:goma', **k)
            if ventana:
                uvv = c.poligono(self._hueco_ventana(ventana, z, ancho, hojas, h, n))
                if ventana.get('marco'):
                    c.region('puerta:marco', uvv, 'aluminio', lados, hundido=hundida - .004, canto='aluminio', orden=orden + .3, **k)
                    uvv = c.encoger(uvv, ventana['marco'])
                c.region('puerta:junta', uvv, 'goma', lados, hundido=hundida + .001, canto='goma', orden=orden + .4, **k)
                uvv = c.encoger(uvv, .02)
                c.region('puerta:vidrio', uvv, 'vidrio', lados, hundido=hundida + .006, canto='goma',
                         orden=orden + .5, jamba=(grosor - .008, 'goma'), **k)
            for lado in ladosn:
                clave = (pz, lado)
                self._moviles.setdefault(clave, dict(tipo='puerta', lado='derecho' if lado > 0 else 'izquierdo', z=[], dura=dura,
                                                    recorrido=([{'hasta': .24, 'mueve': [round(marcha * lado, 3), 0, 0]}] if marcha else [])
                                                    + [{'hasta': 1, 'mueve': [0, 0, round(s * (ancho / hojas + (.05 if marcha else -.03)), 3)]}]))['z'].append(round(z, 3))
                M = self.piel.sueltas.setdefault(clave, Malla())
                if boton == 'hoja':
                    zb = z + s * .13 if hojas == 2 else z - s * (w - .15)
                    p, nn = c.en(zb, altura_boton or (y0 + .95), 'lateral', lado, fuera=-hundida)
                    M.añadir(boton_puerta(p, nn))
                if tirador:
                    zt = z - s * w * .66 if hojas == 1 else z + s * w * .20
                    p, nn = c.en(zt, y0 + .62, 'lateral', lado, fuera=-hundida)
                    M.añadir(tirador_puerta(p, nn))
        M = Malla()
        for lado in ladosn:
            if boton == 'lado':
                p, nn = c.en(z - desliza * (w + .14), altura_boton or (y0 + .95), 'lateral', lado)
                M.añadir(boton_puerta(p, nn))
            if estribo:
                p, _ = c.en(z, y0 + .01, 'lateral', lado)
                E = Malla()
                E.caja(p[0] + lado * (estribo / 2 - .03), y0 - .022, z, estribo + .06, .028, ancho * .96, mat_estribo, bisel=.006)
                E.caja(p[0] + lado * (estribo - .012), y0 - .006, z, .03, .008, ancho * .92, 'antideslizante')
                if estribo_movil:
                    clave = ('%s~estribo' % self.id, lado)
                    E.caja(p[0] - lado * .12, y0 - .040, z, .30, .02, ancho * .94, 'antideslizante')
                    c.sueltas.setdefault(clave, Malla()).añadir(E)
                    self._moviles.setdefault(clave, dict(tipo='estribo', lado='derecho' if lado > 0 else 'izquierdo', z=[], dura=1.2,
                                                        recorrido=[{'hasta': 1, 'mueve': [round(lado * .22, 3), 0, 0]}]))['z'].append(round(z, 3))
                else:
                    M.añadir(E)
            if vierteaguas:
                q = c.linea_sobre([(z - w - .06, y1 + .035), (z + w + .06, y1 + .035)], 'lateral', lado, .006)
                M.tubo(q, .010, 'gris_oscuro', 5)
            if pasamanos:
                for s in (-1, 1):
                    q = [c.en(z + s * (w + .11), yy, 'lateral', lado, f)[0] for yy, f in
                         ((y0 + .25, .0), (y0 + .28, .05), (y0 + 1.15, .05), (y0 + 1.18, .0))]
                    M.tubo(q, .014, 'aluminio', 6)
        self.malla.añadir(M)

    @staticmethod
    def _hueco_ventana(v, z, ancho, hojas, h, n):
        zc = z if hojas == 1 else z + (h - .5) * ancho * .5 * v.get('separa', 1.)
        if 'ovalo' in v:
            return ovalo(zc, v['y'], *v['ovalo'], 28 if n > 1 else 10, v.get('exp', 2.3))
        a = v['ancho'] / 2
        return rect(zc - a, v['y0'], zc + a, v['y1'], v.get('radio', .06), n)

    def limpia(self, base, codo, escobilla, arco=70, vista='frontal', lado=1, **k):
        """Limpiaparabrisas que barre `arco` grados sin despegarse del cristal
        (se calculan nueve posturas). Puntos (a, b) de la vista; `codo` es la
        punta del brazo y escobilla = (extremo, extremo)."""
        if not self.cerca:
            return
        m, poses = limpiaparabrisas(self.piel, base, codo, escobilla, vista, lado, arco=arco, **k)
        n = sum(1 for x, _ in self._moviles if '~limpia' in x)
        clave = ('%s~limpia%d' % (self.id, n), 0)
        self.piel.sueltas[clave] = m
        self._moviles[clave] = dict(tipo='limpia', arco=arco, posturas=poses)

    def faro(self, contorno, vista='frontal', lamparas=(), fondo='gris_claro', hondo=.10, junta=.008, vidrio='vidrio_claro',
             pilotos=(), lados='ambos', frente=(0, .02, -1), orden=8):
        """Faro empotrado: vidrio claro con la forma de la piel, cubeta y ópticas.
          lamparas / pilotos = [(a, b, radio), …] en coordenadas de la vista
          frente = hacia dónde miran las ópticas."""
        c = self.piel
        if self.lejano:
            c.abrir(contorno, vista, material='faro', orden=orden, lados=lados, nombre='faro')
            return
        if self.medio:
            c.abrir(contorno, vista, material='gris_claro', orden=orden, lados=lados, nombre='faro')
        else:
            uv = c.poligono(contorno, vista)
            if junta:
                c.region('faro:junta', uv, 'goma', lados, hundido=.002, canto='goma', orden=orden)
                uv = c.encoger(uv, junta)
            c.region('faro', uv, vidrio, lados, hundido=.004, canto='goma', orden=orden + .1, jamba=(hondo, fondo),
                     capas=((hondo, fondo),))
        f = _unit(np.array(frente, float))
        M = Malla()
        for lado in {'ambos': (1, -1), 'derecho': (1,), 'izquierdo': (-1,)}[lados]:
            for lista, luz in ((lamparas, 'faro'), (pilotos, 'piloto')):
                for a, b, r in lista:
                    p, nn = c.en(a, b, vista, lado, fuera=-.018)
                    d = f * (lado, 1, 1)
                    if self.medio:
                        M.cilindro(p + nn * .022, p + nn * .026, r, luz, 8)
                        continue
                    # El borde superior del aro también debe quedar detrás del
                    # cristal de un faro a ras de un capó muy tendido.
                    oblicuo = max(.01, min(1., float(np.dot(d,nn))))
                    saliente = r * 1.105 * np.sqrt(1.-oblicuo**2) + .016 * oblicuo
                    margen = max(0., saliente + .006 - .018 - oblicuo * r * .35)
                    M.añadir(optica(p - d * r * .35 - nn * margen, d, r, luz))
        self.malla.añadir(M)

    def rejilla(self, contorno_caja, vista='lateral', laminas=8, lados='ambos', hondo=.035, a_lo_largo=True, mat='gris_oscuro', orden=7):
        """Rejilla de lamas en un hueco rectangular (a0, b0, a1, b1) de la vista."""
        a0, b0, a1, b1 = contorno_caja
        c = self.piel
        if self.lejano:
            return
        c.abrir(rect(a0, b0, a1, b1, .012, 2), vista, material='negro', hundido=hondo if self.cerca else 0., canto=mat, orden=orden,
                lados=lados, nombre='rejilla')
        if not self.cerca:
            return
        M = Malla()
        for lado in {'ambos': (1, -1), 'derecho': (1,), 'izquierdo': (-1,)}[lados]:
            for i in range(laminas):
                f = (i + .5) / laminas
                if a_lo_largo:
                    p, n = c.en(a0 + .006, b0 + (b1 - b0) * f, vista, lado, -.012)
                    q, _ = c.en(a1 - .006, b0 + (b1 - b0) * f, vista, lado, -.012)
                    e = _unit(np.cross(q - p, n))
                    an = (b1 - b0) / laminas
                else:
                    p, n = c.en(a0 + (a1 - a0) * f, b0 + .006, vista, lado, -.012)
                    q, _ = c.en(a0 + (a1 - a0) * f, b1 - .006, vista, lado, -.012)
                    e = _unit(np.cross(q - p, n))
                    an = (a1 - a0) / laminas
                e = e if e[1] >= 0 else -e
                h = e * an * .42 - n * .010
                M.cuadro([p - h, q - h, q + h, p + h] if np.cross(q - p, h) @ n > 0 else [q - h, p - h, p + h, q + h], mat, doble=False)
        self.malla.añadir(M)

    def bogie(self, pieza, z, giro=0., paso=None, empate=2.5):
        """Coloca un bogie (pieza ya registrada en el tren)."""
        self.instancias.append(dict(pieza=pieza, z=round(z, 4), giro=giro, bogie=1))
        self.ficha['bogies'].append(dict(z=round(z, 3), empate=empate))

    def poner_pieza(self, pieza, x=0., y=0., z=0., giro=0., **k):
        self.instancias.append(dict(pieza=pieza, x=round(x, 4), y=round(y, 4), z=round(z, 4), giro=giro, **k))

    def pantografo(self, n, z, base, tipo='dsa200', sentido=1, contacto=5.28, **k):
        """Pantógrafo articulado. n: número de orden en el vehículo; la formación
        dice cuáles van subidos. z = eje de giro inferior; base = techo donde
        apoya; sentido = hacia dónde apunta el codo (+1 cola)."""
        clave = 'panto-%s%s' % (tipo, '' if sentido > 0 else '-')
        partes, d = pantografo_articulado(tipo, 0., contacto - base, self.nivel, sentido, **k)
        for p, m in partes.items():
            if m.trozos and clave + '-' + p not in self.tren.piezas:
                self.tren.pieza(clave + '-' + p, m)
        self.instancias.append(dict(panto=n, pieza=clave, partes=[p for p, m in partes.items() if m.trozos], z=round(z, 4), y=round(base, 4), datos=d))
        self.moviles.append(dict(tipo='pantografo', vehiculo=self.id, n=n, malla=clave, articulaciones=['brazo', 'antebrazo', 'mesilla'], z=round(z, 3), dura=6))

    def rueda(self, pieza, z, r, ejes=(0,)):
        """Ejes montados que giran: pieza con el origen en el centro del eje."""
        for e in ejes:
            self.instancias.append(dict(pieza=pieza, y=round(r, 4), z=round(z + e, 4), radio=r))

    def vestibulo(self, z0, z1, suelo, techo=3.25, **k):
        """Plataforma de entrada detrás de las puertas (llámese después de ellas)."""
        return vestibulo(self, z0, z1, suelo, techo, **k)


# Plazas de pie adicionales a las butacas. Misma configuración de juego
# que dist/red/material.js, con procedencia en docs/AFOROS-8.md.
DE_PIE = dict(r465=720, s446=519, s450=836, s452=677, s2400=249, s3600=145)


class Tren:
    """Una serie completa: vehículos distintos, piezas compartidas y formación.
    `vehiculos` se declara entero al principio porque fija la lámina UV."""

    def __init__(self, mid, nombre, vehiculos, formacion, alias=(), separacion=.5, libreas=(), fuentes=(), notas='', reales=()):
        self.id, self.nombre = mid, nombre
        self.datos = {v['id']: dict(v) for v in vehiculos}
        self.atlas = _atlas.Atlas(vehiculos)
        self.cab = dict(id=mid, nombre=nombre, alias=list(alias) or [mid], separacion=separacion,
                        formacion=formacion, libreas=list(libreas), fuentes=list(fuentes), notas=notas)
        if mid in DE_PIE:
            self.cab['de_pie'] = DE_PIE[mid]
        self.vehiculos, self.piezas = {}, {}
        self.informe, self.reales = {}, list(reales)

    def vehiculo(self, vid, nivel=None):
        v = Vehiculo(self, vid, nivel or self.nivel)
        self.vehiculos[vid] = v
        return v

    def pieza(self, nombre, malla):
        """Registra una pieza que se repite (bogie, eje, pantógrafo…)."""
        self.piezas[nombre] = malla
        return nombre

    # --- salida ------------------------------------------------------------
    def construir(self, funcion, niveles=NIVELES, carpeta=None, ao=True, rayos=72):
        base = os.path.join(carpeta or _exp.SALIDA, self.id)
        os.makedirs(base, exist_ok=True)
        ficha = None
        for nivel in niveles:
            t0 = time.time()
            self.nivel, self.vehiculos, self.piezas = nivel, {}, {}
            funcion(self, nivel)
            t1 = time.time()
            V = {k: dict(malla=v.malla, instancias=v.instancias, largo=v.largo, cabina=v.cabina) for k, v in self.vehiculos.items()}
            _exp.podar(V, self.piezas, 48 if ao else 20)
            if ao:
                _exp.hornear(V, self.piezas, rayos if nivel == 'cerca' else 40)
            else:
                for p in list(self.piezas.values()) + [v['malla'] for v in V.values()]:
                    for t in p.trozos:
                        t.tinte = dict(ao=np.ones(len(t.P)), tinte=t.tinte)
            m = {k: _exp.agrupar(v['malla'], self.atlas, nivel) for k, v in V.items()}
            m.update({k: _exp.agrupar(p, self.atlas, nivel) for k, p in self.piezas.items()})
            b = _exp.codificar(m, dict(modelo=self.id, nivel=nivel,
                                       vehiculos={k: dict(instancias=v.instancias, moviles=v.moviles) for k, v in self.vehiculos.items()}))
            with open(os.path.join(base, nivel + '.malla'), 'wb') as f:
                f.write(b)
            print('— %s %s: %.0f kB, %.1f s de modelado + %.1f s de horneado' % (self.id, nivel, len(b) / 1024, t1 - t0, time.time() - t1))
            nt = lambda g: sum(len(x['F']) for x in g.values())
            for k, v in V.items():
                pz = {}
                for i in v['instancias']:
                    for q in _exp.piezas_de(i):
                        pz[q] = pz.get(q, 0) + nt(m[q])
                tot = nt(m[k]) + sum(pz.values())
                lim = LIMITE[nivel][0 if v['cabina'] else 1]
                self.informe.setdefault(k, {})[nivel] = tot
                print('   %-14s %6d triángulos de %d%s  casco e interior %d %s %s' % (
                    k, tot, lim, '  ¡SE PASA!' if tot > lim else '', nt(m[k]), {a: len(x['F']) for a, x in m[k].items()}, pz))
            if nivel == 'cerca' or ficha is None:
                ficha = {k: v.ficha for k, v in self.vehiculos.items()}
                moviles = [m for v in self.vehiculos.values() for m in v.moviles]
        ruta = os.path.join(base, 'ficha.json')
        vieja = json.load(open(ruta, encoding='utf8')) if os.path.exists(ruta) else {}
        f = dict(self.cab, vehiculos=[ficha[k] for k in self.datos if k in ficha])
        f['moviles'] = [{k: v for k, v in m.items() if k != 'posturas'} for m in moviles]
        tri = {v['id']: v.get('triangulos', {}) for v in vieja.get('vehiculos', [])}
        for v in f['vehiculos']:
            v['triangulos'] = dict(tri.get(v['id'], {}), **self.informe.get(v['id'], {}))
        f['niveles'] = [n for n in NIVELES if os.path.exists(os.path.join(base, n + '.malla'))]
        f['lamina'] = list(self.atlas.tam)
        F = self.cab['formacion']
        f['largo_total'] = round(sum(self.datos[c['vehiculo']]['largo'] for c in F) + sum(c.get('hueco', self.cab['separacion']) for c in F[:-1]), 3)
        f['exactitud'] = self.exactitud(f)
        lib = os.path.join(base, 'libreas')
        hay = sorted(x[:-5] for x in os.listdir(lib) if x.endswith('.webp')) if os.path.isdir(lib) else []
        f['libreas'] = hay or vieja.get('libreas') or f['libreas']
        with open(ruta, 'w', encoding='utf8') as h:
            json.dump(f, h, ensure_ascii=False, indent=1)
        self.indice(carpeta)
        return f

    def exactitud(self, f):
        """Compara las medidas reales declaradas con las del modelo construido.
        self.reales = [dict(que, real, fuente, modelo=valor o 'ruta.en.la.ficha')…]"""
        r = []
        for m in self.reales:
            v = m['modelo']
            if isinstance(v, str):
                q = f
                for p in v.split('.'):
                    q = q[int(p)] if isinstance(q, list) else (q[p] if p in q else next(x for x in q['vehiculos'] if x['id'] == p))
                v = q
            r.append(dict(que=m['que'], real=m['real'], modelo=round(v, 3), diferencia=round(v - m['real'], 3), fuente=m['fuente']))
        return r

    @staticmethod
    def indice(carpeta=None):
        """modelos/indice.json: qué hay hecho y a qué modelos del juego sirve."""
        base = carpeta or _exp.SALIDA
        r = {}
        for d in sorted(os.listdir(base)):
            p = os.path.join(base, d, 'ficha.json')
            if os.path.exists(p):
                f = json.load(open(p, encoding='utf8'))
                r[d] = dict(alias=f['alias'], niveles=f.get('niveles', []), libreas=f.get('libreas', []))
        tmp = os.path.join(base, '.indice.%d' % os.getpid())
        with open(tmp, 'w', encoding='utf8') as h:
            json.dump(r, h, ensure_ascii=False, indent=1)
        os.replace(tmp, os.path.join(base, 'indice.json'))


def principal(tren, funcion):
    """Línea de órdenes común de series/<id>.py."""
    p = argparse.ArgumentParser()
    p.add_argument('--nivel', default='todos', help='cerca, medio, lejano o todos')
    p.add_argument('--carpeta', help='exporta a otra carpeta (pruebas)')
    p.add_argument('--sin-ao', action='store_true')
    p.add_argument('--rayos', type=int, default=72)
    a = p.parse_args()
    n = NIVELES if a.nivel == 'todos' else tuple(a.nivel.split(','))
    tren.construir(funcion, n, a.carpeta, not a.sin_ao, a.rayos)
