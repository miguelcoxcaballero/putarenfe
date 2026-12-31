"""València-Estació del Nord, edificio modernista de Demetri Ribes.

Se superpone el eje de la nave medido en la planta pública de la estación a
las secciones documentadas del arco. Los vértices del alzado histórico y los
vanos de la fábrica se han leído a escala. El detalle fino de la cerámica,
las luminarias y las zonas comerciales es una interpretación en volumen.

[UPV] L. Alcaide de Wandeleer y S. Ruiz Valiente (2026), La cubierta de la nave
      de andenes de la Estación del Norte de Valencia. Figuras 1, 6, 7, 9, 10, 16.
[OSM] Contornos de la planta pública y de los locales que figuran en 65000.json.
Los enlaces completos constan en citas() y se incluyen en la ficha publicada.
"""
import math
import os
import sys
import numpy as np
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from taller_est import *
import ferroviaria as F
import viajeros as J
import ornamento as O

SOLO=set(filter(None,os.environ.get('SOLO','').split(',')))
X=3.725                     # la nave no está centrada en la portada
ZN=-241.4                   # cierre de fábrica por el norte
Z0=ZN+15.625                # primer pórtico [UPV, figura 9]
Z1=Z0+11*16                 # duodécimo pórtico transversal
ZS=ZN+196.                  # cubierta, con el vuelo del testero
L=42.85/2                   # semiluz entre rótulas
D=44.8/2                    # ancho total acotado en planta [UPV, figura 9]
H=20.75                     # altura máxima del arco
X0,X1=-18.985,26.653        # frentes de los locales, coordenadas del plano
XF=.5                       # eje de la fachada a Xàtiva
ZF=-263.76                  # frente principal retranqueado entre torres
YF=11.66                    # cornisa, por proporción en el alzado
ZA, ZB=-258.98,-244.26       # caja del vestíbulo modernista


def toca(k):
    return not SOLO or k in SOLO


def materiales():
    # Mortero ocre, zócalo de cantería, madera y tonos de cerámica esmaltada.
    material_propio('nord-ocre','pintura',color=[.785,.597,.292],rug=[.54,.81],macro=.163)
    material_propio('nord-filete','pintura',color=[.888,.728,.436],rug=[.43,.68],macro=.118)
    material_propio('nord-gris','caliza',color=[.634,.578,.533],losa=[1.43,.54],junta=.011,
                    traba=.5,tono_losa=.132,rejunte=[.18,.15,.13],rug=[.48,.78])
    material_propio('nord-verde','acero-pintado',color=[.045,.111,.090],metal=.41,rug=[.22,.47],macro=.21)
    material_propio('nord-grafito','acero-pintado',color=[.074,.070,.057],metal=.52,rug=[.25,.48],macro=.22)
    material_propio('nord-hierro','acero-pintado',color=[.027,.049,.043],metal=.59,rug=[.29,.49],macro=.17)
    material_propio('nord-escama','pintura',color=[.254,.202,.162],losa=[.46,.337],junta=.012,
                    traba=.5,tono_losa=.17,rejunte=[.052,.049,.047],rug=[.49,.77],macro=.23)
    material_propio('nord-cobre','corten',color=[.101,.066,.048],rug=[.34,.66],macro=.18)
    material_propio('nord-patino','vidrio',color=[.242,.251,.277],opacidad=.78,transmite=.157,
                    rug=[.065,.118],media=[.072,.081,.097])
    material_propio('nord-luz','vidrio',color=[.577,.768,.674],opacidad=.416,transmite=.593,
                    rug=[.053,.111],media=[.183,.325,.264])
    material_propio('nord-linternon','vidrio',color=[.279,.778,.557],opacidad=.48,transmite=.59,
                    rug=[.083,.174],media=[.08,.23,.147])
    material_propio('nord-piedra','granito',color=[1.016,1.103,.995],losa=[.61,.61],junta=.004,
                    tono_losa=.043,rejunte=[.17,.16,.14],rug=[.145,.307],pisado=.23)
    material_propio('nord-pavimento','terrazo',color=[1.08,1.02,.92],losa=[.7,.7],junta=.004,
                    tono_losa=.069,rejunte=[.14,.13,.11],rug=[.093,.261],macro=.11)
    material_propio('nord-madera','madera',color=[.678,.365,.216],rug=[.18,.396],macro=.17)
    material_propio('nord-caoba','madera',color=[.463,.245,.164],rug=[.184,.352],macro=.174)
    material_propio('nord-mosaico','ceramica',color=[.895,.786,.670],losa=[.043,.038],junta=.002,
                    tono_losa=.091,rejunte=[.487,.411,.356],rug=[.16,.41],traba=.325)
    material_propio('nord-rosa','ceramica',color=[.785,.57,.45],losa=[.044,.041],junta=.002,
                    tono_losa=.186,rejunte=[.455,.361,.315],rug=[.135,.35],traba=.48)
    for k,color in (('esmeralda',[.021,.17,.092]),('jade',[.088,.342,.223]),
                    ('naranja',[.93,.268,.017]),('rubí',[.52,.045,.031]),
                    ('azul',[.033,.158,.281]),('amarillo',[.954,.598,.086]),
                    ('marfil',[.839,.783,.612]),('azahar',[.921,.878,.756])):
        material_propio('nord-'+k,'pintura',color=color,rug=[.121,.299],metal=.10,macro=.129)
    material_propio('nord-globo','lampara',color=[1.,.839,.56],brillo=5.1)
    material_propio('nord-cielo','pintura',color=[.528,.779,.861],rug=[.24,.39])
    material_propio('nord-esmalte','pintura',color=[1.,1.,1.],rug=[.132,.306],
                    metal=.104,macro=.129)


class Malla(O.Policromia):
    paleta=frozenset('nord-'+c for c in ('esmeralda','jade','naranja','rubí','azul',
                                       'amarillo','marfil','azahar','cielo'))
    esmalte='nord-esmalte'

# ------------------------------------------------------------ nave metálica
# Ordenadas de los nudos de media cercha, leídas gráficamente en la figura 16.
# Se normalizan la luz entre rótulas y la altura de clave a las cotas del texto.
# La flecha no se deduce de un semicírculo. La piecería forma una curva elíptica
# poligonal y el intradós se ensancha claramente al llegar al riñón.
XS=(0.,1.828,3.691,5.519,7.347,9.139,10.967,12.690,14.518,16.346,18.209,19.966,21.759)
XI=(*XS[:12],20.669)
YS=(H,20.614,20.375,20.034,19.592,19.046,18.365,17.615,16.695,15.605,14.378,12.845,11.21)
YI=(18.842,18.842,18.706,18.501,18.126,17.581,17.104,16.389,15.435,14.140,12.436,10.358,7.598)
BANDAS=[i*D/6 for i in range(7)]


def cota(x):
    return float(np.interp(abs(x), XS, YS))


def roblon(m,x,y,z,s,r=.02):
    """Cabeza esférica sobre placa. Simplificación de seis caras en el anillo."""
    borde=[(x+r*math.cos(a),y+r*math.sin(a),z)
           for a in np.linspace(0,math.tau,6,endpoint=False)]
    for p,q in zip(borde,borde[1:]+borde[:1]):
        m.cara([p,q,(x,y,z+s*r*.69)] if s==1 else [q,p,(x,y,z+s*r*.69)])


def pie_arco():
    """Arranque ciego de doble ala de 400 × 30 y alma de 11 mm."""
    m=Malla('nord-grafito')
    m.caja(-.428,.428,-.53,3.,-.0055,.0055,0,'-y +y')
    for s in (-1,1):
        m.caja(s*.422,s*.452,-.53,3.,-.20,.20,0,'-y +y')
        for t in (-1,1):
            m.caja(s*.345,s*.422,-.47,3.,t*.0055,t*.0135,0,'-y +y')
            m.caja(s*.414,s*.422,-.47,3.,t*.0135,t*.082,0,'-y +y')
            for i in range(15):
                roblon(m,s*.379,.16+.191*i,t*.014,t)
    m.mat='nord-hierro'
    for s in (-1,1):
        for h in (.09,2.88):
            m.caja(-.425,.425,h,h+.109,s*.014,s*.029,0)
            for x in np.linspace(-.37,.37,8):
                roblon(m,x,h+.052,s*.029,s)
    m.caja(-.494,.494,-.054,.074,-.271,.271,.006,'-y')
    for x in (-.232,.232):
        m.caja(x-.056,x+.056,.139,2.87,-.016,.016,0)
    return m.objeto('arranque de alma llena y platabandas roblonadas',luz=0)


def arco_principal():
    """Arco transversal entre andenes. Se conservan las cartelas, dos
    cordones en T y montantes y diagonales dobles de perfiles angulares."""
    m=Malla('nord-hierro')
    up=(0,0,1)
    # El canto radial apunta hacia fuera. Los espesores son los publicados.
    for s in (-1,1):
        ext=[(s*x,y,0.) for x,y in zip(XS,YS)]
        intr=[(s*x,y,0.) for x,y in zip(XI,YI)]
        for path,dir_ in ((ext+[(s*(L+.452),3.,0.)],s),
                          (intr+[(s*(L-.452),3.,0.)],-s)):
            T=[(dir_*a,b) for a,b in
               ((0.,-.20),(0.,.20),(-.03,.20),(-.03,.0055),
                (-.33,.0055),(-.33,-.0055),(-.03,-.0055),(-.03,-.20))]
            m.extruir(T,path,up)
        for i,(p,q) in enumerate(zip(ext,intr)):
            if (i or s>0) and i<12:
                barra(m,p,q,'2L80x8',up)
            if i:
                barra(m,p,intr[i-1],'2L80x8',up)
            if i and i<12:
                m.mat='nord-grafito'
                for t in (-1,1):
                    for (x,y,z),k in ((p,-1),(q,1)):
                        m.caja(x-.133,x+.133,y+k*.047,y+k*.255,t*.079,t*.087)
                        for d in (-1,1):
                            roblon(m,x+d*.088,y+k*.128,t*.087,t)
                m.mat='nord-hierro'
        zig=[intr[11],ext[-1],(s*21.825,8.783,0.),intr[-1],(s*21.848,6.432,0.),
             (s*20.78,5.468,0.),(s*21.86,4.611,0.),(s*20.864,3.762,0.),
             (s*(L+.42),3.03,0.)]
        for p,q in zip(zig[1:],zig[2:]):
            if abs(p[0]-q[0])>.18:
                barra(m,p,q,'2L80x8',up)
        barra(m,intr[11],zig[2],'2L80x8',up)
        barra(m,(s*(L-.44),3.,0.),(s*(L+.43),3.,0.),'2L80x8',up)
        barra(m,(s*(L-.44),3.,0.),(s*(L-.555),3.86,0.),'2L80x8',up)
    return m.objeto('arco elíptico de 42,85 metros',luz=0)


def pratt():
    """Viga-cercha longitudinal de 85 cm de canto por 16 m.
    Las diagonales cambian de dirección en el centro de cada vano."""
    m=Malla('nord-grafito')
    for y in (0.,-.85):
        barra(m,(0.,y,.085),(0.,y,15.915),'2L75x8')
    for i in range(17):
        z=max(.085,min(15.915,float(i)))
        barra(m,(0.,-.85,z),(0.,0.,z),'L50x6',(1,0,0))
        if i<16:
            y0,y1=((0.,-.85) if i<8 else (-.85,0.))
            barra(m,(0.,y0,z),(0.,y1,min(15.915,i+1.)),'L50x5',(1,0,0))
    return m.objeto('viga Pratt de acero laminado',luz=0)


def linternon():
    """Las 90 cerchas del linternón tienen un intervalo de dos metros."""
    w=BANDAS[1]
    y=cota(w)
    cima=H+2.30
    c=Malla('nord-verde')
    barra(c,(-w,H+.15,0.),(w,H+.15,0.),'2L75x8')
    for s in (-1,1):
        barra(c,(s*w,y+.05,0.),(s*w,cima-.94,0.),'2L75x8')
        barra(c,(s*w,cima-.94,0.),(0.,cima,0.),'UPN140')
        for i in range(4):
            x=w*i/4
            if i or s==1:
                barra(c,(s*x,H+.15,0.),(s*x,cima-.94*i/4,0.),'L50x6')
            barra(c,(s*x,H+.15,0.),(s*(x+w/4),cima-.94*(i+1)/4,0.),'L50x5')
    repetir(c.objeto('cercha triangular del linternón',luz=0),
            [(X,0.,Z0+2.*i) for i in range(90)])
    m=Malla('nord-hierro')
    z0,z1=Z0-.4,Z0+178.52
    for s in (-1,1):
        for d in (0.,.94):
            barra(m,(X+s*w,cima-d-.08,z0),(X+s*w,cima-d-.08,z1),'pletina105x151')
        barra(m,(X+s*w,y+.29,z0),(X+s*w,y+.29,z1),'caja95x188')
        m.mat='nord-linternon'
        m.cara([(X+s*w,y+.37,z0),(X+s*w,y+.37,z1),(X+s*w,cima-.92,z1),
                (X+s*w,cima-.92,z0)])
        for k in range(4):
            a=s*w*k/4
            b=s*w*(k+1)/4
            def h(d):
                return cima+.095-.94*abs(d)/w
            m.mat='nord-linternon' if k != 0 else 'nord-verde'
            m.cara([(X+a,h(a),z0),(X+a,h(a),z1),(X+b,h(b),z1),(X+b,h(b),z0)][::s])
            m.mat='nord-verde'
            barra(m,(X+b,h(b),z0),(X+b,h(b),z1),'pletina67x153')
        m.mat='nord-hierro'
    # Cruces de San Andrés sobre ambos laterales.
    b=Malla('nord-hierro')
    for x in (-w,w):
        for z,zz in ((0.,2.),(2.,0.)):
            barra(b,(x,H+.31,z),(x,cima-1.04,zz),'pletina14x47')
    repetir(b.objeto('arriostramiento del linternón',luz=0),
            [(X,0.,Z0+2*i) for i in range(89)])
    m.objeto('remates y paños del linternón',luz=0)


def faldon():
    """Faldón de un vano con sus correas curvas y paños altos acristalados."""
    m=Malla('nord-escama')
    for s in (-1,1):
        limites=sorted(set([*XS[1:],BANDAS[1],BANDAS[3]]))
        for a,b in zip(limites[:-1],limites[1:]):
            if b<=BANDAS[1]:
                continue
            bajo=a>=BANDAS[3]
            y0,y1=cota(a)+.246,cota(b)+.246
            q=[(s*a,y0,0.),(s*a,y0,16.),(s*b,y1,16.),(s*b,y1,0.)][::s]
            if bajo:
                m.mat='nord-escama'
                m.cara(q)
                m.mat='nord-cobre'
                m.cara([(x,y-.058,z) for x,y,z in q[::-1]])
            else:
                m.mat='nord-luz'
                m.cara(q)
        # Entrepiezas de correas. IPN 80 abajo, IPN 140 bajo el vidrio.
        m.mat='nord-grafito'
        for a,b,paso,seccion in ((BANDAS[1],BANDAS[3],2.,'H140x66x5.7x8.6'),
                                 (BANDAS[3],XS[-1],1.,'H80x42x3.9x5.9')):
            xs=[a]+[v for v in XS if a<v<b]+[b]
            for z in np.arange(0.,16.,paso):
                camino=[(s*x,cota(x)+.103,z) for x in xs]
                # Perfil con ala perpendicular al plano de la cercha.
                ipn=perfil(seccion)[0]
                m.extruir([(-s*j,i) for i,j in ipn],camino,arriba=(0,0,1))
        for j in np.linspace(BANDAS[1],XS[-1],18):
            barra(m,(s*j,cota(j)+.157,0.),(s*j,cota(j)+.157,16.),'pletina41x64')
        # Ventana corrida por encima de los pabellones de fábrica, con la
        # carpintería escalonada visible desde la cabecera de vías.
        x=s*XS[-1]
        m.mat='nord-luz'
        m.cara([(x,7.58,0.),(x,7.58,16.),(x,11.259,16.),(x,11.259,0.)])
        m.mat='nord-grafito'
        for z in np.arange(.0,16.,.8):
            m.caja(x-.045,x+.045,7.61,11.315,z-.028,z+.028)
        for h in (7.72,8.58,9.56,10.57,11.08):
            m.caja(x-.061,x+.061,h,h+.051,.0,16.,0,'-z +z')
        # Cierre perimetral en I y canalón de chapa de 8 mm.
        barra(m,(s*21.81,10.884,0.),(s*21.81,10.884,16.),'H600x200x10x15')
        m.extruir([(-.2,.23),(-.2,0.),(.2,0.),(.2,.23),(.192,.23),(.192,.008),
                   (-.192,.008),(-.192,.23)],[(s*22.114,11.003,0.),(s*22.114,11.003,16.)])
    return m.objeto('faldón con vidrio, escama y correas',luz=0)


def encuentro():
    """Medios arcos de esquina unidos al primer pórtico. El valor de envolvente
    es el menor entre el gálibo de la nave y la curva del cierre de cabecera."""
    m=Malla('nord-hierro')
    for s in (-1,1):
        p=[(X+s*x,y,Z0-(Z0-ZN)*x/XS[-1]) for x,y in zip(XS,YS)]
        q=[(X+s*x,y,Z0-(Z0-ZN)*x/XS[-1]) for x,y in zip(XI,YI)]
        p.extend([(X+s*(L+.45),3.,ZN)])
        q.extend([(X+s*(L-.45),3.,ZN+.43)])
        for camino in (p,q):
            m.extruir([(-.188,-.023),(.188,-.023),(.188,.023),(-.188,.023)],camino)
        for i in range(1,len(p)):
            barra(m,p[i],q[i-1],'2L75x8')
            barra(m,p[i],q[i],'2L75x8')
        # Tramos truncados de las vigas longitudinales, hasta el encuentro.
        for x in BANDAS[1:-1]:
            z=Z0-(Z0-ZN)*x/XS[-1]
            y=cota(x)
            for h in (y,y-.85):
                barra(m,(X+s*x,h,z),(X+s*x,h,Z0),'2L75x8')
            for a,b in zip(np.arange(z,Z0,1.),np.arange(z+1.,Z0+1.,1.)):
                barra(m,(X+s*x,y,a),(X+s*x,y-.85,min(b,Z0)),'L50x6',(1,0,0))
    # Arco del centro, la placa de anclaje y los dos IPN de 2,40 m sobre el reloj.
    p=[(X,y,Z0-(Z0-ZN)*x/XS[-1]) for x,y in zip(XS,YS)]
    q=[(X,y,Z0-(Z0-ZN)*x/XS[-1]) for x,y in zip(XI,YI)]
    q[-1]=(X,10.88,ZN+.42)
    for camino in (p,q):
        m.extruir([(-.20,-.03),(.20,-.03),(.20,.03),(-.20,.03)],camino)
    for i in range(1,len(p)):
        barra(m,p[i],q[i-1],'2L75x8')
        barra(m,p[i],q[i],'2L75x8')
    for z in (ZN+.079,ZN+.41):
        barra(m,(X-1.2,10.81,z),(X+1.2,10.81,z),'H240x106x8.7x13.1')
    m.caja(X-.47,X+.47,10.933,11.037,ZN-.061,ZN+.497,.008)
    # Unión central en araña, con pletinas radiales y tapajuntas.
    m.torno([(0.,18.562),(.535,18.562),(.695,18.71),(.695,18.932),
             (.361,19.14),(.361,20.63),(.57,20.71),(.57,20.87),(0.,20.87)],
            X,Z0,n=16)
    for i in range(12):
        t=i*math.tau/12
        q=(X+1.22*math.cos(t),19.53,Z0+1.22*math.sin(t))
        barra(m,(X,18.71,Z0),q,'L80x8')
    m.objeto('medios arcos y unión central en araña',luz=0)
    # Tres paños triangulares del extremo de la nave. El plano transversal
    # curvo nace sobre el muro de la fachada y la banda lateral sobre sus alas.
    m=Malla('nord-escama')
    for a,b in zip(XS,XS[1:]):
        z0,z1=Z0-(Z0-ZN)*a/XS[-1],Z0-(Z0-ZN)*b/XS[-1]
        x0,x1=X-a,X-b
        y0,y1=cota(a)+.224,cota(b)+.224
        paños=[[(x0,y0,z0),(x1,y1,z1),(X+b,y1,z1),(X+a,y0,z0)]]
        for s in (-1,1):
            paños.append([(X+s*a,y0,z0),(X+s*a,y0,Z0),
                          (X+s*b,y1,Z0),(X+s*b,y1,z1)][::s])
        for j,p in enumerate(paños):
            q=list(dict.fromkeys(p))
            if len(q)<3:
                continue
            # Hacia el exterior la normal apunta hacia arriba.
            if np.cross(np.subtract(q[1],q[0]),np.subtract(q[2],q[0]))[1]<0:
                q=q[::-1]
            m.mat='nord-escama' if a>=BANDAS[3] else 'nord-luz'
            m.cara(q)
            if m.mat=='nord-escama':
                m.mat='nord-cobre'
                m.cara([(x,y-.049,z) for x,y,z in q[::-1]])
    m.mat='nord-grafito'
    for s in (-1,1):
        for d in np.arange(1.,D,1.22):
            y=cota(d)+.098
            z=Z0-(Z0-ZN)*d/XS[-1]
            barra(m,(X+s*d,y,z),(X+s*d,y,Z0),'pletina55x84')
            barra(m,(X-s*d,y,z),(X+s*d,y,z),'pletina55x84')
    m.objeto('media bóveda en rincón de claustro',luz=0)


def techo():
    with capa(nivel='P0',parte='base',luz=0):
        pies=[(X+s*L,0.,z) for s in (-1,1) for z in [ZN]+[Z0+16*i for i in range(12)]]
        repetir(pie_arco(),pies)
    with capa(nivel='P0',parte='cover',luz=0):
        repetir(arco_principal(),[(X,0.,Z0+16*i) for i in range(12)])
        sitios=[(X+s,cota(s)-.076,Z0+16*i)
                for s in [-v for v in BANDAS[1:-1]]+[0.]+BANDAS[1:-1] for i in range(11)]
        repetir(pratt(),sitios)
        modulos=[(X,0.,Z0+16*i) for i in range(11)]
        modulos.append((X,0.,Z1,0.,(1.,1.,(ZS-Z1)/16.)))
        repetir(faldon(),modulos)
        linternon()
        encuentro()
        # Riostras del testero, del segundo vano y de las dos últimas crujías.
        m=Malla('nord-grafito')
        for s in (-1,1):
            for j in (1,9,10):
                for h,v in ((7.67,11.06),(11.06,7.67)):
                    if j==1 and h>8.:
                        continue
                    barra(m,(X+s*21.58,h,Z0+16*j),(X+s*21.58,v,Z0+16*(j+1)),
                          '2L75x8',(0,0,1))
            for j in (9,10):
                for a,b in zip(BANDAS[1:-1],BANDAS[2:]):
                    for t in (0,1):
                        z=Z0+16*j
                        barra(m,(X+s*a,cota(a)-.17,z+16*t),
                              (X+s*b,cota(b)-.17,z+16*(1-t)),'L75x8')
        m.objeto('cruces de San Andrés del extremo sur')
        for z in np.arange(Z0+7.,ZS,16.):
            for s in (-1,1):
                luz_panel(X+s*9.,14.08,z,7.09,11.6,lm=70000,color=(1.,.857,.687))


def via():
    """Seis vías largas bajo la marquesina y dos playas cortas a sus lados."""
    F.patio('P0')
    F.via('P0')
    F.andenes('P0',suelo='nord-piedra',ancho=.81)
    F.cabecera('P0',-190,'nord-piedra',X0,X1,-181.)
    # Los dos andenes de borde desembocan en el ala de Bailén y la de Alicante.
    # El corredor de la galería queda libre hasta las toperas de las vías cortas.
    alas=unary_union([
        box(-30.87,ZN,X0,-49.0),box(X1,ZN,35.53,-49.),
        box(-35.08,-146.07,-30.83,-129.28),
        box(X0,ZN,X1,-190.),box(X0,-190.,-15.4,-30.8),box(22.,-190.,X1,-23.8),
        box(-39.52,-49.,X0,-30.8),box(X1,-49.,35.56,-23.8)])
    plataformas=unary_union([F.zona_anden(a) for a in E.andenes])
    with capa(nivel='P0',parte='base'):
        F.losa(alas.difference(plataformas),0.,1.04,sup='nord-piedra',inf=None,
               nombre='testero y retornos de las dos alas laterales')
        for s in (-1,1):
            # Banda de latón junto a las juntas de dilatación del vestíbulo.
            for x in (X+s*6.084,X+s*18.155):
                caja(x,.001,-216.,.019,.002,50.,material='bronce',sin='-y',luz=0)
        for z in np.arange(-238.18,-192.,12.19):
            caja(X,.001,z,43.89,.002,.023,material='bronce',sin='-y',luz=0)
    # Bajo la nave los colgadores de la línea aérea se toman de la propia
    # estructura. Las diagonales del pórtico evitan un segundo arco opaco.
    def apoyos(z,xs):
        if z<ZS:
            return [X-L,X+L]
        if z<112.:
            return [-34.6,-17.5,9.45,33.08]
        if z<125.:
            return [-30.36,-15.4,9.45,33.08]
        if z<136.:
            return [-26.46,-10.9-3,9.45,33.08]
        return [-9.55,9.45,32.36]
    postes=F.catenaria('P0',paso=32.,origen=Z0+48.,alto=6.11,apoyos=apoyos)
    with capa(nivel='P0',parte='cover',luz=0):
        for c in E.cubiertas:
            if c.get('style')!='canopy':
                continue
            with marco(c['x'],c['z']):
                marquesina(c['d'],c['w'],4.71,paso=10.6,pilar_='HEB180',
                           vuelo=(.35,.124),pendiente=4.,material='nord-verde',
                           correas=5,bajo='chapa',cubierta='zinc')
    F.mobiliario('P0',postes,intervalo=79.,maximos=5,bancos=3,brazo=3.54,
                 mat='indicador-via')
    with capa(nivel='P0',parte='services',luz=0):
        # Cartelera horaria real del juego en el dintel sobre los accesos.
        J.panel('P0',4.,8.77,-203.65,11.23,180.,suelo=0.)
        J.panel('P0',4.,8.77,-203.32,11.23,0.,uso='llegadas',suelo=0.)
        m=Malla('nord-grafito')
        for s in (-1,1):
            for z in (-203.65,-203.32):
                barra(m,(4.+s*.45,6.14,z),(4.+s*5.45,8.61,z),'caja125x90')
            m.caja(4.+s*5.45-.114,4.+s*5.45+.114,0.,7.8,-203.63,-203.31)
        m.objeto('soporte de cartelería')
        for x in (-5.56,13.50):
            for z in (-201.09,-196.57):
                objeto('papelera','P0',x,0.,z)
        J.placa('Rodalies   ·   Cercanías',X,8.92,-219.77,7.17,.71,180.,
                fondo='nord-rubí',techo=18.62,doble=True)
        for x in (-14.1,21.64):
            J.placa('Eixida    ·    Salida',x,3.98,-208.78,4.52,.62,0.,
                    fondo='nord-esmeralda',techo=10.55,doble=False)
        # Expositores y mobiliario de espera junto a las toperas, dejando
        # libre el eje del acceso a Cercanías.
        for x in (-13.1,-3.0,9.5,22.):
            for z in (-188.1,-185.7):
                objeto('banco-anden','P0',x,0.,z,90. if x<0. else -90.)
            objeto('papelera','P0',x,0.,-189.79)

# ------------------------------------------------------------ calle de Xàtiva
# El frente se modela en coordenadas locales, cara pública hacia +Z. Los dos
# torreones sobresalen del paño central. Se lee el ritmo 5 + 3 + 5 del alzado.
A=4.78
B=27.27
PA=(B-A)/5
TORRE=B+4.326
ZT=-267.82
CT=ZT+4.34


def naranjas(m,x,y,z,r,frutas=4,base='nord-esmeralda'):
    """Racimo de azahar sobre el campo de azulejo."""
    for i in range(7):
        a=math.tau*i/7+.43
        m.mat=base if i%2 else 'nord-jade'
        O.hoja(m,x,y,z,r*3.35*math.cos(a),r*3.16*math.sin(a),1.63*r,.19)
    for i in range(frutas):
        a=math.tau*i/frutas+.19
        m.mat='nord-amarillo' if i==3 else 'nord-naranja'
        O.bola(m,x+1.04*r*math.cos(a),y+1.15*r*math.sin(a),z+.23*r,r*.83,n=7,radios=4)
    if r>.08:
        O.flor(m,x+1.57*r,y+1.8*r,z+.54*r,r*.62,5,
               borde='nord-marfil',corola='nord-azahar',centro='nord-amarillo')


def escudo(m,x,y,z,r,corona=False):
    """Cuatro palos rojos sobre fondo de oro en losange."""
    q=[(x,y-r),(x+r,y),(x,y+r),(x-r,y)]
    m.mat='bronce'
    m.extruir(q,[(0.,0.,z-.038),(0.,0.,z+.013)])
    for i in range(9):
        a,b=[(2*j/9-1)*r*.965 for j in (i,i+1)]
        m.mat='nord-rubí' if i%2 else 'nord-amarillo'
        ya,yb=r-abs(a),r-abs(b)
        m.cara([(x+a,y-ya,z+.017),(x+b,y-yb,z+.017),
                (x+b,y+yb,z+.017),(x+a,y+ya,z+.017)])
    if not corona:
        return
    m.mat='nord-rubí'
    for s in (-1,1):
        a=x+s*.84*r
        b=x+s*1.40*r
        m.caja(a-.078*r,a+.078*r,y-.96*r,y+.57*r,z-.087,z-.053)
        m.caja(min(a,b)-.078*r,max(a,b)+.078*r,y-.99*r,y-.803*r,z-.085,z-.021)
        m.caja(a-.11*r,a+.11*r,y+.51*r,y+.59*r,z-.062,z-.018)
        for i in (-1,0,1):
            O.bola(m,a+i*.085*r,y+.635*r,z-.042,r*.039,n=7)
    for s in (-1,1):
        m.mat='bronce'
        O.curva(m,[(x-.38*r,y+r*(1.+s*.05),z+.04),
                   (x,y+r*(1.09+s*.05),z+.057),
                   (x+.38*r,y+r*(1.+s*.05),z+.04)],r*.067)
    for i in range(-2,3):
        m.mat='nord-rubí'
        O.bola(m,x+i*.163*r,y+(1.211-.041*abs(i))*r,z+.031,.103*r,n=8,alto=.146*r)
        m.mat='bronce'
        O.bola(m,x+i*.163*r,y+(1.272-.041*abs(i))*r,z+.099,.048*r,n=7)


def aguja(m,x,y,z,w,altura,decorada=False):
    """Pilastra de sección escalonada, capitel y remate almenado."""
    h=y+altura
    m.mat='nord-ocre'
    m.caja(x-w*.5,x+w*.5,y,h-.05,z-.44*w,z+.42*w)
    m.mat='nord-filete'
    m.caja(x-w*.606,x+w*.606,h-.106,h+.024,z-.56*w,z+.53*w)
    m.caja(x-w*.55,x+w*.55,h+.024,h+.11,z-.53*w,z+.51*w)
    for j in (-1,1):
        a=x+j*w*.451
        m.caja(a-.083*w,a+.083*w,y+.09,h-.139,z+.37*w,z+.57*w)
        m.caja(a-.147*w,a+.146*w,h+.089,h+.436*w,z+.05*w,z+.54*w)
    m.mat='nord-rubí'
    O.flor(m,x,h+.24*w,z+.437*w,.17*w,5,borde='nord-jade',corola='nord-rubí')
    if decorada:
        m.mat='nord-esmeralda'
        m.caja(x-.044,x+.044,y+.17,h-.19,z+.424*w,z+.497*w)
        for j in range(8):
            y1=y+.29+j*(altura-.89)/8
            m.mat='nord-jade'
            O.hoja(m,x,y1,z+.505*w,(-1)**j*.094,.134,.077)
        escudo(m,x,h-.312,z+.608*w,.229*w)


def aguila():
    """Águila de bronce, esfera dorada y banda inclinada del cuerpo central."""
    m=Malla('bronce')
    m.torno([(.48,16.98),(.48,17.13),(.295,17.16),(.236,17.33),(.21,17.45)],
            0.,.333,16)
    O.bola(m,0.,17.88,.333,.528,n=22)
    m.mat='nord-cielo'
    def f(u,v):
        b=math.tau*u
        a=.33*math.sin(b)-.12+.223*v
        return (.536*math.sin(b)*math.cos(a),17.88+.536*math.sin(a),
                .333+.536*math.cos(b)*math.cos(a))
    m.rejilla(f,28,2)
    m.mat='nord-grafito'
    # Cuerpo, cuello y cabeza inclinados y modelados por secciones elípticas.
    cuerpo=[(18.27,.063,.071,.226),(18.39,.154,.181,.319),
            (18.57,.196,.231,.436),(18.82,.169,.175,.587),
            (18.931,.112,.129,.716),(19.108,.114,.122,.76),
            (19.15,.049,.052,.77)]
    for (y,r,a,z),(h,t,b,w) in zip(cuerpo,cuerpo[1:]):
        m.rejilla(lambda u,v: (((1-v)*r+v*t)*math.sin(u*math.tau),
                 y+v*(h-y),z+v*(w-z)+((1-v)*a+v*b)*math.cos(u*math.tau)),14,1)
    for i in (-1,1):
        barra(m,(i*.116,18.336,.567),(i*.065,18.517,.514),'tubo44:7')
        m.mat='bronce'
        O.bola(m,.102*i,19.05,.786,.021,n=6)
        m.mat='nord-grafito'
        # Dos planos de plumas tanto en el extradós como en el intradós.
        for j in range(12):
            u=(j+.52)/12
            x=.107+u*1.16
            y=18.806+.64*math.sin(1.05*u)-.179*u
            z=.526-.456*u
            d=.707-.24*u
            q=[(i*(x-.122),y-.046,z+.065),(i*(x+.021),y+.062,z+.095),
               (i*(x+.221),y-d*.53,z-.24),(i*(x+.38),y-d*.97,z-.341),
               (i*(x+.164),y-d*.87,z-.312)]
            centro=(i*(x+.071),y-.179,z-.075)
            for a,b in zip(q,q[1:]+q[:1]):
                m.cara([a,b,centro][::i])
            m.cara(q[::-i])
            barra(m,(i*x,y,z+.077),(i*(x+.118),y-.134,z+.021),'tubo19:6')
    m.mat='bronce'
    m.extruir([(0.,-.051),(.059,.026),(0.,.058),(-.059,.026)],
              [(0.,19.03,.82),(0.,19.03,.911),(0.,18.982,.965)])
    m.objeto('águila sobre la esfera inclinada',luz=0)


def paneles():
    """Dos paneles de mosaico policromo y medallones a los lados de la puerta."""
    m=Malla('nord-filete')
    m.caja(-.571,.571,2.18,5.854,-.016,.093,.017)
    m.mat='nord-mosaico'
    m.caja(-.467,.467,2.6,5.106,.084,.104)
    for s in (-1,1):
        m.mat='bronce'
        m.caja(s*.474-.011,s*.474+.011,2.57,5.11,.105,.122)
        naranjas(m,s*.387,5.68,.125,.061)
        O.flor(m,s*.485,2.416,.119,.099,corola='nord-azul')
    m.mat='nord-rosa'
    O.disco(m,0.,4.768,.108,.396,.346)
    m.mat='nord-azul'
    m.cara([(-.435,3.8,.11),(.435,3.77,.11),(.435,4.52,.11),
            (.0,4.659,.11),(-.435,4.545,.11)])
    for j in range(2):
        m.mat='nord-jade' if j==0 else 'nord-esmeralda'
        m.cara([(-.447,3.04-j*.23,.111+j*.002),(.447,2.89-j*.14,.111+j*.002),
                (.447,3.665-j*.19,.111+j*.002),(.064,3.816-j*.28,.111+j*.002),
                (-.447,3.931-j*.227,.111+j*.002)])
        naranjas(m,(-1)**j*.203,3.185+j*.27,.127,.067)
    m.mat='nord-marfil'
    m.cara([(-.139,4.08,.121),(.193,4.08,.121),(.067,4.327,.121)])
    O.flor(m,0.,5.381,.117,.258,7,corola='nord-rubí')
    return m.objeto('medallón de mosaico y cerámica en relieve',luz=0)


def portada():
    """Portada del reloj y su vano con carpintería de madera."""
    huecos=[puerta(A,2.92,5.53,arco=.32,hojas=3,travesanos=4,material='nord-caoba',
                   vidrio='nord-patino',seccion=.135)]
    for u in (-3.46,-1.254,0.,1.254,3.46):
        huecos.append(ventana(A+u,.838,2.393,7.88,hojas=1,travesanos=1,
                              material='nord-caoba',vidrio='nord-patino',seccion=.084))
    perfil=[(A+u,h) for u,h,_ in O.segmento(0,14.18,0,5.07,2.05)[::-1]]
    perfil=[(0.,11.87),(1.07,11.87),(1.07,12.84),(2.09,12.84)]+perfil+[
            (2*A-2.09,12.84),(2*A-1.07,12.84),(2*A-1.07,11.87),(2*A,11.87)]
    muro((-A,0.),(A,0.),0.,16.23,.7,huecos,'nord-ocre',material_int='nord-rosa',
         zocalo=(1.74,'nord-gris'),perfil_sup=perfil,nombre='portada de Xàtiva',luz=3)
    # Dos quiebros resuelven el vuelo de la portada respecto al frente lateral.
    for s in (-1,1):
        caja(s*(A-.16),0.,-.60,.32,11.66,1.22,material='nord-ocre')
    repetir(paneles(),[(-3.468,0.,0.),(3.468,0.,0.)])
    m=Malla('nord-caoba')
    for s in (-1,1):
        for u in (.645,1.36):
            m.caja(u*s-.043,u*s+.043,.026,4.965,-.105,.061,.009)
        for h in (.116,1.017,3.704,4.93):
            m.caja(min(0.,s*1.468),max(0.,s*1.468),h,h+.118,-.098,.041)
        for i in range(1,12):
            u=i*.119*s
            m.caja(u-.008,u+.008,1.137,3.701,-.036,-.02)
            m.caja(u-.012,u+.012,.151,.992,-.058,-.017)
        m.mat='nord-caoba'
    m.mat='nord-filete'
    O.ceja(m,0.,5.21,.081,2.96,.32,.147,.152)
    for y,h,d in ((1.497,.104,.057),(1.64,.077,.089),(5.986,.124,.144),
                  (6.6,.234,.191),(6.912,.079,.114),(7.7,.064,.092)):
        if y<5.53:
            continue
        m.caja(-A,A,y,y+h,-.009,d)
    # Cintas de cerámica verde con pequeños motivos de naranjas.
    for y,h in ((6.12,.425),(7.126,.31)):
        m.mat='nord-esmeralda'
        m.caja(-A,A,y,y+h,.002,.071)
        for u in np.linspace(-4.3,4.3,14):
            naranjas(m,u,y+.5*h,.085,.048)
    for s in (-1,1):
        for u,h in ((2.204,15.57),(4.38,13.95)):
            x=s*u
            m.mat='nord-gris'
            m.caja(x-.466,x+.466,0.,.706,.0,.58,.021)
            m.caja(x-.416,x+.416,.702,1.63,.0,.517,.011)
            m.caja(x-.469,x+.469,1.621,1.78,-.054,.579,.009)
            aguja(m,x,1.779,.12,.758,h-1.779)
            escudo(m,x,h-.554,.548,.238)
            m.mat='nord-esmeralda'
            m.caja(x-.064,x+.064,h-2.804,h-.676,.419,.51)
            for i in range(10):
                m.mat='nord-rubí'
                O.hoja(m,x,h-2.667+i*.177,.522,(-1)**i*.086,.135,.117)
            m.mat='nord-filete'
            m.caja(x-.427,x+.427,11.28,12.18,-.099,.579)
        for u in (3.45,1.255):
            m.mat='nord-grafito'
            m.caja(s*u-.481,s*u+.481,10.281,10.452,.006,.144)
    # El reloj va inscrito en una arcada concéntrica escalonada.
    m.mat='nord-filete'
    m.caja(-1.961,1.961,10.451,11.297,.004,.191,.012)
    m.mat='nord-grafito'
    F.texto(m,'ESTACIÓ DEL NORD',0.,10.736,.214,.296,3.672,serif=True,extrude=.046)
    m.mat='nord-esmeralda'
    m.caja(-1.082,1.082,11.524,12.952,.032,.141)
    O.disco(m,0.,13.027,.149,1.091,n=32)
    for u in (-1.62,-1.085,-.507,.507,1.085,1.62):
        naranjas(m,u,11.739,.161,.078)
    for r,e,d,mat in ((1.448,.362,.28,'nord-filete'),(1.911,.23,.17,'nord-ocre'),
                      (2.151,.41,.136,'nord-esmeralda'),(2.574,.17,.412,'nord-filete')):
        m.mat=mat
        for s in (-1,1):
            m.caja(s*r-.5*e,s*r+.5*e,11.24,13.168,-.024,d)
        O.anillo(m,0.,13.167,d*.5,r,e,d,0.,math.pi,n=26)
    for a in np.linspace(.139,math.pi-.139,10):
        naranjas(m,2.31*math.cos(a),13.17+2.31*math.sin(a),.181,.056)
    m.mat='nord-filete'
    for y,w,h in ((15.286,.453,.77),(15.956,.653,.572),(16.43,.843,.178),
                  (16.606,.597,.184),(16.786,.811,.189)):
        m.caja(-w/2,w/2,y,y+h,-.348,.628,.012)
    escudo(m,0.,16.121,.695,.157)
    m.objeto('frontispicio y cintas de azulejo',luz=0)
    J.reloj('P0',0.,13.03,.306,.976,aro='nord-grafito',fondo='nord-marfil')
    aguila()
    m=Malla('bronce')
    for s in (-1,0,1):
        barra(m,(s*.133,7.201,.24),(s*.748,10.367,1.223),'tubo43:8')
        O.bola(m,s*.748,10.367,1.223,.049,n=9)
        bandas=(('nord-azul',1.),) if s==1 else (
            (('nord-rubí',.245),('nord-amarillo',.51),('nord-rubí',.245)) if s==0 else
            tuple(('nord-azul',.172) if j==0 else
                  ('nord-rubí' if j%2 else 'nord-amarillo',.092) for j in range(10)))
        a=0.
        for mat,h in bandas:
            def pico(u,v):
                f=a+h*v
                return (s*(.752+u*.242-f*.162)+(.257+.283*s*u)*u+.062*math.sin(8*u-3*f),
                        10.214-.826*f-u*1.78,.728+.455*(1.-f)+.291*u+.077*math.cos(10*u+f))
            m.mat=mat
            m.rejilla(pico,7,2)
            m.rejilla(pico,7,2,haz=False)
            a+=h
        m.mat='bronce'
    m.objeto('banderas plegadas junto al reloj',luz=0)


def balaustre_torre():
    """Contrafuerte vertical del ochavo y pináculo coronado por hojas de bronce."""
    m=Malla('nord-gris')
    def prisma(y,h,a,b,material,bisel=0.):
        m.mat=material
        m.caja(-a,a,y,y+h,-b,b,bisel)
    prisma(-.162,.793,.772,.673,'nord-gris')
    prisma(.625,.937,.66,.639,'nord-gris')
    prisma(1.547,.184,.782,.67,'nord-gris')
    prisma(1.727,15.92,.687,.451,'nord-ocre')
    prisma(1.757,15.997,.39,.538,'nord-filete')
    prisma(14.532,4.87,.619,.596,'nord-ocre')
    prisma(18.084,1.416,.792,.708,'nord-filete')
    prisma(19.495,.257,.834,.763,'nord-ocre')
    prisma(19.745,.106,.881,.791,'nord-filete')
    prisma(19.848,.205,.797,.742,'nord-ocre')
    prisma(20.049,.452,.594,.584,'nord-filete')
    m.mat='nord-jade'
    for s in (-1,1):
        m.caja(s*.183-.044,s*.183+.044,14.661,18.091,.592,.613)
        m.caja(s*.727-.07,s*.727+.07,17.941,19.293,.484,.756)
    escudo(m,0.,18.876,.726,.339)
    for i in range(-2,3):
        O.flor(m,.27*i,19.617,.785,.102,5,corola='nord-jade')
    for s in (-1,1):
        m.mat='nord-jade'
        for i in range(-2,3):
            O.hoja(m,.255*i,19.879,.787,s*.144,.333,.235)
        m.mat='nord-filete'
        m.caja(s*.48-.143,s*.48+.143,19.814,20.515,.483,.701)
        naranjas(m,.494*s,20.203,.721,.079)
    m.mat='nord-ocre'
    for h in (6.09,14.62):
        prisma(h,.16,.743,.591,'nord-ocre')
        prisma(h+.155,.154,.754,.648,'nord-filete')
    return m.objeto('pilastra y remate en ochavo de las torres',luz=1)


def remate_torre():
    """Campo de azulejo con el escudo de la ciudad y la estrella ferroviaria."""
    m=Malla('nord-esmeralda')
    m.caja(-3.645,3.645,15.457,17.361,-.045,.019)
    m.caja(-3.747,3.747,17.72,17.992,-.186,.066)
    m.caja(-1.3,1.3,18.105,18.265,-.118,.137)
    for s in (-1,1):
        for u in (1.082,1.625,2.193,2.746):
            for h in (15.748,16.226,16.732,17.097):
                naranjas(m,s*u,h,.104,.124)
        for h in np.arange(15.676,17.312,.327):
            naranjas(m,s*.796,h,.152,.106,4)
        m.mat='nord-filete'
        a=s*1.316
        m.caja(a-.117,a+.117,14.995,19.274,-.097,.235)
        m.caja(a-.198,a+.198,19.269,19.365,-.111,.264)
        m.caja(a-.161,a+.161,19.363,19.861,-.081,.249)
        m.mat='nord-rubí'
        for j in (-1,0,1):
            m.caja(a+j*.093-.018,a+j*.093+.018,19.438,19.742,.236,.258)
    escudo(m,0.,16.323,.206,.822,True)
    m.mat='nord-filete'
    m.caja(-3.613,3.613,15.048,15.225,-.16,.183)
    m.caja(-3.613,3.613,17.508,17.686,-.112,.17)
    m.caja(-1.196,1.196,19.225,19.356,-.129,.226)
    m.mat='nord-rubí'
    O.estrella(m,0.,18.762,.009,.368,.057)
    m.mat='nord-jade'
    for a in np.arange(-3.25,3.26,.246):
        O.hoja(m,a,17.769,.127,.154,.183,.143)
    return m.objeto('escudo valenciano en las torres',luz=0)


def cornisa_baja(m,centro,ancho):
    u,v=centro-.5*ancho,centro+.5*ancho
    m.mat='nord-esmeralda'
    m.caja(u,v,5.823,6.248,-.012,.025)
    for y,h,d in ((6.263,.188,.128),(6.51,.118,.165),(7.657,.081,.138)):
        m.mat='nord-filete'
        m.caja(u,v,y,y+h,-.007,d)
    m.mat='nord-ocre'
    m.caja(centro-.144,centro+.144,5.12,6.169,.007,.158)
    for j in (-1.,1.):
        m.mat='nord-filete'
        x=centro+j*.207
        m.caja(x-.058,x+.058,5.337,6.159,.006,.178)
        m.mat='nord-rubí'
        O.disco(m,x,5.848,.185,.049)
    O.flor(m,centro,6.114,.206,.164,5,corola='nord-jade')
    m.mat='nord-rubí'
    for x in np.linspace(u+.239,v-.239,11):
        if abs(x-centro)<.388:
            continue
        O.disco(m,x,6.03,.038,.071,n=7)
        m.mat='nord-amarillo' if m.mat=='nord-rubí' else 'nord-rubí'


def ventanas_modernistas(m,u,h,w):
    m.mat='nord-esmeralda'
    m.caja(u-w*.511,u+w*.511,h-.547,h-.164,-.006,.044)
    for a in np.linspace(-w*.376,w*.376,max(2,round(w/.399))):
        x=u+a
        m.mat='nord-marfil'
        m.cara([(x-.112,h-.354,.052),(x,h-.471,.052),
                (x+.112,h-.354,.052),(x,h-.232,.052)])
    m.mat='nord-filete'
    m.caja(u-w*.571,u+w*.571,h-.119,h-.013,-.009,.12)
    m.mat='nord-grafito'
    m.caja(u-w*.564,u+w*.564,h+2.344,h+2.483,-.054,.211)
    for s in (-1.,1.):
        x=u+s*w*.451
        m.caja(x-.057,x+.057,h+2.22,h+2.51,.006,.221)


def muro_torre():
    """Cuerpo superior de los torreones. Los huecos se abren en espesor real."""
    a=4.326
    quiebro=[(0.,18.111),(a-1.42,18.676),(a-1.42,19.278),(a+1.42,19.278),
             (a+1.42,18.676),(a*2,18.111)]
    huecos=[ventana(a+u,w,2.36,h-6.64,hojas=2 if w>1.3 else 1,travesanos=1,
                    material='nord-caoba',vidrio='nord-patino',seccion=.08)
            for u,w in ((-2.385,.728),(0.,1.82),(2.385,.728)) for h in (7.842,11.488)]
    g=muro((-a,0.),(a,0.),6.64,19.278,.392,huecos,'nord-ocre',
           perfil_sup=[(x,y-6.64) for x,y in quiebro],nombre='cuerpo alto de los torreones',luz=2)
    m=Malla('nord-filete')
    for u,w in ((-2.385,.728),(0.,1.82),(2.385,.728)):
        for h in (7.842,11.488):
            ventanas_modernistas(m,u,h,w)
    for yy,h,d in ((6.697,.147,.117),(11.015,.082,.129),(14.456,.177,.195),
                   (14.893,.148,.166)):
        m.mat='nord-filete'
        m.caja(-a,a,yy,yy+h,-.008,d)
    for s in (-1,1):
        u=s*1.481
        m.caja(u-.111,u+.111,6.754,14.879,-.008,.141)
    g+=m.objeto('cornisas de los torreones',luz=0)
    return g


def torre_base():
    a=4.326
    huecos=[ventana(a+u,w,3.224,2.045,arco=.241 if abs(u)<.01 else 0.,
                    hojas=3 if w>1.3 else 1,travesanos=2,material='nord-caoba',
                    vidrio='nord-patino',seccion=.085)
            for u,w in ((-2.22,.961),(0.,2.024),(2.22,.961))]
    g=muro((-a,0.),(a,0.),-.021,6.64,.441,huecos,'nord-ocre',material_int='nord-rosa',
           zocalo=(1.74,'nord-gris'),nombre='zócalo de torre',luz=2)
    m=Malla('nord-filete')
    for u in (-2.828,0.,2.828):
        cornisa_baja(m,u,2.825)
    g+=m.objeto('guardapolvos del zócalo de torre',luz=0)
    return g


def torres():
    centros=[XF+s*TORRE for s in (-1,1)]
    caras=[(x+dx*4.326,0.,CT+dz*4.326,g) for x in centros
           for dx,dz,g in ((1,0,90),(0,-1,180),(-1,0,-90),(0,1,0))]
    with capa(nivel='P0',parte='cover',luz=1):
        repetir(muro_torre(),caras)
        repetir(remate_torre(),caras)
        repetir(balaustre_torre(),[(u+s*3.958,0.,CT+j*3.958,math.degrees(math.atan2(s,j)))
                                    for u in centros for s in (-1,1) for j in (-1,1)])
        repetir(torre_base(),[q for q in caras if q[3]==180 or q[3]*(q[0]-XF)>0 and q[3]!=180])
        for x in centros:
            for yy,mat in ((6.33,'yeso'),(11.04,'nord-grafito'),(17.78,'zinc')):
                caja(x,yy,CT,8.107,.249,8.107,material=mat)
            caja(x,17.941,CT,6.161,.247,6.174,material='zinc')
            # La banda del vestíbulo se prolonga bajo el ala de cada torre.
            for s in (-1,1):
                caja(x+s*4.147,0.,CT+2.55,.381,6.642,3.52,material='nord-ocre')
    # Muro medianero hacia el vestíbulo con vano real para información.
    with capa(nivel='P0',parte='base'):
        for x in centros:
            mu=x+4.326 if x<0. else x-4.326
            with marco(mu,CT,90 if x<0. else -90.):
                muro((-4.326,0.),(4.326,0.),0.,6.637,.32,
                     [puerta(4.326,2.627,3.269,abierta=True,arco=.202)],
                     'nord-ocre',material_int='nord-rosa',zocalo=(1.118,'nord-gris'))
                J.puerta('P0',0.,0.,-.319,2.598,2.987,mat='nord-caoba')
                J.placa('Turisme' if x<0. else 'Informació',0.,3.628,.076,2.862,.413)
            caja(x,0.,CT+4.182,8.642,6.66,.319,material='nord-mosaico')


def frente_vano(abierto=True):
    """Crujía del alzado, con ventana geminada y tímpano acristalado."""
    c=PA/2
    vanos=[ventana(c+s*.683,1.028,2.359,7.838,hojas=2,travesanos=1,
                   material='nord-caoba',vidrio='nord-patino',seccion=.069)
           for s in (-1,1)]
    vanos.append(puerta(c,2.617,5.19,abierta=abierto,arco=.319,hojas=3,travesanos=4,
                        material='nord-caoba',vidrio='nord-patino',seccion=.078))
    g=muro((-c,0.),(c,0.),0.,YF,.481,vanos,'nord-ocre',material_int='nord-rosa',
           zocalo=(1.749,'nord-gris'),nombre='ventanas geminadas de la entrada',luz=2)
    m=Malla('nord-ocre')
    if abierto:
        g+=muro((-1.311,-.094),(1.311,-.094),3.51,5.19,.16,[
                ventana(1.311,2.537,1.589,.046,arco=.313,hojas=4,travesanos=1,
                        material='nord-caoba',vidrio='nord-patino',seccion=.071)],
                'nord-caoba',bisel=.0,nombre='montante de la puerta',luz=0)
        m.mat='nord-caoba'
        for s in (-1,1):
            m.caja(s*1.255-.067,s*1.255+.067,.006,3.562,-.286,-.094,.008)
        m.caja(-1.314,1.314,3.426,3.511,-.29,-.079,.012)
    cornisa_baja(m,0.,PA)
    for s in (-1,1):
        ventanas_modernistas(m,s*.683,7.838,1.026)
    m.mat='nord-filete'
    m.caja(-c,c,10.918,11.239,-.113,.168)
    m.caja(-c,c,11.244,11.375,-.154,.218)
    m.mat='nord-ocre'
    perfil=[(-c,11.346),(.022+c,11.346),(.022+c,12.556),(0.,12.128),(-c,12.556)]
    m.extruir(perfil,[(0.,0.,-.489),(0.,0.,.019)])
    m.mat='nord-esmeralda'
    m.caja(-c,c,11.593,11.757,-.011,.036)
    for s in (-1,1):
        O.flor(m,1.083*s,12.019,.043,.208,7,corola='nord-rubí')
        naranjas(m,s*.559,11.666,.071,.047)
    aguja(m,0.,10.981,.149,.34,1.768)
    g+=m.objeto('florones y grecas de la cornisa',luz=0)
    return g


def separador_vanos():
    m=Malla('nord-ocre')
    m.caja(-.188,.188,5.827,11.736,-.015,.185)
    for h,d,w in ((5.636,.321,.544),(6.32,.262,.376),(6.486,.314,.455),
                  (11.01,.219,.48),(11.287,.293,.51)):
        m.caja(-w/2,w/2,h,h+.159,-.026,d)
    aguja(m,0.,11.37,.154,.552,2.29,True)
    m.mat='nord-verde'
    O.flor(m,0.,5.828,.328,.241,5,corola='nord-jade',centro='bronce')
    return m.objeto('parteluz de las crujías',luz=0)


def canopy_nord():
    """Marquesina de voladizo corto y ménsula de forja en espiral."""
    m=Malla('nord-hierro')
    # Nervio en el plano yz. El montante no entra en el gálibo de viajeros.
    for p,q,sec in (((0.,2.916,.148),(0.,4.47,.148),'caja107x116'),
                    ((0.,4.22,.156),(0.,4.09,3.302),'H130x78x6x8'),
                    ((0.,3.07,.15),(0.,4.098,1.639),'tubo64:8'),
                    ((0.,4.25,.148),(0.,4.953,3.217),'tubo25:6')):
        barra(m,p,q,sec,arriba=(1.,0.,0.))
    for u,y,r in ((.687,3.767,.361),(1.608,3.934,.147),(2.41,4.432,.158)):
        t=[(0.,y+r*(1-.83*a)*math.sin(7.21*a),u+r*(1-.83*a)*math.cos(7.21*a))
           for a in np.linspace(0,1,18)]
        m.extruir([(-.023,-.017),(.023,-.017),(.023,.017),(-.023,.017)],t,
                  arriba=(1.,0.,0.))
    m.torno([(.026,4.326),(.041,4.815),(.109,4.826),(.068,4.961),(.019,5.056)],
            0.,3.219,n=8)
    return m.objeto('ménsula de forja modernista',luz=0)


def canopy_paño():
    a=PA/2
    m=Malla('nord-hierro')
    m.caja(-a,a,4.073,4.259,3.182,3.327)
    m.caja(-a,a,4.29,4.343,3.21,3.309)
    for x in np.linspace(-a,a,6)[1:-1]:
        barra(m,(x,4.226,.009),(x,4.13,3.244),'caja61x88')
    for z in np.linspace(.023,3.229,5):
        h=4.254-.031*(z-.009)
        m.caja(-a,a,h-.042,h+.053,z-.027,z+.027)
    m.mat='zinc'
    m.cara([(-a,4.33,.012),(-a,4.232,3.249),(a,4.232,3.249),(a,4.33,.012)])
    m.mat='nord-verde'
    m.cara([(-a,4.316,.012),(a,4.316,.012),(a,4.218,3.249),(-a,4.218,3.249)])
    for s in (-1,1):
        O.voluta(m,.543*s,4.514,3.26,.213,angulo=90,sentido=s,n=16)
        O.curva(m,[(s*.06,4.38,3.26),(s*.325,4.56,3.26),
                   (s*.543,4.727,3.26)],.042)
    O.flor(m,0.,4.491,3.289,.155,6,borde='nord-hierro',corola='nord-verde')
    m.torno([(.079,3.89),(.141,3.978),(.054,4.02),(.051,4.16)],0.,2.829,n=9)
    m.mat='nord-marfil'
    O.bola(m,0.,3.714,2.829,.187,n=12)
    return m.objeto('tejadillo de forja y globo opal',luz=0)


def cuerpo_portada():
    sitios=[(XF+s*(A+PA*(i+.5)),0.,ZF,180.) for s in (-1,1) for i in range(5)]
    # Accesos de Xàtiva y plaza de Toros, los tres huecos contiguos en cada ala.
    abre=[q for i,q in enumerate(sitios) if i%5<3]
    cierra=[q for i,q in enumerate(sitios) if i%5>=3]
    repetir(frente_vano(),abre)
    repetir(frente_vano(False),cierra)
    repetir(separador_vanos(),[(XF+s*(A+PA*i),0.,ZF,180.) for s in (-1,1) for i in range(1,5)])
    repetir(canopy_nord(),[(XF+s*(A+PA*i),0.,ZF,180.) for s in (-1,1) for i in range(6)])
    repetir(canopy_paño(),sitios)
    for x,_,z,_ in abre:
        J.puerta('P0',x,.0,z+.288,2.347,3.384,180.,mat='nord-caoba')
        luz_panel(x,3.506,z-2.829,.32,.32,lm=1280,color=(1.,.817,.536))
    with marco(XF,ZF-.977,180.):
        portada()


def fachada():
    torres()
    with capa(nivel='P0',parte='cover',luz=2):
        cuerpo_portada()
    plaza()


def farola():
    """Fuste compuesto, arriostramiento de cuatro barras y globos en cruz."""
    m=Malla('nord-gris')
    m.torno([(1.031,-.052),(1.031,.127),(.872,.211),(.794,.317),(.783,.964),
             (.721,1.125),(.518,1.18),(.483,2.447),(.604,2.514),(.604,2.637),
             (.0,2.637)],n=12)
    m.mat='nord-verde'
    m.torno([(.332,2.608),(.331,2.739),(.229,2.816),(.201,2.952),(.122,7.877),
             (.258,7.92),(.216,8.074),(.116,8.162),(.042,8.366)],n=12)
    for i in range(4):
        a=i*math.pi/2
        x,z=math.sin(a),math.cos(a)
        barra(m,(x*.304,2.593,z*.304),(x*.227,7.789,z*.227),'tubo62:7')
        m.extruir([(-.023,-.026),(.023,-.026),(.023,.026),(-.023,.026)],
                  [(x*r,y,z*r) for r,y in ((.164,7.888),(.443,7.428),
                        (1.141,7.23),(1.363,7.151),(1.516,6.85),(1.516,6.412))],
                  arriba=(z,0.,-x))
        barra(m,(x*.226,6.49,z*.226),(x*1.488,6.761,z*1.488),'tubo44:7')
        m.torno([(.079,6.248),(.211,6.326),(.119,6.458),(.041,6.491)],
                x*1.516,z*1.516,n=9)
        m.mat='nord-marfil'
        O.bola(m,x*1.516,5.972,z*1.516,.328,n=14)
        m.mat='nord-verde'
    for h in (2.976,3.084,3.189,6.073,6.214):
        r=.397 if h<4. else .331
        m.torno([(r-.016,h), (r,h+.012), (r,h+.056),(r-.018,h+.067)],n=12)
    O.bola(m,0.,8.258,0.,.132,n=10)
    return m.objeto('farola de cuatro globos',luz=0)


def plaza():
    with capa(nivel='P0',parte='base'):
        # Encuentros de acera. La estación de metro sólo muestra la boca.
        plaza=unary_union([box(-43.8,-291.3,44.88,ZF),box(-43.8,ZF,XF-TORRE-4.326,ZN),
                          box(XF+TORRE+4.326,ZF,44.88,ZN),box(-38.2,ZN,-30.87,-49.),
                          box(35.53,ZN,39.58,-49.),box(-40.26,-234.06,-30.81,-221.95)])
        plaza=plaza.difference(unary_union([box(XF+s*TORRE-4.326,ZT,XF+s*TORRE+4.326,ZF)
                                               for s in (-1,1)]))
        plaza=plaza.difference(box(-21.291,-278.79,-10.709,-275.21))
        F.losa(plaza,-.021,1.02,sup='nord-gris',inf=None,nombre='aceras de Xàtiva',luz=2)
        for q in (-278.879,-275.128):
            caja(-16.,-.03,q,10.899,.358,.204,material='granito-liso',bisel=.028)
            barandilla_acero([(-21.38,.29,q),(-10.646,.29,q)],.898,material='nord-verde',
                              barrotes=.134,pasamanos='tubo60:10',luz=0)
        caja(-16.,-1.024,-277.,10.59,.269,3.59,material='negro',sin='-y',luz=0)
        escalera(-11.565,-277.,-.967,-.021,3.498,90.,largo=1.859,
                 material='granito',barandilla=None,nombre='boca de Metrovalencia',luz=1)
        J.placa('Metrovalencia    ·    Xàtiva',-11.378,2.937,-277.,3.618,.546,90.,
                fondo='nord-rubí',pie=True,doble=True)
        for a,b in ((-42.,-23.),(-9.,-4.),(4.,42.)):
            for x in np.linspace(a,b,max(2,round((b-a)/1.754))):
                objeto('bolardo','P0',x,-.021,-285.3)
        repetir(farola(),[(x,-.021,-273.448) for x in (-12.705,13.652)])

# ------------------------------------------------------------ alas de la nave
ZA_SUR=-49.01
LAM=(ZA_SUR-ZN)/48.
ZT_0=ZN+LAM*.5
Y_ALA=6.946


def vano_ala(acceso):
    a=LAM*.5
    k=dict(arco=.328,material='nord-grafito',vidrio='nord-patino',
           hojas=3,travesanos=3,seccion=.069)
    if acceso:
        h=puerta(a,2.524,5.146,abierta=True,**k)
    else:
        h=ventana(a,2.269,3.349,1.797,**k)
    g=muro((-a,0.),(a,0.),0.,Y_ALA,.349,[h],'nord-ocre',material_int='nord-filete',
           zocalo=(1.748,'nord-gris'),nombre='vano de arco rebajado de las alas',luz=2)
    if acceso:
        g+=muro((-1.26,-.136),(1.26,-.136),3.774,5.167,.141,[
            ventana(1.26,2.452,1.313,.047,**k)],'nord-grafito',
            nombre='montante de la portada comercial',bisel=0.,luz=0)
        m=Malla('nord-grafito')
        for s in (-1,1):
            m.caja(s*1.217-.046,s*1.217+.046,0.,3.937,-.292,-.083,0.,'-y')
        m.caja(-1.26,1.26,3.652,3.785,-.263,-.069)
        g+=m.objeto('marco de paso o escaparate',luz=0)
    return g


def arco_ala():
    a=LAM*.5
    m=Malla('nord-filete')
    for h,e,d in ((5.574,.075,.089),(5.807,.069,.156),(6.252,.132,.184),
                  (6.634,.064,.209),(6.738,.171,.293)):
        m.caja(-a,a,h,h+e,-.005,d)
    m.mat='nord-ocre'
    for s in (-1,1):
        m.caja(s*a-.089,s*a+.089,5.154,6.531,.004,.119)
        m.caja(s*a-.123,s*a+.122,5.056,5.223,.012,.224)
        u=s*1.291
        v=s*.28
        for j in range(7):
            x=v+(u-v)*(j+.5)/7
            m.mat='nord-gris'
            O.hoja(m,x,5.583,.081,s*.113,-.143,.121)
            if j%2==0:
                O.disco(m,x,5.492,.095,.044,n=8)
        m.mat='nord-ocre'
    m.mat='nord-filete'
    m.extruir([(-.107,5.119),(.107,5.119),(.222,5.89),(-.222,5.89)],
              [(0.,0.,.019),(0.,0.,.209)])
    m.caja(-.24,.24,5.86,5.977,-.009,.24)
    return m.objeto('entablamento y clave de piedra',luz=0)


def remate_ala():
    m=Malla('nord-filete')
    m.caja(-.224,.224,5.502,7.303,-.316,.206)
    m.caja(-.287,.287,6.234,7.51,-.359,.261)
    m.caja(-.355,.355,6.653,6.949,-.431,.357)
    m.caja(-.34,.34,7.266,7.52,-.411,.327)
    m.caja(-.248,.248,7.51,7.654,-.313,.236)
    m.mat='nord-ocre'
    for x in (-.163,0.,.163):
        m.caja(x-.043,x+.043,5.082,5.733,.017,.155)
        m.caja(x-.066,x+.066,4.981,5.096,.011,.179)
        m.caja(x-.057,x+.057,7.132,7.385,.197,.304)
    O.flor(m,0.,7.112,.294,.13,6,borde='nord-ocre',corola='nord-filete')
    return m.objeto('pináculo de ala lateral',luz=0)


def claraboya_ala():
    """Paños verticales de vidrio y montantes de la prolongación sobre el ala."""
    a=LAM/2
    m=Malla('nord-hierro')
    for u in (-a,-1.34,-.676,0.,.676,1.34):
        e=.042 if abs(u)<.1 else .027
        m.caja(u-e,u+e,6.89,10.807,-.034,.041)
    for h in (6.916,7.248,8.243,9.276,10.181,10.611,10.78):
        m.caja(-a,a,h-.021,h+.021,-.039,.031)
    for u in (-1.68,-.336,.336,1.68):
        m.caja(u-.016,u+.016,7.247,10.182,-.046,.029)
    for u in (-1.68,.301):
        m.extruir([(-.017,-.015),(.017,-.015),(.017,.015),(-.017,.015)],
                  [(u,9.334,.049),(u+.214,9.751,.049),
                   (u,10.134,.049),(u-.213,9.751,.049)],cerrado=True,arriba=(0,0,1))
    m.mat='nord-luz'
    m.cara([(-a,6.887,-.021),(a,6.887,-.021),(a,10.825,-.021),(-a,10.825,-.021)])
    return m.objeto('ventanal entre ala y nave elíptica',luz=0)


def locales_nord():
    # Huellas literales de la planta pública. La carpintería da a un vano
    # de la galería. También se conserva el retranqueo del kiosco de lotería.
    parcelas=[]
    for r in E.plano['rooms']:
        if r['kind'] not in ('cafe','retail','wc','lounge'):
            continue
        p=Polygon(r['points']).buffer(0.)
        x,_,z=p.centroid.x,0.,p.centroid.y
        parcelas.append((1 if x>0. else -1, p, r['name'], r['kind']))
    parcelas.append((1,box(26.63,-157.52,35.5,-150.52),'Aseos','wc'))
    estantes,botellas,mesas=[],[],[]
    nombres={'Cafetería de Bailén':'Cafeteria','Regalos':'Regals',
             'Panadería y café':'Forn i cafè','Comercios de Alicante':'Premsa',
             'Alimentación':'Alimentació','Comercio del vestíbulo':'Premsa',
             'Farmacia':'Farmàcia','Loterías':'Loteries','Aseos':'WC   ·   Lavabos',
             'Cambio de moneda':'Canvi','Alojamiento':'Allotjament'}
    with capa(nivel='P0',parte='services',luz=1):
        for s,p,nombre,tipo in parcelas:
            x0,z0,x1,z1=p.bounds
            # Laterales del local y antepecho, exceptuando el frente público.
            m=Malla('nord-mosaico')
            for (a,b),(c,d) in zip(list(p.exterior.coords),list(p.exterior.coords)[1:]):
                if abs(a-c)<.22 and abs(a-(x0 if s==1 else x1))<.32:
                    continue
                if math.hypot(c-a,d-b)<.24:
                    continue
                barra(m,(a,2.659,b),(c,2.659,d),'caja113x5320')
            m.objeto('cerramiento de '+nombre,luz=2)
            v=(z0+z1)/2.
            xx=X1 if s==1 else X0
            fondo=abs(x1-x0)-.81
            largos=z1-z0
            if tipo=='lounge':
                # El alojamiento no se desarrolla por dentro. Sólo se dibuja
                # el acceso y los escaparates visibles desde el espacio público.
                caja(xx+s*1.66,0.,v,.11,5.52,largos,material='nord-gris')
                continue
            luz_panel(xx+s*(fondo/2),5.176,v,fondo*.77,largos*.7,
                      lm=min(24000,425*largos*fondo),color=(1.,.823,.567))
            if tipo=='retail':
                for z in np.arange(z0+.96,z1-.72,1.409):
                    if not p.contains(box(xx+s*(fondo-.33),z-.48,
                                          xx+s*(fondo+.08),z+.48)):
                        continue
                    estantes.append((xx+s*fondo,0.,z,-90*s))
                for z in np.arange(z0+.969,z1-.71,2.764):
                    estantes.append((xx+s*1.976,0.,z,-90*s))
            if tipo=='cafe':
                J.barra_cafe(xx+s*(fondo-2.03),0.,v,min(5.58,largos-.61),
                             giro=-90*s,mat='nord-madera')
                for z in np.arange(z0+.95,z1-.72,1.33):
                    botellas.append((xx+s*fondo,0.,z,-90*s))
                for z in np.arange(z0+1.26,z1-.92,2.54):
                    mesas.append((xx+s*2.83,0.,z,-90*s))
                if fondo>9.:
                    for z in np.arange(z0+1.26,z1-.92,2.54):
                        mesas.append((xx+s*5.49,0.,z,-90*s))
            if tipo=='wc':
                caja(xx+s*2.796,0.,v,.219,3.687,largos-1.073,
                     material='nord-mosaico',luz=2)
        J.vitrina(estantes,'nord-madera')
        J.vitrina(botellas,'nord-caoba','bebidas')
        J.sillas(mesas,'nord-madera')
        # Los nombres son genéricos. Los locales cambian durante las obras.
        for s,p,nombre,tipo in parcelas:
            x0,z0,x1,z1=p.bounds
            xx=X1 if s==1 else X0
            for z in [ZT_0+i*LAM for i in range(48)]:
                if not z0<z<z1:
                    continue
                if tipo=='lounge' and z>z0+LAM:
                    continue
                if abs(z-p.centroid.y)<LAM*.52 or tipo=='lounge':
                    J.placa(nombres.get(nombre,nombre),xx-s*.117,3.37,z,2.411,.417,-s*90,
                            fondo='nord-esmeralda' if tipo=='cafe' else 'nord-grafito')
                    continue
                with marco(xx,z,-90*s):
                    m=Malla('frente-local')
                    m.cara([(-1.199,.045,-.166),(1.199,.045,-.166),
                            (1.199,3.642,-.166),(-1.199,3.642,-.166)])
                    m.mat='nord-grafito'
                    m.caja(-.027,.027,0.,3.644,-.19,-.141)
                    m.caja(-1.198,1.198,0.,.199,-.227,-.094)
                    m.objeto('escaparate tras el dintel',luz=0)
    return parcelas


def laterales():
    comercio=locales_nord()
    puertas_laterales=[(-1,-234.06,-221.95),(-1,-146.07,-129.28)]
    pasos,ventanas,paños,pinaculos,vidrios=[],[],[],[],[]
    for s,xi,xe in ((-1,X0,-30.87),(1,X1,35.53)):
        with capa(nivel='P0',parte='cover',luz=2):
            huella=box(min(xi,xe),ZN,max(xi,xe),ZA_SUR)
            F.losa(huella,6.251,.412,'nord-gris','zinc','yeso',
                   nombre='techo del ala de '+('Alicante' if s>0 else 'Bailén'),luz=2)
            # Imposta de cierre entre los ventanales y el arranque de la nave.
            u=(X+s*D+xi)*.5
            w=abs(X+s*D-xi)+.46
            caja(u,10.686,(ZN+ZA_SUR)/2.,w,.339,ZA_SUR-ZN,material='nord-hierro')
            caja(X+s*21.84,10.583,(ZN+ZA_SUR)/2.,1.142,.347,ZA_SUR-ZN,
                 material='nord-hierro')
            # Frentes recortados de ambos testeros a la salida de los andenes.
            muro((min(xi,xe),ZA_SUR),(max(xi,xe),ZA_SUR),0.,Y_ALA,.441,
                 [ventana(abs(xe-xi)/2,1.217,2.989,1.48,hojas=2,travesanos=2,
                          material='nord-caoba',vidrio='nord-patino')],
                 'nord-ocre',zocalo=(1.716,'nord-gris'),nombre='testero de los cuerpos laterales')
            for h,e,d in ((5.78,.184,.236),(6.634,.238,.449)):
                caja((xi+xe)/2,h,ZA_SUR,abs(xe-xi)+.43,e,d,material='nord-filete')
            pinaculos.extend([(u,0.,ZA_SUR,0.) for u in np.linspace(xi,xe,4)])
        for i in range(48):
            z=ZT_0+LAM*i
            acceso=any(j==s and a<z<b for j,a,b in puertas_laterales)
            tienda=any(j==s and p.bounds[1]<z<p.bounds[3] and
                       (tipo!='lounge' or z<p.bounds[1]+LAM)
                       for j,p,nombre,tipo in comercio)
            for x,g,es_paso in ((xi,-90*s,tienda or acceso),(xe,90*s,acceso)):
                q=(x,0.,z,g)
                (pasos if es_paso else ventanas).append(q)
                paños.append(q)
                if i%2==1:
                    pinaculos.append((x,0.,z-LAM*.5,g))
            vidrios.append((xi+s*.071,0.,z,-90*s))
            if acceso and i%2==0:
                luz_panel((xi+xe)/2.,5.72,z,5.8,3.55,lm=16040)
    with capa(nivel='P0',parte='base',luz=0):
        repetir(vano_ala(True),pasos)
        repetir(vano_ala(False),ventanas)
        repetir(arco_ala(),paños)
        repetir(remate_ala(),pinaculos)
        J.placa('Eixida    ·    Bailén',X0+.26,3.093,-227.413,4.287,.529,90)
        J.placa('Eixida    ·    Bailén',X0+.26,3.093,-139.216,4.287,.529,90)
        J.reloj('P0',X0+.181,4.621,-221.452,.564,90.,aro='nord-grafito')
    with capa(nivel='P0',parte='cover',luz=0):
        repetir(claraboya_ala(),vidrios)
        # Chimenea y coronación de fábrica vistas desde la plaza de Toros.
        x,z=34.42,-238.705
        m=Malla('nord-ocre')
        m.torno([(1.049,6.01),(1.049,6.905),(.829,7.035),(.712,15.913),
                 (.856,16.211),(.993,16.347),(.993,16.593),(.811,16.622),
                 (.716,16.706),(.716,17.35),(.46,17.35),(.46,16.584)],x,z,n=12)
        m.mat='nord-verde'
        for a in np.linspace(0,math.tau,12,endpoint=False):
            u,v=math.sin(a),math.cos(a)
            barra(m,(x+u*.785,16.58,z+v*.785),(x+u*.957,17.221,z+v*.957),'tubo82:6')
        m.torno([(.937,17.087),(.94,17.366),(.693,17.482),(.668,17.427)],x,z,n=12)
        m.objeto('chimenea del ala de Alicante',luz=1)
        for z in (-229.,-221.,-213.,-205.,-197.,-189.):
            for x in (X-19.922,X+19.922):
                with marco(x,z):
                    caja(0.,6.904,0.,.046,3.739,.046,material='nord-hierro')
                    m=Malla('nord-globo')
                    O.bola(m,0.,6.713,0.,.231,n=12)
                    m.objeto('globo suspendido de la cercha')

# ------------------------------------------------------------ cuerpo de viajeros
YC=6.294
XP=(-5.19,5.78)
ZP=-251.74
PABELLON=box(-35.42,ZF,36.421,ZN)


def cubierta_vestibulo():
    """Coronación de zinc, patios de vidrio y vuelos de las tres crujías."""
    with capa(nivel='P0',parte='cover',luz=2):
        cierres=unary_union([box(x-4.311,CT-4.311,x+4.311,CT+4.311)
                             for x in (XF-TORRE,XF+TORRE)])
        pol=PABELLON.difference(cierres)
        F.losa(pol,YC+.387,.371,'nord-gris','granito-liso','yeso',
               nombre='entresuelo sobre la zona pública')
        F.losa(pol,11.536,.284,'nord-ocre','zinc','yeso',
               nombre='forjado de cubierta del cuerpo central')
        # La azotea se trata como envolvente, sin inventar plantas de oficinas.
        m=Malla('nord-ocre')
        for s in (-1,1):
            u,v=sorted((XF+s*26.939,XF+s*35.741))
            m.caja(u,v,11.317,11.986,CT+4.30,CT+4.58)
            m.caja(XF+s*35.47-.108,XF+s*35.47+.108,11.331,11.936,CT+4.51,ZN)
        m.caja(XF-35.426,XF+35.426,11.237,11.782,ZN-.34,ZN-.124)
        # Zócalo escalonado y lucernarios rectangulares leídos en la ortofoto.
        for u,w in ((-21.22,7.44),(-12.139,7.491),(13.78,8.107),(23.43,6.43)):
            m.mat='nord-gris'
            m.caja(u-w*.5,u+w*.5,11.531,11.873,-256.513,-249.51)
            m.mat='zinc'
            m.caja(u-w*.477,u+w*.477,11.861,12.027,-256.391,-249.603)
            m.mat='nord-patino'
            for x in np.linspace(u-w*.418,u+w*.418,8):
                m.caja(x-w*.047,x+w*.047,12.027,12.071,-256.242,-249.712)
        m.mat='nord-gris'
        m.caja(-5.614,6.723,11.512,12.71,ZF+.021,-256.73)
        m.mat='zinc'
        m.caja(-5.727,6.807,12.706,12.915,ZF-.014,-256.661)
        m.mat='nord-hierro'
        for x in np.arange(-26.21,26.99,.926):
            m.caja(x-.011,x+.011,11.545,11.589,ZF+.117,-258.8)
        m.objeto('cubiertas y paños elevados del pabellón central',luz=1)
        # Fachadas laterales de transición hacia Bailén y plaza de Toros.
        for s in (-1,1):
            xx=XF+s*35.788
            z=(CT+4.326+ZN)/2
            lon=ZN-CT-4.326
            with marco(xx,z,90*s):
                vanos=[]
                for u in np.linspace(2.237,lon-2.237,4):
                    for y,w,h in ((1.904,2.053,3.187),(7.868,1.674,2.388)):
                        vanos.append(ventana(u,w,h,y,hojas=3 if y<3. else 2,travesanos=2,
                                             arco=.243 if y<3. else 0.,material='nord-caoba',
                                             vidrio='nord-patino',seccion=.074))
                muro((-lon*.5,0.),(lon*.5,0.),0.,11.697,.367,vanos,'nord-ocre',
                     material_int='nord-rosa',zocalo=(1.74,'nord-gris'),
                     nombre='fachada del pabellón transversal',luz=2)
                for yy,h,d in ((6.067,.201,.242),(6.341,.153,.344),
                               (10.883,.157,.293),(11.421,.201,.314)):
                    caja(0.,yy,.016,lon+.078,h,d,material='nord-filete')
        # La parte alta del fondo de la nave, sobre el paso a las vías.
        h=[ventana(35.77+u,1.512,2.476,1.018,hojas=2,travesanos=1,
                   material='nord-caoba',vidrio='nord-patino')
           for u in np.linspace(-33.542,33.524,17) if abs(u-X+.5)>2.629]
        muro((XF-35.77,ZN),(XF+35.77,ZN),6.621,11.57,.601,h,'nord-ocre',
             zocalo=(.314,'nord-gris'),nombre='frente superior sobre las vías',luz=2)
        caja(X,6.669,ZN+.021,43.976,.219,.463,material='nord-filete')
        m=Malla('nord-esmeralda')
        m.caja(X-2.061,X+2.061,7.276,10.574,ZN+.012,ZN+.113)
        m.mat='nord-filete'
        for s in (-1,1):
            m.caja(X+s*1.964-.146,X+s*1.964+.146,7.084,10.731,ZN-.074,ZN+.249)
        m.caja(X-2.203,X+2.203,7.066,7.321,ZN-.106,ZN+.281)
        m.caja(X-2.203,X+2.203,10.47,10.711,ZN-.091,ZN+.281)
        m.objeto('apoyo central del cierre norte',luz=0)
        J.reloj('P0',X,8.883,ZN+.413,1.353,aro='nord-grafito',fondo='nord-marfil')


def cabecera():
    """Dos brazos de comunicación a ambos lados de la caja de taquillas."""
    with capa(nivel='P0',parte='base',luz=3):
        corredor=Polygon(E.plano['rooms'][0]['points']).buffer(0.)
        # La caja de viajeros se extiende bajo el arco de entrada central.
        pie=unary_union([PABELLON,box(XF-A,ZF-.977,XF+A,ZF+.117)]+[
            box(x-4.326,ZT,x+4.326,ZF+.099) for x in (XF-TORRE,XF+TORRE)])
        for p,mat in ((pie.difference(corredor),'nord-piedra'),(corredor,'nord-pavimento')):
            F.losa(p,0.,1.053,sup=mat,inf=None,nombre='vestíbulo modernista')
        # Óculo y puertas alineados con los corredores registrados en la planta.
        vanos=[]
        for a,b,n in ((-18.9,-7.48,3),(9.66,17.16,2)):
            for u in np.linspace(a+(b-a)/(2*n),b-(b-a)/(2*n),n):
                vanos.append(puerta(u+35.264,2.794,5.184,arco=.326,abierta=True))
        for x in (-32.17,-28.161,-24.152,-20.143,-5.474,-1.455,2.564,6.583,
                  20.146,24.133,28.119,32.105):
            vanos.append(ventana(x+35.264,2.187,3.682,1.469,arco=.31,
                                 hojas=3,travesanos=2,material='nord-caoba',
                                 vidrio='nord-patino',seccion=.097))
        muro((-35.264,ZN),(36.291,ZN),0.,6.663,.534,vanos,'nord-ocre',
             material_int='nord-rosa',zocalo=(1.591,'nord-gris'),
             nombre='pasos de cabecera y paños de la nave',luz=3)
        for x in (-18.91,-7.472,9.638,17.19):
            caja(x,0.,ZN+.044,.592,1.644,.521,material='nord-gris')
            caja(x,1.644,ZN+.041,.464,4.832,.448,material='nord-ocre')
        for y,h,d in ((5.607,.12,.19),(5.864,.116,.21),(6.324,.16,.32)):
            caja(X,y,ZN+.063,44.37,h,d,material='nord-filete')
        for q in (-13.212,13.441):
            J.placa('Eixida    ·    Salida',q,3.453,ZN+.181,3.684,.503,0.,
                    fondo='nord-esmeralda',techo=6.463)
        # Galerías intermedias de la entrada, cuatro apoyos exentos y montantes.
        for a,b in ((-18.93,-4.332),(5.154,17.277)):
            paso=(b-a)/3
            huecos=[puerta(paso*(j+.5),min(3.876,paso-.532),5.381,arco=.393,abierta=True)
                    for j in range(3)]
            muro((a,ZA),(b,ZA),0.,YC,.421,huecos,'nord-rosa',material_int='nord-ocre',
                 zocalo=(1.369,'nord-caoba'),nombre='arcos de entrada a la sala de billetes')
            for j in range(3):
                x=a+paso*(j+.5)
                m=Malla('nord-madera')
                w=min(3.876,paso-.532)
                m.caja(x-w*.5,x+w*.5,3.515,3.688,ZA-.392,ZA-.014)
                for u in (-w*.311,0.,w*.311):
                    m.caja(x+u-.033,x+u+.033,3.673,5.207,ZA-.26,ZA-.144)
                m.mat='nord-luz'
                m.cara([(x-w*.5,3.679,ZA-.147),(x+w*.5,3.679,ZA-.147),
                        *O.segmento(x,4.988,ZA-.147,w,.39,14)])
                m.mat='nord-caoba'
                O.ceja(m,x,4.988,ZA+.018,w,.393,.079,.077)
                m.objeto('montante de madera y cristal',luz=0)
                luz_panel(x,5.619,(ZF+ZA)/2.,1.27,.55,lm=3912,color=(1.,.79,.587))
        # Tras la fachada se devuelve la carpintería a las jambas de la entrada.
        for x in (-4.334,5.169):
            caja(x,0.,(ZA+ZF)*.5,.358,YC,ZA-ZF,material='nord-rosa')
        for x in (-7.493,9.672):
            caja(x,0.,(ZB+ZN)*.5,.318,YC,ZN-ZB,material='nord-rosa')
            caja(x,0.,(ZB+ZN)*.5,.351,1.371,ZN-ZB,material='nord-madera')
        # Sala de información turística y pasillo lateral con acceso público.
        muro((-18.926,ZN),(-18.926,ZF),0.,YC,.318,[
            puerta(6.553,3.616,4.221,arco=.283,abierta=True),
            puerta(12.99,4.812,4.655,arco=.362,abierta=True),
            puerta(20.116,2.718,3.446,abierta=True)],
            'nord-rosa',material_int='nord-mosaico',zocalo=(1.371,'nord-madera'),
            nombre='arcos de información')
        m=Malla('nord-mosaico')
        m.caja(-34.632,-19.042,0.,YC,-250.445,-250.293)
        m.caja(-34.632,-22.052,0.,YC,-245.322,-245.184)
        m.caja(-22.15,-22.04,0.,YC,-245.209,-241.413)
        m.objeto('recinto de atención al viajero',luz=2)
        for v in (-248.736,-246.466):
            objeto('mostrador-info','P0',-24.571,0.,v,90.)
        for v in (-264.068,-261.572):
            objeto('mostrador-info','P0',-31.748,0.,v,90.)
        J.placa('Atenció al viatger',-18.835,3.786,-247.942,3.233,.474,90.)
        for x,z,w,d in ((-24.648,-247.75,7.,3.2),(-31.427,-263.173,4.716,3.2),
                        (-22.366,-254.191,5.231,3.775)):
            luz_panel(x,5.899,z,w,d,lm=15860,color=(1.,.808,.572))
        # Volumen hacia plaza de Toros. La antigua cafetería da al vestíbulo
        # por sus dos puertas. El resto de esta ala no es espacio visitable.
        muro((17.249,ZF),(17.249,ZN),0.,YC,.219,[
             puerta(7.828,2.21,3.412,arco=.201,abierta=True),
             puerta(15.56,2.21,3.412,arco=.201,abierta=True)],
             'nord-rosa',material_int='nord-mosaico',zocalo=(1.372,'nord-madera'),
             nombre='puertas de la antigua cafetería')
        caja(26.472,0.,(ZA+ZB)*.5,.268,YC,ZB-ZA,material='nord-mosaico')
        for z in (ZA,ZB):
            caja(21.86,0.,z,9.222,YC,.174,material='nord-mosaico')


def columnas():
    """Dos columnas revestidas de mayólica y trencadís, con bancos octogonales."""
    m=Malla('nord-caoba')
    m.torno([(.466,.0),(.466,.089),(.413,.173),(.404,.29),(.404,.438),
             (.408,.522),(.452,1.516),(.452,1.703),(.433,1.746),(.428,1.849),
             (.374,1.914),(.381,1.968),(.331,2.029),(.317,2.109),(.287,2.134)],
            n=8,a0=22.5,a1=382.5)
    m.mat='nord-madera'
    m.torno([(.404,.408),(.882,.408),(.911,.428),(.911,.471),(.883,.497),
             (.394,.497)],n=8,a0=22.5,a1=382.5)
    m.torno([(.458,1.552),(.479,1.598),(.479,1.668),(.463,1.683)],n=8,
            a0=22.5,a1=382.5)
    m.mat='nord-mosaico'
    m.torno([(.306,2.09),(.309,2.132),(.293,2.196),(.263,3.496),(.256,5.529),
             (.301,5.614),(.317,5.777),(.321,5.893),(.378,5.955),(.391,6.106),
             (.435,6.163),(.435,6.215)],n=27)
    for h,t,r,c in ((2.204,.052,.299,'nord-azul'),(2.261,.037,.302,'nord-jade'),
                    (2.862,.027,.29,'bronce'),(3.021,.067,.301,'nord-esmeralda'),
                    (5.352,.027,.282,'bronce'),(5.62,.061,.335,'nord-jade'),
                    (5.946,.042,.403,'nord-azul'),(6.123,.067,.426,'nord-marfil')):
        m.mat=c
        m.torno([(r-.023,h), (r,h+.01),(r,h+t),(r-.018,h+t+.004)],n=24)
    for k in range(8):
        a=k*math.pi/4
        x,z=math.sin(a),math.cos(a)
        m.mat='bronce'
        barra(m,(x*.771,.019,z*.771),(x*.771,.43,z*.771),'tubo29:7')
        barra(m,(x*.412,.177,z*.412),(x*.744,.405,z*.744),'tubo17:6')
        # Hilos verticales y lira de bronce con globo de vidrio opalino.
        r=.839
        y=3.473+(k%2)*.094
        barra(m,(x*r,y+.148,z*r),(x*r,5.232,z*r),'tubo15:6')
        barra(m,(x*.284,5.096,z*.284),(x*r,5.213,z*r),'tubo26:7')
        barra(m,(x*.288,4.99,z*.288),(x*.688,5.187,z*.688),'tubo17:7')
        m.torno([(.051,y+.122),(.093,y+.147),(.079,y+.173),(.029,y+.203)],
                x*r,z*r,n=10)
        m.mat='nord-globo'
        O.bola(m,x*r,y,z*r,.156,n=14,alto=.161)
        m.mat='bronce'
        for j in range(2):
            b=a+.098+j*.289
            barra(m,(.571*math.sin(b),3.051,.571*math.cos(b)),
                  (.571*math.sin(b),5.141,.571*math.cos(b)),'tubo11:6')
            O.bola(m,.571*math.sin(b),3.037,.571*math.cos(b),.025,n=7,alto=.059)
    m.mat='bronce'
    for r,y in ((.312,3.047),(.578,5.123),(.831,5.214)):
        m.torno([(r-.011,y-.014),(r+.013,y-.014),(r+.013,y+.014),(r-.011,y+.014)],n=24)
    return m.objeto('banco, fuste y lámparas colgantes',luz=0)


def mayolica():
    m=Malla('nord-jade')
    for s in (-1,1):
        for j in range(3):
            O.hoja(m,0.,2.357,.298,s*(.064+.019*j),.289-.062*j,.066,.136)
        m.mat='nord-azul'
        O.hoja(m,-.047*s,5.661,.327,.122*s,.217,.078,.147)
        m.mat='nord-jade'
        O.hoja(m,-.033*s,5.688,.338,.064*s,.151,.078,.146)
    naranjas(m,.0,2.746,.296,.045,3)
    O.flor(m,.0,5.852,.394,.071,7,corola='nord-amarillo',centro='nord-azul')
    m.mat='nord-mosaico'
    m.cara([(-.157,1.273,.431),(.157,1.273,.431),(.157,1.377,.431),(-.157,1.377,.431)])
    for i in (-1,1):
        m.mat='nord-azul'
        O.hoja(m,i*.127,1.316,.432,-i*.091,.033,.063)
        O.flor(m,i*.039,1.318,.437,.035,6,corola='nord-rubí')
    return m.objeto('mayólica del fuste y del capitel',luz=0)


def bovedilla():
    """La bovedilla recibe el mosaico entre dos vigas forradas de madera."""
    m=Malla('nord-caoba')
    a=(ZB-ZA)/40
    b=(17.209+18.881)/2
    m.caja(-b,b,6.019,6.298,-a-.048,-a+.048)
    m.caja(-b,b,5.997,6.048,-a-.067,-a+.067)
    m.mat='nord-mosaico'
    m.rejilla(lambda u,v: (-b+2*b*u,6.199+.066*math.sin(math.pi*v),
                           -a+.045+(2*a-.09)*v),1,6)
    return m.objeto('bovedilla de trencadís y viga forrada',luz=1)


def dibujo_bovedilla():
    m=Malla('nord-esmeralda')
    m.cara([(-.235,.218,.001),(.235,.218,.001),(.235,.243,.001),(-.235,.243,.001)])
    for s in (-1,1):
        O.hoja(m,.0,.411,.006,.178*s,.172,.12,.034)
        m.mat='nord-jade'
        O.hoja(m,.0,.269,.006,.185*s,.104,.116,.05)
        m.mat='nord-azul'
        O.hoja(m,.0,.612,.003,.121*s,.156,.078,.07)
    m.mat='bronce'
    m.caja(-.014,.014,.209,.791,.001,.012)
    O.flor(m,.0,.519,.015,.083,6,borde='nord-amarillo',corola='nord-azul')
    # Plano horizontal, cara vista hacia abajo.
    m.V=[(y,6.174-z,-x) for x,y,z in m.V]
    return m.objeto('motivo vegetal de las bovedillas',luz=0)


def artesonado():
    with capa(nivel='P0',parte='cover',luz=0):
        dz=(ZB-ZA)/20
        repetir(bovedilla(),[(-.836,0.,ZA+dz*(j+.5)) for j in range(20)])
        repetir(dibujo_bovedilla(),[(u,0.,ZA+dz*(j+.5),g)
                 for j in range(20) for u,g in ((-18.862,0.),(17.199,180.))])
        m=Malla('nord-caoba')
        for x in (-18.84,*XP,17.17):
            m.caja(x-.162,x+.162,5.881,YC,ZA,ZB)
            m.caja(x-.191,x+.191,5.866,5.926,ZA,ZB)
            m.caja(x-.214,x+.214,6.063,6.163,ZA,ZB)
        for z in (ZA,ZB):
            m.caja(-18.981,17.248,5.882,YC,z-.131,z+.131)
            m.caja(-18.981,17.248,5.818,5.921,z-.154,z+.154)
        m.objeto('jácenas transversales del artesonado',luz=1)
        for x in (-13.09,.29,11.092):
            for z in (-247.31,-255.486):
                luz_panel(x,5.793,z,5.418,3.901,lm=26973,color=(1.,.858,.754))
    with capa(nivel='P0',parte='base',luz=0):
        repetir(columnas(),[(u,0.,ZP) for u in XP])
        repetir(mayolica(),[(u,0.,ZP,45*k) for u in XP for k in range(8)])
        for x in XP:
            for j in range(4):
                a=j*math.pi*.5
                luz_foco(x+.854*math.sin(a),3.227,ZP+.854*math.cos(a),
                         lm=1456,color=(1.,.812,.526),angulo=148,radio=.18)


VENT=17.128/7


def ventanilla():
    """Una carpintería completa. Ventanillo, paneles, cornisa y medallón."""
    a=VENT*.5
    m=Malla('nord-madera')
    m.caja(-a,a,.115,.962,-.154,.013)
    m.mat='nord-caoba'
    m.caja(-a,a,.913,1.016,-.284,.232,.014)
    m.caja(-a,a,.117,.273,-.231,.053,.011)
    for u in (-.99,-.75,-.483,-.25,0.,.25,.483,.75,.99):
        m.caja(u-.014,u+.014,.21,.913,.005,.024,.004)
    for s in (-1,1):
        for u,w in ((a-.077,.077),(.806,.056)):
            x=s*u
            m.mat='nord-madera'
            m.caja(x-w,x+w,.121,4.774,-.169,.106,.009)
            m.mat='nord-caoba'
            m.caja(x-w*.64,x+w*.64,2.764,4.932,-.042,.149,.006)
            m.caja(x-w*.795,x+w*.795,.124,1.267,-.038,.141,.007)
            m.caja(x-w*.496,x+w*.496,4.931,5.057,.017,.106,.009)
        # Entrecalles de madera y pequeñas incrustaciones florales.
        u,v=sorted((s*.833,s*(a-.12)))
        m.mat='nord-madera'
        m.caja(u,v,1.026,4.59,-.119,-.011)
        m.mat='nord-marfil'
        for h in (1.45,3.988):
            m.caja(u+.017,v-.017,h,h+.24,-.019,.011)
            O.flor(m,(u+v)*.5,h+.12,.021,.093,6,borde='nord-jade',
                   corola='nord-azul',centro='nord-amarillo')
    m.mat='nord-caoba'
    for y,h in ((1.914,.049),(3.588,.068),(4.089,.091)):
        m.caja(-a,a,y,y+h,-.142,.022)
    for x in (-.318,0.,.318):
        m.caja(x-.022,x+.022,3.604,4.318,-.121,.013)
    m.mat='nord-patino'
    m.cara([(-.785,1.017,-.064),(.785,1.017,-.064),(.785,1.912,-.064),
            (-.785,1.912,-.064)])
    m.mat='vidrio-mate'
    m.cara([(-.775,1.942,-.083),(.775,1.942,-.083),(.775,3.592,-.083),
            (-.775,3.592,-.083)])
    m.mat='nord-luz'
    m.cara([(-.789,3.597,-.106),(.789,3.597,-.106),(.789,4.426,-.106),
            (-.789,4.426,-.106)])
    m.mat='nord-madera'
    m.caja(-a,a,4.221,4.52,-.122,.046)
    m.extruir([(x,y) for x,y,z in O.segmento(0.,4.47,.0,1.574,.168,11)],
              [(0.,0.,-.13),(0.,0.,.05)])
    O.ceja(m,0.,4.438,.088,1.641,.213,.071,.092)
    m.mat='nord-azul'
    O.disco(m,0.,4.366,.102,.626,.168,n=28)
    m.mat='nord-marfil'
    O.disco(m,0.,4.368,.106,.602,.149,n=28)
    for s in (-1,1):
        m.mat='nord-jade'
        O.hoja(m,.489*s,4.358,.108,-.212*s,.091,.081)
        O.hoja(m,.492*s,4.357,.109,-.129*s,-.073,.092)
        m.mat='nord-azul'
        O.disco(m,.48*s,4.362,.113,.035,n=9)
    m.mat='granito-gris-oscuro'
    m.caja(-a,a,0.,.158,-.19,.043)
    m.mat='bronce'
    for s in (-1,1):
        m.caja(.797*s-.021,.797*s+.021,1.036,1.935,-.081,.031)
    m.caja(-.217,.217,1.016,1.041,-.186,.175,.003)
    # Cartel de billete e interfono del puesto de venta.
    m.mat='nord-caoba'
    m.caja(-.356,.356,1.751,1.98,-.054,.039)
    m.mat='nord-marfil'
    F.texto(m,'BITLLETS',0.,1.802,.048,.118,.63,serif=True)
    m.mat='antracita'
    m.caja(.767,.906,1.25,1.498,.021,.119,.01)
    m.caja(-.49,-.378,1.016,1.14,.026,.186,.011)
    m.mat='bronce'
    for i in range(5):
        h=1.311+i*.031
        m.caja(.79,.88,h,h+.012,.108,.122)
    return m.objeto('ventanilla de madera, bronce y cerámica',luz=0)


def despedida(texto,x,z,g):
    """Ebanistería y paneles multilingües de los arrimaderos."""
    with marco(x,z,g):
        m=Malla('nord-madera')
        m.caja(-.717,.717,.038,2.187,-.036,.039)
        for u in np.linspace(-.671,.671,15):
            m.caja(u-.034,u+.034,.086,1.374,.032,.054)
        m.mat='nord-caoba'
        m.caja(-.686,.686,1.32,1.417,.014,.089,.009)
        for s in (-1,1):
            m.caja(s*.667-.046,s*.667+.046,.016,2.545,.005,.101,.009)
            if s>0:
                O.ceja(m,0.,2.166,.066,1.213,.165,.059,.069)
        m.mat='nord-jade'
        m.cara([(-.578,1.444,.051),(.578,1.444,.051),(.578,2.151,.051),
               (-.578,2.151,.051)])
        m.mat='nord-azul'
        O.disco(m,0.,1.794,.054,.559,.341)
        m.mat='nord-marfil'
        for i,t in enumerate(texto.split('/')):
            F.texto(m,t,0.,1.856-i*.204,.061,.132,.909,serif=True)
        for s in (-1,1):
            naranjas(m,.416*s,2.048,.078,.044)
        m.objeto('despedida en mosaico',luz=0)


def taquillas():
    with capa(nivel='P0',parte='services',luz=0):
        c=1.095
        repetir(ventanilla(),[(c+VENT*i,0.,ZB-.167,180.) for i in range(-3,4)])
        m=Malla('nord-rosa')
        m.caja(-7.467,9.663,4.521,YC,ZB-.006,ZB+.396)
        m.mat='nord-caoba'
        m.caja(-7.48,9.676,4.424,4.617,ZB-.176,ZB+.162)
        m.mat='bronce'
        for i in range(-3,4):
            x=c+VENT*i
            F.texto(m,str(4-i),x,4.294,ZB-.298,.136,.352,180.,serif=True)
            m.mat='nord-grafito'
            m.caja(x-.231,x+.231,1.191,1.493,ZB+.27,ZB+.333,.011)
            m.caja(x-.047,x+.047,.975,1.324,ZB+.255,ZB+.331)
            m.mat='bronce'
        m.objeto('numeración y trasdós de las taquillas',luz=0)
        for t,x,z,g in (('BON/VIATGE',-7.481,-242.875,-90.),
                        ('BUEN/VIAJE',9.676,-242.875,90.),
                        ('BON/VOYAGE',-18.916,-250.52,90.),
                        ('BUON/VIAGGIO',17.231,-251.513,-90.)):
            if abs(x)<10.:
                x+=math.copysign(.188,x)
            despedida(t,x,z,g)
        J.reloj('P0',-18.743,4.684,-250.643,.736,90.,aro='nord-caoba',fondo='nord-marfil')
        with marco(-18.887,-250.643,90.):
            m=Malla('bronce')
            for s in (-1,1):
                O.voluta(m,s*.395,3.129,.048,.121,angulo=0 if s==1 else 180,
                         calibre=.019,sentido=-s,n=16)
                m.caja(s*.516-.021,s*.516+.021,3.127,4.296,.011,.036)
                m.mat='nord-jade'
                O.hoja(m,0.,3.422,.043,.345*s,.184,.128)
                O.hoja(m,0.,3.671,.043,.236*s,.218,.153)
                m.mat='bronce'
            m.caja(-.046,.046,3.19,4.179,.011,.055)
            O.flor(m,0.,3.168,.087,.19,7,corola='nord-jade')
            m.objeto('marco de azulejo para el reloj')
        for x,z in ((-9.983,-246.964),(10.904,-245.131),
                    (-17.741,-253.61),(16.783,-252.525)):
            objeto('papelera','P0',x,.0,z)
        for x in (-4.246,5.067):
            objeto('banco-vestibulo','P0',x,.0,-261.597,90 if x<0. else -90.)


def vidriera():
    """Tríptico de vidrio emplomado en el vano de la calle Xàtiva."""
    m=Malla('nord-caoba')
    for s in (-1,1):
        m.caja(s*1.471-.087,s*1.471+.087,.0,5.312,-.097,.064)
        m.caja(s*.627-.046,s*.627+.046,.0,5.512,-.063,.041)
    for y,w in ((.202,2.92),(2.916,2.92),(3.814,1.239)):
        m.caja(-w/2,w/2,y-.067,y+.067,-.084,.042)
    m.mat='nord-luz'
    m.cara([(-1.455,.216,-.021),(1.455,.216,-.021),
            *O.segmento(.0,5.161,-.021,2.911,.32)])
    m.mat='nord-grafito'
    for x in np.linspace(-1.28,1.28,11):
        m.caja(x-.009,x+.009,.199,5.157,-.012,.003)
    for h in np.arange(.434,5.154,.321):
        m.caja(-1.42,1.42,h,h+.013,-.012,.004)
    for s in (-1,1):
        for x,h in ((1.092,4.283),(1.171,3.648),(.905,3.126)):
            m.mat='nord-esmeralda'
            O.curva(m,[(s*.788,h-.029,.009),(s*x,h-.126,.009),
                       (s*1.352,h+.192,.009)],.028)
            m.mat='nord-jade'
            O.hoja(m,s*x,h-.096,.019,-s*.228,.244,.193)
            m.mat='nord-azul'
            O.hoja(m,s*x,h-.096,.013,s*.115,.474,.153)
            m.mat='nord-naranja'
            O.disco(m,s*x,h,.031,.107,n=14)
            m.mat='nord-rubí'
            O.disco(m,s*x+.019,h-.019,.034,.071,n=12)
        m.mat='nord-jade'
        O.hoja(m,.0,3.427,.023,s*.567,.232,.194)
        m.mat='nord-azul'
        O.hoja(m,.0,3.394,.021,s*.53,.017,.139)
    escudo(m,0.,2.837,.077,.318)
    for k in range(10):
        a=k*math.tau/10
        x,h=.398*math.cos(a),4.664+.396*math.sin(a)
        O.flor(m,x,h,.051,.131,6,borde='nord-esmeralda',
               corola='nord-rubí',centro='nord-marfil')
    m.objeto('vidrio emplomado con rosas y naranjas',luz=0)


def interior():
    cubierta_vestibulo()
    cabecera()
    artesonado()
    taquillas()
    with capa(nivel='P0',parte='base',luz=0),marco(XF,ZF+.119):
        vidriera()
    arrimaderos()


def arrimaderos():
    """Greca de madera, vierteaguas y hojas de azahar sobre las puertas."""
    def pieza():
        m=Malla('nord-caoba')
        m.caja(-.719,.719,.229,.966,.016,.044)
        m.caja(-.719,.719,1.121,1.238,.004,.081)
        for t in (-1,1):
            m.caja(t*.685-.021,t*.685+.021,.102,1.334,.015,.094)
            m.mat='bronce'
            m.caja(t*.661-.011,t*.661+.011,1.314,1.578,.023,.042)
            m.mat='nord-caoba'
        m.mat='nord-mosaico'
        m.caja(-.683,.683,.972,1.116,.016,.064)
        for x in np.linspace(-.605,.605,9):
            m.mat='nord-jade'
            O.hoja(m,x,1.016,.071,.061,.072,.054,.096)
            m.mat='nord-azul'
            O.hoja(m,x,1.016,.073,-.063,.068,.056,.031)
        return m.objeto('banda de azulejo del zócalo',luz=0)
    with capa(nivel='P0',parte='base',luz=0):
        sitios=[(17.231,0.,z,-90.) for z in (-253.577,-249.823,-245.722)]
        sitios.extend((-18.918,0.,z,90.) for z in (-258.207,-244.073,-242.634))
        sitios.extend((u,0.,ZA+.013,0.) for u in (-14.013,-9.141))
        sitios.extend((u,0.,-258.969,0.) for u in (9.188,13.191))
        repetir(pieza(),sitios)
        # Tres coronas de madera y un par de estrellas de mosaico en cada arco.
        for x,g,vanos in ((-18.926,90.,[(-247.953,3.616,4.221,.283),
                                        (-254.39,4.812,4.655,.362)]),
                           (17.249,-90.,[(-255.932,2.21,3.412,.201),
                                        (-248.20,2.21,3.412,.201)])):
            for z,w,h,a in vanos:
                with marco(x,z,g):
                    m=Malla('nord-caoba')
                    for s in (-1,1):
                        u=s*(w*.5+.053)
                        m.caja(u-.063,u+.063,0.,h-a+.085,-.063,.077,.009)
                        m.caja(u-.099,u+.099,0.,1.294,-.038,.124,.011)
                        m.mat='bronce'
                        m.caja(u-.012,u+.012,h-a+.212,5.692,.009,.027)
                        m.caja(u-.067,u+.067,1.418,1.566,.074,.095)
                        naranjas(m,u,h-a+.22,.043,.074,3)
                        m.mat='nord-caoba'
                    O.ceja(m,0.,h-a,.029,w,a,.092,.109)
                    O.ceja(m,0.,h-a+.148,.021,w+.061,a,.019,.021)
                    m.mat='bronce'
                    O.ceja(m,0.,h-a+.131,.023,w+.043,a,.018,.024)
                    for s in (-1,1):
                        m.mat='nord-jade'
                        O.hoja(m,.0,h+.197,.042,s*.379,.081,.151,.311)
                        O.hoja(m,.0,h+.197,.044,s*.199,.246,.138,.14)
                    O.flor(m,.0,h+.337,.06,.113,6,corola='nord-azul')
                    m.objeto('arco con remates de azahar')
        # La caja de las taquillas se destaca con una cenefa continua sobre
        # cada montante, en el mismo tono que las bandas de arrimadero.
        with marco(1.095,ZB-.173,180.):
            m=Malla('bronce')
            for x in np.arange(-3,4)*VENT:
                m.caja(x-.672,x+.672,4.786,4.814,.004,.018)
                for s in (-1,1):
                    m.caja(x+.648*s-.012,x+.648*s+.012,4.721,4.869,.002,.023)
                    m.mat='nord-jade'
                    O.hoja(m,x,4.816,.033,s*.416,.164,.142,.094)
                    m.mat='bronce'
                O.flor(m,x,4.887,.062,.083,6,borde='nord-azul',corola='nord-jade')
                m.mat='bronce'
            m.objeto('mosaico sobre la carpintería')
        # Información moderna, con bandeja, cristal y montantes de acero.
        with marco(-22.917,-247.789,90.):
            m=Malla('acero-inox')
            for x in (-2.211,-1.159,.0,1.159,2.211):
                m.caja(x-.031,x+.031,.0,3.112,-.141,-.064)
            m.caja(-2.208,2.208,2.984,3.141,-.252,-.046)
            m.caja(-2.208,2.208,1.079,1.124,-.342,.091)
            m.mat='granito-liso'
            m.caja(-2.181,2.181,.0,1.065,-.246,-.059)
            m.mat='frente-local'
            m.cara([(-2.18,1.168,-.101),(2.18,1.168,-.101),
                    (2.18,2.927,-.101),(-2.18,2.927,-.101)])
            m.mat='nord-caoba'
            for i in range(4):
                F.texto(m,str(i+1),(i-1.5)*1.107,3.007,-.043,.114,.279)
            m.objeto('cerramiento de la información al viajero',luz=1)
    with capa(nivel='P0',parte='cover',luz=0):
        for x in XP:
            luz_panel(x,5.411,ZP,2.531,2.246,lm=3911,color=(1.,.839,.668),abajo=False)
        for x in (-12.906,12.137):
            luz_panel(x,5.371,-243.65,4.202,1.429,lm=7504,color=(1.,.834,.612))

# ------------------------------------------------------------ Sala dels Mosaics
# Los frisos se rehacen con composiciones originales de teselas. No se calcan
# ni se empaquetan imágenes de los autores de las fotografías de referencia.
CM=21.891
ZM=(ZA+ZB)*.5
PALETA=(
    (.168,.319,.496),(.356,.571,.746),(.594,.695,.751),(.829,.775,.646),
    (.716,.608,.404),(.652,.472,.214),(.276,.433,.267),(.104,.254,.196),
    (.181,.364,.417),(.071,.192,.245),(.108,.083,.045),(.313,.203,.103),
    (.493,.304,.125),(.591,.144,.069),(.796,.373,.122),(.882,.805,.524),
    (.396,.477,.237),(.731,.677,.401),(.492,.48,.316),(.608,.714,.652))


class Teselas(O.Policromia):
    paleta=frozenset('nord-albufera-%02d'%j for j in range(len(PALETA)))
    esmalte='nord-esmalte'


def paisaje(u,v,az,puerta):
    """Cielo, humedal, barca de vela latina y barraca. El friso de los
    laterales interpreta vistas de la huerta, con palmeras y naranjos."""
    f=(u-.5)*math.tau
    # Azul del cielo, nubes y montañas del horizonte.
    if v>.631+.061*math.sin(5.1*f)+.072*math.cos(3.63*f):
        if .748<v+.027*math.sin(f*3)<.923-.043*math.sin(8.67*f) and .23<u<.882:
            c=3 if az<.61 else 2
        else:
            c=0 if v>.941-.047*math.sin(2*f) else (1 if az<.653 else 2)
    elif v>.536+.038*math.sin(5*f):
        c=4 if az>.477 else 18
    elif v>.47+.024*math.cos(9*f):
        c=17 if az<.521 else 16
    elif puerta:
        # Reflejos horizontales en el agua de la Albufera.
        estela=math.cos(v*127+2.6*math.cos(f*8.6))*.11+v*.897+az*.69
        c=9 if estela<.28 else 8 if estela<.546 else 19 if estela<.778 else 3
        if u<.316-v*.137+.024*math.cos(44*v):
            c=16 if az<.56 else 6
        if (u>.797-.15*(.51-v) and u<.801) or (u>.657 and u<.698):
            c=4 if az<.518 else 5
    else:
        # Bancales y camino en fuga.
        y=v+math.cos(11.9*f)*.034-u*.071
        c=(16,17,6,7)[int(14.03*y+az*.714)%4]
        if abs(u-.458+math.cos(v*8.23)*.071)<.025+.155*(.56-v):
            c=3 if az>.68 else 4
    if puerta:
        # Fachada blanca y cubierta a dos aguas de la barraca.
        if .013<u<.219 and .252<v<.917-abs(u-.145)*3.086:
            c=(15 if az<.717 else 3) if u>.126 else (4 if az<.501 else 5)
            if .144<u<.172 and v<.493:
                c=10
            if .141<u<.151 and .576<v<.638:
                c=11
            if .634-abs(u-.146)*1.774<v<.916-abs(u-.146)*3.077:
                c=5 if az<.698 else 12
            if u<.096 and v<.436+az*.071:
                c=6 if az<.447 else 7
        # Dos barcas, una al fondo.
        for x,y,t in ((.817,.231,1.),(.647,.467,.58)):
            a,b=(u-x)/t,(v-y)/t
            if -.083<a<.074 and -.029+.428*abs(a)<b<.047:
                c=10
            if -.003<a<.005 and .02<b<.524:
                c=11
            if .006<a<.082 and .084+.207*a<b<.53-5.01*a:
                c=4 if az<.531 else 15
            if -.056<a<-.004 and .071-.186*a<b<.365+4.665*a:
                c=5 if az<.386 else 17
        if .043<u<.236 and .116<v-.39*(u-.127)**2<.15:
            c=10
        for a,b in ((.198,.455),(.231,.489),(.071,.361)):
            if (u-a)**2+.093*(v-b)**2<.029**2:
                c=7 if az<.46 else 6 if az<.88 else 14
    else:
        if .627<u<.698 and .272<v<.812:
            c=4 if u>.653 else 12
            if .643<u<.681 and .651<v<.727:
                c=10
            if .758<v<.791:
                c=11
        if .636<u<.689 and .811<v<.936-abs(u-.662)*4.651:
            c=5
        for x,y in ((.137,.715),(.291,.456),(.849,.621),(.908,.493)):
            a,b=u-x,v-y
            if -.014<a-.061*b<.011 and -.437<b<.03:
                c=11
            if (a/.118)**2+(b/.163)**2<.7+.729*az:
                c=14 if az>.93 else 7 if b<.13*math.cos(66*u) else 6 if az<.797 else 16
            if -.01<b<.176-.2*abs(a) and abs(a)<.058 and az<.071:
                c=13
    return c


def superficie_albufera(puerta):
    from scipy.spatial import Voronoi
    rng=np.random.default_rng(1168 if puerta else 1707)
    a=4.273 if puerta else 3.397
    y0,y1=2.754,5.478
    if puerta:
        # El borde del mosaico forma el hueco escalonado del reloj.
        q=[(-a,y0),(-2.086,y0),(-2.086,3.151),(-1.427,3.151),
           (-1.427,3.338),(-1.337,3.594),(-1.157,3.764),(-.918,3.79),
           (.918,3.79),(1.157,3.764),(1.337,3.594),(1.427,3.338),
           (1.427,3.151),(2.086,3.151),(2.086,y0),(a,y0),(a,y1),(-a,y1)]
    else:
        q=[(-a,y0),(a,y0),(a,y1),(-a,y1)]
    limite=Polygon(q)
    m=Malla('nord-gris')
    m.cara([(x,y,.019) for x,y in q])
    m.mat='nord-azul'
    m.extruir([(-.027,-.021),(.027,-.021),(.027,.021),(-.027,.021)],
              [(x,y,.029) for x,y in q],cerrado=True,arriba=(0.,0.,1.))
    g=m.objeto('recuadro del paisaje de cerámica',luz=0)
    # Semilla fija. Teselas convexas con la junta visible y un relieve leve.
    nx=132 if puerta else 103
    ny=43
    dx=2*a/nx
    dy=(y1-y0)/ny
    p=np.asarray([(-a+(i+.5+rng.uniform(-.305,.305))*dx,
                  y0+(j+.5+rng.uniform(-.305,.305))*dy)
                 for j in range(-2,ny+2) for i in range(-2,nx+2)])
    vor=Voronoi(p)
    m=Teselas()
    for (x,y),reg in zip(p,vor.point_region):
        indices=vor.regions[reg]
        if len(indices)<3 or -1 in indices or abs(x)>a+.088 or not y0-.089<y<y1+.089:
            continue
        coords=vor.vertices[indices]
        curva=Polygon(coords)
        if not limite.contains(curva):
            curva=limite.intersection(curva)
            if curva.area<.00031 or curva.geom_type!='Polygon':
                continue
            coords=np.asarray(curva.exterior.coords)[:-1]
        q=.965*coords+.035*coords.mean(axis=0)
        if min(np.linalg.norm(q-np.roll(q,1,axis=0),axis=1))<.00038:
            continue
        q=_ccw(q)
        c=paisaje(.5+.5*x/a,(y-y0)/(y1-y0),rng.random(),puerta)
        m.mat='nord-albufera-%02d'%c
        v=rng.uniform(.0241,.031)
        m.cara([(x,y,v) for x,y in q])
    g+=m.objeto('teselas de la Albufera' if puerta else 'teselas de la huerta',luz=0)
    return g


def guirnalda():
    """Guirnaldas de fruto y flor bajo el arco del reloj."""
    m=Malla('bronce')
    for s in (-1,1):
        for u in (.0,1.966):
            h=2.359+.186*u
            O.anillo(m,u*s,h,.04,.063,.021,.022,n=12)
        def punto(t):
            return 1.916*s*t,2.284+.389*t-.47*math.sin(math.pi*t)
        p=[(*punto(t),.042) for t in np.linspace(.0,1.,19)]
        O.curva(m,p,.022)
        for i in range(21):
            t=(i+.5)/21
            x,y=punto(t)
            m.mat='nord-esmeralda' if i%2 else 'nord-jade'
            O.hoja(m,x,y,.045,s*(-.041 if i%2 else .073),-.149,.094)
            if i%3==0:
                naranjas(m,x,y-.048,.063,.044,3)
        m.mat='bronce'
    for x in (-2.771,0.,2.771):
        a=2.60 if x else 2.26
        for i in range(6):
            s=1 if i%2 else -1
            m.mat='nord-jade' if i%2 else 'nord-esmeralda'
            O.hoja(m,x,a-.081*i,.051,s*.141,-.103,.072)
            if i%2:
                O.flor(m,x,a-.079*i,.065,.044,6,corola='nord-amarillo')
    return m.objeto('guirnalda de azahar',luz=0)


def arteson():
    """Cuadrícula bicolor del techo de la sala."""
    m=Malla('nord-mosaico')
    a=.405
    c=.263
    m.cara([(-a,-a,.004),(a,-a,.004),(a,a,.004),(-a,a,.004)])
    for k in range(4):
        t=k*math.pi/2
        x,y=math.cos(t),math.sin(t)
        def p(u,v,h):
            return u*x-v*y,u*y+v*x,h
        m.mat='nord-jade'
        m.cara([p(-a,c,.008),p(0,c,.008),p(0,a,.008),p(-a,a,.008)])
        m.mat='nord-esmeralda'
        m.cara([p(0,c,.009),p(c,c,.009),p(c,a,.009),p(0,a,.009)])
        m.mat='nord-azul'
        m.cara([p(-a,-a,.013),p(a,-a,.013),p(a,-a+.024,.013),p(-a,-a+.024,.013)])
        m.cara([p(-.091,c,.014),p(0.,c-.092,.014),p(.091,c,.014),p(.0,c+.092,.014)])
        m.mat='nord-cielo'
        m.cara([p(.043,.16,.017),p(.16,.043,.017),p(.244,.244,.017)])
    O.flor(m,0.,0.,.024,.159,5,borde='nord-esmeralda',corola='nord-amarillo',centro='nord-rubí')
    m.V=[(x,YC-z,y) for x,y,z in m.V]
    return m.objeto('roseta de cerámica en la techumbre',luz=0)


def cenefa():
    m=Malla('nord-esmeralda')
    m.caja(-.437,.437,5.551,5.636,.017,.089)
    m.caja(-.437,.437,5.993,6.077,.018,.091)
    m.mat='nord-azul'
    m.caja(-.437,.437,5.649,5.702,.018,.074)
    m.caja(-.437,.437,6.08,6.114,.018,.126)
    m.mat='bronce'
    for s in (-1,1):
        O.hoja(m,.0,5.754,.041,s*.281,.149,.106,.084)
        O.voluta(m,s*.279,5.831,.057,.118,angulo=90,vueltas=.98,calibre=.012,sentido=s,n=11)
    O.flor(m,.0,5.883,.064,.112,7,borde='nord-esmeralda',corola='nord-jade',centro='nord-amarillo')
    return m.objeto('cenefa de la Sala dels Mosaics',luz=0)


def arana():
    m=Malla('bronce')
    m.torno([(.049,5.192),(.123,5.268),(.078,5.402),(.067,5.549),(.128,5.623),
             (.025,5.741),(.021,6.086),(.144,6.134),(.177,6.218)],n=12)
    m.mat='nord-globo'
    O.bola(m,.0,5.116,.0,.231,n=12)
    for k in range(4):
        a=k*math.pi/2
        x,z=math.sin(a),math.cos(a)
        m.mat='bronce'
        barra(m,(x*.067,5.379,z*.067),(x*.271,5.441,z*.271),'tubo23:6')
        m.torno([(.046,5.291),(.102,5.341),(.068,5.382),(.027,5.467)],x*.271,z*.271,n=9)
        m.mat='nord-globo'
        O.bola(m,x*.271,5.237,z*.271,.132,n=10)
    return m.objeto('araña de bronce con tulipas',luz=0)


def zocalo_mosaicos():
    m=Malla('nord-madera')
    m.caja(-.864,.864,0.,.126,.0,.095)
    m.caja(-.864,.864,.119,1.097,.0,.059)
    m.caja(-.864,.864,1.199,1.278,.0,.088)
    for x in (-.807,.807):
        m.caja(x-.057,x+.057,.122,1.348,.0,.118)
    m.mat='nord-mosaico'
    m.caja(-.788,.788,1.065,1.209,.011,.077)
    for u in np.linspace(-.71,.71,9):
        m.mat='nord-jade'
        O.flor(m,u,1.134,.083,.067,6,borde='nord-jade',corola='nord-azul')
    m.mat='nord-caoba'
    m.caja(.687,.919,1.135,1.753,.0,.119,.012)
    m.mat='nord-globo'
    m.caja(.729,.873,1.288,1.688,.118,.218,.019)
    return m.objeto('arrimadero y aplique de la antigua cafetería',luz=1)


def ceramica():
    for i,rgb in enumerate(PALETA):
        material_propio('nord-albufera-%02d'%i,'pintura',color=rgb)
    za=ZA+.09
    zb=ZB-.09
    x0=17.472
    x1=26.336
    with capa(nivel='P0',parte='base',luz=0):
        with marco(CM,za):
            superficie_albufera(True)
            guirnalda()
            J.reloj('P0',.0,3.861,.091,.487,aro='nord-caoba',fondo='nord-marfil')
        laterales=[(x,0.,ZM+t*3.539,g) for x,g in ((x0,90.),(x1,-90.)) for t in (-1,1)]
        repetir(superficie_albufera(False),laterales)
        # Tres paños y dos hojas de madera en los extremos del testero.
        for x in (CM-3.414,CM+3.414):
            m=Malla('nord-madera')
            m.caja(x-.638,x+.638,.022,2.489,za-.025,za+.131,.015)
            O.ceja(m,x,2.453,za+.126,1.215,.127,.072,.089)
            m.mat='nord-patino'
            m.caja(x-.554,x+.554,.199,1.959,za+.131,za+.139)
            m.caja(x-.558,x+.558,2.115,2.407,za+.131,za+.139)
            m.mat='nord-caoba'
            m.caja(x-.024,x+.024,.109,1.997,za+.139,za+.186)
            m.objeto('puerta de la cafetería original')
        zocalos=[(CM-1.727,0.,za),(CM,0.,za),(CM+1.727,0.,za)]
        zocalos.extend((x1,0.,ZM+(t-3.5)*1.726,-90.) for t in range(8))
        zocalos.extend((CM+(i-2)*1.726,0.,zb,180.) for i in range(5))
        repetir(zocalo_mosaicos(),zocalos)
        guardas=[(x,0.,ZM+(i-7.5)*.8737,g) for x,g in ((x0,90.),(x1,-90.)) for i in range(16)]
        guardas.extend((CM+(i-4.5)*.8737,0.,z,g) for z,g in ((za,0.),(zb,180.)) for i in range(10))
        repetir(cenefa(),guardas)
        # El mobiliario pertenece a la escena de viajeros, no al programa histórico.
        for i in (-1,1):
            objeto('banco-vestibulo','P0',x1-.637,.0,ZM+3.214*i,-90.)
        J.placa('Sala dels Mosaics',17.161,3.654,-255.932,3.209,.402,-90.,
                fondo='nord-caoba',letra='nord-marfil')
    with capa(nivel='P0',parte='cover',luz=0):
        caja(CM,YC,ZM,8.885,.019,14.666,material='nord-mosaico',luz=3)
        # Rombo central y cuatro paños menores en los ángulos.
        sitios=[]
        for i in range(5):
            for j in range(5):
                x=(i-2)*.811
                z=(j-2)*.811
                sitios.append((CM+(x+z)/math.sqrt(2.),0.,ZM+(z-x)/math.sqrt(2.),45.))
        for sx in (-1,1):
            for sz in (-1,1):
                for i in (-1,0,1):
                    for j in (-1,0,1):
                        sitios.append((CM+sx*2.444+i*.811,0.,ZM+sz*5.126+j*.811))
        repetir(arteson(),sitios)
        aranas=[(CM,0.,ZM)]+[(CM+sx*2.008,0.,ZM+sz*4.63)
                             for sx in (-1,1) for sz in (-1,1)]
        repetir(arana(),aranas)
        for x,y,z in aranas:
            luz_panel(x,4.876,z,.54,.54,lm=4966,color=(1.,.703,.464))
            luz_panel(x,5.646,z,.64,.64,lm=2450,color=(1.,.856,.678),abajo=False)



def citas():
    J.referencia('portada', 'Alzado de la calle Xàtiva', (0.52, 1.82, -323.67),
                 (0.56, 10.48, -265.3), 39.0, 'File:Estación_del_Norte,_Valencia,_España,_2014-06-30,_DD_122.JPG', '0i68')
    J.referencia('reloj', 'Reloj, banderas y portada modernista', (0.39, 1.68, -297.47),
                 (0.39, 9.873, -264.4), 35.0, 'File:Estación_del_Norte,_Valencia,_España,_2014-06-30,_DD_125.JPG', '0i70')
    J.referencia('torre', 'Torreón junto a la plaza de Toros', (30.451, 1.63, -291.62),
                 (31.644, 10.12, -267.78), 45.0, 'File:Estació_del_Nord_(València)_-_4.jpg', '0i43')
    J.referencia('detalle', 'Globo y águila de bronce', (5.7, 12.618, -270.92),
                 (0.601, 16.58, -265.14), 39.0, 'File:Valencia_-_Estación_del_Nord_04.jpg', '0i98')
    J.referencia('plaza', 'Farola y marquesina', (10.773, 1.727, -286.844),
                 (18.28, 7.163, -265.687), 48.0, 'File:Valencia-_Estación_del_Norte_(25016382220).jpg', '0i112')
    J.referencia('esquina', 'Portada desde el lado de la plaza de Toros', (13.294, 1.59, -272.38),
                 (-1.932, 8.978, -264.41), 59.0, 'File:Valencia_-_Estación_del_Nord_02.jpg', '0i96')
    J.referencia('citricos', 'Naranjas de cerámica y escudo', (32.102, 16.254, -271.25),
                 (32.102, 16.42, -267.826), 42.0, 'File:València_-_Valencia_27-detall.jpg', '0i134')
    J.referencia('galeria', 'Comercios del ala de Bailén', (6.92, 1.618, -213.438),
                 (-18.38, 4.48, -217.07), 39.4, 'File:Interior_de_la_Estación_del_Norte_(Valencia)_2.JPG', '2i100', luces=True)
    J.referencia('nave', 'Vista general de la nave', (5.55, 1.67, -231.64),
                 (2.87, 3.848, -211.9), 47.0, 'File:Interior_de_la_Estación_del_Norte_(Valencia)_10.JPG', '2i90', luces=True)
    J.referencia('nave-central', 'Cabecera desde el eje de la nave', (3.785, 1.665, -231.21),
                 (3.858, 4.79, -201.6), 45.0, 'File:Interior_de_la_Estación_del_Norte_(Valencia)_11.JPG', '2i91', luces=True)
    J.referencia('anden', 'Andén bajo el linternón', (-1.706, 1.701, -143.2),
                 (3.601, 6.39, -184.48), 39.0, 'File:L04_529_Bf_Valencia_Norte,_Bahnsteighallensanierung.jpg', '2i117', luces=True)
    J.referencia('testero', 'Testero sur del edificio', (9.384, 1.398, -88.06),
                 (8.64, 4.882, -46.76), 37.0, "File:Andanes_de_l'estació_del_Nord_de_València.JPG", '2i10', luces=True)
    J.referencia('ala', 'Remate del ala de Alicante', (51.653, 1.41, -33.818),
                 (30.295, 7.916, -53.27), 45.0, 'File:Estacion_del_Norte_de_Valencia_exterior_01.JPG', '0i24')
    J.referencia('vestibulo', 'Vestíbulo de Demetri Ribes', (14.913, 1.642, -256.684),
                 (-1.393, 2.71, -249.389), 40.0, 'File:València,_Estació_del_Nord-PM_52054.jpg', '2i180', luces=True)
    J.referencia('billetes', 'Carpintería de las taquillas', (12.18, 1.61, -254.11),
                 (-0.582, 2.55, -245.211), 41.0, 'File:Estació_del_Nord_(Ciutat_de_València),_vestíbul.jpg', '2i46', luces=True)
    J.referencia('columna', 'Columna con banco y tulipas', (-3.773, 1.619, -251.829),
                 (5.78, 2.76, -251.74), 49.0, 'File:Estació_vestíbul.jpg', '2i70', luces=True)
    J.referencia('lamparas', 'Detalle de los globos colgantes', (-2.906, 1.849, -255.418),
                 (-5.19, 4.267, -251.74), 47.0, 'File:102_Estació_del_Nord_(València),_columna_i_llum_del_vestíbul.jpg', '2i2', luces=True)
    J.referencia('mosaicos', 'Sala dels Mosaics', (21.776, 1.615, -248.668),
                 (21.885, 4.233, -258.86), 42.5, 'File:002_Estació_del_Nord_(València),_antiga_cafeteria.jpg', '2i0', luces=True)
    J.referencia('albufera', 'Detalle del friso', (21.853, 2.562, -252.671),
                 (21.853, 3.938, -258.984), 39.0, 'File:PM_052071_E_Valencia.jpg', '2i138', luces=True)
    J.cotas([
        ('Luz entre rótulas de la nave',42.85,L*2),
        ('Altura del arco en la clave',20.75,H),
        ('Distancia entre arcos principales',16.,(Z1-Z0)/11),
        ('Distancia entre el muro norte y la primera cercha',15.625,Z0-ZN),
        ('Longitud de la nave cubierta',196.,ZS-ZN),
        ('Ancho de la cubierta en planta',44.8,D*2),
        ('Altura del arranque de alma llena',3.,3.),
        ('Ancho de ala de los arranques',.4,.4),
        ('Espesor de ala de los arranques',.03,.03),
        ('Espesor del alma en el arranque',.011,.011),
        ('Ancho de las placas de los cordones',.30,.30),
        ('Cabeza del roblón',.04,.04),
        ('Canto de las vigas Pratt longitudinales',.85,.85),
        ('Paso de montantes de las vigas Pratt',1.,1.),
        ('Altura del linternón sobre la clave',2.30,2.30),
        ('Distancia entre cerchas del linternón',2.,2.),
        ('Canto de la viga de zuncho',.6,.6),
        ('Ancho de ala de la viga de zuncho',.20,.20),
        ('Espesor de chapa del canalón',.008,.008)],
        'https://riunet.upv.es/handle/10251/240441',
        'Estudio UPV de la cubierta de la nave. Magnitudes nominales de la estructura original.')
    E.notas.extend([
        'Los 12 arcos, las 11 líneas de vigas longitudinales, los apoyos y las 90 cerchas del '
        'linternón siguen la planta y las secciones publicadas por Alcaide de Wandeleer y '
        'Ruiz Valiente. Las ordenadas intermedias del arco se han leído gráficamente.',
        'La planta de los locales y los pasos se ajusta a los contornos públicos del plano. '
        'Los montantes, colores y detalles de escudos, águila, paneles, mosaicos, mobiliario '
        'y farolas son interpretaciones en volumen contrastadas con las vistas enlazadas.',
        'Se representa la nave terminada sin andamios provisionales de restauración. '
        'El modelo incluye la boca de Xàtiva, sin desarrollar el metro subterráneo.'])
    E.notas.append(
        'Las dos columnas, la madera de las taquillas y los motivos de la Sala dels '
        'Mosaics se contrastan con https://www.jdiezarnal.com/valenciaestaciondelnorte.html . '
        'La ubicación de la antigua cafetería junto a la plaza de Toros y las particiones '
        'sin contorno público son aproximaciones. Los paisajes de la Albufera y la huerta '
        'son composiciones originales de teselas, no copias de los paneles históricos.')


def modela():
    global E
    E=estacion('65000')
    E.singular=True
    F.materiales()
    J.materiales()
    materiales()
    if toca('techo'):
        techo()
    if toca('via'):
        via()
    if toca('fachada'):
        fachada()
    if toca('laterales'):
        laterales()
    if toca('interior'):
        interior()
    if toca('ceramica'):
        ceramica()
    O.agrupar_pequenos(540,20)
    citas()


if __name__ in ('estacion', '__main__'):
    modela()
