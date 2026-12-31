"""Serie 103 (Siemens Velaro E). EJEMPLO COMENTADO DEL TALLER.

    /home/user/herramientas/turno.sh python3 series/s103.py                 # los tres niveles, con oclusión
    /home/user/herramientas/turno-rapido.sh python3 series/s103.py --nivel cerca --sin-ao --carpeta /home/user/qa/trenes/s103/prueba
    /home/user/herramientas/turno.sh python3 ver.py s103 --vistas 34,lateral,frontal,bogie,puerta,techo

Cómo se sacaron las medidas: dos fotos laterales de Figueras-Vilafant y una de
Vinaixa, calibradas a la vez con foto.haces sobre longitudes conocidas (pivotes
a 17,375 m, empate 2,5 m, rueda de 0,92 m, anchura 2,95 m). El morro sale de
ajuste.ajustar_morro y los contornos de vidrio, faro y trampilla, de calcarlos
en la foto con foto.sobre_casco. Error medio 2 cm; máximo 11 cm en la visera.
"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from libreas.parche import capo
from taller import *                                    # noqa: E402,F403
from series.partes import cafeteria

# --- 1. Medidas -------------------------------------------------------------
L_CAB, L_REM, SEP = 25.585, 24.275, .5                  # cajas; entre topes 25,835 y 24,775
RUEDA, EMPATE = .46, 2.5
# media sección real, del eje de abajo al del techo: (x, y[, radio del acuerdo])
SECCION = [(0, .28), (1.20, .28, .16), (1.43, .72), (1.465, .955, .02), (1.452, .985), (1.475, 1.5, 2.), (1.475, 2.25, 3.),
           (1.37, 3.06, .9), (.98, 3.76, .8), (.40, 3.89, 1.2), (0, 3.89)]
MORRO = dict(
    largo=8.3,
    techo=[(0, 1.0), (.12, 1.063), (.4, 1.345), (.9, 1.754), (1.5, 2.371), (2.3, 2.922), (3.2, 3.347), (4.2, 3.606), (5.4, 3.771), (6.8, 3.878)],
    bajo=[(0, 1.0), (.1, .816), (.35, .572), (.9, .427), (1.8, .341), (3.0, .26)],
    planta=[(0, 0), (.12, .32), (.4, .572), (.8, .794), (1.4, .997), (2.2, 1.117), (3.2, 1.314), (4.5, 1.426), (6.0, 1.431)],
    cintura=[(0, 1.0), (1, 1.15), (2.5, 1.37), (4.5, 1.639)],
    formas=[(0, 2.197, 2.198), (.6, 2.212, 2.435), (1.5, 2.323, 2.784), (3, 2.144, 3.507), (5, 2.381, 4.0)])
Y0, Y1 = 1.95, 2.79                                     # banda de ventanas
PUERTA = dict(ancho=1.10, y0=1.02, y1=3.46, radio=.12, ventana=dict(ovalo=(.30, .52), y=2.46, exp=2.4), boton='hoja', estribo=.055,
              estribo_movil=True, hundida=.003, dura=2.8)
SUELO = 1.26

# --- 2. Vehículos distintos y formación --------------------------------------
TREN = Tren(
    's103', 'Serie 103 · Velaro E',
    vehiculos=[dict(id='cabeza',largo=L_CAB,cabina=True,plazas=37),
               dict(id='remolque',largo=L_REM,plazas=70),
               dict(id='panto',largo=L_REM,plazas=70),
               dict(id='cola',largo=L_CAB,cabina=True,misma_lamina='cabeza',plazas=54),
               dict(id='primera',largo=L_REM,misma_lamina='remolque',plazas=52),
               dict(id='panto-preferente',largo=L_REM,misma_lamina='panto',plazas=51),
               dict(id='cafeteria',largo=L_REM,misma_lamina='remolque',plazas=0)],
    formacion=[dict(vehiculo='cabeza'),dict(vehiculo='panto-preferente',girado=True,pantos=['abajo']),
               dict(vehiculo='primera'),dict(vehiculo='cafeteria',girado=True),
               dict(vehiculo='remolque'),dict(vehiculo='remolque',girado=True),
               dict(vehiculo='panto',pantos=['arriba']),dict(vehiculo='cola',girado=True)],
    alias=['s103', '103'], separacion=SEP,
    notas='Dimensiones nominales y perfil ajustado a fotografías. Las cotas del interior y de las puertas son estimaciones visuales. La posición del pantógrafo sigue el hilo virtual de las estaciones a 5,28 m.',
    fuentes=['https://es.wikipedia.org/wiki/Serie_103_de_Renfe',
             'https://commons.wikimedia.org/wiki/Category:Renfe_Class_103',
             'Siemens Velaro E: 200,32 m, 8 coches, anchura 2,95 m, altura 3,89 m, empate 2,5 m, rueda 0,92 m'],
    reales=[dict(que='longitud total', real=200.32, modelo='largo_total', fuente='ficha Siemens (incluye enganches)'),
            dict(que='anchura', real=2.95, modelo='cabeza.ancho', fuente='ficha Siemens'),
            dict(que='altura', real=3.89, modelo='cabeza.alto', fuente='ficha Siemens'),
            dict(que='empate del bogie', real=2.5, modelo=EMPATE, fuente='ficha Siemens'),
            dict(que='diámetro de rueda', real=.92, modelo=2 * RUEDA, fuente='ficha Siemens')])


TREN.cab.update(ancho_via=1435,plazas=404,vmax=350,ejes=32,tensiones=['25 kV CA'],
                clases={'Sala de reuniones':7,'Club':30,'Preferente':103,'Turista':264})
LIBREAS = ('ave-antigua', 'ave-nueva')


def ajustes(familia, epoca):
    return {'cabeza': {'capo': False, 'frente': False, 'd_mascara': .29, 'emblema_morro': (1.95, 1.50)}}


def revestimiento_cabina(v,c,parabrisas):
    """Elemento opaco entre el salpicadero, la visera y la sala de reuniones.

    La posición de los bordes sigue el casco. El revestimiento y el peldaño
    se han estimado a partir del espacio disponible entre las dos cámaras.
    """
    m=Malla()
    # La óptica del foco central queda dentro de la nariz, bajo la bandeja.
    # Se ajusta el labio anterior a la línea curva de la chapa.
    banda=[]
    for x in np.linspace(-.746,.746,21):
        x=float(x)
        p,_=c.en(abs(x),2.174,'frontal',1 if x>=0 else -1)
        banda.append(((x,2.174,p[2]+.025),(x,2.144,2.036)))
    for (a,b),(d,e) in zip(banda,banda[1:]):
        m.cuadro((a,b,e,d),'gris_bogie',doble=True)
    m.tubo([a for a,_ in banda],.011,'negro',8)
    for lado in (-1,1):
        x=lado*.742
        m.caja(x,1.763,2.034,.063,.76,.151,'gris_oscuro',bisel=.013)
        m.caja(lado*.781,1.445,2.798,.09,.055,1.473,'negro')
        # Ranuras del desempañado en la tapa del pupitre.
        for i in range(5):
            z=1.804+i*.021
            m.caja(lado*.254,2.158-i*.001,z,.313,.006,.009,'negro')
    # Intradós de la visera. El hueco superior deja entrar luz incluso
    # en el visor sin cielo, por lo que también necesita una cara interior.
    borde=[]
    for x,y in parabrisas[5:]:
        p,_=c.en(x,y+.017,'frontal')
        borde.append((x,y+.01,p[2]+.043))
    borde += [(-x,y,z) for x,y,z in borde[-2::-1]]
    for a,b in zip(borde,borde[1:]):
        remate=lambda p: (p[0],3.107-.184*p[0]**2,3.575)
        m.cuadro((a,b,remate(b),remate(a)),'tapizado:equipo',doble=True)
    m.tubo(borde,.014,'negro',8)
    m.caja(0,2.903,3.566,1.714,.235,.075,'tapizado:equipo',bisel=.012)
    m.caja(0,2.798,3.607,1.524,.022,.015,'tapizado:fuelle')
    m.caja(0,2.897,3.613,.308,.038,.03,'interior_luz',bisel=.009)
    # Los dos pisos tienen una diferencia de cota de 16 cm.
    m.caja(0,(SUELO+1.42)*.5,3.575,2.351,1.423-SUELO,.202,'tapizado:equipo')
    m.caja(0,SUELO+.063,3.681,2.322,.126,.092,'tapizado:suelo')
    m.caja(0,SUELO+.132,3.699,2.314,.012,.031,'aluminio')
    m.caja(0,SUELO+.129,3.721,.794,.015,.013,'amarillo')
    m.marcar(interior=True)
    v.malla.añadir(m)


# --- 3. Piezas compartidas ---------------------------------------------------
def piezas(t, nivel):
    t.pieza('bogie-motor', bogie_sf500(True, RUEDA, EMPATE, nivel))
    t.pieza('bogie-remolque', bogie_sf500(False, RUEDA, EMPATE, nivel))
    if nivel != 'lejano':
        t.pieza('eje-motor', eje_montado(RUEDA, discos_rueda=True, nivel=nivel))
        t.pieza('eje-remolque', eje_montado(RUEDA, discos_eje=3, nivel=nivel))
        t.pieza('fuelle', fuelle(radios([(-1.20, .72, .12), (1.20, .72, .12), (1.36, 2.4, .5), (1.18, 3.42, .4), (.62, 3.74, .3), (-.62, 3.74, .3), (-1.18, 3.42, .4), (-1.36, 2.4, .5)],
                                        3 if nivel == 'cerca' else 1), SEP, 5, .06, nivel=nivel, marco=None)
                .añadir(enlace_bajo(SEP) if nivel == 'cerca' else Malla()))


def rodadura(v, zs, clase, delantero=None):
    for z in zs:
        v.bogie('bogie-' + clase, z, empate=EMPATE)
        if not v.lejano:
            v.rueda('eje-' + clase, z, RUEDA, (-EMPATE / 2, EMPATE / 2))
        # paso de bogie: se quita chapa de verdad, con los frentes inclinados
        h = 1.92
        frente = [(2.36, 0), (2.52, .42), (2.74, .60), (3.02, .72), (3.2, .775)] if delantero and z == zs[0] else [(z - h - .28, 0), (z - h, .70), (z - h + .12, .775)]
        v.piel.recorte(frente + [(z + h - .12, .775), (z + h, .70), (z + h + .28, 0)])


def bajos(v, z0, z1, rejas=()):
    """Faldones entre bogies: juntas de los registros y rejillas."""
    if not v.cerca:
        return
    n = max(2, int(round((z1 - z0) / 1.55)))
    for z in np.linspace(z0, z1, n + 1):
        v.piel.junta([(z, .31), (z, .955)], ancho=.010)
    for z in rejas:
        v.rejilla((z - .52, .44, z + .52, .84), laminas=8)


# --- 4. Coche de cabeza --------------------------------------------------------
def cabeza(t, nivel, vid='cabeza'):
    v = t.vehiculo(vid)
    c = v.casco(SECCION, Morro(**MORRO))
    # vidrios del testero, calcados en la vista frontal (|x|, y); se reflejan solos
    parabrisas = [(0, 2.225), (.27, 2.235), (.55, 2.285), (.76, 2.36), (.90, 2.47), (.955, 2.555), (.90, 2.655), (.80, 2.735), (.565, 2.83), (.212, 2.885), (0, 2.892)]
    visera = [(0, 2.905), (.212, 2.898), (.57, 2.843), (.808, 2.748), (.91, 2.665), (.972, 2.565), (1.00, 2.71), (.972, 2.916), (.863, 3.116), (.647, 3.265), (.33, 3.325), (0, 3.335)]
    k = 10 if v.cerca else 3
    esp = lambda p: [(-x, y) for x, y in p[::-1] if x > 0] + p
    c.ventana(suave(esp(visera), k, vivos=[(.972, 2.565)]), 'frontal', junta=.014, vidrio='vidrio_oscuro', jamba=0, nombre='visera')
    c.ventana(suave(esp(parabrisas), k, vivos=[(.955, 2.555)]), 'frontal', junta=.014, vidrio='vidrio', jamba=.10, nombre='parabrisas')
    v.ficha['parabrisas'] = dict(z0=1.36, z1=3.45)
    # faros: vidrio claro en rombo; branquias negras en la mitad interior
    faro = radios([(.705, 1.752, .035), (.447, 1.742, .03), (.249, 1.376, .03), (.557, 1.368, .04)], 3)
    v.faro(faro, lamparas=[(.575, 1.655, .062), (.50, 1.50, .062)], pilotos=[(.435, 1.44, .035)], hondo=.10)
    if v.cerca:
        for i in range(8):                              # lamas
            f = (i + .5) / 8
            a, b = np.array([.262, 1.392]) * (1 - f) + np.array([.452, 1.73]) * f, np.array([.40, 1.385]) * (1 - f) + np.array([.575, 1.735]) * f
            v.malla.tubo([c.en(*a, 'frontal', 1, -.012)[0], c.en(*b, 'frontal', 1, -.012)[0]], .011, 'negro', 4)
            v.malla.tubo([c.en(*a, 'frontal', -1, -.012)[0], c.en(*b, 'frontal', -1, -.012)[0]], .011, 'negro', 4)
    # luz central
    c.abrir(ovalo(0, 2.004, .078, .078, 22 if v.cerca else 8), 'frontal', material='vidrio_claro' if v.cerca else 'faro', hundido=.004 if v.cerca else 0, canto='goma', orden=8,
            jamba=(.05, 'gris_claro') if v.cerca else None, capas=((.05, 'gris_claro'),) if v.cerca else (), nombre='luz central')
    if v.cerca:
        p, n = c.en(0, 2.004, 'frontal', 1, -.02)
        v.malla.añadir(optica(p, (0, .05, -1), .058))
        # trampilla del enganche, junta del morro y ojo del gancho
        tr = [(0, 1.352), (.255, 1.366), (.625, 1.318), (.795, 1.18), (.833, 1.0), (.766, .745), (.606, .583), (0, .50)]
        c.junta(suave(esp(tr), 6)[:-1], 'frontal', ancho=.012, hondo=.012)
        c.junta([(1.452, y) for y in np.linspace(.50, 2.02, 20)], ancho=.009)
        c.abrir([(-.004, .52), (.004, .52), (.004, 1.35), (-.004, 1.35)], 'frontal', material='negro', hundido=.012, canto='negro', orden=2.5, nombre='junta central')
        c.abrir(rect(.006, .745, .15, .885, .03, 3), 'frontal', material='negro', hundido=.09, canto='negro', orden=8, lados='izquierdo', nombre='gancho')
        v.malla.cilindro((-.07, .83, .24), (-.05, .76, .07), .016, 'acero', 8)
        # tapas y tornillos del faldón delantero
        for z in (1.95, 2.42):
            c.junta(rect(z - .11, .60, z + .11, .86, .012, 2) + [(z - .098, .60)], ancho=.007, hondo=.006)
            c.abrir(rect(z - .06, .865, z + .06, .905, .01, 2), material='negro', hundido=.03, canto='negro', orden=7)
        for z in (1.62, 2.18, 2.68, 7.1, 8.6, 10.1):
            for lado in (1, -1):
                p, n = c.en(z, .80 if z < 3 else .90, 'lateral', lado)
                v.malla.tornillos([p - n * .002], n, .017, .006, 'negro', 8)
    # quitanieves bajo el morro
    v.malla.añadir(quitapiedras([(0, 1.06), (.21, 1.14), (.40, 1.36), (.53, 1.68), (.68, 2.4), (.75, 2.95)], .19, .52, vuelo=.07) if not v.lejano else Malla())
    # luneta lateral del salón mirador con sus dos montantes inclinados
    luneta = radios([(2.45, 2.055, .05), (2.67, 1.69, .05), (3.46, 1.807, 3), (5.5, 1.925, 8), (7.64, 1.95, .04), (7.64, 2.78, .04), (6.2, 2.765, 6), (4.22, 2.576, 5), (3.3, 2.30, 4)], 5 if v.cerca else 1)
    c.ventana(luneta, junta=.016, nombre='luneta')
    v.ficha['ventanas'].append(dict(z0=2.45, z1=7.64, y0=1.69, y1=2.78, radio=.04, lados='ambos'))
    if v.cerca:
        for a, b in (((3.52, 1.835), (3.36, 2.29)), ((4.36, 1.89), (4.18, 2.54))):
            c.abrir([(a[0] - .022, a[1]), (a[0] + .022, a[1]), (b[0] + .022, b[1]), (b[0] - .022, b[1])], material='negro', hundido=.0055, canto='negro', orden=7)
        for z in (5.45, 6.6):
            c.abrir([(z - .02, 1.955), (z + .02, 1.955), (z + .02, 2.72), (z - .02, 2.72)], material='negro', hundido=.0055, canto='negro', orden=7)
    v.puerta(8.51, **PUERTA)
    v.ventana(10.72, 22.35, Y0, Y1, .05, divisiones=np.linspace(10.72, 22.35, 8)[1:-1], ancho_division=.05)
    rodadura(v, (4.76, 22.135), 'motor', delantero=True)
    bajos(v, 6.95, 19.95, rejas=(11.6, 13.15, 16.2))
    # techo: carena del grupo y de la climatización de cola
    v.malla.añadir(carena(c, 17.9, 25.4, 2.05, .12, (1.4, .35), nivel=nivel))
    if v.cerca:
        for z in (20.3, 21.4, 22.5):
            v.malla.añadir(caja_techo(z, .9, 1.25, .012, 4.02, 'gris_oscuro', nivel='medio'))
        v.malla.añadir(antena(6.96, 3.885))
        v.malla.añadir(antena(9.6, 3.885, 'seta')).añadir(antena(12.2, 3.885, 'varilla'))
        v.limpia((0, 2.262), (-.17, 2.60), ((-.02, 2.44), (-.36, 2.80)), arco=-62)
    v.paso_intercirculacion('fin', ancho=.95, y0=SUELO, y1=3.28)
    v.cerrar_casco()
    if not v.lejano:
        v.poner_pieza('fuelle', z=v.largo, union=True)
        capo(v, y=1.58, ancho=.445, nx=12 if v.cerca else 6, ny=6 if v.cerca else 3)
        club=vid=='cabeza'
        cabina(v,1.95,3.55,suelo=1.42,ancho=.80,pupitre=2.02,techo=3.0,mirador=True)
        if v.cerca:
            revestimiento_cabina(v,c,parabrisas)
        interior_viajeros(v,3.62,7.72,SUELO,3.15,(1.95,2.79),[(3.62,7.64)],
                          '2+2',maletero=False,plazas=7 if club else 10,
                          mesas=(5.659,) if club else (),abierto=True,
                          vista='mirador',nombre='Salón mirador')
        if v.cerca and club:
            for cam in v.ficha.get('interiores',()):
                if cam['id']=='mirador':
                    cam.update(ojo=[-.214,2.419,6.126],mira=[-.33,2.087,1.563],fov=75)
        v.vestibulo(7.75, 9.30, SUELO - .02)
        interior_viajeros(v,9.35,L_CAB-.55,SUELO,3.28,(Y0,Y1),[(10.72,22.35)],
                          '2+1' if club else '2+2',mesas=(16.5,),plazas=30 if club else 44,
                          asiento=.497 if club else .461,vista='club' if club else 'salon',
                          nombre='Club' if club else 'Salón')
    return v


# --- 5. Remolques ----------------------------------------------------------------
def remolque(t, nivel, vid='remolque'):
    v = t.vehiculo(vid)
    c = v.casco(SECCION)
    for z in (.92, L_REM - .92):
        v.puerta(z, **dict(PUERTA, desliza=1 if z < 5 else -1))
    v.ventana(3.05, L_REM - 3.05, Y0, Y1, .05, divisiones=np.linspace(3.05, L_REM - 3.05, 11)[1:-1], ancho_division=.05)
    con_panto=vid.startswith('panto')
    rodadura(v, (3.45, L_REM - 3.45), 'remolque' if con_panto else 'motor')
    bajos(v, 5.65, L_REM - 5.65, rejas=(8.0, 9.55, 14.2))
    v.malla.añadir(carena(c, .25, 4.6, 2.05, .12, (.35, 1.3), nivel=nivel))
    if con_panto:
        v.malla.añadir(carena(c, 13.2, L_REM - .25, 2.15, .20, (1.6, .5), nivel=nivel))
        v.pantografo(0, 20.4, 4.06, 'sss400', sentido=-1, alto_aislador=.12)
        if v.cerca:
            v.malla.añadir(linea_techo([(.35, 4.30, 15.2), (.35, 4.30, 19.4)], base=4.05))
    else:
        v.malla.añadir(carena(c, L_REM - 4.6, L_REM - .25, 2.05, .12, (1.3, .35), nivel=nivel))
    v.paso_intercirculacion('ambos', ancho=.95, y0=SUELO, y1=3.28)
    if not v.lejano:
        v.poner_pieza('fuelle', z=v.largo, union=True)
    v.cerrar_casco()
    if not v.lejano:
        v.vestibulo(.12, 1.75, SUELO - .02)
        bar=vid=='cafeteria'
        primera=vid in ('primera','panto-preferente')
        interior_viajeros(v,1.8,L_REM-1.8,SUELO,3.28,(Y0,Y1),[(3.05,L_REM-3.05)],
                          'sin' if bar else '2+1' if primera else '2+2',mesas=(L_REM/2,),
                          plazas=v.ficha['plazas'],maletero=not bar,
                          asiento=.498 if primera else .463,
                          vista='cafeteria' if bar else 'preferente' if primera else 'salon',
                          nombre='Cafetería' if bar else 'Preferente' if primera else 'Salón')
        if bar:
            cafeteria(v,1.8,L_REM-1.8,SUELO,3.28)
        v.vestibulo(L_REM - 1.75, L_REM - .12, SUELO - .02)
    return v


def construir(t, nivel):
    piezas(t, nivel)
    cabeza(t, nivel)
    cabeza(t,nivel,'cola')
    for vid in ('remolque','panto','primera','panto-preferente','cafeteria'):
        remolque(t,nivel,vid)


if __name__ == '__main__':
    principal(TREN, construir)
