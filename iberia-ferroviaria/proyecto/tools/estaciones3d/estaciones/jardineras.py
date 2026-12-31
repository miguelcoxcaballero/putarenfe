"""Jardineras y palmas de interior. Geometría procedural en metros, sin atlas fotográficos."""
import math
import numpy as np
import taller_est as T


def materiales():
    for k,color in [('palma-sombra',[.046,.102,.018]),
                    ('palma-hoja',[.112,.241,.043]),
                    ('palma-luz',[.233,.359,.081]),
                    ('palma-peciolo',[.307,.347,.104]),
                    ('palma-fibra',[.237,.141,.064])]:
        T.material_propio(k,'pintura',color=color,rug=[.33,.497],macro=.136,metal=.005)


def palma(sitios,maceta='granito-gris-oscuro',semilla=37,frondas=12,metal='acero-inox'):
    """Kentia en jardinera cilíndrica. Sitios (x,y,z,ángulo,escala) en el marco actual."""
    if not sitios:
        return
    rng=np.random.default_rng(semilla)
    m=T.Malla(maceta)
    m.torno([(0.,.024),(.263,.024),(.289,.059),(.314,.084),(.375,.545),
             (.392,.588),(.389,.616),(.371,.632),(.339,.628),(.334,.551)],n=20)
    m.mat=metal
    for r,y in [(.314,.094),(.381,.556)]:
        m.torno([(r,y), (r+.009,y+.011), (r+.006,y+.022), (r,y+.024)],n=20)
    m.mat='tierra'
    m.torno([(.339,.562),(.281,.571),(.127,.581),(0.,.577)],n=20)
    for i in range(3):
        t=i*math.tau/3+.38
        p=np.array([.131*math.cos(t),.553,.131*math.sin(t)])
        m.mat='palma-fibra'
        m.torno([(.071,.55),(.072,.711),(.059,.884),(.042,1.117),(.031,1.371)],
                p[0],p[2],n=8)
        m.mat='palma-peciolo'
        for j in range(6):
            r=.07-j*.005
            y=.639+j*.123
            m.torno([(r,y),(r+.004,y+.019),(r-.001,y+.028)],p[0],p[2],n=8)
    for j in range(frondas):
        a=j*2.39996+rng.uniform(-.11,.11)
        h=rng.uniform(1.329,1.721)*(.816+.184*j/frondas)
        largo=(1.-.44*j/frondas)*rng.uniform(.886,1.214)
        t=(j%3)*math.tau/3+.38
        origen=np.array([.131*math.cos(t),1.032+.183*(j%3),.131*math.sin(t)])
        radial=np.array([math.cos(a),0.,math.sin(a)])
        transversal=np.array([-math.sin(a),0.,math.cos(a)])
        cenit=np.array([0.,1.,0.])
        def punto(u):
            return origen+largo*(.176*u+.824*u*u)*radial+h*(1.847*u-1.144*u*u)*cenit
        m.mat='palma-peciolo'
        pts=[tuple(punto(u)) for u in np.linspace(0.,1.,8)]
        m.extruir(T.perfil('tubo17:5')[0],pts,tapas=False)
        for k in range(15):
            u=.231+k*.0532
            ancho=.054*(1.-.423*u)
            lon=(.19+.26*math.sin((u-.139)*math.pi))*(1.-.4*u)
            for s in (-1,1):
                q=min(.998,u+rng.uniform(-.009,.012))
                raiz=punto(q)
                tangente=punto(q+.01)-punto(q-.01)
                tangente=tangente/np.linalg.norm(tangente)
                dir=s*transversal*.88+tangente*(.48+.484*u)
                punta=raiz+dir*lon-cenit*(.1+.19*(1-u))
                medio=raiz+dir*(lon*.525)-cenit*.023
                m.mat=('palma-sombra','palma-hoja','palma-hoja','palma-luz')[
                    int(rng.integers(0,4))]
                for v in (-1.,1.):
                    p=[raiz,medio+tangente*ancho*v-cenit*.017,punta,medio]
                    m.cara([tuple(t) for t in (p if v*s>0 else p[::-1])])
    T.repetir(m.objeto('Kentia en jardinera',luz=.863),sitios)
