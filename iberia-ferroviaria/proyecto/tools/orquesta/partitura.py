"""Ayudas de composición: tiempo, armonía, conducción de voces, melodías originales y generadores idiomáticos.

Todo se escribe en PULSOS y COMPASES (los compases se cuentan desde 0); la conversión a segundos la hace el mapa de tempo.
Una dinámica es un número de 0 a 1: ,15 ppp · ,25 pp · ,35 p · ,45 mp · ,58 mf · ,72 f · ,86 ff · 1 fff.
"""
import functools, itertools, json, os, re
import numpy as np
from biblioteca import nombre_a_midi, midi_a_nombre
from sala import _semilla

AQUI = os.path.dirname(os.path.abspath(__file__))
DINAMICA = {'ppp': .15, 'pp': .25, 'p': .35, 'mp': .45, 'mf': .58, 'f': .72, 'ff': .86, 'fff': 1.}


def melodias(): return _melodias()
@functools.lru_cache(maxsize=1)
def _melodias(): return json.load(open(os.path.join(AQUI, 'melodias.json')))


# ------------------------------------------------------------------ registros: (mínima, máxima, cómoda grave, cómoda aguda)
def _n(*x): return tuple(nombre_a_midi(v) for v in x)
REGISTRO = {
    'violines1': _n('G3', 'E7', 'G3', 'C7'), 'violines2': _n('G3', 'C7', 'G3', 'E6'), 'violas': _n('C3', 'E6', 'C3', 'A5'), 'chelos': _n('C2', 'C6', 'C2', 'G4'), 'contrabajos': _n('C1', 'G3', 'E1', 'D3'),
    'violin_solo': _n('G3', 'A7', 'G3', 'E7'), 'violin_solo2': _n('G3', 'A6', 'G3', 'E6'), 'viola_sola': _n('C3', 'E6', 'C3', 'A5'), 'chelo_solo': _n('C2', 'A5', 'C2', 'E5'), 'contrabajo_solo': _n('C1', 'A4', 'E1', 'G3'),
    'flauta': _n('C4', 'D7', 'G4', 'C7'), 'flauta2': _n('C4', 'D7', 'G4', 'C7'), 'flautas': _n('C4', 'D7', 'G4', 'A6'), 'flautin': _n('D5', 'C8', 'G5', 'G7'), 'flauta_alto': _n('G3', 'G6', 'G3', 'D6'), 'flauta_pico': _n('C5', 'D7', 'C5', 'C7'),
    'oboe': _n('A#3', 'A6', 'D4', 'D6'), 'oboes': _n('A#3', 'G6', 'D4', 'C6'), 'corno_ingles': _n('E3', 'A5', 'F3', 'E5'), 'clarinete': _n('D3', 'A6', 'E3', 'D6'), 'clarinetes': _n('D3', 'G6', 'E3', 'C6'), 'clarinete_bajo': _n('C2', 'D5', 'D2', 'G4'),
    'fagot': _n('A#1', 'D#5', 'C2', 'A4'), 'fagotes': _n('A#1', 'C5', 'C2', 'G4'), 'contrafagot': _n('A#0', 'A#3', 'C1', 'F3'),
    'trompa': _n('B1', 'F5', 'F2', 'D5'), 'trompas': _n('B1', 'F5', 'F2', 'D5'), 'trompeta': _n('F#3', 'D6', 'A3', 'A5'), 'trompetas': _n('F#3', 'D6', 'A3', 'A5'), 'trombon': _n('E2', 'C5', 'A2', 'G4'), 'trombones': _n('E2', 'C5', 'A2', 'G4'),
    'trombon_bajo': _n('A#1', 'G4', 'C2', 'C4'), 'tuba': _n('D1', 'F4', 'F1', 'A#3'), 'saxo': _n('C#3', 'A5', 'D3', 'F5'), 'saxo_tenor': _n('G#2', 'E5', 'A#2', 'D5'), 'armonica': _n('C4', 'C7', 'G4', 'C6'),
    'piano': _n('A0', 'C8', 'C2', 'C7'), 'piano_vertical': _n('A0', 'C8', 'C2', 'C7'), 'rhodes': _n('E1', 'E7', 'C2', 'C6'), 'clave': _n('F1', 'F6', 'C2', 'C6'), 'organo': _n('C2', 'C7', 'C2', 'C6'), 'guitarra': _n('E2', 'B5', 'E2', 'G5'), 'bajo_electrico': _n('E1', 'G3', 'E1', 'C3'),
    'contrabajo_jazz': _n('E1', 'A3', 'E1', 'D3'), 'arpa': _n('C1', 'G7', 'C2', 'C7'), 'arpa_folk': _n('C2', 'C6', 'C3', 'C6'), 'celesta': _n('C4', 'C8', 'G4', 'C7'), 'glockenspiel': _n('G5', 'C8', 'G5', 'C8'), 'crotalos': _n('C6', 'C8', 'C6', 'C8'),
    'xilofono': _n('F4', 'C8', 'C5', 'C7'), 'marimba': _n('C2', 'C7', 'C3', 'C6'), 'vibrafono': _n('F3', 'F6', 'F3', 'F6'), 'campanas': _n('C4', 'F5', 'C4', 'F5'), 'campanillas': _n('C4', 'C7', 'C4', 'C6'), 'kalimba': _n('F3', 'C6', 'C4', 'C6'),
    'timbales': _n('D2', 'A3', 'E2', 'G3'), 'coro_mujeres': _n('G3', 'C6', 'C4', 'A5'), 'coro_hombres': _n('E2', 'G4', 'A2', 'E4'), 'copas': _n('C5', 'C7', 'C5', 'C7'),
    'colchon': _n('C2', 'C6', 'C3', 'C5'), 'sub': _n('C1', 'C3', 'E1', 'C2'), 'pulso': _n('C3', 'C7', 'C4', 'C6'), 'campana_sint': _n('C4', 'C7', 'C5', 'C7'), 'granular': _n('C3', 'C6', 'C4', 'C6'),
}
VIENTO = {'flauta', 'flauta2', 'flautas', 'flautin', 'flauta_alto', 'flauta_pico', 'oboe', 'oboes', 'corno_ingles', 'clarinete', 'clarinetes', 'clarinete_bajo', 'fagot', 'fagotes', 'contrafagot', 'trompa', 'trompas', 'trompeta', 'trompetas', 'trombon', 'trombones', 'trombon_bajo', 'tuba', 'saxo', 'saxo_tenor', 'armonica', 'coro_mujeres', 'coro_hombres'}


# ------------------------------------------------------------------ acordes
CALIDADES = {'': (0, 4, 7), 'm': (0, 3, 7), '5': (0, 7), 'maj7': (0, 4, 7, 11), 'maj9': (0, 4, 7, 11, 14), 'maj7#11': (0, 4, 7, 11, 18), 'maj9#11': (0, 4, 7, 11, 14, 18), '6': (0, 4, 7, 9), '69': (0, 4, 7, 9, 14), 'm6': (0, 3, 7, 9), 'm69': (0, 3, 7, 9, 14),
             'm7': (0, 3, 7, 10), 'm9': (0, 3, 7, 10, 14), 'm11': (0, 3, 7, 10, 14, 17), 'mmaj7': (0, 3, 7, 11), 'madd9': (0, 3, 7, 14), '7': (0, 4, 7, 10), '9': (0, 4, 7, 10, 14), '13': (0, 4, 7, 10, 14, 21), '7b9': (0, 4, 7, 10, 13), '7#9': (0, 4, 7, 10, 15), '7#11': (0, 4, 7, 10, 18), '7b13': (0, 4, 7, 10, 20),
             'm7b5': (0, 3, 6, 10), 'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9), 'aug': (0, 4, 8), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7), '7sus4': (0, 5, 7, 10), '9sus4': (0, 5, 7, 10, 14), 'add9': (0, 4, 7, 14), 'add11': (0, 4, 7, 17), 'Bsus': (0, 5, 7, 14)}
_PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


class Acorde:
    """Acorde cifrado: Acorde('F#m7b5/C'). `clases` en orden de grado; `esenciales` son las que lo definen (3.ª y 7.ª)."""

    def __init__(self, cifra):
        self.cifra = cifra; pral, _, bajo = cifra.partition('/'); m = re.fullmatch(r'([A-G])([#b]?)(.*)', pral)
        if not m or m[3] not in CALIDADES: raise ValueError(f'Acorde no válido: {cifra!r}. Calidades: {", ".join(CALIDADES)}')
        self.raiz = (_PC[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]) % 12; self.calidad = m[3]; self.iv = CALIDADES[m[3]]; self.clases = [(self.raiz + i) % 12 for i in self.iv]
        b = re.fullmatch(r'([A-G])([#b]?)', bajo) if bajo else None; self.bajo = (_PC[b[1]] + {'#': 1, 'b': -1, '': 0}[b[2]]) % 12 if b else self.raiz
        self.esenciales = [(self.raiz + i) % 12 for i in self.iv if i in (3, 4, 5, 2, 10, 11, 9)][:2] or [self.clases[1]]
        self.menor = 3 in self.iv

    def grado(self, g):
        """Clase del grado escrito: 1, 3, 5, 7, 9… (si el acorde no lo tiene, el más parecido)."""
        T = {1: (0,), 2: (14, 2), 3: (4, 3, 5, 2), 4: (17, 5), 5: (7, 6, 8), 6: (9, 21, 7), 7: (10, 11, 9, 12), 8: (0,), 9: (14, 13, 15, 0), 11: (17, 18, 7), 13: (21, 20, 9, 7)}[g]
        return (self.raiz + next((i for i in T if i in self.iv), T[-1])) % 12

    def escala(self):
        """Escala de paso sobre el acorde (siete notas), coherente con su calidad."""
        s = set(self.iv_mod()); base = (0, 2, 3, 5, 7, 9, 10) if self.menor else (0, 2, 4, 5, 7, 9, 10) if 10 in s else (0, 2, 4, 5, 7, 9, 11)
        if 6 in s and self.menor: base = (0, 1, 3, 5, 6, 8, 10) if 10 in s else (0, 2, 3, 5, 6, 8, 9)
        if 1 in s: base = (0, 1, 4, 5, 7, 8, 10)
        if 18 in self.iv: base = tuple(6 if x == 5 else x for x in base)
        return sorted((self.raiz + i) % 12 for i in base)

    def iv_mod(self): return [i % 12 for i in self.iv]
    def __repr__(self): return self.cifra


def en_rango(clase, lo, hi): return [m for m in range(int(lo), int(hi) + 1) if m % 12 == clase % 12]


def cerca(clase, m):
    """La nota de esa clase más próxima a m."""
    d = (clase - m) % 12; return m + (d if d <= 6 else d - 12)


@functools.lru_cache(maxsize=8192)
def _conducir(cifra, rangos, previa, techo, con_bajo, semilla):
    a = Acorde(cifra); n = len(rangos); clases = list(dict.fromkeys(a.clases)); cand = []
    for k, (lo, hi) in enumerate(rangos):
        if techo is not None: hi = max(lo + 4, min(hi, techo))
        c = [m for m in range(lo, hi + 1) if (m % 12 == a.bajo if k == 0 and con_bajo else m % 12 in clases)]
        if previa and len(c) > 7: c = sorted(c, key=lambda m: abs(m - previa[k]))[:7]
        cand.append(c or [cerca(a.raiz, (lo + hi) // 2)])
    mejor, costo = None, 1e9; ess = set(a.esenciales); tot = len(clases)
    for v in itertools.product(*cand):
        if any(v[i] >= v[i + 1] for i in range(n - 1)): continue
        s = {m % 12 for m in v}; c = 9. * len(ess - s) + 2. * max(0, min(n, tot) - len(s))
        if a.raiz not in s and not con_bajo: c += 1.
        if v[0] < 55 and (v[0]-a.bajo) % 12 in (1, 11): c += 9.
        for i in range(n - 1):
            d = v[i + 1] - v[i]
            if d < 3: c += 5. if d == 1 else 2.5 if v[i] > 55 else 5.
            if v[i] < 48 and d < 7: c += 3.
            if d > 14 and i > 0: c += .5 * (d - 14)
        if previa:
            mov = [v[i] - previa[i] for i in range(n)]; c += sum(abs(x) * .45 + (1.2 if abs(x) > 4 else 0) for x in mov[1 if con_bajo else 0:])
            for i in range(n):
                for j in range(i + 1, n):
                    if (v[j] - v[i]) % 12 in (0, 7) and (previa[j] - previa[i]) % 12 == (v[j] - v[i]) % 12 and mov[i] and mov[j] and mov[i] * mov[j] > 0: c += 2.4
        else: c += sum(abs(v[i] - sum(rangos[i]) / 2) * .12 for i in range(n))
        if c < costo: mejor, costo = v, c
    if mejor is None: mejor = tuple(sorted(c[len(c) // 2] for c in cand))
    return mejor


# ------------------------------------------------------------------ la pieza
class Original:
    """Una sección melódica original: `notas` [{pulso, dur, midi}], `acordes` (uno o dos por compás) y `compases`."""

    def __init__(self, d): self.notas, self.acordes, self.pulsos, self.compases = d['notas'], d['acordes'], d['pulsos'], d['compases']


class Seccion:
    def __init__(self, nombre, ini, n): self.nombre, self.ini, self.n = nombre, ini, n
    @property
    def fin(self): return self.ini + self.n
    def __index__(self): return self.ini
    def __add__(self, k): return self.ini + k
    def __repr__(self): return f'{self.nombre}[{self.ini}:{self.fin}]'


class Pieza:
    def __init__(self, meta, semilla=None):
        self.meta = meta; self.id = meta['id']; self.bpm = float(meta['bpm']); self.compas = int(meta['compas']); self.rng = _semilla('pieza', semilla or self.id)
        self.eventos, self.secciones, self.avisos = [], [], []; self.cursor = 0; self._acordes = []; self._tempo = [(0., self.bpm)]; self._dins = []; self.swing = float(meta.get('swing') or .5); self.mezcla = dict(meta.get('mezcla', {})); self._voz = 0
        self._rubato = 0.; self._mapa = None; self.cola = 3.2; self.avisadas = set()
        m = melodias().get(meta.get('original', self.id)); self.original = m; self.A = Original(m['A']) if m else None; self.B = Original(m['B']) if m else None

    # ---------------- forma y tiempo
    def seccion(self, nombre, compases):
        """Añade una sección a continuación de la anterior y mueve el cursor. Devuelve su objeto (sirve de número de compás: s + 3)."""
        s = Seccion(nombre, self.cursor, compases); self.secciones.append(s); self.cursor += compases; return s

    def pulso(self, compas, p=0.): return float((compas.ini if isinstance(compas, Seccion) else compas) * self.compas + p)

    def tempo(self, compas, bpm, hasta=None):
        """Cambia el tempo en ese compás; con `hasta`, llega poco a poco entre los dos compases."""
        a = self.pulso(compas); self._mapa = None
        if hasta is None: self._tempo += [(a - 1e-6, self.bpm_en(a - 1e-3)), (a, float(bpm))]
        else: b = self.pulso(hasta); self._tempo += [(a, self.bpm_en(a)), (b, float(bpm))]; self._tempo = [q for q in self._tempo if not a < q[0] < b]
        self._tempo.sort(key=lambda q: q[0])

    def ritardando(self, desde, hasta, factor=.8, vuelve=True):
        """Se frena entre dos compases (admiten decimales) hasta `factor` del tempo y, si vuelve, retoma el tempo al llegar."""
        v = self.bpm_en(self.pulso(desde)); self.tempo(desde, v * factor, hasta)
        if vuelve: self.tempo(hasta, v)

    def rubato(self, cantidad=.012):
        """Respiración del pulso: el tempo ondula suavemente ese tanto por uno (,01-,03) por frases de cuatro compases."""
        self._rubato = cantidad; self._mapa = None

    def bpm_en(self, pulso): x = [q[0] for q in self._tempo]; return float(np.interp(pulso, x, [q[1] for q in self._tempo]))

    def _construir_mapa(self):
        n = int((max([self.pulso(self.cursor)] + [e['pulso'] + e['durp'] for e in self.eventos]) + 16) * 8) + 1; b = np.arange(n) / 8.; v = np.interp(b, [q[0] for q in self._tempo], [q[1] for q in self._tempo])
        if self._rubato:
            c = b / self.compas; r = _semilla('rubato', self.id).uniform(-.4, .4, int(c[-1] // 4) + 2); f = (c % 4) / 4; v = v * (1 + self._rubato * (np.sin(np.pi * f) * 1.3 - .5 + .5 * r[(c // 4).astype(int)]))
        s = np.concatenate([[0.], np.cumsum(60. / ((v[1:] + v[:-1]) / 2) / 8.)]); self._mapa = (b, s)

    def t(self, pulso):
        """Pulsos → segundos (con swing: la corchea a contratiempo cae en `swing` del pulso; ,5 recto, ,67 tresillo)."""
        if self._mapa is None: self._construir_mapa()
        if self.swing != .5: e = np.floor(pulso); f = pulso - e; pulso = e + (f * self.swing / .5 if f <= .5 else self.swing + (f - .5) * (1 - self.swing) / .5)
        return float(np.interp(pulso, *self._mapa))

    @property
    def largo(self): return self.t(self.pulso(self.cursor)) + self.cola

    # ---------------- armonía
    def armonia(self, compas, acordes):
        """Escribe la progresión desde ese compás: una cifra por compás o varias separadas por espacios (se reparten el compás)."""
        c0 = compas.ini if isinstance(compas, Seccion) else compas
        nuevos = []
        for i, x in enumerate(acordes):
            cs = x.split(); d = self.compas / len(cs)
            if self.compas == 3 and len(cs) == 2: d = None
            for k, c in enumerate(cs): p = self.pulso(c0 + i) + (k * d if d is not None else [0, 1.5][k]); nuevos.append((p, (d if d is not None else 1.5), Acorde(c)))
        a, b = self.pulso(c0), self.pulso(c0 + len(acordes)); self._acordes = sorted([q for q in self._acordes if q[0] < a - 1e-6 or q[0] >= b - 1e-6] + nuevos, key=lambda q: q[0])

    def acordes(self, compas, n=1):
        """[(pulso absoluto, duración, Acorde)] de esos compases."""
        a, b = self.pulso(compas), self.pulso(compas) + n * self.compas; return [q for q in self._acordes if a - 1e-6 <= q[0] < b - 1e-6]

    def acorde(self, pulso):
        r = [q for q in self._acordes if q[0] <= pulso + 1e-6]
        if not r: raise ValueError(f'No hay armonía en el pulso {pulso}: llama antes a p.armonia(compás, [cifras])')
        return r[-1][2]

    # ---------------- notas
    def nota(self, inst, compas, p, dur, nota=None, vel=.5, art='sus', **k):
        """Una nota (o golpe). `nota` puede ser MIDI, 'F#4' o una lista (acorde). Extras: expr, leg, voz, mel, pan, dist, g, cola, ataque, porta, vib…"""
        if isinstance(nota, (list, tuple)): return [self.nota(inst, compas, p, dur, x, vel, art, **k) for x in nota]
        m = nombre_a_midi(nota) if isinstance(nota, str) else nota; pu = self.pulso(compas, p) if compas is not None else float(p); vel = DINAMICA.get(vel, vel)
        if m is not None and inst in REGISTRO:
            lo, hi, *_ = REGISTRO[inst]
            if not lo <= m <= hi and (inst, m) not in self.avisadas: self.avisadas.add((inst, m)); self.avisos.append(f'{inst}: {midi_a_nombre(m)} fuera de registro ({midi_a_nombre(lo)}–{midi_a_nombre(hi)}), compás {pu / self.compas:.2f}')
        e = dict(inst=inst, art=art, pulso=pu, durp=float(dur), midi=None if m is None else float(m), vel=float(vel), **k); self.eventos.append(e); return e

    def frase(self, inst, compas, texto, vel=.5, art='sus', p=0., leg=True, octava=0, expr=None, **k):
        """Línea escrita como en music.js: 'A4:1.5 C5:.5 -:1'. Va ligada salvo en notas repetidas. Úsala para temas nuevos (mel=True)."""
        ns, x = [], p
        for f in texto.split():
            n, d = f.split(':'); d = float(d)
            if n != '-': ns.append(dict(pulso=x, dur=d, midi=nombre_a_midi(n) + 12 * octava))
            x += d
        return self._linea(inst, self.pulso(compas), ns, vel, art, leg, expr, **k)

    def colocar(self, cual, compas, inst, octava=0, vel=.6, art='sus', leg=True, desde=0, hasta=None, transporte=0, factor=1., expr=None, mel=True, **k):
        """Coloca la melodía original 'A' o 'B' exactamente como es, desde un compás. `octava` transporta octavas completas.

        desde/hasta: compases de la melodía (para repartirla entre instrumentos: pregunta y respuesta). factor=2 la aumenta al doble.
        """
        o = self.A if cual == 'A' else self.B; a, b = desde * self.compas, (hasta if hasta is not None else o.compases) * self.compas
        ns = [dict(pulso=(n['pulso'] - a) * factor, dur=n['dur'] * factor, midi=n['midi'] + 12 * octava + transporte) for n in o.notas if a - 1e-6 <= n['pulso'] < b - 1e-6]
        return self._linea(inst, self.pulso(compas), ns, vel, art, leg, expr, mel=mel, **k)

    def _linea(self, inst, base, ns, vel, art, leg, expr, frases=None, mel=False, dinamica=.13, **k):
        """Escribe una línea con arco de frase: la dinámica sube hacia el centro y la nota alta, y cede al final. Marca respiraciones."""
        if not ns: return []
        vel = DINAMICA.get(vel, vel); self._voz += 1; voz = k.pop('voz', f'l{self._voz}'); M = self.compas; out = []
        cortes = [0]; media = np.mean([n['midi'] for n in ns]); amb = max(5., max(n['midi'] for n in ns) - min(n['midi'] for n in ns))
        for i in range(1, len(ns)):   # frases: tras un silencio o tras una nota larga que cierra grupo de dos compases
            a, b = ns[i - 1], ns[i]; hueco = b['pulso'] - a['pulso'] - a['dur']
            if hueco > .4 or (a['dur'] >= 1.9 and b['pulso'] - ns[cortes[-1]]['pulso'] >= 2 * M - .01): cortes.append(i)
        lim = cortes + [len(ns)]
        for q in range(len(cortes)):
            g = ns[lim[q]:lim[q + 1]]; p0, p1 = g[0]['pulso'], g[-1]['pulso'] + g[-1]['dur']
            f = lambda x: 1 + dinamica * (np.sin(np.pi * np.clip((x - p0) / max(p1 - p0, 1e-6), 0, 1) ** .9) - .55)
            for i, n in enumerate(g):
                x0, x1 = n['pulso'], n['pulso'] + n['dur']; alto = (n['midi'] - media) / amb * .1; fin = i == len(g) - 1
                ant = g[i - 1] if i else None; lig = bool(leg and ant is not None and ant['midi'] != n['midi'] and x0 - ant['pulso'] - ant['dur'] < .05)
                v = vel * (f((x0 + x1) / 2) + alto); acento = 1.03 if abs(x0 % M) < 1e-6 else 1.
                if art == 'sus' and n['dur'] >= .9 and expr is None: ex = [(0, f(x0) / f((x0 + x1) / 2) * (.96 if lig else .9)), (.35, 1.02), (1, f(x1) / f((x0 + x1) / 2) * (.72 if fin else .97))]
                else: ex = expr
                sig = g[i + 1] if not fin else None; suena = n['dur'] * (.9 if sig is not None and sig['midi'] == n['midi'] else 1.)
                if fin and inst in VIENTO and q < len(cortes) - 1: suena = min(suena, max(n['dur'] - .22, n['dur'] * .8))
                e = self.nota(inst, None, base + x0, n['dur'], n['midi'], min(1., v * acento), art, mel=mel, voz=voz, leg=lig, **({'expr': ex} if ex is not None else {}), **k); e['suena'] = suena if suena != n['dur'] else None; out.append(e)
        return out

    def melodia_en(self, a, b):
        """Notas de melodía que suenan entre dos pulsos absolutos."""
        return [e for e in self.eventos if e.get('mel') and e['midi'] is not None and e['pulso'] < b - 1e-6 and e['pulso'] + e['durp'] > a + 1e-6]

    def techo(self, a, b, margen=2, defecto=None):
        """Nota más alta que puede tocar un acompañamiento sin invadir la melodía entre esos pulsos."""
        m = [e['midi'] for e in self.melodia_en(a, b)]; return int(min(m) - margen) if m else defecto

    # ---------------- dinámica general
    def dinamica(self, puntos, inst=None, familia=None, mel=None):
        """Curva de dinámica por compases: [(compás, factor), …]; multiplica la expresión de quien elijas (todos, un instrumento, varios o la melodía)."""
        s = {inst} if isinstance(inst, str) else set(inst) if inst else None; self._dins.append((s, familia, mel, [(self.pulso(c), float(v)) for c, v in puntos]))

    def nivel(self, inst, db):
        """Corrección de mezcla en dB para un instrumento o familia (cuerda, solista, madera, metal, percusion, ritmo, tecla, guitarra, bajo, afinada, coro, sinte)."""
        self.mezcla.setdefault('niveles', {})[inst] = db

    # ---------------- armonía a varias voces
    def voces(self, compas, n, rangos, bajo_melodia=True, con_bajo=False):
        """Conducción de voces: [(pulso, dur, (notas graves→agudas))], una por acorde, con el mínimo movimiento y sin quintas paralelas."""
        R = tuple(tuple(int(x) for x in (r if isinstance(r, (tuple, list)) else REGISTRO[r][2:])) for r in rangos); prev, out = None, []
        for a, d, ac in self.acordes(compas, n):
            te = self.techo(a, a + d) if bajo_melodia else None; te = te if te is not None and te > R[-1][0] + 3 else None
            v = _conducir(ac.cifra, R, prev, te, con_bajo, 0); out.append((a, d, v)); prev = v
        return out

    ATRILES = {'cuerda': (('chelos', (43, 57)), ('violas', (50, 66)), ('violines2', (57, 74)), ('violines1', (62, 81))), 'cuerda_grave': (('chelos', (38, 52)), ('chelos', (45, 60)), ('violas', (50, 66)), ('violas', (55, 70))),
               'cuerda_aguda': (('violas', (57, 70)), ('violines2', (62, 76)), ('violines2', (67, 81)), ('violines1', (72, 88))), 'madera': (('fagot', (43, 60)), ('clarinete', (55, 70)), ('oboe', (62, 76)), ('flauta', (67, 84))),
               'trompas': (('trompas', (43, 55)), ('trompas', (48, 60)), ('trompas', (53, 65)), ('trompas', (58, 70))), 'metal': (('trombones', (43, 55)), ('trombones', (50, 62)), ('trompas', (55, 67)), ('trompas', (60, 72))), 'trombones': (('trombones', (41, 53)), ('trombones', (48, 58)), ('trombones', (53, 65))),
               'coro': (('coro_hombres', (45, 58)), ('coro_hombres', (52, 65)), ('coro_mujeres', (62, 72)), ('coro_mujeres', (67, 79))), 'colchon': (('colchon', (48, 58)), ('colchon', (55, 65)), ('colchon', (60, 70)))}

    def colchon(self, compas, n, quien='cuerda', vel=.35, art='sus', escalonado=.5, retiene=True, expr='arco', bajo_melodia=True, voces=None, **k):
        """Armonía tenida con conducción de voces. Las notas comunes se quedan quietas, las que cambian se ligan y las entradas se escalonan.

        quien: 'cuerda', 'cuerda_grave', 'cuerda_aguda', 'madera', 'trompas', 'metal', 'trombones', 'coro', 'colchon' o lista [(inst, (lo, hi)), …] de grave a aguda.
        """
        at = self.ATRILES[quien] if isinstance(quien, str) else quien; V = self.voces(compas, n, [r for _, r in at], bajo_melodia); vel = DINAMICA.get(vel, vel)
        for j, (inst, _) in enumerate(at):
            if voces is not None and j not in voces: continue
            self._voz += 1; voz = f'c{self._voz}'; grupos = []
            for a, d, v in V:
                if retiene and grupos and grupos[-1][2] == v[j] and grupos[-1][1] < 2 * self.compas: grupos[-1][1] += d
                else: grupos.append([a, d, v[j]])
            for i, (a, d, m) in enumerate(grupos):
                r = (escalonado * j / max(1, len(at) - 1) * self.rng.uniform(.6, 1.) if i == 0 else self.rng.uniform(0, .06) * escalonado)
                ex = [(0, .55), (.3, .95), (1, .9)] if i == 0 and d >= 2 else [(0, .9), (.45, 1.04), (1, .55 if i == len(grupos) - 1 else .88)] if expr == 'arco' and d >= 1.5 else expr if expr != 'arco' else None
                self.nota(inst, None, a + r, d - r, m, vel * self.rng.uniform(.95, 1.04), art, leg=i > 0, voz=voz, expr=ex, **k)
        return V

    def acorde_tutti(self, compas, p, dur, vel=.8, quien=('cuerda', 'metal', 'madera'), art='sus', cifra=None, bajo=('contrabajos', 'tuba'), **k):
        """Golpe o acorde final de toda la orquesta, bien repartido."""
        a = self.pulso(compas, p); ac = Acorde(cifra) if cifra else self.acorde(a)
        for q in ([quien] if isinstance(quien, str) else quien):
            at = self.ATRILES[q]
            for (inst, _), m in zip(at, _conducir(ac.cifra, tuple(tuple(r) for _, r in at), None, None, False, 0)): self.nota(inst, None, a, dur, m, vel, art, **k)
        for b in bajo: self.nota(b, None, a, dur, en_rango(ac.bajo, REGISTRO[b][2], 60)[0], vel, art, **k)

    # ---------------- bajo
    def bajo(self, inst, compas, n, patron='largo', vel=.5, art=None, lo=None, octava=None, **k):
        """Línea de bajo. Patrones: 'largo' (una por acorde), 'dos' (1 y 5), 'negras', 'caminante' (con notas de paso), 'bossa', 'tresillo' (3+3+2), 'vals', 'pedal' o lista [(pulso, grado, dur, fuerza)]."""
        lo = lo if lo is not None else REGISTRO[inst][2]; art = art or ('pizz' if inst == 'contrabajo_jazz' else 'normal' if inst in ('bajo_electrico',) else 'sus'); vel = DINAMICA.get(vel, vel); cs = self.acordes(compas, n); sost = art == 'sus' or inst == 'sub'; prev = None; self._voz += 1; voz = f'b{self._voz}'
        f = lambda cl, ref=None: (cerca(cl, ref) if ref is not None else en_rango(cl, lo, lo + 11)[0])
        for i, (a, d, ac) in enumerate(cs):
            r = f(ac.bajo); r = r if prev is None or abs(r - prev) <= 7 or r + 12 > lo + 16 else r + 12 if abs(r + 12 - prev) < abs(r - prev) else r
            q = self.acordes(0, 10 ** 5); sg = next((x for x in q if x[0] > a + 1e-6), None); sig = f(sg[2].bajo) if sg else r
            if patron == 'largo': pts = [(0, r, d, 1.)]
            elif patron == 'pedal': pts = [(0, f(cs[0][2].bajo), d, 1.)]
            elif patron == 'dos': pts = [(0, r, min(2, d), 1.)] + ([(d / 2, f(ac.grado(5), r) if f(ac.grado(5), r) >= lo else f(ac.grado(5), r) + 12, d / 2, .85)] if d >= 2 else [])
            elif patron == 'negras': pts = [(x, r, .92, 1. if x == 0 else .82 + .06 * (x % 2 == 0)) for x in np.arange(0, d, 1.)]
            elif patron == 'vals': pts = [(0, r, 1.6, 1.)] if d >= 2 else [(0, r, d, .95)]
            elif patron == 'bossa': pts = [(0, r, 1.4, 1.), (1.5, f(ac.grado(5), r), .5, .72)] + ([(2, f(ac.grado(5), r), 1.4, .88), (3.5, sig + (1 if self.rng.random() < .3 else 0) if False else r, .45, .7)] if d >= 4 else [])
            elif patron == 'tresillo': pts = [(0, r, 1.4, 1.), (1.5, f(ac.grado(5), r), 1.4, .86), (3, r + 12 if r + 12 <= lo + 19 else r, .9, .82)] if d >= 4 else [(0, r, d, 1.)]
            elif patron == 'caminante':
                pts, x, m = [], 0., r; esc = ac.escala()
                while x < d - 1e-6:
                    if x == 0: m = r
                    elif x + 1 >= d - 1e-6: m = sig + (self.rng.choice([-1, 1]) if self.rng.random() < .6 else (2 if m > sig else -2)); m = m if abs(m - sig) <= 2 else sig - 1
                    else:
                        ob = [z for z in range(lo, lo + 20) if z % 12 in (ac.clases if x % 2 == 0 else esc) and 0 < abs(z - m) <= 5]; dirc = 1 if sig > m or m < lo + 4 else -1; m = min(ob, key=lambda z: abs(z - (m + 3 * dirc)) + self.rng.random() * 1.6) if ob else r
                    pts.append((x, m, .94, 1. if x % 2 == 0 else .86)); x += 1
            else: pts = [(x, (r + 12 if g == 8 else sig + (-1 if g == 'a' else 0) if g == 'a' else r if g == 1 else f(ac.grado(g), r)), dd, fu) for x, g, dd, fu in patron if x < d - 1e-6]
            for x, m, dd, fu in pts:
                while m < lo: m += 12
                self.nota(inst, None, a + x, min(dd, d - x) if not (sost and patron == 'largo') else dd, m, vel * fu * self.rng.uniform(.95, 1.04), art, voz=voz, leg=bool(sost and prev is not None and m != prev and patron in ('largo', 'dos', 'pedal')), **k); prev = m

    # ---------------- figuraciones
    def ostinato(self, inst, compas, n, patron='1.5.8.5.', vel=.4, art='spic', paso=.5, lo=None, variar=.25, acentos=None, dur=None, **k):
        """Motor rítmico. Cada carácter es un paso: 1-9 grado del acorde (8 = octava), '.' silencio, '-' prolonga, mayúscula x = acento repetido.

        Cada compás se varía con probabilidad `variar`: cambia un grado, calla un paso débil o adelanta un acento. Nunca hay dos golpes de igual fuerza.
        """
        lo = lo if lo is not None else REGISTRO[inst][2]; vel = DINAMICA.get(vel, vel); np_ = int(round(self.compas / paso)); pat = (patron * (np_ // len(patron) + 1))[:np_] if len(patron) < np_ else patron
        for c in range(n):
            c0 = (compas.ini if isinstance(compas, Seccion) else compas) + c; q = list(pat[(c * np_) % len(pat):][:np_] if len(pat) > np_ else pat)
            if self.rng.random() < variar and c % 4:
                deb = [i for i, x in enumerate(q) if x not in '.-' and i % 2]
                if deb:
                    i = int(self.rng.choice(deb)); q[i] = '.' if self.rng.random() < .4 else str(self.rng.choice([3, 5, 8]))
            for i, x in enumerate(q):
                if x in '.-': continue
                pu = self.pulso(c0) + i * paso; ac = self.acorde(pu); g = int(x); base = en_rango(ac.bajo if g in (1, 8) else ac.grado(g), lo, lo + 11)[0]
                if g not in (1, 8) and base < en_rango(ac.bajo, lo, lo + 11)[0]: base += 12
                m = base + (12 if g == 8 else 0); L = 1
                while i + L < len(q) and q[i + L] == '-': L += 1
                ace = (acentos[i % len(acentos)] if acentos else 1.12 if i == 0 else 1.04 if (i * paso) % 1 == 0 else .88); fr = 1 + .06 * np.sin(np.pi * (c % 4 + i / np_) / 4)
                self.nota(inst, None, pu, dur if dur else L * paso * (.9 if art not in ('spic', 'stac') else .6), m, vel * ace * fr * self.rng.uniform(.93, 1.07), art, **k)

    def arpegio(self, inst, compas, n, paso=.5, forma='ola', lo=None, hi=None, vel=.38, pedal=True, notas=None, **k):
        """Arpegio que respira: 'sube', 'baja', 'ola', 'quebrado' (Alberti abierto) o 'manos' (piano a dos manos). El bajo del acorde abre cada grupo."""
        a0, b0 = REGISTRO[inst][2:]; lo = lo if lo is not None else max(a0, 43); hi = hi if hi is not None else min(b0, 79); vel = DINAMICA.get(vel, vel); fase = 0
        for a, d, ac in self.acordes(compas, n):
            te = self.techo(a, a + d, 1); tope = min(hi, te) if te is not None and te > lo + 10 else hi; pasos = int(round(d / paso)); cl = list(dict.fromkeys(ac.clases)); esc = [m for m in range(lo, tope + 1) if m % 12 in cl]
            b = en_rango(ac.bajo, lo, lo + 11)[0]; esc = [m for m in esc if m >= b] or [b]
            # Evita segundas menores en los registros graves bajo el pedal.
            # Las séptimas y novenas regresan en la mano derecha.
            if esc[0] < 60:
                abierta = [esc[0]]
                for m in esc[1:]:
                    if m < 61 and (m-abierta[-1] < 3 or m-esc[0] < 5): continue
                    if m < 71 and m-13 in abierta: continue
                    abierta.append(m)
                esc = abierta
            if forma == 'sube': ix = [i % len(esc) for i in range(pasos)]
            elif forma == 'baja': ix = [len(esc) - 1 - i % len(esc) for i in range(pasos)]; ix[0] = 0
            elif forma == 'quebrado': z = [0, 2, 1, 2, 3, 2, 1, 2]; ix = [min(z[i % 8], len(esc) - 1) for i in range(pasos)]
            else:
                per = 2 * len(esc) - 2 or 1; ix = [(i % per) if (i % per) < len(esc) else per - (i % per) for i in range(pasos)]
                if fase % 2 and len(esc) > 3: ix = [0] + [min(len(esc) - 1, j + 1) for j in ix[1:]]
            fase += 1
            for i, j in enumerate(ix):
                x = i / max(1, pasos - 1); m = esc[j]; v = vel * (1.1 if i == 0 else .82 + .16 * np.sin(np.pi * x)) * self.rng.uniform(.92, 1.06)
                self.nota(inst, None, a + i * paso, (d - i * paso if pedal else paso * 1.05), m, v, 'normal' if inst not in ('pulso', 'chelos', 'violas', 'violines1', 'violines2') else k.get('art', 'spic'), **{x: y for x, y in k.items() if x != 'art'})

    def glissando(self, inst, compas, p, dur, de, a, vel=.45, escala=None, **k):
        """Glissando de arpa (o celesta, piano) por la escala del acorde; acelera un poco y crece hacia el final."""
        ac = self.acorde(self.pulso(compas, p)); esc = escala or ac.escala(); x, y = (nombre_a_midi(v) if isinstance(v, str) else v for v in (de, a)); ns = [m for m in range(min(x, y), max(x, y) + 1) if m % 12 in esc]; ns = ns if y >= x else ns[::-1]
        for i, m in enumerate(ns): f = i / max(1, len(ns) - 1); self.nota(inst, compas, p + dur * f ** .92, max(.38, min(.82, dur * (1 - f) + .42)), m, DINAMICA.get(vel, vel) * (.6 + .45 * f) * self.rng.uniform(.93, 1.05), 'normal', **k)

    def rasgueo(self, compas, p, dur, vel=.45, sentido='abajo', inst='guitarra', cifra=None, tiempo=.045, **k):
        """Rasgueo de guitarra con una posición real de seis cuerdas (afinación española)."""
        ac = Acorde(cifra) if cifra else self.acorde(self.pulso(compas, p)); cuerdas = [40, 45, 50, 55, 59, 64]; pos = []
        for i, c in enumerate(cuerdas):
            v = [m for m in range(c, c + 5) if m % 12 in ([ac.bajo] if not pos else ac.clases)]
            if v: pos.append(v[0])
        pos = sorted(set(pos)); orden = pos if sentido == 'abajo' else pos[::-1][:4]; s = self.bpm_en(self.pulso(compas, p)) / 60
        for i, m in enumerate(orden): self.nota(inst, compas, p + i * tiempo * s / max(1, len(orden) - 1) * 1.6, dur, m, DINAMICA.get(vel, vel) * (1 - .05 * i) * self.rng.uniform(.93, 1.05), 'normal', **k)

    # ---------------- segunda voz y contracanto
    def terceras(self, cual, compas, inst, octava=0, intervalo=-3, vel=.45, art='sus', desde=0, hasta=None, **k):
        """Acompaña la melodía original a distancia de tercera (-3), sexta (-6) o décima (-10), siempre con notas del acorde o de su escala."""
        o = self.A if cual == 'A' else self.B; a, b = desde * self.compas, (hasta if hasta is not None else o.compases) * self.compas; ns = []; base = self.pulso(compas)
        for n in o.notas:
            if not a - 1e-6 <= n['pulso'] < b - 1e-6: continue
            ac = self.acorde(base + n['pulso'] - a); m = n['midi'] + 12 * octava; obj = m + {3: 3.5, 6: 8.5, 10: 15.5}[abs(intervalo)] * np.sign(intervalo); fuerte = n['dur'] >= 1 or (n['pulso'] % 1) == 0
            cl = ac.clases if fuerte else ac.escala(); ns.append(dict(pulso=n['pulso'] - a, dur=n['dur'], midi=min((z for z in range(int(obj) - 4, int(obj) + 6) if z % 12 in cl and (z - m) % 12 not in (1, 2, 10, 11)), key=lambda z: abs(z - obj), default=int(obj))))
        return self._linea(inst, base, ns, vel, art, True, None, mel=False, **k)

    def contracanto(self, inst, compas, n, vel=.45, rango=None, art='sus', densidad=.5, **k):
        """Contracanto de notas guía (3.ª, 7.ª, 9.ª) que se mueve cuando la melodía descansa y al revés, sin chocar con ella."""
        lo, hi = rango or REGISTRO[inst][2:]; ns, prev = [], None; base = self.pulso(compas); fin = base + n * self.compas; x = base
        while x < fin - 1e-6:
            ac = self.acorde(x); rest = min([q[0] for q in self._acordes if q[0] > x + 1e-6] + [fin]) - x; mel = self.melodia_en(x, x + .1); quieta = bool(mel) and mel[0]['durp'] >= 1.9 or not mel
            d = min(rest, 1. if quieta and self.rng.random() < densidad and rest >= 2 else 2. if rest >= 2 else rest); mm = self.melodia_en(x, x + d); mt = int(min(e['midi'] for e in mm)) if mm else None; arriba = min(hi, mt - 3) if mt is not None and mt - 3 > lo + 5 else hi
            choca = {(int(e['midi']) + s) % 12 for e in mm for s in (1, -1) if min(e['pulso'] + e['durp'], x + d) - max(e['pulso'], x) > .4}
            obj = [ac.grado(3), ac.grado(7), ac.grado(9), ac.grado(5)]; cand = [m for m in range(lo, arriba + 1) if m % 12 in obj and m % 12 not in choca] or [m for m in range(lo, arriba + 1) if m % 12 in ac.clases] or [lo]
            sube = mm[-1]['midi'] - mm[0]['midi'] if len(mm) > 1 else 0
            co = lambda m: (abs(m - prev) * .5 + (3 if m == prev else 0) + (3 if abs(m - prev) > 7 else 0) + (.8 if sube * (m - prev) > 0 else 0) if prev is not None else abs(m - (lo + hi) / 2) * .3) + (0 if m % 12 in obj[:2] else .8) + self.rng.random() * .8
            m = min(cand, key=co); ns.append(dict(pulso=x - base, dur=d, midi=m)); prev = m; x += d
        return self._linea(inst, base, ns, vel, art, True, None, mel=False, **k)

    # ---------------- percusión
    def golpes(self, inst, compas, n, patron, vel=.5, art='normal', paso=None, variar=.15, **k):
        """Patrón de percusión por compás: 'X' acento, 'x' normal, 'o' flojo, 'f' fantasma, '.' silencio. Con '|' se alternan compases distintos."""
        ps = patron.replace(' ', '').split('|'); vel = DINAMICA.get(vel, vel)
        for c in range(n):
            q = ps[c % len(ps)]; h = paso or self.compas / len(q); c0 = (compas.ini if isinstance(compas, Seccion) else compas) + c
            for i, x in enumerate(q):
                if x == '.': continue
                f = {'X': 1.2, 'x': 1., 'o': .7, 'f': .42}[x]
                if x in 'of' and self.rng.random() < variar: f *= self.rng.choice([.6, 1.25])
                self.nota(inst, c0, i * h, h, None, min(1., vel * f * self.rng.uniform(.92, 1.08)), art, **k)

    def redoble(self, inst, compas, p, dur, vel=.6, desde=.15, nota=None, art='redoble', **k):
        """Redoble que crece desde `desde` hasta `vel` (caja, bombo, timbales con nota, triángulo, pandereta, marimba)."""
        v = DINAMICA.get(vel, vel); return self.nota(inst, compas, p, dur, nota, v, art, expr=[(0, desde / v), (.5, (desde + (v - desde) * .35) / v), (1, 1.)], **k)

    def plato_crece(self, compas, dur=4., vel=.6, p=0., choque=True):
        """Plato suspendido que crece hasta caer justo en ese compás; con `choque`, platos al llegar."""
        self.nota('plato_susp', compas, p - dur, dur, None, vel, 'cresc')
        if choque: self.nota('platos', compas, p, 4., None, vel, 'normal')

    # ---------------- salida
    def lista(self):
        """Eventos en segundos para el motor."""
        out = []
        for e in self.eventos:
            q = {k: v for k, v in e.items() if k not in ('pulso', 'durp', 'suena', 'ref') and v is not None}; q['t'] = self.t(e['pulso']); s = e.get('suena') if isinstance(e.get('suena'), float) else None; q['dur'] = max(.03, self.t(e['pulso'] + (s or e['durp'])) - q['t']); out.append(q)
        return out

    def curvas(self):
        from motor import FICHAS, ALIAS
        r = []
        for s, fam, mel, pts in self._dins:
            f = (lambda s, fam, mel: lambda e: (s is None or e['inst'] in s) and (fam is None or FICHAS[ALIAS.get(e['inst'], e['inst'])]['fam'] == fam) and (mel is None or bool(e.get('mel')) == mel))(s, fam, mel); r.append((f, [self.t(max(0, p)) for p, _ in pts], [v for _, v in pts]))
        return r

    def renderizar(self, desde=None, hasta=None, stems=False, hilos=2, registro=None, capas=False):
        import motor
        return motor.renderizar(self.lista(), self.largo, self.id, self.mezcla, self.curvas(), desde, hasta, stems, hilos, registro, capas=capas)
