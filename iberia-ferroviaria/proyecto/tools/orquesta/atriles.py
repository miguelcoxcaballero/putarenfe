"""Recursos de escritura del disco de Iberia Ferroviaria.

Los compases y las decisiones de orquestación están en piezas/. Aquí se resuelven
los repartos, la conducción de voces y las articulaciones de cada instrumentista.
"""
from partitura import DINAMICA, melodias, en_rango

MEDIOS = (('chelos', (43, 55)), ('violas', (51, 65)), ('violines2', (58, 74)))
MADERA = (('fagot', (43, 56)), ('clarinete', (53, 65)), ('oboe', (62, 74)))
VIENTOS = (('trombon', (42, 55)), ('trompa', (50, 64)), ('clarinete', (58, 72)))
DORADO = (('trombones', (43, 55)), ('trompas', (50, 63)), ('trompas', (55, 67)), ('trompeta', (62, 74)))
DIVISI = (('violas', (50, 63)), ('violas', (57, 69)), ('violines2', (63, 76)))
TECLA = (('piano', (48, 61)), ('piano', (54, 68)), ('piano', (61, 76)))
PERCUTIDOS = {'piano','piano_vertical','guitarra','arpa','bajo_electrico','vibrafono','glockenspiel','xilofono','campanas','kalimba','campanillas','clave'}


def ficha(clave, descripcion, sala='gran_sala', **mezcla):
    datos = melodias()[clave]
    return {k: datos[k] for k in ('id', 'titulo', 'familia', 'animo', 'bpm', 'compas')} | {
        'swing': .614 if datos['swing'] else .5, 'original': clave, 'descripcion': descripcion,
        'mezcla': dict(sala=sala, **mezcla)}


def forma(p, nombres, curva=None, rubato=.015, final=.8):
    """Fijar primero todo el mapa de acordes permite anticipar la siguiente armonía."""
    p.rubato(rubato)
    assert len(nombres) == len(p.original['forma'])
    tramos = []
    for parte, nombre in zip(p.original['forma'], nombres):
        ac = p.original[parte] if parte in ('intro', 'outro') else p.original[parte[0]]['acordes']
        s = p.seccion(nombre, len(ac))
        p.armonia(s, ac)
        tramos.append(s.ini)
    if curva:
        assert len(curva) == len(tramos)
        p.dinamica(list(zip(tramos, curva)) + [(p.cursor, .74)])
    p.ritardando(p.cursor - 2, p.cursor - .4, final, False)
    return tramos


def solo(p, s, parte, inst, octava=0, vel=.58, *, a=0, b=8, art=None, **datos):
    """La primera vuelta de cada tema respeta también la octava del original."""
    art = art or ('normal' if inst in PERCUTIDOS else 'sus')
    return p.colocar(parte, s+a, inst, octava, vel, art, desde=a, hasta=b, **datos)


def frase(p, s, inst, texto, vel=.5, *, art=None, **datos):
    art = art or ('normal' if inst in PERCUTIDOS else 'sus')
    return p.frase(inst, s, texto, vel, art, **datos)


def tercera(p, s, parte, inst, octava=0, vel=.38, a=0, b=8, intervalo=-3):
    return p.terceras(parte, s+a, inst, octava, intervalo, vel, 'normal' if inst in PERCUTIDOS else 'sus', desde=a, hasta=b)


def acentos(p, s, n, atriles, patron, vel=.38, art='stac', largo=.52):
    """Ataques verticales con silencios. El patrón se repite por compás, nunca por acorde."""
    v = DINAMICA.get(vel, vel)
    if isinstance(atriles, str): atriles = p.ATRILES[atriles]
    ritmo = patron.split('|')
    for a, d, notas in p.voces(s, n, [r for _,r in atriles]):
        compas = round((a - p.pulso(s)) // p.compas)
        pulso0 = p.pulso(s+compas)
        parte = ritmo[compas % len(ritmo)]
        paso = p.compas / len(parte)
        for k, x in enumerate(parte):
            pulso = pulso0 + k*paso
            if x == '.' or not a <= pulso < a+d: continue
            fuerza = {'X':1.16,'x':1.,'o':.76,'f':.54}[x]
            for j, ((inst,_), m) in enumerate(zip(atriles, notas)):
                ataque = j * (.012 if inst in PERCUTIDOS else .004)
                p.nota(inst, None, pulso+ataque, min(paso*largo, a+d-pulso), m,
                       v*fuerza*p.rng.uniform(.94,1.04), 'normal' if inst in PERCUTIDOS else art)


def timbal(p,s,pulso=0,vel=.5,dur=1.6):
    grado = p.acorde(p.pulso(s,pulso)).raiz
    p.nota('timbales', s, pulso, dur, en_rango(grado,39,50)[0], vel, 'normal')


def alzar(p, s, dur=3, vel=.48, choque=False, rulo=True):
    """Prepara el cambio de sección. Afinación en la fundamental de llegada."""
    p.plato_crece(s, dur, vel, choque=choque)
    if rulo:
        m = en_rango(p.acorde(p.pulso(s)).raiz, 39, 50)[0]
        p.redoble('timbales',s,-dur,dur,vel,.13,m)
        timbal(p,s,0,vel)


def eco(p,s,inst,texto,vel=.42,**k):
    return frase(p,s,inst,texto,vel,mel=True,**k)


def guitarra(p, s, n, patron, vel=.34, dur=.8):
    sec = patron.split('|')
    for i in range(n):
        compas = sec[i % len(sec)]
        for j, char in enumerate(compas):
            if char=='.': continue
            p.rasgueo(s+i,j*p.compas/len(compas),dur if char=='D' else dur*.55,
                      vel*{'D':1.,'u':.58,'d':.75}[char], 'arriba' if char=='u' else 'abajo')


def espaciar(p):
    """Abre las novenas en el grave sin tocar los temas ni el bajo escrito.

    Revisa los cruces después de orquestar todos los atriles. Conserva el grado
    cuando se puede desplazar de octava. Si se trata de un relleno de piano
    puede ceder el grado al resto del acorde. No altera ataques ni duraciones.
    """
    from partitura import REGISTRO
    def roza(a, b):
        d = abs(a-b)
        return d == 1 and min(a,b)<60 or d == 13 and min(a,b)<48
    def coste(x):
        return 0 if x['inst'] in PERCUTIDOS else 1
    def vecinas(e, notas):
        for otra in notas:
            if otra is e: continue
            if otra['pulso'] + otra['durp'] - max(e['pulso'],otra['pulso']) < .89: continue
            if e['pulso'] + e['durp'] - otra['pulso'] >= .89: yield otra
    tonos = sorted([e for e in p.eventos if e['midi'] and e['durp']>=.89 and e['art'] not in ('spic','stac','pizz')],
                   key=lambda e:e['pulso'])
    for e in sorted(tonos,key=coste):
        inst=e['inst']
        if e.get('mel') or inst not in REGISTRO or inst in ('contrabajos','contrabajo_jazz','bajo_electrico','tuba','timbales'): continue
        m=e['midi']
        if m>73:continue
        otras=list(vecinas(e,tonos))
        if not any(roza(m,x['midi']) for x in otras):continue
        ac=p.acorde(max(0,e['pulso']))
        if m%12==ac.bajo and m<49:continue
        lo,hi=REGISTRO[inst][2:]
        opciones=[m+12,m-12]
        if inst in PERCUTIDOS and e['durp'] <= p.compas:
            opciones += sorted((q for q in range(int(m)-5,int(m)+8) if q%12 in ac.clases and q!=m),key=lambda q:abs(q-m))
        for q in opciones:
            if not lo<=q<=hi or (q>76 and m<67):continue
            if any(roza(q,x['midi']) or (q==x['midi'] and inst==x['inst']) for x in otras):continue
            if any(x.get('mel') and abs(q-x['midi']) in (1,13) for x in otras):continue
            e['midi']=float(q)
            break


def escena(p,nombre,cifras):
    acordes=cifras.split('|')
    s=p.seccion(nombre,len(acordes))
    p.armonia(s,acordes)
    return s.ini


def cantar(p,s,inst,texto,vel=.54,octava=0,ini=0,fin=None,**k):
    """Frase original dividida en compases escritos. Una entrada por gesto."""
    lineas=texto.strip().split('|')
    for j,linea in enumerate(lineas):
        d=sum(float(x.split(':')[1]) for x in linea.split())
        if abs(d-p.compas)>.0001: raise ValueError(f'{p.id} · c. {s+j}: {linea} suma {d}, no {p.compas}')
    return eco(p,s+ini,inst,' '.join(lineas[ini:fin]),vel,octava=octava,**k)
