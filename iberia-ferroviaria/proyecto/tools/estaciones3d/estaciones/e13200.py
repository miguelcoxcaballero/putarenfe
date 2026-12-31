"""Bilbao Abando Indalecio Prieto · edificio de Alfonso Fungairiño, 1948.

Los tres niveles se inscriben entre los muros de la plaza Circular, la
calle de Hurtado de Amézaga y el tablero de las vías. La luz de la nave
ferroviaria, los volúmenes del chaflán y el patio se miden en la ortofoto.
El paño de la vidriera reproduce los motivos de Bilbao mediante un dibujo
vectorial original subdividido en emplomados de vidrio de color.
"""
import math
import os
import sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from taller_est import *
import ferroviaria as F
import viajeros as J
import ornamento as O
import jardineras as B

SOLO=set(filter(None,os.environ.get('SOLO','').split(',')))
PISO=9.
X0=-34.52
X1=12.4
CX=(X0+X1)*.5
RX=(X1-X0)*.5
ZC=-179.59
ZP=-214.2
ZF=ZP+234.
DINT=(ZF-ZC)/11
PORTICOS=[ZC+i*DINT for i in range(12)]
AND=(X0+.352,X1-.362)
ASC=[(-17.02,-183.3),(-3.94,-185.1)]
VANO=15.
FLECHA=8.67
ARRANQUE=PISO+10.388
RADIO=(RX**2+FLECHA**2)/2/FLECHA
CY=ARRANQUE+FLECHA-RADIO
CORONACION=24.66


def toca(k):
    return not SOLO or k in SOLO


def materiales():
    B.materiales()
    material_propio('ab-letras','acero-pintado',color=[2.141,1.323,.209],
                   media=[.91,.612,.163],rug=[.128,.237],metal=.26)
    material_propio('ab-cristalino','vidrio',color=[.813,.931,.952],
                   media=[.179,.241,.266],rug=[.115,.181],opacidad=.069,transmite=.953)
    material_propio('ab-tabla','madera',color=[.337,.182,.087],rug=[.254,.463])
    for nombre,tono,w,d,rejunte in [
        ('ab-anden',[.439,.42,.394],.652,.51,[.131,.128,.116]),
        ('ab-borde',[.732,.704,.634],.972,.806,[.132,.125,.11]),
        ('ab-fondo',[.462,.414,.335],.5,.5,[.172,.153,.131]),
        ('ab-taracea',[.022,.025,.02],.5,.5,[.012,.013,.012]),
        ('ab-recinto',[.531,.562,.543],.6,.6,[.192,.18,.172]),
        ('ab-plaza',[.31,.284,.267],.824,.578,[.136,.135,.117]),
        ('ab-zocalo',[.138,.108,.087],.903,.557,[.092,.079,.063])]:
        material_propio(nombre,'granito-liso',color=tono,losa=[w,d],
            junta=.0032,rejunte=rejunte,tono_losa=.071,rug=[.161,.352])
    for n,c,m,r in [
       ('ab-luz',[.853,.827,.722],.08,[.259,.401]),
       ('ab-dintel',[.693,.677,.615],.12,[.214,.387]),
       ('ab-plata',[.548,.559,.565],.597,[.176,.347]),
       ('ab-acero',[.292,.311,.327],.65,[.174,.348]),
       ('ab-perfil',[.157,.183,.194],.671,[.209,.39]),
       ('ab-tubo',[.077,.091,.092],.699,[.224,.387]),
       ('ab-plomo',[.014,.016,.018],.652,[.231,.433]),
       ('ab-ferro',[.022,.039,.037],.569,[.243,.411]),
       ('ab-rotulo',[.015,.035,.068],.135,[.252,.351]),
       ('ab-azul',[.039,.097,.188],.167,[.214,.35]),
       ('ab-verde',[.018,.066,.048],.28,[.246,.348]),
       ('ab-esmeralda',[.021,.187,.128],.132,[.231,.359]),
       ('ab-claro',[.042,.327,.218],.157,[.215,.338]),
       ('ab-sol',[.956,.617,.032],.094,[.224,.387]),
       ('ab-rojo',[.609,.063,.029],.17,[.211,.371]),
       ('ab-barro',[.427,.144,.069],.083,[.312,.529]),
       ('ab-gris',[.405,.403,.368],.26,[.312,.473]),
       ('ab-laton',[.631,.424,.163],.721,[.212,.383]),
       ('ab-oro',[.988,.651,.151],.483,[.174,.372]),
       ('ab-yeso',[.841,.792,.67],.023,[.256,.43])]:
        material_propio(n,'acero-pintado',color=c,rug=r,metal=m)
    material_propio('ab-ladrillo','ladrillo',color=[.55,.181,.074],
        losa=[.248,.064],junta=.006,rejunte=[.392,.224,.117],tono_losa=.083)
    material_propio('ab-piedra','caliza',color=[.591,.525,.424],
        losa=[.934,.456],junta=.004,rejunte=[.218,.169,.104])
    material_propio('ab-moldura','caliza-lisa',color=[.733,.655,.529])
    material_propio('ab-marmol','marmol-crema',color=[.64,.519,.366],
        losa=[.722,1.203],junta=.002,rejunte=[.257,.224,.18],rug=[.132,.239])
    material_propio('ab-estrias','podotactil',color=[.794,.72,.554],
        losa=[.491,.393],junta=.004,rug=[.417,.544])
    material_propio('ab-lucernario','policarbonato',
        color=[.779,.832,.859],opacidad=.421,transmite=.699,
        media=[.74,.787,.829],rug=[.168,.352])
    material_propio('ab-vidrio','vidrio',
        color=[.505,.618,.638],opacidad=.277,transmite=.812,
        media=[.138,.218,.221],rug=[.047,.139])
    material_propio('ab-grisalla','vidrio',
        color=[.217,.294,.311],opacidad=.416,transmite=.581,
        media=[.112,.156,.159],rug=[.063,.149])
    material_propio('ab-chapa','chapa',color=[.253,.269,.282],
        metal=.623,rug=[.274,.493])
    material_propio('ab-boveda','zinc',color=[.498,.539,.55],
        metal=.432,rug=[.291,.513])
    material_propio('ab-azotea','zinc',color=[.312,.32,.334],
        metal=.387,rug=[.46,.686])
    material_propio('ab-banda','pintura-vial',color=[.989,.747,.119])


def cota(x,desfase=0.):
    return CY+math.sqrt(max(0.,(RADIO+desfase)**2-(x-CX)**2))


def orientacion(a,b):
    # Tangente local +X a lo largo de la alineación. +Z da al peatón.
    x,z=a
    u,v=b
    return (x+u)*.5,(z+v)*.5,math.degrees(math.atan2(z-v,u-x)),math.hypot(u-x,v-z)


def chapa_inclinada(m,p,q,z0,z1,h,mat):
    m.mat=mat
    a,b=p
    u,v=q
    superior=[(a,b,z0),(a,b,z1),(u,v,z1),(u,v,z0)]
    m.cara(superior)
    if not h:
        return
    inferior=[(x,y-h,z) for x,y,z in superior]
    m.cara(inferior[::-1])
    for i,j in [(0,1),(1,2),(2,3),(3,0)]:
        m.cara([superior[i],inferior[i],inferior[j],superior[j]])


def paño(m,a,b,y0,y1,z,vidrio='ab-vidrio',metal='ab-perfil',n=None,
         divisiones=0,ancho=.059,calado=.13,cara=1):
    if b<=a or y1<=y0:
        return
    m.mat=metal
    if n is None:
        n=max(1,round((b-a)/1.49))
    for x in np.linspace(a,b,n+1):
        m.caja(x-ancho*.5,x+ancho*.5,y0,y1,z-calado*.5,z+calado*.5,sin='-y +y')
    for y in np.linspace(y0,y1,divisiones+2):
        m.caja(a,b,y-.024,y+.024,z-calado*.403,z+calado*.403,sin='-x +x')
    if vidrio:
        m.mat=vidrio
        m.cara([(a,y0,z),(b,y0,z),(b,y1,z),(a,y1,z)][::cara])


def relieve(m, pol, z0, z1=None):
    """Perfil en el alzado. Conserva los vacíos en arco, incluidos los de las lunetas."""
    for c,h in F.partes(pol):
        if not Polygon(c).exterior.is_ccw:
            c=c[::-1]
            h=[r[::-1] for r in h]
        m._plana(c,h,lambda p:(p[0],p[1],z0),z1 is None)
        if z1 is None:
            continue
        m._plana(c,h,lambda p:(p[0],p[1],z1),True)
        for q in [c]+h:
            for a,b in zip(q,q[1:]+q[:1]):
                m.cara([(*a,z0),(*b,z0),(*b,z1),(*a,z1)])


def medio(x,y,r,b=None,n=32):
    return [(x+r*math.cos(t),y+(b if b is not None else r)*math.sin(t))
            for t in np.linspace(0,math.pi,n+1)]



def fin_andenes():
    """Basamento del tablero ferroviario y remate de las dos testeras."""
    y=PISO
    islas=unary_union([F.zona_anden(a) for a in E.andenes])
    cortes=unary_union([box(t['x']-1.68,t['z0'],t['x']+1.68,t['z1']) for t in E.vias.values()])
    a=box(X0,-164.,15.32,-161.)
    b=box(7.58,-164.,28.46,-123.)
    c=box(26.65,-123.,28.46,ZF)
    d=box(X0,-161.,-33.95,ZF)
    F.losa(unary_union([a,b,c,d]).difference(unary_union([islas,cortes])),
           y,1.022,sup='ab-anden',inf=None,nombre='Cabeceras de Cercanías y larga distancia',luz=3.33)
    m=Malla('ab-taracea')
    for t in E.vias.values():
        x,z=t['x'],t['z0']
        m.tapa(rect(x,z-.172,3.54,.32),y+.003)
    m.objeto('Franjas de mármol ante las toperas',luz=1.42)
    # Canal central de mantenimiento visto a ras de las cabeceras.
    m=Malla('ab-zocalo')
    for u,v in [(1,2),(3,4),(5,6),(7,8)]:
        t,r=E.vias[str(u)],E.vias[str(v)]
        x=(t['x']+r['x'])*.5
        a,b=t['z0'],min(t['z1'],r['z1'])
        h=8.105
        d=min(.399,(r['x']-t['x']-2.733)*.49)
        m.caja(x-d,x+d,7.982,h,a,b,sin='-y')
        for z in np.arange(a+1.23,b,7.69):
            m.caja(x-d+.017,x+d-.017,h,h+.016,z-.465,z+.465,sin='-y')
    m.objeto('Tapas y canal longitudinal de la entrevía',luz=.573)
    # Bajo la losa se conservan las galerías públicas hasta su crujía de cierre.
    with capa(nivel='P1',parte='base'):
        pol=unary_union([box(X0,-164.,28.46,20.),box(-34.21,20.,27.72,245.82)])
        F.losa(pol,y-1.022,.412,mat='hormigon',sup=None,inf='techo-placa',
               nombre='Tablero, cara inferior sobre las galerías',luz=1.96)
    with capa(nivel='P0',parte='base'):
        muro=unary_union([box(X0,-128.06,14.,20.),box(14.,-120.05,28.46,20.),
                          box(X0,20.,27.72,245.82)])
        F.losa(muro,7.56,8.613,mat='hormigon',sup=None,inf=None,
               nombre='Terraplén y muro de sostenimiento',luz=.702)
    m=Malla('ab-tubo')
    for x in (-34.,27.29):
        m.caja(x-.089,x+.089,8.86,9.247,19.87,245.82)
        m.caja(x-.036,x+.036,10.06,10.112,19.87,245.82)
        m.caja(x-.027,x+.027,9.596,9.631,19.87,245.82)
        for z in np.linspace(20.,245.68,70):
            m.caja(x-.043,x+.043,9.19,10.075,z-.036,z+.036,sin='+y -y')
    m.objeto('Cierre exterior del tablero',luz=.35)


def señal():
    m=Malla('ab-plata')
    for x in (-.611,.611):
        m.caja(x-.043,x+.043,0.,4.817,-.044,.044,sin='-y')
        m.caja(x-.105,x+.105,.001,.197,-.105,.105,sin='-y')
    m.mat='ab-rotulo'
    m.caja(-.477,.484,3.715,4.632,-.138,.118,.008)
    m.mat='ab-esmeralda'
    m.caja(-.488,-.409,3.715,4.632,-.143,.127)
    m.mat='ab-acero'
    for y in (3.686,4.641):
        m.caja(-.64,.64,y-.022,y+.022,-.079,.089)
    m.objeto('Indicador de cabecera de Cercanías',luz=.731)


def via():
    zonas=[box(x-.51,z-.47,x+.51,z+.47) for z in PORTICOS for x in AND]
    subsuelo=unary_union([box(X0,-164.,28.46,20.),box(-34.21,20.,27.72,245.82)])
    F.patio('P2',contorno=subsuelo)
    F.andenes('P2',suelo='ab-anden',borde='ab-borde',ancho=.94,
              tactil='ab-estrias',linea='ab-banda')
    F.via('P2')
    postes=F.catenaria('P2',paso=2*DINT,alto=5.739,origen=ZF+1.18,celosia=False,
        apoyos=lambda z,xs: ([-30.62,-16.71,-2.84,11.44] if z<-123. else
            [-30.62,-16.71,-2.84,11.44,24.61]) if z<157. else
            ([-30.62,11.44,24.61] if z<201. else [24.61]))
    zonas.extend([box(-34.,-164.,28.3,-135.),box(9.43,-135.,28.4,-102.)])
    F.mobiliario('P2',postes,evitar=zonas,intervalo=84.,maximos=5,bancos=3,
                 brazo=3.866,mat='ab-rotulo',parejas=True)
    with capa(nivel='P2',parte='rails'):
        fin_andenes()
        for i,t in enumerate(E.vias.values()):
            x,z=t['x'],t['z0']-.29
            via=t['n']
            with marco(x,z,180,PISO):
                señal()
                m=Malla('ab-luz')
                F.texto(m,str(via),.029,3.959,.121,.437)
                m.objeto('Número de vía '+str(via),luz=0)
                objeto('monitor-colgado','P2',0.,3.71,.033,0,uso='anden',via=via)
        m=Malla('ab-acero')
        m.caja(-2.01,2.01,2.12,2.72,-.063,.063,.021)
        for x in (-1.88,1.88):
            m.caja(x-.048,x+.048,0.,2.337,-.046,.046,sin='-y')
        m.mat='ab-rotulo'
        m.caja(-1.985,1.985,2.153,2.695,-.071,.071)
        m.mat='ab-luz'
        for giro,s in [(0,1),(180,-1)]:
            F.texto(m,'Abando Indalecio Prieto',0.,2.347,s*.074,.143,ancho=3.69,giro=giro)
        repetir(m.objeto('Señal de estación bilateral',luz=.641),
            [(x,PISO,z,90) for x in (-30.62,-16.71,-2.84,11.44,24.61)
             for z in (14.84,124.91)])

def arco_principal():
    # Cordones dobles de alma roblonada, arriostramiento diagonal y cantoneras.
    m=Malla('ab-perfil')
    limite=math.asin((RX-.387)/RADIO)
    na=36
    ts=np.linspace(-limite,limite,na+1)

    def xy(a,r,z=0.):
        return CX+(RADIO+r)*math.sin(a),CY+(RADIO+r)*math.cos(a),z

    for r in (.051,1.281):
        camino=[xy(a,r) for a in ts]
        m.mat='ab-acero'
        for desl in (-.141,.141):
            m.extruir(rect(desl,0.,.037,.459),camino,arriba=(0,0,1))
        m.extruir(rect(0.,0.,.262,.027),camino,arriba=(0,0,1))
        # Pletina inferior en doble chapa con las dos hileras de roblones vistas.
        if r<1.:
            m.extruir(rect(.168,0.,.022,.371),camino,arriba=(0,0,1))
            m.mat='ab-plomo'
            for i,(a,b) in enumerate(zip(ts,ts[1:])):
                for t in np.linspace(a,b,10,endpoint=False):
                    x,y,_=xy(t,r-.184)
                    for z in (-.145,.145):
                        pts=[(x+.026*math.cos(u)*math.cos(t),y-.026*math.cos(u)*math.sin(t),
                              z+.026*math.sin(u)) for u in np.linspace(0,math.tau,6,endpoint=False)]
                        m.cara(pts)
    m.mat='ab-perfil'
    for i,t in enumerate(ts):
        a,b=xy(t,.133),xy(t,1.24)
        barra(m,a,b,'H127x108x9x12',arriba=(0,0,1))
        if i:
            barra(m,xy(ts[i-1],1.28 if i%2 else .05),
                   xy(t,.05 if i%2 else 1.28),'H164x124x9x13',arriba=(0,0,1))
        for r in (.05,1.28):
            for s in (-1,1):
                u=xy(t,r,s*.083)
                q=.364 if r<.6 else -.364
                a,b=xy(t-.0094,r,s*.083),xy(t+.0094,r,s*.083)
                c,d=xy(t+.0045,r+q,s*.083),xy(t-.0045,r+q,s*.083)
                m.mat='ab-acero'
                m.cara([a,b,c,d][::s if q>0 else -s])
                m.mat='ab-plomo'
                for k,off in [(-.0043,.465),(0.,.465),(.0043,.465),(0.,.849)]:
                    O.disco(m,*xy(t+k,r+off*q,s*.087),.019,n=5,cara=s)
                m.mat='ab-perfil'
    for s,x,t in [(-1,AND[0],ts[0]),(1,AND[1],ts[-1])]:
        p=xy(t,.05)
        # Apoyo en ménsula triangular, con tirante a media altura.
        m.mat='ab-acero'
        u=x-1.727*s
        q=(u,cota(u,.07),0.)
        barra(m,(x,13.421,0.),q,'H261x174x12x18',arriba=(0,0,1))
        z0=14.885
        z1=cota(x,.02)
        n=5
        for i in range(n):
            a=(x,z0+(z1-z0)*i/n,0.)
            u1=x-s*1.727*(a[1]-13.421)/(q[1]-13.421)
            b=(u1,a[1]+(z1-z0)/n*.87,0.)
            barra(m,a,b,'caja108x86',arriba=(0,0,1))
        barra(m,p,q,'caja218x148',arriba=(0,0,1))
    return m.objeto('Arco metálico roblonado de la marquesina',luz=.336)


def soporte():
    m=Malla('ab-dintel')
    m.caja(-.383,.383,0.,2.05,-.417,.417,.027,sin='-y')
    m.mat='ab-plata'
    for x in (-.247,.247):
        for z in (-.271,.271):
            m.caja(x-.047,x+.047,2.,10.778,z-.055,z+.055,sin='+y -y')
    m.mat='ab-acero'
    for i in range(10):
        y=2.+.862*i
        for s in (-1,1):
            barra(m,(-.237*s,y,.293*s),(.237*s,y+.871,.293*s),'caja53x62')
            barra(m,(.237*s,y,-.293*s),(.237*s,y+.871,.293*s),'caja62x53')
            m.caja(-.287,.287,y-.056,y+.056,.27*s-.035,.27*s+.035)
    m.caja(-.326,.326,10.392,10.984,-.409,.409)
    return m.objeto('Fuste de acero laminado con celosía',luz=.837)


def plementeria():
    """Un tramo se repite entre cerchas. La primera crujía junto a la vidriera
    es opaca, tal como se distingue en la ortofoto del IGN."""
    m=Malla('ab-acero')
    n=42
    ax=np.linspace(X0-.08,X1+.08,n+1)
    for i,x in enumerate(ax):
        y=cota(x,1.57)
        if i<n:
            u=ax[i+1]
            b=cota(u,1.57)
            if not (16<=i<26):
                chapa_inclinada(m,(x,y),(u,b),0.,DINT,.119,'ab-boveda')
                m.mat='ab-chapa'
                for j in range(1,5):
                    a=(u-x)*j/5+x
                    c=(b-y)*j/5+y-.122
                    m.caja(a-.025,a+.025,c-.041,c,.0,DINT,sin='-z +z +y')
        m.mat='ab-perfil'
        v=cota(x,1.41)
        m.caja(x-.069,x+.069,v-.024,v+.024,.0,DINT,sin='-z +z')
        m.caja(x-.014,x+.014,v,y-.033,.0,DINT,sin='-z +z -y +y')
        if i in (0,7,14,16,26,28,35,42):
            lado=1 if i<21 else -1
            q=x+lado*3.
            a,b=(x,cota(x,.935),.186),(q,cota(q,1.294),DINT-.172)
            barra(m,a,b,'tubo39:6')
            barra(m,(*a[:2],b[2]),(*b[:2],a[2]),'tubo39:6')
    repetir(m.objeto('Planchas engatilladas y correas',luz=.927),[(0.,0.,z) for z in PORTICOS[:-1]])
    m=Malla('ab-lucernario')
    for i,(a,b) in enumerate(zip(ax[16:26],ax[17:27])):
        chapa_inclinada(m,(a,cota(a,1.57)),(b,cota(b,1.57)),0.,DINT,0.,'ab-lucernario')
    # Vidrio armado de pavés. Las nervaduras se agrupan en módulos de 4.
    m.mat='ab-acero'
    for i in range(16,26):
        a,b=ax[i],ax[i+1]
        for j in (1,2,3):
            x=a+(b-a)*j/4
            y=cota(x,1.57)
            m.caja(x-.011,x+.011,y-.052,y-.002,.0,DINT,sin='-z +z')
    for i in range(74):
        z=i*DINT/74
        principal=i%4==0
        e=.034 if principal else .011
        h=.093 if principal else .044
        for j in range(16,26):
            a,b=ax[j],ax[j+1]
            barra(m,(a,cota(a,1.54)-h*.5,z),(b,cota(b,1.54)-h*.5,z),
                  'caja%dx%d'%(round(2000*e),round(h*1000)))
    repetir(m.objeto('Banda de vidrio armado de la clave',luz=.307),[(0.,0.,z) for z in PORTICOS[1:-1]])
    m=Malla('ab-boveda')
    for a,b in zip(ax[16:26],ax[17:27]):
        chapa_inclinada(m,(a,cota(a,1.57)),(b,cota(b,1.57)),ZC,ZC+DINT,.119,'ab-boveda')
    m.objeto('Cierre de la primera crujía',luz=.891)


def vano_largo():
    # La rehabilitación de Ría 2000 divide el alzado en vanos de tres hojas.
    # Cada montante lleva una basa y una imposta bajo la cornisa corrida.
    m=Malla('ab-piedra')
    d=DINT
    m.caja(-.554,.554,0.,9.861,-.715,.255)
    m.caja(-.618,.618,8.981,9.451,-.762,.297)
    m.caja(-.711,.711,9.405,9.936,-.847,.357)
    m.caja(-.571,.571,9.884,21.418,-.672,.315)
    m.caja(0.,d,9.071,10.226,-.584,.177,sin='-x +x')
    m.caja(0.,d,20.05,21.567,-.647,.198,sin='-x +x')
    m.mat='ab-moldura'
    for y,h,f in [(8.67,.274,.306),(8.941,.123,.439),(10.166,.202,.279),
                  (20.012,.081,.311),(20.713,.144,.281),(21.426,.217,.347),(21.634,.106,.409)]:
        m.caja(0.,d,y,y+h,-.598,f,sin='-x +x')
    for i in range(1,24):
        x=i*d/24
        m.caja(x-.211,x+.211,19.669,20.073,-.365,.174,sin='+y')
    for i in (1,2):
        x=i*d/3
        m.caja(x-.151,x+.151,10.297,20.079,-.425,.109)
    paño(m,.499,d-.496,10.265,20.073,-.304,'ab-vidrio','ab-ferro',15,4,.065,.187)
    m.mat='ab-plomo'
    for i in range(1,15):
        x=.502+(d-.996)*i/15
        m.caja(x-.017,x+.017,.0,8.737,-.163,-.113)
    return m.objeto('Paño acristalado de Hurtado de Amézaga',luz=.943)


def marquesina_lateral():
    # Marquesina baja de los andenes de larga distancia, paralela a la nave abovedada.
    z0=-157.26
    d=(ZF-z0)/13.
    xs=(12.417,15.147,19.181,23.213,27.031,34.822,40.186)
    ys=(17.619,17.558,17.663,17.531,17.673,17.244,17.479)
    m=Malla('ab-plata')
    # Lucernario longitudinal hacia el andén central y lamas de acabado
    # madera en el intradós del voladizo. La banda traslúcida va sobre cerchas.
    chapa_inclinada(m,(12.417,17.619),(18.227,18.145),0.,d,.0,'ab-lucernario')
    m.mat='ab-plata'
    for z in np.linspace(0.,d,5)[:-1]:
        a=12.417
        b=18.227
        barra(m,(a,17.619,z),(b,18.132,z),'caja131x116')
        barra(m,(a,16.809,z),(b,17.306,z),'caja113x117')
        for k in range(5):
            x=a+k*(b-a)/5
            u=a+(k+1)*(b-a)/5
            barra(m,(x,16.83+.1*k+.754*(k%2),z),(u,16.93+.1*k+.754*(1-k%2),z),'caja72x77')
    for a in (12.417,18.226):
        m.caja(a-.08,a+.08,15.532,17.732,.0,d,sin='-z +z')
    m.mat='ab-dintel'
    m.caja(18.214,40.193,16.401,17.501,0.,d,sin='-z +z')
    m.caja(12.347,15.31,15.181,17.162,-.193,.193,.018)
    m.mat='ab-tabla'
    for x in np.arange(18.268,40.08,.219):
        m.caja(x-.1,x+.1,16.317,16.412,0.,d,sin='-z +z +y')
    m.mat='ab-plata'
    m.caja(12.33,12.518,13.987,16.375,0.,d,sin='-z +z')
    m.mat='ab-perfil'
    for j in range(14):
        z=d*j/14.
        m.caja(12.306,12.547,13.957,16.397,z-.008,z+.008)
    for x in (14.33,26.159,38.97):
        m.mat='ab-dintel'
        m.caja(x-.283,x+.283,9.,16.561,-.30,.3,.03,sin='-y +y')
        for s in (-1,1):
            barra(m,(x,13.028,0.),(x+1.606*s,16.398,0.),'caja318x279')
    m.mat='lampara'
    for x in (22.523,25.073):
        m.caja(x-.069,x+.069,16.286,16.338,0.,d,sin='-z +z +y')
    m.mat='ab-moldura'
    m.caja(27.712,40.14,8.213,9.011,0.,d,sin='-z +z')
    repetir(m.objeto('Paraguas de larga distancia',luz=1.14),
           [(0.,0.,z0+d*i) for i in range(13)])
    m=Malla('ab-moldura')
    m.caja(12.403,40.187,16.857,17.72,ZF-.241,ZF+.017)
    m.caja(12.402,40.187,16.857,17.72,z0-.114,z0+.129)
    m.caja(39.47,40.157,7.925,17.379,z0,ZF)
    for s in (1,-1):
        m.caja(28.55,39.82,.017,8.406,(-119.62 if s<0 else ZF)-.257,
               (-119.62 if s<0 else ZF)+.265)
    m.caja(38.487,39.215,-.04,8.31,-119.664,ZF)
    m.mat='ab-dintel'
    m.caja(X1-.047,X1+.125,14.54,17.532,-157.334,ZF)
    for x in (15.027,24.21):
        for z in np.linspace(z0+4.,ZF-4.,7):
            luz_panel(x,16.261,z,.316,2.38,lm=8650)
    m.objeto('Testeros de la marquesina baja',luz=1.14)


def naves():
    with capa(nivel='P2',parte='cover'):
        repetir(arco_principal(),[(0.,0.,z) for z in PORTICOS])
        plementeria()
        repetir(vano_largo(),[(X0-.157,0.,z,-90) for z in PORTICOS[1:-1]])
        m=Malla('ab-piedra')
        m.caja(X0-.402,X0+.547,.0,21.739,ZF-.451,ZF+.169)
        m.mat='ab-plata'
        m.caja(X1-.261,X1+.27,PISO,20.984,ZF-.428,ZF+.114)
        m.caja(X1-.241,X1+.163,17.356,20.948,ZC,ZF)
        m.objeto('Remates del último pórtico',luz=.784)
        marquesina_lateral()
        for z in PORTICOS[1:-1]:
            for x in (CX-11.82,CX+11.82):
                barra_luz(x,z)
    with capa(nivel='P2',parte='base'):
        repetir(soporte(),[(x,PISO,z) for z in PORTICOS for x in AND])


def barra_luz(x,z):
    y=cota(x,-.633)
    m=Malla('ab-tubo')
    m.caja(x-1.738,x+1.738,y,y+.107,z-.168,z+.168,.009)
    for a in (x-1.12,x+1.12):
        m.caja(a-.018,a+.018,y+.057,cota(a,.07),z-.018,z+.018,sin='+y -y')
    m.objeto('Soportes de las luminarias longitudinales',luz=0)
    luz_panel(x,y-.009,z,3.396,.265,17550,color=(.897,.949,1.))

# ------------------------------------------------------------ Plaza y patio
XA=(-23.18,-15.155,-7.13,.895)
ZA=-199.541
ZB=-181.257
LINTERNA=(-22.152,-197.665,-2.631,-181.342)
CHAF=4.031
XE=13.489


def planta():
    a=Polygon([(X0,ZP+CHAF),(X0+CHAF,ZP),(XE,ZP),(XE,-158.41),
               (36.28,-158.41),(36.28,-120.048),(14.,-120.048),(14.,-128.071),(X0,-128.071)])
    return a


def hueco_patio():
    return unary_union([box(-22.957,-199.376,2.117,-191.807),
                        box(-18.098,-191.807,-3.631,-189.691),
                        box(-15.148,-189.691,-5.854,-183.703)])


def borde_patio(nivel):
    y=E.y(nivel)+.006
    # Barandilla de acero esmaltado y latón, con el pasamanos de la galería.
    m=Malla('ab-verde')
    for pts,_ in F.partes(hueco_patio().buffer(.048,join_style=2)):
        for (x,z),(q,u) in zip(pts,pts[1:]+pts[:1]):
            l=math.hypot(q-x,u-z)
            if l<.213 or max(z,u)<-199.21:
                continue
            for h,p,mat in [(.053,'caja117x86','ab-verde'),(.283,'caja41x32','ab-verde'),
                            (.813,'caja36x32','ab-verde'),(1.047,'tubo69:10','ab-laton')]:
                m.mat=mat
                barra(m,(x,y+h,z),(q,y+h,u),p)
            m.mat='ab-verde'
            for i,t in enumerate(np.linspace(0.,1.,int(l/.183)+1)):
                a=x*(1.-t)+q*t
                b=z*(1.-t)+u*t
                e=.027 if i%7==0 else .009
                m.caja(a-e,a+e,y+.083,y+1.037,b-e,b+e,sin='-y +y')
    m.objeto('Balaustres y pasamanos de la galería de Vialia',luz=.456)


def pavimentos():
    # Las tres galerías de acceso se trazan sobre sus polígonos públicos.
    pasillos=unary_union([Polygon(r['points']) for r in E.plano.get('rooms',[])
                          if r['level']=='P0' and r['kind']=='corridor'])
    with capa(nivel='P0',parte='base'):
        pol=planta().union(pasillos)
        F.losa(pol,0.,1.083,mat='ab-piedra',sup='ab-fondo',inf=None,
               nombre='Galería inferior y acceso desde la plaza Circular',luz=3.18)
        orlas=[]
        for a,b,w,d in [(-18.74,-194.262,7.352,8.243),(-11.073,-194.262,7.36,8.243),
                        (-3.384,-194.262,7.323,8.243)]:
            q=box(a-w*.5,b-d*.5,a+w*.5,b+d*.5)
            orlas.append(q.difference(q.buffer(-.133,join_style=2)))
            orlas.append(q.buffer(-.373,join_style=2).difference(q.buffer(-.625,join_style=2)))
        q=unary_union(orlas)
        F.pavimento(q,.003,'ab-marmol','Cenefas de la plaza de acceso',luz=2.21)
        F.pavimento(pasillos.difference(q),.002,'ab-recinto','Itinerarios de la planta baja',luz=2.46)
        q=pasillos.difference(pasillos.buffer(-.145,join_style=2)).difference(q)
        F.pavimento(q,.006,'ab-taracea','Borde de las galerías',luz=2.217)
        plazas=unary_union([box(-47.42,-237.56,27.353,ZP+CHAF+.432),
                            box(X0-3.277,ZP+CHAF-.3,X0,20.),box(35.98,-157.482,46.6,-120.063)])
        F.losa(plazas.difference(pol),-.027,1.083,mat='ab-zocalo',sup='ab-plaza',inf=None,
               nombre='Plaza, aceras de Hurtado de Amézaga y acceso al este',luz=1.647)
        asfalto=box(-50.741,ZP+CHAF+.444,X0-3.277,19.843)
        F.losa(asfalto,-.177,.942,mat='ab-zocalo',sup='asfalto',inf=None,
               nombre='Calzada junto a la parada de taxi',luz=.544)
        for z in np.arange(-202.,18.,4.636):
            caja(X0-3.686,-.175,z,.129,.003,2.1,material='pintura-vial',
                 sin='-y',bisel=0.,luz=0,nombre='Línea discontinua del carril de acceso')
    with capa(nivel='P1',parte='base'):
        p=planta().difference(hueco_planta('P1').union(hueco_patio()))
        F.losa(p,4.5,.465,mat='ab-piedra',sup='ab-recinto',inf='techo-placa',
               nombre='Entreplanta comercial y galería superior',luz=3.139)
        q=hueco_patio().buffer(.447,join_style=2).intersection(p)
        F.pavimento(q,4.504,'ab-taracea','Cinta de borde en la galería',luz=2.73)
        borde_patio('P1')
        balcones('P1')
        # La galería oriental se cierra frente a la playa de vías.
        p=box(28.46,-158.4,36.259,-120.061)
        F.losa(p,8.301,.472,mat='ab-piedra',sup='ab-azotea',inf='techo-placa',
               nombre='Forjado de la galería del ala este',luz=1.963)
    with capa(nivel='P2',parte='base'):
        p=planta().intersection(box(X0,ZP,XE,-189.691))
        p=p.difference(hueco_patio())
        F.losa(p,PISO,.664,mat='ab-piedra',sup='ab-fondo',inf='techo-placa',
               nombre='Galería de la plaza en la planta de andenes',luz=2.783)
        borde_patio('P2')


def portapendones():
    """Banderolas textiles con ligera caída en el borde y rótulo vertical."""
    m=Malla('ab-laton')
    m.caja(-.856,.856,0.,.068,-.041,.041)
    for x in (-.77,.77):
        m.caja(x-.03,x+.03,-.08,.22,-.257,.043)
    m.mat='ab-luz'
    m.rejilla(lambda u,v: ((u-.5)*1.32,-12.63+v*12.63,
              .048*math.sin(5.5*u+.5*v)-.109*v+.127),9,7)
    m.mat='ab-esmeralda'
    m.cara([(-.613,-6.43,.186),(.613,-5.032,.186),(.613,-1.342,.186),(-.613,-1.342,.186)])
    m.mat='ab-sol'
    m.cara([(-.613,-1.065,.194),(.613,-1.065,.194),(-.613,-1.989,.194)])
    m.mat='ab-luz'
    for s in (-1,1):
        m.cara([(.593*s,-3.503,.201),(-.593*s,-2.321,.201),(-.593*s,-2.678,.201),
               (.593*s,-3.86,.201)][::s])
    m.mat='ab-verde'
    i=len(m.V)
    F.texto(m,'vialia',0.,0.,.196,.744,ancho=3.181,tracking=1.03)
    m.V[i:]=[(.37-y,-8.624+x,z) for x,y,z in m.V[i:]]
    for x,y,c in [(-.203,-10.704,'ab-esmeralda'),(.184,-10.704,'ab-sol'),
                  (-.203,-11.117,'ab-azul'),(.184,-11.117,'ab-esmeralda')]:
        m.mat=c
        m.cara([(x,y+.175,.197),(x-.174,y,.197),(x,y-.175,.197),(x+.174,y,.197)])
    m.mat='ab-verde'
    F.texto(m,'ABANDO',0.,-12.345,.202,.122,tracking=1.1)
    return m.objeto('Banderolas de la entreplanta',luz=.926)


def pilastra():
    m=Malla('ab-marmol')
    m.caja(-.622,.622,0.,15.784,-.583,.582,.029,sin='-y +y')
    m.mat='ab-zocalo'
    m.caja(-.649,.649,0.,.192,-.613,.616,.011,sin='-y')
    for lado in (-1,1):
        x=.54*lado
        m.mat='ab-moldura'
        m.caja(x-.049,x+.049,.294,14.803,.569,.641)
        m.mat='ab-laton'
        m.caja(x-.017,x+.017,.322,14.756,.643,.663)
    m.mat='ab-moldura'
    for y,h,f in [(14.618,.121,.68),(14.738,.092,.742),(14.829,.203,.797),
                  (15.027,.639,.723),(15.657,.153,.796),(15.806,.214,.846)]:
        m.caja(-f,f,y,y+h,-f,f,.014)
    O.flor(m,0.,15.329,.735,.265,petalos=8,borde='ab-piedra',corola='ab-moldura',centro='ab-laton')
    return m.objeto('Pilastra de mármol con roseta',luz=1.746)


def bajorrelieve():
    # Sobre las tres entradas, un paño verde con volutas, medallones y
    # una pequeña vista distinta de la ría en las cartelas.
    m=Malla('ab-verde')
    m.caja(-3.54,3.54,3.783,12.493,-.327,.037,sin='-x +x')
    for y in (4.166,9.951):
        for i in (-1,0,1):
            x=i*2.381
            m.mat='ab-esmeralda'
            m.caja(x-1.071,x+1.071,y,y+.938,.037,.103,.015,sin='-z')
            m.mat='ab-verde'
            m.caja(x-.987,x+.987,y+.052,y+.883,.102,.136,.009,sin='-z')
        m.mat='ab-laton'
        O.anillo(m,0.,y+.473,.183,.401,.064,.043,n=23)
        m.mat='ab-verde'
        O.disco(m,0.,y+.473,.192,.343,n=24)
        O.flor(m,0.,y+.473,.195,.221,petalos=9,borde='ab-ferro',corola='ab-esmeralda',centro='ab-verde')
    m.mat='ab-tubo'
    m.caja(-3.517,3.517,5.515,9.624,.038,.091)
    m.mat='ab-laton'
    for y in (5.459,9.683):
        m.caja(-3.478,3.478,y-.036,y+.036,.055,.149)
    for x in (-3.472,3.472):
        m.caja(x-.03,x+.03,5.433,9.718,.055,.149)
    m.mat='ab-laton'
    relieve(m,Polygon([(-1.706,6.261),(-1.371,6.133),(-1.034,6.378),(-.314,6.151),
            (0.,5.816),(.392,6.132),(.811,6.341),(1.463,6.195),(1.704,6.522),
            (1.477,7.493),(1.792,7.885),(.967,7.998),(.587,7.892),
            (0.,8.179),(-.557,7.92),(-1.452,8.081),(-1.681,7.637)]),.137)
    for s in (-1,1):
        for x,y,r,ang in [(1.483,8.821,.561,90),(2.899,7.792,.427,-40),
                          (2.513,6.663,.519,70),(.566,8.632,.317,145)]:
            O.voluta(m,x*s,y,.159,r,angulo=ang,vueltas=1.187,calibre=.055,sentido=s,n=27)
        for i in range(7):
            a=math.pi*(i-3)/9
            O.hoja(m,2.114*s,7.794,.16,s*.693*math.cos(a),.842*math.sin(a),.101,lado=s)
        O.flor(m,s*2.023,8.011,.138,.236,petalos=8,borde='ab-laton',corola='ab-moldura',centro='ab-piedra')
    m.mat='ab-verde'
    for x,h in [(-1.208,.319),(-.963,.636),(-.637,.462),(-.251,.361),(.041,.651),(.364,.513),
                (.728,.676),(.974,.438)]:
        m.caja(x-.107,x+.113,6.752,6.752+h,.136,.158,sin='-z')
    m.caja(-1.386,1.351,6.693,6.754,.132,.178)
    for x in (-.842,.773):
        m.caja(x-.054,x+.054,6.534,7.722,.174,.198,sin='-z')
    m.caja(-.986,.889,7.597,7.641,.177,.204)
    m.mat='ab-laton'
    m.caja(-3.48,3.48,11.169,11.237,.051,.172)
    return m.objeto('Panel de latón y volutas de la galería',luz=1.526)


def fila_ventanas(ancho=2.641):
    m=Malla('ab-grisalla')
    a=ancho*.5
    paño(m,-a,a,.048,2.437,0.,'ab-grisalla','ab-ferro',1,0,.127,.188)
    m.mat='ab-tubo'
    for x in np.linspace(-a+.077,a-.077,15):
        m.caja(x-.014,x+.014,.019,2.496,.07,.111,sin='+y -y')
    for y in np.linspace(.139,2.318,11):
        m.caja(-a,a,y-.012,y+.012,.108,.122,sin='+x -x')
    m.mat='ab-moldura'
    m.caja(-a-.063,a+.063,-.134,.034,-.151,.179)
    return m.objeto('Ventana alta de celosía',luz=.643)


def patio_alto():
    with capa(nivel='P2',parte='cover'):
        repetir(bajorrelieve(),[((x+u)*.5,0.,ZA) for x,u in zip(XA,XA[1:])])
        repetir(portapendones(),[(x,14.654,ZA+.849) for x in XA]+
                [(2.194,14.654,z,-90) for z in (-196.671,-190.464,-184.25)])
        # Superposición de imposta, friso cenital y alféizar.
        caras=[(XA[0]-.29,ZA,-.138,ZA),
               (2.958,ZA,2.958,ZB),
               (XA[0],ZB,XA[0],ZA),
               (2.958,ZB,XA[0],ZB)]
        pasos=[]
        m=Malla('ab-marmol')
        for x1,z1,x2,z2 in caras:
            x,z,g,w=orientacion((x1,z1),(x2,z2))
            with marco(x,z,g):
                a=w*.5
                q=Malla('ab-marmol')
                q.caja(-a,a,15.863,16.337,-.391,.261,sin='-x +x')
                q.caja(-a,a,16.306,19.681,-.363,-.141,sin='-x +x')
                q.caja(-a,a,19.678,20.498,-.381,.289,sin='-x +x')
                q.mat='ab-moldura'
                for h,d,e in [(15.761,.143,.493),(15.927,.141,.608),(16.139,.311,.441),
                              (16.432,.139,.574),(19.548,.183,.506),(20.201,.261,.447)]:
                    q.caja(-a,a,h,h+d,-.278,e,sin='+x -x')
                for t in np.arange(-a+.38,a,.678):
                    q.caja(t-.128,t+.128,19.834,20.204,.185,.411,sin='+y')
                q.objeto('Friso y cornisa del patio cubierto',luz=1.397)
                n=max(1,round(w/3.459))
                repetir(fila_ventanas(),[(t,16.889,.014) for t in np.linspace(-a+w/n*.5,a-w/n*.5,n)])
                for t in np.linspace(-a,a,n+1):
                    q=Malla('ab-marmol')
                    q.caja(t-.261,t+.261,16.435,19.646,-.146,.427)
                    q.objeto('Parteluz de la linterna',luz=1.185)
        for x,u in zip(XA,XA[1:]):
            paño(m,x+.618,u-.618,11.821,15.797,ZA+.136,'ab-grisalla','ab-ferro',5,1)
        m.objeto('Galería de oficinas sobre el atrio',luz=1.25)
        # Laterales del gran vacío. El primer piso permanece abierto al patio.
        for x in (2.96,-23.18):
            q=Malla('ab-verde')
            for z in (ZA+.463,ZB-.278):
                q.caja(x-.123,x+.123,8.879,16.118,z-.289,z+.289)
            q.caja(x-.204,x+.204,8.694,9.085,ZA,ZB)
            q.caja(x-.204,x+.204,13.269,15.914,ZA,ZB)
            q.mat='ab-laton'
            q.caja(x-.239,x+.239,9.072,9.117,ZA,ZB)
            q.caja(x-.239,x+.239,13.287,13.376,ZA,ZB)
            q.objeto('Frente de galería superior',luz=1.164)
    with capa(nivel='P0',parte='base'):
        # Las pilas de las galerías flanquean los pasos cartografiados.
        repetir(pilastra(),[(x,0.,ZA) for x in XA]+
               [(2.962,0.,z,-90) for z in (-196.671,-190.464,-184.25)]+
               [(-23.517,0.,z,90) for z in (-195.637,-188.396,-181.272)])


def tragaluz_patio():
    a,b,u,v=LINTERNA
    y=20.299
    with capa(nivel='P2',parte='cover'):
        m=Malla('ab-dintel')
        base=box(XA[0]-.167,ZA-.054,3.137,ZB+.117)
        F.losa(base.difference(box(a,b,u,v)),y+.621,.588,mat='ab-moldura',sup='ab-azotea',
                inf='ab-moldura',nombre='Brocal del lucernario',luz=1.304)
        for x in np.linspace(a,u,8):
            m.caja(x-.106,x+.106,y-.177,y+.583,b,v)
        for z in np.linspace(b,v,6):
            m.caja(a,u,y-.124,y+.594,z-.109,z+.109)
        for x in np.linspace(a,u,72):
            m.caja(x-.023,x+.023,y+.188,y+.326,b,v,sin='-z +z')
        for z in np.linspace(b,v,56):
            m.caja(a,u,y+.189,y+.339,z-.027,z+.027,sin='-x +x')
        m.mat='ab-lucernario'
        m.tapa(rect((a+u)*.5,(b+v)*.5,u-a,v-b),y+.357)
        m.objeto('Vidrio prismático del patio de Vialia',luz=.633)
        globo=Malla('ab-laton')
        globo.caja(-.016,.016,.184,1.415,-.016,.016,sin='-y +y')
        globo.torno([(.046,.124),(.207,.182),(.228,.251),(.129,.316),(.038,.333)],n=16)
        globo.mat='opalo'
        O.bola(globo,0.,0.,0.,.327,n=14)
        globo.mat='ab-verde'
        globo.torno([(.054,-.346),(.121,-.334),(.152,-.307)],n=12)
        sitios=[(x,18.825,z) for x in np.linspace(a+1.625,u-1.625,4)
                for z in np.linspace(b+1.612,v-1.612,3)]
        repetir(globo.objeto('Globos opalinos del vacío central',luz=0),sitios)
        for x,y,z in sitios:
            luz_panel(x,y-.344,z,.516,.516,lm=8624,color=(1.,.907,.733),visible=False)


def locales_inferiores():
    # Orientaciones y fondos de los tres locales con límites cartografiados.
    cafe,loteria,dulces=(Polygon(r['points']) for r in E.plano['rooms'] if r['kind']!='corridor')
    for huella in (cafe,loteria,dulces):
        with capa(nivel='P0',parte='services'):
            F.pavimento(huella,.009,'ab-recinto','Umbral del local de la plaza',luz=1.474)
    J.locales('P0',[
        ('Kafetegia','cafe',-27.852,-187.389,9.12,10.96,180),
        ('Loterías','retail',3.055,-194.258,4.19,6.32,-90),
        ('Gozokiak','retail',3.211,-198.769,4.63,6.31,-90),
        ('Liburuak','retail',2.564,-154.804,9.275,8.736,-90),
        ('Prentsa','retail',2.564,-144.864,9.886,8.736,-90),
        ('Opariak','retail',2.564,-134.469,10.71,8.736,-90),
        ('Ogibidea','cafe',25.37,-127.413,11.19,6.61,180),
        ('Metro Bilbao','acceso',-31.583,-142.263,9.535,2.41,90),
        ('Kioskoa','retail',-25.914,-155.366,9.16,7.93,90)
    ],h=3.784,pared='ab-piedra',acabado='ab-tabla')
    J.locales('P1',[
        ('Pintxoak','cafe',17.511,-138.671,17.177,12.545,-90),
        ('Kafetegia','cafe',18.864,-150.982,6.743,11.37,-90),
        ('Liburuak','retail',.537,-150.973,8.23,9.151,-90),
        ('Prentsa','retail',.537,-140.475,11.16,9.151,-90),
        ('Komunak   ·   Aseos','wc',-23.56,-141.,6.933,6.813,90),
        ('Kafea','cafe',-24.234,-175.481,12.39,8.987,90),
        ('Geltokia','retail',-24.234,-191.616,10.251,8.987,90)
    ],h=3.033,pared='ab-piedra',acabado='ab-tabla')
    with capa(nivel='P1',parte='services'):
        J.sillas([(x,4.51,z,90) for x in (12.196,14.914)
                  for z in np.arange(-146.34,-129.,2.15)],tono='ab-tabla')


def galeria_metro():
    with capa(nivel='P0',parte='base'):
        for x in (-21.221,-11.642,-1.674,13.627,31.258):
            for z in (-159.618,-148.18,-136.739):
                if z<-158.4 and x>12.719:
                    continue
                m=Malla('ab-piedra')
                m.caja(x-.323,x+.323,-.005,7.593,z-.325,z+.325,.016,sin='-y +y')
                m.mat='ab-zocalo'
                for y in (0.,4.5):
                    m.caja(x-.351,x+.351,y,y+.113,z-.351,z+.351)
                m.objeto('Pilar de la galería comercial',luz=1.047)
        for x in (XE,36.273):
            z0,z1=(-205.912,-158.414) if x==XE else (-158.402,-120.011)
            with marco(x,(z0+z1)*.5,90):
                a=(z1-z0)*.5
                m=Malla('ab-piedra')
                m.caja(-a,a,.0,8.312,-.296,.035,sin='-y')
                if x>20.:
                    # Hueco del acceso lateral.
                    m=Malla('ab-piedra')
                    m.caja(-a,a,3.714,8.319,-.296,.035,sin='-y')
                    for u,v in [(-a,-8.392),(-1.061,a)]:
                        m.caja(u,v,0.,3.716,-.296,.035,sin='-y')
                m.objeto('Ala oriental',luz=1.125)
        m=Malla('ab-piedra')
        m.caja(XE,36.259,0.,8.314,-158.443,-158.154)
        m.caja(-34.571,13.96,.0,7.779,-128.271,-127.978)
        m.objeto('Retornos de la galería',luz=1.076)
        for z in (-136.116,-132.682):
            J.puerta('P0',36.156,0.,z,ancho=3.316,alto=2.877,giro=90,mat='ab-perfil')
        J.placa('Irteera   ·   Salida',35.949,3.011,-134.413,5.114,.511,giro=-90,fondo='ab-rotulo')
        J.placa('Metro Bilbao',-29.349,2.951,-142.364,4.319,.572,giro=90,
                fondo='ab-rotulo',doble=True,techo=4.021)
    for nivel,alto in [('P0',3.911),('P1',7.408)]:
        with capa(nivel=nivel,parte='services'):
            for z in (-162.351,-152.423,-142.387,-132.443):
                for x in (-23.749,-15.352,-6.679,13.365,32.685):
                    if z<-158. and x>11.632:
                        continue
                    luz_panel(x,alto,z,3.373,.263,6559,color=(1.,.913,.783))
            for z in (-207.647,-174.206):
                for x in (-29.671,-14.629,-6.883,5.807):
                    luz_panel(x,alto if nivel=='P0' else 8.144,z,2.477,.271,6532,
                              color=(1.,.893,.709))
            J.placa('Nasa   ·   Andenes',-12.319,alto-.824,-165.287,4.156,.538,
                    giro=180,techo=alto,doble=True,fondo='ab-rotulo')


def entrada():
    pavimentos()
    patio_alto()
    tragaluz_patio()
    locales_inferiores()
    galeria_metro()

def hueco_planta(nivel):
    # La cabina del ascensor atraviesa también el forjado de la entreplanta.
    rebajes=[F.rec(r,.043) for r in E.elementos
             if r['kind']=='escalator' and r.get('to')==nivel]
    rebajes.extend(box(x-1.465,z-1.465,x+1.465,z+1.465) for x,z in ASC)
    return unary_union(rebajes)


def balcones(nivel):
    y=E.y(nivel)
    for r in E.elementos:
        if r['kind']=='escalator' and r.get('to')==nivel:
            a,b,u,v=F.rec(r,.094).bounds
            barandilla_vidrio([(a,y,v-.061),(a,y,b),(u,y,b),(u,y,v-.061)],
                alto=1.073,modulo=1.31,nombre='Protección del ojo de escalera',luz=.36)


def suelo_vidriera():
    zona=box(X0,-189.691,XE,-164.)
    zona=zona.difference(hueco_planta('P2').union(hueco_patio()))
    F.losa(zona,PISO,.664,mat='ab-piedra',sup='ab-fondo',inf='techo-placa',
           nombre='Losa del vestíbulo de término',luz=3.817)
    # Dos cenefas negras y la taracea circular del antiguo vestíbulo.
    líneas=[]
    for z in (-177.62,-171.78,-165.83):
        líneas.extend([box(X0,z-.231,X1,z+.231),box(X0,z-.433,X1,z-.36)])
    for x in (CX-14.68,CX-7.34,CX+7.34,CX+14.68):
        líneas.extend([box(x-.231,-179.63,x+.231,-164.),box(x-.433,-179.63,x-.359,-164.)])
    cz=-174.607
    r=1.996
    centro=Point(CX,cz).buffer(r,40)
    orla=centro.difference(Point(CX,cz).buffer(r-.081,40))
    banda=centro.intersection(box(CX-r,cz-.311,CX+r,cz+.311))
    rombo=Polygon([(CX-r*.676,cz),(CX,cz-r*.973),(CX+r*.676,cz),(CX,cz+r*.973)])
    dibujo=unary_union([*líneas,orla,banda,rombo]).intersection(zona)
    F.pavimento(dibujo,PISO+.004,'ab-taracea','Taracea de mármol negro',luz=3.18)
    balcones('P2')


def fresco(ancho,alto):
    """Trampantojo de los dos paños laterales, interpretado en relieve somero."""
    w=ancho
    m=Malla('ab-piedra')
    b=alto
    m.caja(-w/2,w/2,0.,b,-.136,-.022,sin='-y -z')
    m.mat='ab-moldura'
    for z,w1 in ((-.021,w),(.002,w-.373)):
        m.caja(-w1/2,w1/2,.081,.896,z-.013,z+.017)
    for s in (-1,1):
        a=(w/2-.224)*s
        m.caja(a-.19,a+.19,.728,b,-.035,.029)
        m.caja(a-.257,a+.257,.653,1.08,-.021,.067)
        m.caja(a-.255,a+.255,b-.242,b-.016,-.024,.059)
    m.mat='ab-tubo'
    m.caja(-w/2+.427,w/2-.427,1.088,b-.201,-.024,.001)
    m.mat='ab-dintel'
    m.caja(-w/2+.47,w/2-.47,1.119,b-.337,.001,.005)
    for s in (-1,1):
        for j in range(5):
            h=(b-1.581)/5
            y=1.16+j*h
            x=s*(w/2-.884)
            m.mat='ab-zocalo'
            m.caja(x-.336,x+.336,y,y+h-.061,.006,.013)
            m.mat='ab-barro'
            m.caja(x-.235,x+.235,y+.087,y+h-.157,.014,.017)
            m.mat='ab-gris'
            m.caja(x-.18,x+.18,y+.134,y+h-.203,.018,.021)
    for i in range(3):
        x=(i-1)*((w-2.475)/3)
        p=(w-2.611)/6.
        for j in range(2):
            y=(1.433,1.387+(b-1.226)*.376)[j]
            h=(b-1.226)*(.333 if j==0 else .293)
            m.mat='ab-gris'
            m.caja(x-p,x+p,y,y+h,.007,.012)
            m.mat='ab-luz'
            m.caja(x-p+.063,x+p-.063,y+.077,y+h-.059,.013,.024)
            m.mat='ab-zocalo'
            m.caja(x-p+.143,x+p-.143,y+.133,y+h-.145,.024,.028)
            m.mat='ab-barro'
            m.caja(x-p+.197,x+p-.197,y+.208,y+h-.21,.029,.035)
            m.mat='ab-tabla'
            m.caja(x-p+.244,x+p-.244,y+.272,y+h-.258,.036,.038)
    m.mat='ab-gris'
    h=b-.516
    r=(w-1.972)*.5
    for i in range(13):
        t,u=math.pi*i/13,math.pi*(i+1)/13
        m.mat='ab-gris' if i%2 else 'ab-moldura'
        def p(a,b):
            return ((r-b)*math.cos(a),h-1.561+(1.587-b)*math.sin(a),.045)
        m.cara([p(t,0.),p(u,0.),p(u,.526),p(t,.526)])
    m.mat='ab-zocalo'
    O.disco(m,0.,h-1.685,.051,.618,.809,24)
    m.mat='ab-moldura'
    O.disco(m,0.,h-1.685,.054,.481,.703,24)
    m.mat='ab-gris'
    O.disco(m,0.,h-1.685,.06,.33,.514,20)
    m.mat='ab-laton'
    O.flor(m,0.,h-1.685,.071,.315,petalos=8,borde='ab-zocalo',corola='ab-laton',centro='ab-moldura')
    for s in (-1,1):
        O.voluta(m,s*.649,h-1.683,.08,.381,angulo=90,vueltas=1,calibre=.055,sentido=s,n=16)
        O.voluta(m,s*.388,h-1.134,.08,.214,angulo=45,vueltas=1,calibre=.052,sentido=-s,n=12)
    m.mat='ab-laton'
    m.caja(-.761,.761,.249,.698,.03,.044)
    m.mat='ab-gris'
    m.caja(-.642,.642,.304,.604,.045,.048)
    return m.objeto('Panel de casetones y grisalla sobre los accesos',luz=1.378)


def testera():
    m=Malla('ab-piedra')
    z=ZC
    a=VANO*.5
    # Antepecho y jambas con las juntas del aparejo.
    m.caja(X0,X1,PISO+3.031,VIDY+.008,z-.362,z+.349)
    m.mat='ab-moldura'
    for y,h,prof in [(12.077,.148,.404),(12.218,.183,.433),(12.398,.037,.452),
                     (12.917,.138,.453),(13.031,.066,.519)]:
        m.caja(X0,X1,y,y+h,z-.387,z+prof,sin='-x +x')
    for s in (-1,1):
        x=CX+s*(a+.296)
        m.mat='ab-marmol'
        m.caja(x-.301,x+.301,VIDY-.039,cota(x,-.097),z-.374,z+.398)
        m.mat='ab-moldura'
        m.caja(x-.386,x+.386,VIDY-.05,VIDY+.476,z-.397,z+.437)
        m.caja(x-.319,x+.319,VIDY+.459,VIDY+.583,z-.398,z+.473)
        xa,xb=sorted((CX+s*(a+.592),CX+s*(RX-.333)))
        m.mat='ab-piedra'
        contorno=[(xa,VIDY-.04),(xb,VIDY-.04)]
        contorno.extend((x,cota(x,-.303)) for x in np.linspace(xb,xa,15))
        relieve(m,Polygon(contorno),z-.266,z+.076)
        for t in (15.54,21.64):
            x=CX+s*t
            m.mat='ab-moldura'
            m.caja(x-.319,x+.319,VIDY-.027,cota(x,-.234),z-.308,z+.375)
            m.caja(x-.411,x+.411,VIDY-.03,VIDY+.582,z-.358,z+.441)
        for dist,w,h in ((11.816,6.43,9.491),(18.639,5.267,7.284)):
            with marco(CX+dist*s,z+.166,0,VIDY+.21):
                fresco(w,h)
    m.mat='ab-dintel'
    xx=np.linspace(CX-a-.53,CX+a+.53,26)
    camino=[(x,cota(x,-.322),z+.112) for x in np.linspace(X0+.341,X1-.341,54)]
    m.extruir(rect(0.,0.,.584,.427),camino,arriba=(0,0,1))
    # Sobre la vidriera, un montante por arista del abanico.
    m.mat='ab-tubo'
    for j,(u,v) in enumerate(zip(xx,xx[1:])):
        p=(u,VIDY+cima(u-CX),z+.217)
        q=(v,cota(v,-.533),z+.217)
        barra(m,p,q,'caja84x77',arriba=(0,0,1))
        if j%2==0:
            barra(m,p,(u,cota(u,-.532),z+.217),'caja98x87',arriba=(0,0,1))
        m.mat='ab-lucernario'
        m.cara([p,(v,VIDY+cima(v-CX),z+.217),q,(u,cota(u,-.533),z+.217)])
        m.mat='ab-tubo'
    m.objeto('Testera de piedra y abanico acristalado',luz=2.631)
    m=Malla('ab-zocalo')
    m.caja(CX-4.91,CX+4.91,12.304,13.027,z+.334,z+.474)
    m.mat='ab-rotulo'
    F.texto(m,'BILBAO  ABANDO',CX+.028,12.372,z+.493,.57,ancho=9.156,
            tracking=1.14,extrude=.028,resolucion=3)
    m.mat='ab-letras'
    F.texto(m,'BILBAO  ABANDO',CX,12.403,z+.558,.57,ancho=9.156,
            tracking=1.14,extrude=.073,resolucion=4)
    m.objeto('Rótulo histórico de la vidriera',luz=1.044)
    for x in (CX-6.,CX+6.):
        luz_foco(x,14.31,z+1.077,lm=1600,color=(1.,.839,.639),hacia=(0,-1.,-.28))
    # Tres baños de luz artísticos sobre el paño policromado.
    for x in (CX-4.844,CX,CX+4.844):
        luz_foco(x,22.94,z+3.623,lm=5350,color=(1.,.947,.818),hacia=(0.,-5.,-3.1),angulo=89)


def pasos_vidriera():
    m=Malla('ab-marmol')
    for x in (-33.792,-29.916,-24.497,-19.783,-15.166,-11.06,-6.887,2.178,6.842,11.793):
        m.mat='ab-marmol'
        m.caja(x-.297,x+.297,9.,12.142,ZC-.491,ZC+.473,.014,sin='-y +y')
        m.mat='ab-moldura'
        for y,h,w in [(9.017,.249,.397),(9.238,.131,.349),(11.825,.086,.374),(11.911,.195,.417)]:
            m.caja(x-w,x+w,y,y+h,ZC-.549,ZC+.528,.009,sin='-y')
        m.mat='ab-zocalo'
        m.caja(x-.391,x+.391,9.,9.041,ZC-.527,ZC+.514)
        m.mat='ab-zocalo'
        for y in (9.684,10.177,10.670,11.163,11.656):
            m.caja(x-.296,x+.296,y-.006,y+.006,ZC+.468,ZC+.481)
        m.mat='ab-laton'
        for lado in (-1,1):
            u=x+.217*lado
            m.caja(u-.018,u+.018,9.396,11.833,ZC+.482,ZC+.497)
            m.caja(u-.032,u+.032,9.427,9.474,ZC+.49,ZC+.542)
            m.caja(u-.032,u+.032,11.724,11.785,ZC+.49,ZC+.542)
    m.objeto('Pilares del paso a los andenes',luz=2.13)
    for x,w,label in [(-17.481,3.546,'Irteera   ·   Salida'),(-13.111,3.113,'Plaza Biribila'),
                      (-8.966,3.171,'Metro   ·   Irteera'),(4.427,3.54,'Informazioa')]:
        J.placa(label,x,11.459,ZC+.096,w,h=.461,fondo='ab-rotulo',doble=True)
    for u,v in [(-33.44,-30.274),(-29.575,-24.947),(-24.125,-20.214),(7.231,11.402)]:
        pa=Malla('ab-perfil')
        paño(pa,u,v,9.018,11.852,ZC,vidrio='ab-grisalla',divisiones=1)
        pa.objeto('Mostradores del vestíbulo',luz=.774)


def vestibulo():
    with capa(nivel='P2',parte='base'):
        suelo_vidriera()
        pasos_vidriera()
    with capa(nivel='P2',parte='cover'):
        testera()

# ------------------------------------------------------------ Vidriera
# Esquema de siete calles. El marco metálico sostiene 301 paños.
# Cada paño contiene vidrios de distintos tamaños. Se construyen en metros,
# con líneas de plomo, sin fotografiar ni calcar el dibujo de la referencia.
VIDY=13.112
ALTOV=10.
VITRALES=(
    (.001,.002,.003),(.011,.026,.061),(.013,.072,.237),(.014,.224,.487),   # 0 azul
    (.143,.384,.544),(.276,.537,.716),(.475,.727,.866),(.693,.838,.915),
    (.936,.917,.792),(.84,.731,.521),(.594,.389,.166),(.312,.097,.025),   # 8 ámbar
    (.127,.048,.031),(.044,.018,.011),(.019,.012,.009),(.032,.036,.051),
    (.065,.185,.127),(.091,.302,.172),(.179,.411,.208),(.366,.479,.178),  # 16 verde
    (.484,.631,.304),(.697,.716,.299),(.299,.407,.321),(.419,.494,.375),
    (.183,.067,.041),(.482,.093,.027),(.781,.123,.039),(.915,.286,.043),  # 24 granate
    (.875,.508,.097),(.978,.721,.184),(.932,.773,.432),(.682,.332,.154),
    (.088,.103,.124),(.188,.211,.242),(.364,.415,.456),(.543,.51,.504),  # 32 pizarra
    (.671,.523,.415),(.876,.734,.648),(.842,.871,.773),(.866,.847,.618),
    (.182,.137,.287),(.355,.218,.314),(.588,.382,.387),(.742,.573,.508),  # 40 malva
    (.719,.817,.682),(.368,.607,.524),(.166,.436,.498),(.041,.244,.347))


class Colores(O.Policromia):
    paleta=frozenset('ab-vitral-%02d'%j for j in range(len(VITRALES)))
    esmalte='ab-trasluz'


def vitral(n):
    return 'ab-vitral-%02d'%n


def vidrio_de_color():
    # Un brillo superficial algo mayor que el de la piedra sugiere la luz
    # de la linterna del patio. El color queda por esquina y se puede hornear.
    material_propio('ab-trasluz','pintura',color=[5.144,5.144,5.144],media=[.718,.772,.673],metal=.056,
                   rug=[.136,.249],macro=.018,sucio=0.)
    for j,c in enumerate(VITRALES):
        material_propio(vitral(j),'pintura',color=list(c),rug=[.136,.249])


def paisaje_vitral(x,y,r):
    # Primer plano del Nervión, oficios, caseríos, montes y cielo.
    curva=.18*math.sin(1.82*x+1.93)+.11*math.sin(3.9*x+.841)
    if y>7.23+curva-.35*math.cos(.72*x):
        k=math.sin(6*x+4*y)+math.cos(3*x-4.1*y)+r*.996
        return 7 if k>.53 else 6 if k>-.81 else 38
    if y>6.371+curva+.044*abs(x):
        return 44 if r>.61 else 20 if r<.19 else 23
    if abs(x)<.319+.23*(9.6-y) and y>6.366:
        return 17 if r>.34 else 22
    if y>5.47+curva+.348*math.cos(3.74*x):
        return 19 if r<.281 else 20 if r<.65 else 23
    if abs(x)<1.17 and 1.779<y<6.806:
        if y>4.18:
            return 8 if r<.755 else 39
        return 33 if r>.573 else 35
    if x>0.:
        if y>4.73+curva:
            return 10 if r<.27 else 19 if r<.427 else 21 if r<.7 else 9
        if y>4.11+.19*math.sin(1.77*x):
            return 11 if r<.27 else 10 if r<.48 else 31 if r<.696 else 9
        if y>2.43-.12*x:
            f=math.sin(8.7*y+.78*x+.206*math.sin(7.5*x))
            return (42 if r<.214 else 43) if f<-.52 else (36 if r<.331 else 37)
        return 1 if r<.344 else 32 if r<.675 else 14
    if y>4.691+.177*math.sin(x):
        if x<-4.73 and y<5.246:
            return 4 if r<.281 else 5 if r<.55 else 7
        return 22 if r<.289 else 44 if r<.591 else 39
    if y>3.189+curva:
        return 11 if r<.233 else 10 if r<.392 else 9 if r<.74 else 21
    if y>1.858+curva:
        return 7 if r<.537 else 35 if r<.73 else 8
    if x<-3.459 and y<1.37+curva:
        return 1 if r<.347 else 47 if r<.518 else 46 if r<.821 else 34
    return 32 if r>.596 else 1 if r<.392 else 13


def cima(u):
    return ALTOV-1.263*(u/(VANO*.5))**2


def emplomado():
    from scipy.spatial import Voronoi
    rng=np.random.default_rng(1948)
    a=VANO*.5
    limite=Polygon([(-a,0.),(a,0.)]+[(x,cima(x)) for x in np.linspace(a,-a,39)])
    m=Malla('ab-plomo')
    relieve(m,limite,-.055,-.002)
    m.objeto('Fondo de las juntas de plomo',luz=.571)
    # La malla de Voronoi se estira en las nubes y se estrecha en las laderas.
    nx,ny=129,101
    dx=VANO/nx
    dy=ALTOV/ny
    p=np.asarray([(-a+(i+.5+rng.uniform(-.384,.384))*dx,
                  (j+.5+rng.uniform(-.368,.368))*dy)
                 for j in range(-2,ny+2) for i in range(-2,nx+2)])
    vor=Voronoi(p)
    m=Colores()
    for (x,y),reg in zip(p,vor.point_region):
        indices=vor.regions[reg]
        if len(indices)<3 or -1 in indices or abs(x)>a+.153 or y<-.152 or y>cima(x)+.173:
            continue
        coords=vor.vertices[indices]
        if abs(x)>a-.133 or y<.133 or y>cima(x)-.181:
            curva=limite.intersection(Polygon(coords))
            if curva.area<.00031 or curva.geom_type!='Polygon':
                continue
            coords=np.asarray(curva.exterior.coords)[:-1]
        q=.941*coords+.059*coords.mean(axis=0)
        if min(np.linalg.norm(q-np.roll(q,1,axis=0),axis=1))<.00038:
            continue
        if np.sum((q[:,0]-np.roll(q[:,0],1))*(q[:,1]+np.roll(q[:,1],1)))>0:
            q=q[::-1]
        m.mat=vitral(paisaje_vitral(x,y,rng.random()))
        v=rng.uniform(.0041,.008)
        m.cara([(x,y,v) for x,y in q])
    m.objeto('Vidrios policromos del paisaje, la ría y los talleres',luz=0)


class Dibujo:
    def __init__(self):
        self.m=Colores()

    def trazo(self,puntos,c=0,w=.016,z=.072,cerrar=False):
        # Cinta de vidrio o cordón de plomo en un plano de alzado.
        self.m.mat=vitral(c)
        paso=list(puntos)
        if cerrar:
            paso=paso+[paso[0]]
        for (x,y),(u,v) in zip(paso,paso[1:]):
            d=math.hypot(u-x,v-y)
            if d<.0004:
                continue
            a,b=(y-v)*w*.5/d,(u-x)*w*.5/d
            self.m.cara([(x-a,y-b,z),(u-a,v-b,z),(u+a,v+b,z),(x+a,y+b,z)])

    def pol(self,puntos,c,z=.031,borde=.017,tinta=0):
        self.m.mat=vitral(c)
        relieve(self.m,Polygon(puntos),z)
        if borde:
            self.trazo(puntos,tinta,borde,z+.0017,True)

    def rec(self,x,y,w,h,c,z=.028,borde=.019):
        self.pol([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],c,z,borde)

    def elipse(self,x,y,a,b,c,z=.036,borde=.013,n=16):
        self.pol([(x+math.cos(t)*a,y+math.sin(t)*b) for t in
                 np.linspace(0,math.tau,n,endpoint=False)],c,z,borde)

    def curva(self,x,y,r,b,ini,fin,c=0,w=.016,z=.071,n=12):
        self.trazo([(x+r*math.cos(t),y+b*math.sin(t)) for t in np.linspace(ini,fin,n+1)],c,w,z)

    def roseta(self,x,y,r):
        self.elipse(x,y,r,r,30,.042,.019)
        for t in np.linspace(0,math.tau,7,endpoint=False):
            self.elipse(x+.544*r*math.cos(t),y+.544*r*math.sin(t),.19*r,.19*r,24,.046,.006,8)
        self.elipse(x,y,.23*r,.23*r,6,.05,.009,9)

    def arbol(self,x,y,h):
        self.pol([(x-.094*h,y+.23*h),(x,y+h),(x+.081*h,y+.2*h),
                  (x+.028*h,y),(x-.039*h,y)],16,.018,.012)
        self.pol([(x,y+h*.89),(x+.045*h,y+.21*h),(x-.036*h,y+.17*h)],18,.021,.006)
        self.trazo([(x,y),(x,y+.541*h)],14,.012,.026)

    def caserio(self,x,y,w,h,c):
        self.rec(x,y,w,h,c,.025,.02)
        self.pol([(x-.067,y+h),(x+w*.43,y+h+.181),
                  (x+w+.071,y+h-.012)],25,.03,.016)
        self.rec(x+w*.39,y,w*.2,h*.66,12,.034,.01)
        for p in (.113,.723):
            self.rec(x+p*w,y+h*.334,w*.128,h*.301,3,.034,.01)

    def campanario(self):
        for s in (-1,1):
            for i,(x,h) in enumerate(((.443,1.787),(.747,2.063),(.973,1.723),(1.142,1.461))):
                self.arbol(x*s,6.451,h)
        for i,(a,b,h) in enumerate(((0.,.477,.741),(.056,.364,.514),
                                     (.077,.316,.428),(.119,.238,.275))):
            y=(6.573,7.303,7.833,8.262)[i]
            self.rec(-b,y,2*b,h,9 if i%2 else 36,.032,.025)
            for s in (-1,1):
                u=(b-.044)*s
                self.trazo([(u,y+.021),(u,y+h)],30,.049,.038)
            self.rec(-b-.033,y+h-.029,2*b+.066,.067,11,.041,.013)
            if i>0:
                for s in (-1,1):
                    self.pol([(s*b*.56-.052,y+.075),(s*b*.56+.052,y+.075),
                        (s*b*.56+.052,y+h-.12),(s*b*.56,y+h-.072),
                        (s*b*.56-.052,y+h-.12)],12,.047,.01)
        self.roseta(0.,6.996,.241)
        self.pol([(-.254,8.56),(.254,8.56),(.128,8.79),(.069,8.946),
                  (0.,9.144),(-.116,8.859)],11,.045,.02)
        self.trazo([(0.,8.982),(0.,9.424)],14,.029,.057)
        self.trazo([(-.134,9.278),(.134,9.278)],14,.037,.057)

    def vecinos(self,x,y,h,u,c=3,s=1.):
        def l(*coords):
            return [(x+u*a*s,y+h*b) for a,b in coords]
        self.elipse(x,y+.886*h,u*.21,h*.074,31,.062,.015,11)
        self.pol(l((-.282,.951),(-.097,1.026),(.16,1.),(.241,.957),(.159,.918),(-.171,.924)),
                 14,.065,.012)
        self.pol(l((-.173,.837),(.224,.81),(.319,.49),(.209,.375),(-.288,.397),
                   (-.333,.609)),c,.064,.017)
        self.pol(l((-.271,.419),(.229,.419),(.464,.019),(.251,.012),(.011,.313),
                   (-.19,.027),(-.452,.01)),1 if c!=3 else 2,.068,.017)
        self.trazo(l((-.23,.757),(-.414,.571),(-.113,.513),(.369,.624)),0,.077,.071)
        self.trazo(l((-.23,.757),(-.414,.571),(-.113,.513),(.369,.624)),10,.039,.073)
        self.trazo(l((.175,.801),(.476,.517),(.068,.552)),0,.049,.076)
        self.trazo(l((.175,.801),(.476,.517),(.068,.552)),36,.021,.078)
        self.trazo(l((-.06,.808),(.016,.413)),8,.015,.081)

    def paisaje(self):
        for i,x in enumerate(np.linspace(-6.81,6.9,11)):
            self.curva(x,8.37+.379*math.sin(2.184*x),.37+.186*(i%2),.19,.12,3.08,35,.014,.013)
        for x,y in [(-6.416,7.314),(3.89,8.452),(5.112,8.219)]:
            self.trazo([(x-.209,y+.029),(x,y-.024),(x+.164,y+.081)],1,.023,.021)
        for y in (6.832,7.054,7.303):
            for a,b in [(-7.467,-.801),(.62,7.439)]:
                self.trazo([(x,y+.158*math.sin(1.94*x+1.113)+.063*math.sin(4.883*x))
                            for x in np.linspace(a,b,39)],16,.021,.013)
        self.campanario()
        for x,y,h in [(1.372,5.016,2.314),(1.547,5.119,2.045),(1.741,5.445,1.869),
                      (2.247,5.696,1.25),(2.641,5.678,1.419),(-1.403,4.807,2.616),
                      (-1.617,4.981,2.415),(-1.812,5.135,2.032),(-2.082,5.169,1.429),
                      (-5.672,5.096,2.048),(-6.311,5.566,1.618),(-6.832,5.614,1.131),
                      (5.616,5.192,2.026),(6.462,5.222,1.597),(6.643,5.285,1.84),(6.872,5.208,1.561)]:
            self.arbol(x,y,h)
        for i,(x,y) in enumerate([(-7.461,5.172),(-6.718,5.687),(-5.914,5.162),(-4.814,5.811),
                                   (2.832,5.604),(3.622,5.972),(4.409,5.81),(5.215,5.486),
                                   (6.49,5.498),(6.822,4.939)]):
            self.caserio(x,y,.695,.339+(i%3)*.068,8 if i%2 else 35)
        for j in range(7):
            self.trazo([(x,4.381+.134*j+.105*math.sin(x*3.263-j*.311)) for x in np.linspace(3.369,7.48,21)],
                       18 if j%2 else 10,.023,.039)
        self.puente()
        self.talleres()

    def puente(self):
        # Puente de piedra, muelle con embarcación y veleros de trabajo.
        for i,x in enumerate((-5.973,-5.347,-4.721,-4.095)):
            self.curva(x,4.843,.309,.327,0.,math.pi,1,.147,.036)
            self.curva(x,4.843,.309,.327,0.,math.pi,34,.111,.038)
            self.trazo([(x-.306,4.557),(x-.306,4.887)],1,.104,.04)
        self.rec(-6.407,5.196,2.765,.163,33,.046,.027)
        self.rec(-3.917,4.763,1.006,1.104,24,.036,.023)
        self.rec(-3.851,4.829,.858,.988,10,.041,.015)
        self.pol([(-3.991,5.849),(-3.414,6.207),(-2.818,5.849)],25,.042,.022)
        for i in range(3):
            self.rec(-3.79+.287*i,5.263,.132,.368,3,.046,.015)
        self.rec(-3.509,4.791,.205,.405,12,.046,.014)
        for z in range(11):
            a=-7.399+.382*(z%4)
            self.trazo([(a,1.493+.137*z),(a+1.057,1.604+.137*z),(a+1.35,1.55+.137*z)],
                       4 if z%3 else 2,.023,.033)
        self.pol([(-5.591,2.397),(-2.944,2.397),(-3.544,1.977),(-5.325,2.025)],12,.049,.032)
        self.trazo([(-5.509,2.331),(-3.024,2.338)],28,.056,.054)
        self.trazo([(-4.154,2.337),(-4.149,4.572)],12,.053,.045)
        self.pol([(-4.26,4.435),(-4.279,2.625),(-5.324,2.802)],8,.043,.039)
        self.pol([(-4.035,4.103),(-3.201,2.642),(-4.043,2.572)],35,.045,.028)
        self.trazo([(-5.346,2.474),(-4.151,4.562),(-2.901,2.385)],0,.019,.057)
        for i in range(4):
            self.vecinos(-6.73+i*.476,3.473+i*.011,.897,.378,8 if i%2 else 2,1.)
        for i in (0,1):
            self.vecinos(-2.868+i*.531,3.373,1.053,.479,8 if i else 35,-1.)

    def talleres(self):
        for i,(x,y,w,h) in enumerate([(1.805,1.48,.337,3.882),(2.437,1.682,.331,3.144),
                                      (3.142,1.547,.315,2.917)]):
            self.pol([(x,y),(x+w,y),(x+.777*w,y+h),(x+.21*w,y+h)],32,.042,.026)
            self.rec(x+.084*w,y+h,w*.888,.106,10,.052,.016)
            self.trazo([(x+.61*w,y+.23),(x+.479*w,y+h-.03)],35,.028,.057)
            for j in range(4):
                self.curva(x+.267+j*.179,y+h+.211+j*.047,.222,.168,.13,3.176,33,.018,.061)
        for i in range(5):
            x=2.121+i*.651
            self.pol([(x,1.786),(x+.652,1.786),(x+.649,2.705),(x+.031,2.394)],34,.048,.033)
            self.rec(x+.128,1.88,.313,.353,2,.053,.015)
        for t in (-1,1):
            u=2.993+t*.876
            self.trazo([(u,.258),(2.993+t*.196,4.269)],0,.139,.058)
            self.trazo([(u,.258),(2.993+t*.196,4.269)],34,.069,.061)
        self.elipse(2.991,4.363,.294,.294,2,.06,.044)
        self.elipse(2.991,4.363,.152,.152,30,.063,.029)
        for i in range(6):
            a,b=.39+.557*i,.947+.557*i
            d1,d2=.868-.169*a,.868-.169*b
            self.trazo([(2.993-d1,a),(2.993+d2,b),(2.993-d2,b),(2.993+d1,a)],0,.041,.067)
        for i,x in enumerate((4.389,5.179,6.142)):
            self.vecinos(x,2.936,1.496,.694,2 if i==0 else 11,-1.)
        # Tren minero y raíles en fuga hasta el centro de la composición.
        for a,b in [(-7.445,-1.956),(-5.742,-1.719),(-4.772,-1.611)]:
            self.trazo([(a,.065),(b,1.827)],14,.166,.061)
            self.trazo([(a,.065),(b,1.827)],35,.054,.064)
        for i in range(9):
            u=.17+.168*i
            self.trazo([(-7.439+u*3.013,u),(-4.602+u*1.665,u)],12,.045,.067)
        self.elipse(-.836,.883,.546,.274,12,.053,.016)
        self.rec(-1.381,.343,1.621,.461,32,.058,.021)
        self.rec(-.649,.819,.333,.398,14,.059,.011)
        self.rec(-.728,1.194,.509,.097,0,.063,.019)
        self.rec(.22,.353,.651,.923,1,.057,.024)
        self.rec(.361,.725,.341,.397,35,.063,.02)
        self.rec(.154,1.249,.778,.097,14,.065,.018)
        for x in (-1.059,-.563,-.067,.501):
            self.elipse(x,.314,.244,.244,1,.063,.021)
            self.elipse(x,.314,.178,.178,11,.067,.017)
            self.elipse(x,.314,.054,.054,29,.069,.011)
        self.trazo([(-1.059,.314),(.501,.314)],35,.024,.075)
        for i,(x,c) in enumerate([(-2.664,27),(-2.063,4),(1.668,11),(4.152,4),(5.387,2),(6.219,34)]):
            self.vecinos(x,.071,1.564+.128*(i%2),.732,c,1. if i%3 else -1.)
        for i in range(4):
            x=6.639+.183*i
            self.rec(x,.436,.151,.428+i*.159,12,.051,.015)

    def escudo(self):
        # Dos columnas, escudo cuartelado, corona y filigranas de la esfera.
        for s in (-1,1):
            x=1.017*s
            self.rec(x-.098,2.061,.196,1.849,36,.064,.018)
            for y in (2.,2.169,2.624,3.294,3.761,3.891):
                self.rec(x-.164,y,.328,.085,28,.067,.017)
            for y in (2.301,2.833,3.383):
                self.pol([(x-.14,y),(x+.14,y+.149),(x+.14,y+.248),(x-.14,y+.1)],30,.072,.013)
            for y in (2.041,3.908,4.481,6.337):
                self.curva(s*.916,y,.221,.141,-.65,4.9,10,.098,.064)
                self.curva(s*.916,y,.221,.141,-.65,4.9,29,.045,.068)
        q=[(-.665,3.579),(.665,3.579),(.605,2.734),(.376,2.505),(0.,2.354),
           (-.374,2.504),(-.605,2.734)]
        self.pol(q,28,.059,.046)
        self.rec(-.562,3.05,.505,.411,25,.063,.011)
        self.rec(.028,3.05,.49,.411,7,.063,.011)
        self.rec(-.537,2.708,.493,.305,29,.063,.011)
        self.rec(.034,2.702,.457,.311,25,.063,.011)
        for i in range(3):
            self.rec(-.509+.178*i,2.739,.066,.261,25,.067,.009)
        for i in range(3):
            self.rec(-.474+.126*i,3.151,.081,.224-.062*(i%2),29,.068,.011)
        for s in (-1,1):
            self.curva(.278,2.853,.127,.106,0.,math.tau,30,.027,.066)
            self.trazo([(.278-.151*s,2.753),(.278+.151*s,2.968)],30,.027,.068)
        self.roseta(.26,3.251,.139)
        self.elipse(0.,3.041,.121,.149,2,.071,.013)
        self.pol([(-.49,3.637),(.49,3.637),(.597,3.932),(.326,3.806),
                  (0.,4.061),(-.329,3.811),(-.586,3.939)],28,.069,.011)
        self.trazo([(-.493,3.716),(.496,3.716)],25,.086,.073)
        for x in (-.433,-.215,0.,.215,.433):
            self.elipse(x,3.711,.047,.047,30,.078,.008,8)
        for i in range(8):
            t=math.pi*(i+.5)/4
            x,y=.953*math.cos(t),5.429+.954*math.sin(t)
            self.curva(x,y,.09,.071,0.,math.tau,28,.027,.075)
        self.filigrana()
        self.m.objeto('Testera dibujada en vidrio, oficios de la ría y escudo',luz=0)

    def filigrana(self):
        def cuerno(x,y,s,r,a,b,c=29):
            pts=[]
            for t in np.linspace(0.,1.,26):
                rad=r*math.exp(-1.974*t)
                ang=a+b*t
                pts.append((x+s*rad*math.cos(ang),y+rad*math.sin(ang)))
            self.trazo(pts,0,.074,.082)
            self.trazo(pts,c,.037,.086)
        for u in (-1,1):
            # Tallos del roleo, vírgulas y gotas de los cuatro ángulos.
            for v in (-1,1):
                y=5.429+.919*v
                x=.897*u
                cuerno(x,y,u,.457,v*math.pi*.55,-v*math.tau*1.472)
                cuerno(x,y-.385*v,u,.257,v*math.pi*1.2,v*math.tau*1.449,28)
                cuerno(x-.467*u,y-.043*v,u,.173,-v*math.pi*.39,v*math.tau*1.17)
                for k in range(3):
                    a=.595+.204*k
                    dx=u*1.087*math.sin(a)
                    dy=v*1.091*math.cos(a)
                    self.elipse(dx,5.429+dy,.047,.042,29,.089,.009,8)
            # Pergamino que abraza las columnas del blasón.
            for y,sg in [(2.132,1.),(3.932,-1.)]:
                cuerno(u*.866,y,u,.383,-.4*sg,sg*math.tau*1.451)
                cuerno(u*.466,y+.123*sg,u,.172,sg*math.pi*1.172,-sg*math.tau*1.249,30)
                self.trazo([(u*(.21+.769*t),y+sg*(.239*t+.061*math.sin(t*7.)))
                            for t in np.linspace(0.,1.,10)],14,.082,.08)
            for x in (.064,.143,.356,.458,.62,.76):
                a=u*x
                self.trazo([(a,4.399),(a*.857,4.61)],11,.012,.09)
                self.trazo([(a,6.434),(a*.857,6.258)],11,.012,.09)
        for r,c,d in [(.981,14,.061),(.999,29,.024),(1.028,14,.017)]:
            self.curva(0.,5.429,r,r,0.,math.tau,c,d,.089,72)
        for j in range(15):
            t=math.pi*j/14.
            self.trazo([(.717*math.cos(t),3.164+.622*math.sin(t)),
                        (.853*math.cos(t),3.164+.83*math.sin(t))],14,.012,.09)
        # Bandas diagonales de reflejos en el agua y las nubes.
        for j in range(9):
            y=2.33+.155*j
            self.trazo([(x,y+.089*math.cos(3.32*x+.356*j)+.052*math.sin(5.47*x))
                        for x in np.linspace(4.691+.153*j,7.421,17)],
                       12,.014,.026)
        for j in range(7):
            self.trazo([(x,7.529+.168*j+.192*math.sin(1.861*x+.381*j))
                        for x in np.linspace(-7.442,-1.421-.183*j,31)],
                       33,.013,.025)


def bastidor_vitral():
    m=Malla('ab-plomo')
    a=VANO*.5
    xs=[-a,-6.087,-3.661,-1.213,1.213,3.661,6.087,a]
    divisiones=(2,3,4,3,4,3,2)
    ys=(0.,1.911,4.216,6.601)
    indice=0
    piezas=0
    for i,(u,v,n) in enumerate(zip(xs,xs[1:],divisiones)):
        m.caja(u-.045,u+.045,-.027,cima(u)+.03,.099,.156,sin='+y -y')
        for j in range(n):
            x=u+j*(v-u)/n
            w=(v-u)/n
            indice+=1
            if j:
                m.caja(x-.011,x+.011,.019,cima(x)-.037,.101,.121,sin='+y -y')
            for k,y in enumerate(ys):
                nn=3 if k==0 else (3 if k==3 and not 8<=indice<=14 else 4)
                piezas+=nn
                for l in range(1,nn):
                    iz,dr=(ys[k+1],ys[k+1]) if k<3 else (cima(x),cima(x+w))
                    y1,y2=y+(iz-y)*l/nn,y+(dr-y)*l/nn
                    barra(m,(x,y1,.109),(x+w,y2,.109),'caja18x18')
    assert piezas==301
    m.caja(a-.045,a+.045,-.028,cima(a)+.03,.099,.156,sin='+y -y')
    for y in ys:
        m.caja(-a,a,y-.043,y+.043,.117,.178,sin='-x +x')
    camino=[(x,cima(x),.127) for x in np.linspace(-a,a,39)]
    m.extruir(rect(0.,0.,.102,.109),camino,arriba=(0,0,1))
    # Protección transparente de la cara hacia los andenes.
    m.mat='ab-cristalino'
    m.cara([(-a,0.,.096),(a,0.,.096)]+[(x,cima(x),.096) for x in np.linspace(a,-a,39)])
    m.mat='ab-oro'
    m.extruir(rect(0.,0.,.034,.027),[(x,y-.073,.166) for x,y,z in camino],arriba=(0,0,1))
    for x in (-a,a):
        m.caja(x-.014,x+.014,0.,cima(x),.155,.191,sin='-y +y')
    m.objeto('Cerco de latón y bastidores de la gran vidriera',luz=.478)
    m=Malla('ab-plomo')
    # Minutería concéntrica en la esfera de cristal.
    for r,w in [(.433,.013),(.677,.018),(.812,.015)]:
        O.anillo(m,0.,5.429,.252,r,w,.003,n=60)
    O.disco(m,0.,5.429,.253,.098,n=22)
    m.objeto('Aros de la esfera de la vidriera',luz=0)
    J.reloj('P2',0.,5.429,.204,.964,aro='ab-oro',fondo='ab-luz',
            agujas='ab-plomo',numerado=True,segundero=False)


def vidriera():
    vidrio_de_color()
    with capa(nivel='P2',parte='cover'),marco(CX,ZC+.231,0,VIDY):
        emplomado()
        obra=Dibujo()
        obra.paisaje()
        obra.escudo()
        bastidor_vitral()

# ------------------------------------------------------------ Plaza Circular
TAM=CHAF*(2.+math.sqrt(2.))
LADO=TAM-2*CHAF
ZT=-171.785


def arco_calle(ancho=5.412,abierto=False):
    a=ancho*.5
    r=1.469
    y=4.127
    m=Malla('ab-piedra')
    vano=Polygon([(-r,-.017),(r,-.017)]+medio(0.,y,r,n=28))
    pol=box(-a,-.012,a,7.931).difference(vano)
    relieve(m,pol,-.581,.0)
    # Sillar con junta resaltada, zócalo de granito y arco de quince dovelas.
    m.mat='ab-moldura'
    for i in range(10):
        y0=.548+i*.623
        q=box(-a,y0,a,y0+.597).difference(vano.buffer(.414))
        relieve(m,q,.001,.056)
    m.mat='ab-zocalo'
    for s in (-1,1):
        u,v=sorted((s*a,s*r))
        m.caja(u,v,-.014,.546,-.316,.11)
    for i in range(15):
        p,q=math.pi*(i+.022)/15,math.pi*(i+.978)/15
        e=.613 if i==7 else .451
        m.mat='ab-moldura' if i%2 else 'ab-piedra'
        def punto(t,h):return math.cos(t)*(r+h),y+math.sin(t)*(r+h)
        relieve(m,Polygon([punto(p,0.),punto(p,e),punto(q,e),punto(q,0.)]),
                -.284,.177 if i==7 else .114)
    m.mat='ab-tubo'
    O.anillo(m,0.,y,-.298,r-.084,.133,.182,ini=0.,fin=math.pi,n=24)
    m.caja(-r,r,y-.143,y+.054,-.371,-.226)
    for s in (-1,1):
        x=s*(r-.076)
        m.caja(x-.065,x+.065,0.,y,-.381,-.243,sin='-y')
    for t in np.linspace(.0,math.pi,11)[1:-1]:
        barra(m,(0.,y,-.294),((r-.089)*math.cos(t),y+(r-.089)*math.sin(t),-.294),
              'caja34x29',arriba=(0,0,1))
    m.mat='ab-grisalla'
    m.cara([(x,y,-.319) for x,y in medio(0.,y,r-.107,n=23)])
    if abierto:
        paño(m,-r+.105,r-.105,2.669,4.067,-.324,'ab-vidrio','ab-perfil',3,0,.066,.136)
        m.mat='ab-luz'
        m.caja(-r+.032,r-.032,2.962,3.892,-.278,-.199,.015,sin='-z')
        m.mat='ab-esmeralda'
        F.texto(m,'adif',-.064,3.18,-.178,.396,tracking=.96,resolucion=3)
    else:
        paño(m,-r+.079,r-.079,.121,4.067,-.324,'ab-grisalla','ab-ferro',3,3,.073,.136)
        m.mat='ab-tubo'
        m.caja(-r+.113,r-.113,.092,4.014,-.442,-.408)
        m.mat='ab-piedra'
        m.caja(-r,r,.0,.528,-.453,.079)
    m.mat='ab-moldura'
    for h,v,d in [(6.508,.197,.193),(6.691,.358,.257),(7.029,.146,.436),
                  (7.164,.588,.291),(7.74,.248,.497),(7.977,.117,.569)]:
        m.caja(-a,a,h,h+v,-.159,d,sin='-x +x')
    return m.objeto('Portal semicircular y luneta de la calle',luz=2.214)


def columna_calle():
    m=Malla('ab-zocalo')
    m.caja(-.584,.584,-.007,.149,-.584,.584,.017,sin='-y')
    m.caja(-.549,.549,.142,.352,-.549,.549,.019)
    m.mat='granito-liso'
    m.torno([(.522,.348),(.527,.448),(.466,.499),(.492,.581),(.417,.611),
             (.415,.691),(.389,5.988),(.429,6.081),(.483,6.153),
             (.501,6.202),(.454,6.261),(.571,6.347)],n=24)
    m.mat='ab-piedra'
    m.caja(-.567,.567,6.326,6.484,-.567,.567,.011)
    m.caja(-.609,.609,6.471,6.694,-.609,.609,.013)
    return m.objeto('Columna de granito de la entrada porticada',luz=2.068)


def balaustre():
    m=Malla('ab-moldura')
    m.caja(-.113,.113,.0,.097,-.119,.119,sin='-y')
    m.torno([(.099,.087),(.103,.13),(.073,.139),(.104,.198),
             (.108,.262),(.079,.356),(.048,.443),(.044,.54),
             (.073,.566),(.087,.613),(.1,.627)],n=8)
    m.caja(-.111,.111,.615,.719,-.12,.12,sin='+y')
    return m.objeto('Balaustre de la azotea',luz=.367)


def ventana_calle(w,h,fronton=False,balcon=False):
    a=w*.5
    m=Malla('ab-tubo')
    m.caja(-a-.168,a+.168,-.078,h+.138,-.316,-.251,sin='-z')
    paño(m,-a,a,.0,h,-.127,'ab-grisalla','ab-ferro',2,1,.084,.173)
    for s in (-1,1):
        x=s*(a+.088)
        m.mat='ab-moldura'
        m.caja(x-.115,x+.115,-.069,h+.275,-.336,.106,.009,sin='-z')
        m.caja(x-.038,x+.038,-.049,h+.232,.074,.161,.008,sin='-z')
    m.caja(-a-.196,a+.196,h-.034,h+.234,-.265,.107,.016,sin='-z')
    m.caja(-a-.284,a+.284,-.159,.044,-.241,.252,.017,sin='-z')
    if fronton:
        m.caja(-a-.426,a+.426,h+.193,h+.365,-.134,.344,.008,sin='-z')
        for s in (-1,1):
            barra(m,(s*(a+.478),h+.326,.207),(s*.211,h+.803,.207),
                  'caja312x167',arriba=(0,1,0),tapas=True)
            m.mat='ab-piedra'
            relieve(m,Polygon([(s*.246,h+.373),(s*(a+.224),h+.373),
                               (s*.246,h+.712)]),.031,.127)
            m.mat='ab-moldura'
        O.flor(m,0.,h+.513,.194,.204,petalos=8,borde='ab-piedra',
               corola='ab-moldura',centro='ab-piedra')
    if balcon:
        m.mat='ab-ferro'
        for y in (.089,.672,.767):
            m.caja(-a-.085,a+.085,y,y+.028,.211,.255)
        for x in np.linspace(-a-.058,a+.058,15):
            m.caja(x-.014,x+.014,.119,.768,.211,.24,sin='+y -y')
    m.mat='ab-moldura'
    return m


def cuerpo_calle(ancho,esquina=False):
    a=ancho*.5
    m=Malla('ab-piedra')
    # Zócalo entre los tres arcos y el primer piso de oficinas.
    m.caja(-a,a,7.879,12.266,-.64,-.317,sin='-x +x')
    m.caja(-a,a,19.914,23.529,-.64,-.317,sin='-x +x')
    m.mat='ab-piedra' if esquina else 'ab-ladrillo'
    m.caja(-a,a,12.258,19.932,-.64,-.317,sin='-x +x')
    for s in (-1,1):
        x=s*(a-.215)
        m.mat='ab-piedra'
        m.caja(x-.214,x+.214,8.096,23.271,-.375,.113,sin='-z')
        m.mat='ab-moldura'
        m.caja(x-.154,x+.154,8.089,20.557,.039,.159,sin='-z')
    if esquina:
        m.mat='ab-piedra'
        for i in range(22):
            y=8.15+i*.677
            m.caja(-a+.026,a-.026,y,y+.651,-.313,-.251,sin='-x +x -z')
    m.mat='ab-moldura'
    for y,h,d in [(8.019,.219,.291),(8.277,.102,.164),(11.931,.188,.181),
                  (12.107,.197,.346),(12.279,.122,.427),(12.398,.064,.198),
                  (19.765,.147,.206),(19.898,.061,.137),(19.954,.239,.279),
                  (20.226,.141,.184),(22.812,.208,.184),(23.019,.166,.343),
                  (23.182,.135,.512),(23.314,.162,.462),(24.112,.209,.317),
                  (24.309,.119,.382)]:
        m.caja(-a,a,y,y+h,-.411,d,sin='-x +x')
    m.caja(-a,-a+.433,23.429,24.126,-.421,.169,sin='+y -y')
    m.caja(a-.434,a,23.429,24.126,-.421,.169,sin='+y -y')
    for x in np.linspace(-a+.651,a-.651,14):
        m.caja(x-.061,x+.061,23.428,24.132,-.118,.053,sin='-y +y')
    return m.objeto('Crujía de ladrillo, impostas y ático' if not esquina else
                    'Cuerpo de sillería del chaflán',luz=1.187)


def lienzo_calle(p,q,num,primera,letras=True):
    x,z,g,w=orientacion(p,q)
    paso=w/num
    centros=[-.5*w+(j+.5)*paso for j in range(num)]
    entrada=list(range(primera,primera+3))
    esquinas=[0,num-1]
    with marco(x,z,g):
        with capa(nivel='P0',parte='base'):
            repetir(arco_calle(paso,True),[(centros[j],0.,0.) for j in entrada])
            repetir(arco_calle(paso,False),[(x,0.,0.) for j,x in enumerate(centros) if j not in entrada])
            for j in entrada:
                J.puerta('P0',centros[j],0.,-.305,ancho=2.623,alto=2.647,mat='ab-ferro')
                luz_panel(centros[j],3.941,-.649,1.975,.337,lm=2411,color=(1.,.763,.499))
            repetir(columna_calle(),[(centros[j]-paso*.5,0.,.327) for j in entrada]+
                    [(centros[entrada[-1]]+paso*.5,0.,.327)])
            if letras:
                a,b=centros[entrada[0]]-paso*.5-.787,centros[entrada[-1]]+paso*.5+.787
                m=Malla('ab-piedra')
                m.caja(a,b,6.583,7.691,.068,.707)
                m.mat='ab-moldura'
                m.caja(a-.046,b+.048,6.61,6.717,.413,.832)
                m.caja(a-.149,b+.149,7.649,7.814,.413,.891)
                m.mat='ab-letras'
                F.texto(m,'ESTACIÓN  ABANDO  INDALECIO  PRIETO',(a+b)*.5,6.924,.761,
                        .399,ancho=b-a-1.465,serif=True,tracking=1.087,extrude=.022)
                m.objeto('Nombre sobre la entrada de viajeros',luz=.829)
        with capa(nivel='P2',parte='cover'):
            repetir(cuerpo_calle(paso,True),[(centros[j],0.,0.) for j in esquinas])
            if num>2:
                repetir(cuerpo_calle(paso),[(u,0.,0.) for j,u in enumerate(centros) if j not in esquinas])
            for k,(y,w1,h) in enumerate([(8.89,1.603,2.464),(13.061,1.744,2.449),
                                        (16.961,1.727,2.168),(20.774,1.201,1.617)]):
                for corner in (False,True):
                    sitios=[(u,y,.044) for j,u in enumerate(centros) if (j in esquinas)==corner]
                    m=ventana_calle(w1,h,fronton=corner and k==1,balcon=k in (0,1))
                    repetir(m.objeto('Vanería del cuerpo de oficinas',luz=.687),sitios)


def reloj_torre():
    a=LADO/2
    m=Malla('ab-piedra')
    m.caja(-a,a,0.,8.186,-.523,.0,sin='-x +x')
    for y in np.arange(.134,7.891,.616):
        m.caja(-a+.014,a-.014,y,y+.576,-.116,.061,sin='-z')
    m.mat='ab-moldura'
    for s in (-1,1):
        x=s*(a-.326)
        m.caja(x-.289,x+.289,.13,7.953,-.247,.38,sin='-z')
        m.caja(x-.198,x+.198,1.104,7.53,.379,.457,sin='-z')
        m.caja(x-.324,x+.324,6.992,7.648,.319,.526,.011,sin='-z')
    # Frontón curvo y caja de los relojes de la esquina.
    m.mat='ab-zocalo'
    relieve(m,Polygon([(-1.912,.877),(1.912,.877)]+medio(0.,4.745,1.912,1.83,20)),.048,.095)
    m.mat='ab-moldura'
    O.ceja(m,0.,4.746,.117,3.834,1.831,.341,.476,n=23)
    O.ceja(m,0.,4.746,.332,4.341,2.056,.168,.133,n=23)
    for s in (-1,1):
        x=s*1.899
        m.caja(x-.176,x+.176,.893,4.75,.028,.377,sin='-z')
        m.caja(x-.238,x+.238,4.418,4.718,.012,.472,sin='-z')
        m.caja(x-.099,x+.099,1.062,4.424,.271,.456,sin='-z')
    m.mat='ab-piedra'
    m.caja(-1.722,1.722,.738,4.643,.073,.13)
    m.mat='ab-ferro'
    m.caja(-1.117,1.117,1.073,3.608,.132,.154)
    paño(m,-.989,.989,1.164,3.538,.268,'ab-grisalla','ab-ferro',3,1,.102,.166)
    m.mat='ab-moldura'
    for y,h,d in [(.102,.253,.414),(.35,.211,.327),(.557,.173,.41),
                  (1.001,.13,.487),(3.583,.156,.198),(3.74,.12,.324),
                  (7.141,.249,.402),(7.744,.127,.544),(7.858,.281,.691),
                  (8.09,.174,.922),(8.257,.16,.653),(9.142,.131,.341),(9.274,.101,.397)]:
        m.caja(-a,a,y,y+h,-.348,d,sin='-x +x')
    for x in np.linspace(-a+.538,a-.538,6):
        m.caja(x-.146,x+.146,7.336,7.816,.121,.511,sin='-z')
    for s in (-1,1):
        m.caja(s*a-.304,s*a+.304,8.371,9.186,-.344,.271,sin='-y +y')
    return m.objeto('Caja octogonal de los relojes',luz=1.234)


def torre():
    a=X0
    b=ZP
    c=CHAF
    w=TAM
    planta=[(a+c,b),(a,b+c),(a,b+w-c),(a+c,b+w),(a+w-c,b+w),
            (a+w,b+w-c),(a+w,b+c),(a+w-c,b)]
    x,z,g,l=orientacion(planta[0],planta[1])
    with marco(x,z,g):
        with capa(nivel='P0',parte='base'):
            arco_calle(l)
        with capa(nivel='P2',parte='cover'):
            cuerpo_calle(l,True)
            for k,(y,w1,h) in enumerate([(8.89,1.603,2.464),(13.061,1.744,2.449),
                                        (16.961,1.727,2.168),(20.774,1.201,1.617)]):
                with marco(y=y,z=.044):
                    m=ventana_calle(w1,h,fronton=k==1,balcon=k in (0,1))
                    m.objeto('Vanería de la esquina',luz=.857)
    sitios=[]
    y=23.873
    aleros=[]
    for j,(p,q) in enumerate(zip(planta,planta[1:]+planta[:1])):
        x,z,g,l=orientacion(p,q)
        sitios.append((x,y,z,g))
        with capa(nivel='P2',parte='cover'),marco(x,z,g,y):
            if j in (0,1,7):
                J.reloj('P2',0.,5.114,.378,1.043,aro='ab-moldura',fondo='ab-luz',
                        agujas='ab-tubo',romano=True,numerado=True)
            else:
                m=Malla('ab-moldura')
                O.disco(m,0.,5.08,.119,1.024,n=22)
                m.mat='ab-piedra'
                O.disco(m,0.,5.08,.137,.912,n=21)
                O.flor(m,0.,5.08,.151,.582,petalos=8,borde='ab-piedra',corola='ab-moldura',centro='ab-gris')
                m.objeto('Tímpano del patio alto',luz=.566)
            for t in np.linspace(-l/2+.563,l/2-.563,14):
                r=math.radians(g)
                aleros.append((x+t*math.cos(r),y+8.424,z-t*math.sin(r),g))
    with capa(nivel='P2',parte='cover'):
        repetir(reloj_torre(),sitios)
        repetir(balaustre(),aleros)
        pol=Polygon(planta)
        F.losa(pol.buffer(.596,join_style=2),y+8.381,.259,mat='ab-piedra',sup='ab-azotea',
               inf='ab-moldura',nombre='Alero octogonal y azotea de la torre',luz=1.014)
        F.losa(pol.buffer(.094,join_style=2),y+9.403,.073,mat='ab-moldura',sup='ab-azotea',
               inf=None,nombre='Remate de la coronación',luz=.571)


def enlace_hurtado():
    # Ventanal de la crujía entre el cuerpo de oficinas y el primer módulo
    # de la marquesina. La banda de piedra continúa a la misma altura.
    a,b=ZT,PORTICOS[1]
    with capa(nivel='P2',parte='cover'),marco(X0,a,-90):
        m=Malla('ab-piedra')
        m.caja(0.,b-a,.0,10.172,-.695,.118)
        m.caja(0.,b-a,20.186,21.721,-.701,.213)
        m.caja(.0,1.412,10.024,22.835,-.748,.216)
        paño(m,1.399,b-a-.213,10.115,20.311,-.167,'ab-grisalla','ab-ferro',8,3,.116,.169)
        m.mat='ab-moldura'
        for y,h in [(8.596,.327),(9.088,.159),(10.009,.272),(20.19,.176),(21.432,.294)]:
            m.caja(.0,b-a,y,y+h,-.606,.421,sin='-x +x')
        m.objeto('Enlace de la torre con la marquesina',luz=1.487)


def azoteas():
    with capa(nivel='P2',parte='cover'):
        p=planta().intersection(box(X0,ZP,XE,ZT))
        a=box(XA[0]-.631,ZA-.645,3.159,ZB+.141)
        p=p.difference(a).difference(box(X0-.004,ZC-.29,X1+.037,ZT+.031))
        F.losa(p,23.486,.596,mat='ab-piedra',sup='ab-azotea',inf='ab-moldura',
               nombre='Azotea del cuerpo en U',luz=1.201)
        pol=planta().intersection(box(X0,ZP,XE,ZC-.384)).difference(a)
        F.losa(pol,16.428,.39,mat='ab-moldura',sup='ab-marmol',inf='ab-moldura',
               nombre='Planta de oficinas sobre el patio',luz=1.366)
        m=Malla('ab-piedra')
        m.caja(X0,XE,16.344,23.339,ZA-.763,ZA-.385)
        for x in (XA[0]-.552,3.134):
            m.caja(x-.233,x+.233,16.235,23.349,ZA-.437,ZB+.499)
        m.caja(X0,XE,16.334,23.314,ZB+.118,ZB+.569)
        m.caja(XE-.677,XE-.073,8.21,23.488,ZP+.168,ZT)
        m.objeto('Trasdós de las crujías de oficinas',luz=1.351)


def fachada():
    lienzo_calle((X0,ZP+CHAF),(X0,ZT),7,2)
    lienzo_calle((XE,ZP),(X0+CHAF,ZP),8,3)
    torre()
    enlace_hurtado()
    azoteas()

def asientos_originales():
    m=Malla('ab-esmeralda')
    for s in (-1,1):
        # Asiento continuo de fibra, con nervio inferior y respaldo curvo.
        borde=[(.065,.822),(.102,.822),(.114,.768),(.183,.512),(.227,.464),
               (.507,.445),(.567,.476),(.578,.438),(.533,.394),
               (.201,.416),(.143,.476),(.112,.554)]
        m.extruir([(u*s,y) for u,y in borde],[(-.251,0.,0.),(.251,0.,0.)])
        m.mat='ab-ferro'
        m.caja(-.261,.261,.306,.381,.269*s,.366*s,sin='-x +x')
        m.caja(-.276,.276,.419,.483,.06*s,.122*s,sin='-x +x')
        m.mat='ab-esmeralda'
    return m.objeto('Butacas verdes de respaldo curvo',luz=.912)


def bancos_patio():
    m=Malla('ab-ferro')
    for x in (-1.516,0.,1.516):
        m.caja(x-.089,x+.089,.007,.049,-.369,.369,.013)
        m.caja(x-.047,x+.047,.028,.447,-.062,.062)
        m.caja(x-.072,x+.072,.289,.412,-.371,.371)
        m.mat='ab-plata'
        for s in (-1,1):
            z=s*.319
            m.extruir([(-.021,-.021),(.021,-.021),(.021,.021),(-.021,.021)],
                 [(x,.39,z),(x,.603,z),(x,.65,z-.043*s),
                  (x,.646,z-.213*s),(x,.529,z-.256*s)],arriba=(1,0,0))
        m.mat='ab-ferro'
    repetir(m.objeto('Pies y apoyabrazos de los bancos de la testera',luz=.882),
            [(x,PISO,-174.536,90) for x in (CX-2.95,CX+2.95)])
    repetir(asientos_originales(),[(x,PISO,-174.536+.524*i,90)
           for x in (CX-2.95,CX+2.95) for i in np.arange(-3.5,4.,1.)])


def recuerdo():
    """Plinto y volumen de cobre plegado. La pieza artística se evoca mediante
    planos recortados de nueva creación, sin pretender una réplica escultórica."""
    material_propio('ab-patina','bronce',color=[.085,.234,.193],
                   metal=.577,rug=[.251,.47],macro=.253)
    m=Malla('corten')
    m.caja(-.762,.762,.014,.078,-.782,.782,.018,sin='-y')
    m.caja(-.561,.561,.073,.626,-.543,.553,.014,sin='-y')
    m.caja(-.626,.626,.597,1.296,-.623,.628,.016)
    m.caja(-.663,.663,1.261,1.403,-.667,.668,.021)
    for s in (-1,1):
        m.mat='ab-laton'
        m.caja(-.401,.401,.724,1.166,s*.624,s*.647,.007)
        m.mat='ab-tubo'
        g=0 if s==1 else 180
        F.texto(m,'INDALECIO PRIETO',0.,1.012,s*.651,.052,ancho=.702,serif=True,giro=g)
        F.texto(m,'BILBAO',0.,.859,s*.651,.043,ancho=.316,giro=g)
    m.objeto('Pedestal junto al acceso de Cercanías',luz=2.04)
    m=Malla('ab-patina')
    for j in range(10):
        for i in range(14):
            if (i,j) in ((3,4),(2,6),(4,7),(9,2),(11,6),(3,2)):
                continue
            def p(u,v,d):
                a=(i+u)*math.tau/14
                t=(j+v)*math.pi/10.
                r=.712*(1.+d+.044*math.sin(3.2*a+1.3*t))
                return (r*math.cos(a)*math.sin(t),2.273-.897*math.cos(t),
                        r*math.sin(a)*math.sin(t)+.07*math.sin(2*t))
            a,b,c,d=p(.021,.027,.02),p(.961,.039,.037),p(.975,.973,-.016),p(.026,.96,-.009)
            if j>0:
                m.cara([a,c,b])
            if j<9:
                m.cara([a,d,c])
    m.objeto('Composición de cobre patinado',luz=1.479)


def sala_superior():
    with capa(nivel='P2',parte='services'):
        bancos_patio()
        with marco(-4.946,-173.527,-2.,PISO):
            recuerdo()
        # Los puestos de venta, accesos, máquinas y ascensores se montan desde
        # la ficha del visor. Las ubicaciones de estos rótulos dejan libres los pasos.
        J.placa('Txartelak   ·   Billetes',-24.478,11.603,-178.95,6.927,.461,fondo='ab-rotulo')
        J.placa('Informazioa  ·  Información',4.974,11.296,-172.727,4.569,.522,
                fondo='ab-rotulo',doble=True)
        for x in (3.848,6.024):
            objeto('mostrador-info','P2',x,9.,-171.987,0)
        m=Malla('ab-rotulo')
        for x in (2.737,7.208):
            m.caja(x-.043,x+.043,9.,11.768,-172.815,-172.65)
            m.caja(x-.168,x+.168,9.,9.041,-172.922,-172.528)
        m.caja(2.676,7.237,9.089,10.497,-172.773,-172.619)
        m.objeto('Respaldo del punto de información',luz=1.169)
        J.panel('P2',-30.881,13.114,-173.61,ancho=7.349,giro=90,suelo=9.)
        J.panel('P2',10.286,13.326,-171.843,ancho=7.341,giro=-90,suelo=9.)
        J.panel('P2',24.718,13.474,-148.649,ancho=5.39,giro=-90,suelo=9.,reloj=True)
        J.espera('P2',18.422,9.,-148.48,filas=2,columnas=2,giro=0)
        for x,z in [(-18.558,-176.459),(-15.666,-171.847),(-6.928,-171.813),
                    (7.242,-169.645),(13.386,-166.805),(22.812,-148.67)]:
            if x>12. and z<-164.:
                continue
            objeto('papelera','P2',x,9.,z)
        # Jardineras, colocadas en el lateral que se ve desde la vía ocho.
        sitios=[(28.037,9.022,z,31*i,.771+.103*(i%4))
                for i,z in enumerate(np.linspace(-122.04,17.221,14))]
        sitios.extend([(x,9.,z,46,.772) for x,z in [(-29.111,-178.273),(8.64,-176.48),
                              (-31.358,-168.903),(12.716,-159.538),(22.963,-136.417)]])
        B.palma(sitios,maceta='ab-zocalo',semilla=923,frondas=10)
        m=Malla('ab-piedra')
        m.caja(30.963,31.521,9.,16.322,-154.577,19.65)
        m.mat='ab-verde'
        m.caja(30.778,31.549,11.913,12.732,-154.577,19.65)
        m.objeto('Trasdós de las instalaciones de larga distancia',luz=1.891)
        for z in np.arange(-100.,18.,39.468):
            J.placa('Abando Indalecio Prieto',12.601,14.666,z,6.338,.727,90,
                    fondo='ab-rotulo')
            J.placa('Abando Indalecio Prieto',30.709,12.015,z,6.338,.567,-90,
                    fondo='ab-verde')
        J.placa('7 – 8    Distantzia Luzea   ·   Larga Distancia',17.758,11.65,-156.874,
                8.168,.713,180,techo=16.247,fondo='ab-rotulo',doble=True)


def plaza_inferior():
    with capa(nivel='P0',parte='services'):
        J.panel('P0',-26.584,3.813,-196.594,ancho=7.514,giro=90,suelo=0.)
        J.panel('P0',-24.458,3.831,-162.423,ancho=5.46,giro=90,suelo=0.,reloj=True)
        J.panel('P0',6.339,3.782,-173.618,ancho=7.526,giro=-90,suelo=0.)
        for x in (-18.97,-11.214,-3.69):
            J.placa('Nasa   ·   Andenes',x,3.079,ZA+.437,4.771,.63,techo=3.817,
                    fondo='ab-rotulo',doble=True)
        for x in (-19.351,-16.441,-13.534,-9.443,-6.526,-3.608):
            objeto('banco-vestibulo','P0',x,.006,-198.583,0)
        for x,z in [(-20.815,-198.691),(-14.284,-193.013),(-2.141,-198.559),(-24.809,-182.985),
                    (4.842,-187.336),(13.987,-150.154),(-17.837,-142.882),(31.631,-132.253)]:
            objeto('papelera','P0',x,0.,z)
        for x,z,r in [(-18.613,-180.652,90),(-5.189,-181.886,-90)]:
            J.placa('Igogailua  ·  Ascensor',x,2.77,z,1.81,.443,
                    fondo='ab-rotulo',giro=0,techo=4.003)
        for x,z,g in [(-21.388,-165.381,0),(-8.596,-166.027,0),(-24.451,-139.164,90),
                      (-5.548,-150.641,90),(-5.548,-153.181,90)]:
            objeto('banco-vestibulo','P0',x,0.,z,g)
        B.palma([(x,0.,z,25*j,.81+.073*(j%3)) for j,(x,z) in enumerate([
             (-27.762,-188.641),(-17.708,-199.449),(-1.677,-188.198),(3.926,-180.722),
             (-15.847,-154.827),(-5.558,-148.761),(-24.781,-137.517),
             (30.184,-129.114),(6.129,-171.544)])],maceta='ab-zocalo',semilla=145)
    with capa(nivel='P1',parte='services'):
        J.placa('Vialia   ·   Dendak',-9.574,6.731,-182.042,5.989,.618,
                giro=180,techo=8.332,doble=True,fondo='ab-verde')
        for x,z in [(-17.346,-176.819),(-3.748,-181.911),(-4.512,-150.24),
                    (12.184,-150.248),(32.671,-139.207),(-20.168,-139.675)]:
            objeto('papelera','P1',x,4.5,z)
        J.espera('P1',-12.781,4.5,-170.28,filas=2,columnas=3,giro=0)


def farol():
    m=Malla('ab-ferro')
    m.torno([(0.,.02),(.224,.02),(.224,.122),(.182,.162),(.176,.618),
             (.135,.694),(.119,.929),(.079,1.189),(.056,4.816),(.115,4.914),
             (.107,5.001),(.192,5.092),(.213,5.14)],n=12)
    m.mat='opalo'
    O.bola(m,0.,5.409,0.,.304,n=12)
    m.mat='ab-ferro'
    m.torno([(.211,5.632),(.148,5.735),(.037,5.777),(.0,5.914)],n=12)
    return m.objeto('Farol de la plaza',luz=.534)


def calle():
    with capa(nivel='P0',parte='services'):
        for z in (-202.94,-196.99,-190.914,-184.842,-178.827,-172.741):
            objeto('taxi-bilbao','P0',-39.211,-.177,z,180)
        for z in np.arange(-202.,-158.36,2.561):
            if abs(z+189.94)>2.425:
                objeto('bolardo','P0',-37.474,-.019,z)
        for x in np.arange(-31.,12.,2.547):
            if abs(x+11.214)>7.51:
                objeto('bolardo','P0',x,-.013,-218.36)
        sitios=[(-37.45,-.023,z) for z in (-206.034,-180.114,-157.591,-134.81,-112.481,-89.417,-65.706)]
        sitios.extend([(x,-.023,-221.478) for x in (-27.182,1.528,15.754)])
        repetir(farol(),sitios)
        for x,y,z in sitios:
            luz_panel(x,y+5.079,z,.37,.37,lm=2843,color=(1.,.817,.57),visible=False)


def servicios():
    sala_superior()
    plaza_inferior()
    calle()



def citas():
    J.referencia('portada', 'La fachada de Hurtado de Amézaga', (-84.19, 1.743, -231.413),
                 (-34.331, 16.371, -191.608), 39.315, 'File:Bilbao_-_Estacion_de_Abando_08.jpg', 'i12')
    J.referencia('plaza', 'La plaza Circular', (-57.231, 1.663, -256.443),
                 (-10.131, 13.119, -211.679), 34.2, 'File:Plaza_Circular,_Bilbao_2.jpg', 'i54')
    J.referencia('torre', 'El cuerpo de los relojes', (-40.649, 1.74, -219.761),
                 (-30.351, 19.5, -209.179), 56, 'File:Ferrocarriles_del_Norte-_Geltokiko_eraikina,_dorretxoan_errematearekin_(ELDE20230142004).jpg', 'i45')
    J.referencia('patio', 'El patio de Vialia', (-13.587, 1.832, -187.983),
                 (-10.42, 8.068, -199.45), 78, 'File:Abando_inside.jpg', 'i1')
    J.referencia('vidriera', 'La vidriera de Abando', (-11.018, 10.627, -168.023),
                 (-11.06, 15.051, -179.59), 58.8, 'File:Ferrocarriles_del_Norte-_Estalkiaren_xehetasuna._Euskarri_makurra_(ELDE20230142103).jpg', 'i36')
    J.referencia('reloj', 'La esfera de la vidriera', (-11.063, 14.779, -172.387),
                 (-11.06, 17.093, -179.59), 42.2, 'File:Ferrocarriles_del_Norte-_Sarbide_nagusiko_zutabeak_(ELDE20230142158).jpg', '0i23', luces=True)
    J.referencia('oficios', 'Las ferrerías y el puerto', (-13.463, 13.318, -174.73),
                 (-13.66, 15.199, -179.59), 46.7, 'File:Bilbao_-_Estación_de_Abando-Indalecio_Prieto,_vidriera_1.jpg', '0i16', luces=True)
    J.referencia('mural', 'Los paneles emplomados', (-11.63, 10.713, -167.683),
                 (-11.08, 17.841, -179.59), 58, 'File:Bilbao_(Vizcaya)-Estación_de_Renfe_de_Abando_Indalecio_Prieto-Vidriera.jpg', '0i8', luces=True)
    J.referencia('vestibulo', 'Vestíbulo de la vidriera', (-0.471, 10.635, -160.9),
                 (-10.684, 15.891, -179.591), 51.6, 'File:Abando_vidriera_2011.jpg', '0i1', luces=True)
    J.referencia('tornos', 'Las líneas de Cercanías', (-16.58, 10.651, -157.731),
                 (-10.89, 14.37, -179.34), 46.2, 'File:Bilbao_-_Estación_de_Abando_Indalecio_Prieto_01.jpg', '0i14', luces=True)
    J.referencia('andenes', 'La nave de los andenes', (-11.25, 10.761, -171.118),
                 (-11.21, 15.423, -142.386), 51.9, 'File:Bilbao_-_Estacion_de_Abando_04.jpg', 'i9')
    J.referencia('cabecera', 'La salida de las vías 2 y 3', (-16.32, 10.513, -148.972),
                 (-15.114, 13.486, -91.671), 43.4, 'File:Estación_Abando_Indalecio-Prieto,_Bilbao.jpg', 'i30')
    J.referencia('cubierta', 'Bajo el lucernario', (-9.86, 9.514, -147.72),
                 (-10.871, 12.475, -77.134), 45.9, 'File:Ferrocarriles_del_Norte-_Geltokiaren_barrualdea_(ELDE20230142066).jpg', 'i39')
    J.referencia('luz', 'Roblones y pavés', (-16.472, 19.386, -76.56),
                 (-11.944, 28.08, -70.825), 35.9, 'File:Ferrocarriles_del_Norte-_Geltokiaren_barrualdea_(ELDE20230142097).jpg', 'i42')
    J.referencia('via', 'Los montantes de la bóveda', (-3.864, 10.615, -18.483),
                 (-3.146, 15.336, 17.546), 47, 'File:Bilbao_-_Estacion_de_Abando_14.jpg', 'i15')
    J.referencia('salida', 'La embocadura de la nave', (22.17, 10.716, 94.358),
                 (-10.8, 16.341, 17.963), 25.7, 'File:Bilbao_Abando_16-07-2008_001.jpg', 'i21')
    J.referencia('lateral', 'Bajo las lamas del andén ocho', (24.941, 10.601, -94.171),
                 (20.224, 12.191, -57.102), 41.8, 'https://upload.wikimedia.org/wikipedia/commons/e/e7/Bilbao_-_Estaci%C3%B3n_de_Abando.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original', 'ba20')
    J.referencia('acceso', 'El pórtico occidental', (-57.72, 1.665, -197.036),
                 (-34.606, 11.513, -185.043), 54.7, 'https://upload.wikimedia.org/wikipedia/commons/9/90/Bilbao_-_Estacion_de_Abando_12.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original', 'ba14')
    J.referencia('galeria', 'Las galerías comerciales', (-18.98, 1.657, -196.368),
                 (-7.205, 5.992, -185.983), 41.5, 'https://upload.wikimedia.org/wikipedia/commons/1/1d/Bilbao_-_Estacion_de_Abando_07.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original', 'ba11')
    J.referencia('arco', 'El cordón del arco final', (-11.431, 12.134, 25.81),
                 (-11.281, 28.484, 19.67), 23.6, 'File:Ferrocarriles_del_Norte-_Erlojua_duen_beirate_bat_(ELDE20230142110).jpg', 'i33')
    J.referencia('haz', 'Aproximación desde el sur', (28.872, 25.102, 206.566),
                 (-5.332, 12.68, 19.8), 23.2, 'File:Ferrocarriles_del_Norte-_Trenbide-sarearen_xehetasuna,_geltokiko_estalkia_eta_Banco_de_Vizcaya_bankua_atzealdean_ikusten_direla_(ELDE20230141984).jpg', 'i48')
    hiru=('https://web.archive.org/web/20141208100225/https://www.hiru.com/'
          'arte/patrimonio-industrial/-/journal_content/56/10137/4631322')
    ria='https://www.bilbaoria2000.org/assets/media/revistas/br2000_08.pdf#page=21'
    pnoa=next(s['url'] for s in E.plano['sources'] if 'wms-inspire/pnoa' in s['url'])
    J.cotas([
        ('Ancho de la vidriera',15.,VANO),
        ('Altura de la vidriera en el eje del reloj',10.,ALTOV)
    ],hiru,'Gobierno Vasco, Hiru, ficha de patrimonio industrial «Bilboko geltokia». '
       'Cotas nominales de la pieza de la Unión de Artistas Vidrieros de Irún.')
    J.cotas([
        ('Alzado de Hurtado de Amézaga',234.,ZF-ZP)
    ],ria,'Bilbao Ría 2000, revista 8, p. 21, «La estación de Abando bajo una nueva luz». '
       'Longitud acumulada del alzado, incluido el edificio de administración.')
    J.cotas([
        ('Ancho exterior de la bóveda de los andenes',47.33,X1-X0),
        ('Ancho del frente a la plaza Circular',48.,XE-X0),
        ('Desarrollo del cuerpo de oficinas hasta la marquesina',38.67,ZC-ZP),
        ('Ancho del lucernario del patio',19.33,LINTERNA[2]-LINTERNA[0]),
        ('Fondo del lucernario del patio',16.33,LINTERNA[3]-LINTERNA[1]),
        ('Banda cenital de pavés de la nave',11.34,(X1-X0+.16)*10/42),
        ('Ancho total de la nave de larga distancia',27.33,40.186-12.417),
        ('Retranqueo de la cubierta de larga distancia',22.,-157.26-ZC),
    ],pnoa,'Ortofoto PNOA del IGN y CNIG, medición en planta con precisión aproximada de 1–3 m. '
       'Los vuelos y el cierre de la bóveda no se leen como planos de obra.')
    for nombre in ('Galería de acceso a Vialia','Enlace con el Metro','Pasillo de la plaza'):
        sala=next(r for r in E.plano['rooms'] if r['name']==nombre)
        pol=Polygon(sala['points'])
        x0,z0,x1,z1=pol.bounds
        real={'Galería de acceso a Vialia':44.66,'Enlace con el Metro':16.70,
              'Pasillo de la plaza':16.45}[nombre]
        medida('Extensión del itinerario · '+nombre,real,max(x1-x0,z1-z0),
               'https://www.openstreetmap.org/way/'+str(sala['osmWay']),
               'Envolvente del eje público de OpenStreetMap ensanchado para el juego. '
               'Se usa al delimitar el dibujo del pavimento. El ancho de paso es estimado.')
    for nombre,w,h in [('Cafetería',10.61,11.47),('Loterías',6.71,4.44),('Dulces',6.73,5.06)]:
        sala=next(r for r in E.plano['rooms'] if r['name']==nombre)
        x0,z0,x1,z1=Polygon(sala['points']).bounds
        J.cotas([
            ('Ancho de la parcela · '+nombre,w,x1-x0),
            ('Fondo de la parcela · '+nombre,h,z1-z0)
        ],'https://www.openstreetmap.org/way/'+str(sala['osmWay']),
           'Dimensiones de las parcelas del plano público en los ejes de la estación. '
           'Se traza el suelo sobre el polígono y se retranquean los escaparates.')
    for n in ('1','4','7','8'):
        t=E.vias[n]
        medida('Ancho de vía '+n,1.668,t['gauge']*.001,
               'https://www.openstreetmap.org/way/'+str(t['osmWay']),
               'Red de ancho ibérico, vía rectificada sobre el eje del plano.')
    E.notas.extend([
        'Edificio de Alfonso Fungairiño, 1948. Tres plantas públicas, dos hileras de doce '
        'soportes metálicos y pórtico de tres arcos según la descripción de Hiru. '
        'La referencia de los alzados es Bilbao Ría 2000, números 6 y 8, pp. 21–22.',
        'Interpretación original de la vidriera en 301 bastidores con pequeñas piezas de '
        'color. Se evocan el reloj, el escudo, la industria, los oficios y la ría. '
        'El dibujo, los dos frescos laterales, la escultura y los bajorrelieves son '
        'recreaciones del juego. El rótulo histórico se conserva en la testera.',
        'La huella y los itinerarios de Vialia proceden del plano público de OpenStreetMap y '
        'de la ortofoto del IGN. Los pisos a 4,50 y 9 m, el perfil de la cubierta, la '
        'estructura de las oficinas y los pormenores de comercios y mobiliario son aproximados.',
        'Las dos cabinas se centran visualmente a 0,88 y 1,44 m de los puntos del plano para '
        'dar paso a las escaleras. Se conservan las referencias de acceso. El número de '
        'tramos mecánicos y los vestíbulos se simplifican para el recorrido jugable.',
        'Los andenes curvos se han enderezado en los ejes de las ocho vías del plano del juego. '
        'No se representan dependencias internas ni las obras de la futura estación soterrada.'
    ])


def modela():
    global E
    E=estacion('13200')
    E.singular=True
    F.materiales()
    J.materiales()
    materiales()
    if toca('via'):
        via()
    if toca('naves'):
        naves()
    if toca('entrada'):
        entrada()
    if toca('vestibulo'):
        vestibulo()
    if toca('vidriera'):
        vidriera()
    if toca('fachada'):
        fachada()
    if toca('servicios'):
        servicios()
    O.agrupar_pequenos(943,28)
    citas()


if __name__ in ('estacion', '__main__'):
    modela()
