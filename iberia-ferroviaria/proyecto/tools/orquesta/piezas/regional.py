"""El último regional. Balada de dos solistas, con una segunda voz que llega tarde."""
from atriles import *
META=dict(id='regional',titulo='El último regional',familia='red',animo='night',bpm=72,compas=4,
    descripcion='La guitarra queda sola en el andén. Un saxofón tenor y un violín se contestan a través de la ventanilla.',
    mezcla=dict(rev=.38,realce_mel=2.35,rev_fam={'guitarra':-2.4,'madera':-1.2},calor=.5,brillo=-.2))
RUTA='''-:.5 A3:.5 C4:1 E4:1.5 D4:.5|
C4:1.5 A3:.5 G3:1 E3:1|
F3:.5 A3:.5 C4:1 E4:.5 G4:.5 A4:1|
G4:2 -:.5 D4:.5 B3:1|
C4:.5 E4:.5 G4:1 B4:1.5 A4:.5|
G4:1 E4:.5 D4:.5 C4:1 A3:1|
B3:1.5 D4:.5 F4:1 E4:.5 D4:.5|
B3:2 G#3:1 -:1'''
ANDEN='''A4:1.5 E5:.5 F5:1 E5:.5 D5:.5|
C5:2 G4:1 B4:.5 C5:.5|
D5:1 A4:.5 C5:.5 E5:1 G5:1|
F#5:1.5 D5:.5 A4:1 -:1|
G4:.5 B4:.5 E5:1 G5:1.5 F5:.5|
E5:1 C5:.5 A4:.5 F4:1.5 A4:.5|
B4:1 F5:.5 E5:.5 D5:1 B4:1|
G#4:1 E4:.5 D4:.5 E4:1 -:1'''
R='Am9|C/G|Fmaj9|G|Cmaj7|Am7|Bm7b5|E7b9'
S='Dm9|Cmaj7|Am11|D7|Em7|Fmaj7|Bm7b5|E7'


def componer(p):
    p.rubato(.025)
    i=escena(p,'La taquilla','Am9|C/G|Fmaj9|E7')
    a=escena(p,'La vía dos',R)
    b=escena(p,'El viajero',S)
    c=escena(p,'Al otro lado',R)
    j=escena(p,'Farolas','Dm9|Fmaj7|Bm7b5|E7b9')
    d=escena(p,'La ventanilla',S)
    e=escena(p,'El último regional',R)
    z=escena(p,'El apeadero','Dm9|Fmaj9|E7b9|Am69')
    p.dinamica([(i,.85),(a,.92),(b,1),(c,.94),(j,.8),(d,1.04),(e,.95),(z,.85),(z+4,.72)])
    p.nivel('guitarra',2.2)
    p.nivel('saxo_tenor',-.9)
    p.nivel('piano',1.8)
    p.nivel('bateria',-5)
    p.nivel('violines1',-1)
    p.arpegio('guitarra',i,4,.5,'sube',40,74,.43)
    eco(p,i,'piano','-:1 A4:1 C5:1 E5:1 G5:1 E5:1 D5:2 C5:3 -:1 B4:2 G#4:1 -:1',.43)
    p.nota('vibrafono',i+3,1,2.6,'E4',.28,'arco',ataque=.45)
    cantar(p,a,'saxo_tenor',RUTA,.57)
    p.arpegio('guitarra',a,8,.5,'quebrado',40,73,.36)
    p.bajo('contrabajo_jazz',a+2,6,'largo',.42)
    p.colchon(a+4,4,DIVISI,.24)
    p.ritardando(a+7,b,.89)
    cantar(p,b,'violin_solo',ANDEN,.55)
    p.bajo('contrabajos',b,8,'largo',.34)
    p.arpegio('piano',b,8,.5,'ola',39,72,.38)
    p.colchon(b,8,MEDIOS,.3)
    p.contracanto('clarinete',b+4,4,.35,(53,67))
    p.tempo(c,74)
    cantar(p,c,'guitarra',RUTA,.69)
    acentos(p,c,8,TECLA,'x..o...x|..o..x..',.32,largo=2.8)
    p.bajo('contrabajo_jazz',c,8,'dos',.43)
    p.golpes('bateria',c,8,'..x...o.',.29,'hatpedal')
    p.golpes('bateria',c+4,4,'x..o..x.|x...o.x.',.27,'ride')
    p.colchon(c+4,4,'trompas',.24)
    p.ritardando(c+7,j,.82)
    p.tempo(j,68)
    p.arpegio('arpa',j,4,1,'sube',42,72,.34)
    eco(p,j,'vibrafono','F4:1 A4:.5 E5:.5 -:.5 D5:1 C5:.5 G4:2 A4:2 B4:1 F4:2 A4:1 G#4:2 E4:1 -:1',.45)
    p.colchon(j,4,DIVISI,.23,'trem',escalonado=.83)
    p.tempo(j+1,75,d)
    alzar(p,d,4,.39,False,False)
    cantar(p,d,'violines1',ANDEN,.59)
    cantar(p,d,'saxo_tenor',ANDEN,.49,-1,ini=2)
    p.bajo('contrabajos',d,8,'largo',.42)
    p.colchon(d,8,MEDIOS,.37)
    p.arpegio('piano',d,8,.5,'ola',40,76,.4)
    p.golpes('bateria',d,8,'x...o.x.|x..o..x.',.28,'ride')
    p.contracanto('trompa',d+4,4,.37,(48,61))
    p.ritardando(d+6.6,e,.84)
    p.tempo(e,71)
    cantar(p,e,'clarinete',RUTA,.51,1,fin=4)
    cantar(p,e,'piano',RUTA,.54,1,ini=4)
    p.arpegio('guitarra',e,8,.5,'quebrado',41,72,.39)
    p.bajo('chelos',e,8,'largo',.34,lo=38)
    p.colchon(e,4,DIVISI,.28)
    p.nota('vibrafono',e+7,1,2.7,'E4',.24,'arco',ataque=.5)
    eco(p,z,'saxo_tenor','-:.5 A3:.5 C4:1 E4:1.5 D4:.5 C4:2 A3:1 G3:1 B3:1.5 D4:.5 G#3:1 B3:1 A3:3',.44)
    p.arpegio('guitarra',z,3,1,'sube',41,71,.4)
    p.rasgueo(z+3,0,3.55,.47,tiempo=.14)
    p.colchon(z,4,MEDIOS,.24,expr='dim')
    p.nota('piano',z+3,.14,3.6,['A2','C4','F#4','B4'],.3,'normal')
    p.ritardando(z+2,z+3.8,.66,False)
