"""La llave del puerto. Música original en 7/4 para el paso de Pajares."""
from atriles import *
META=dict(id='puerto',titulo='La llave del puerto',familia='red',animo='day',bpm=106,compas=7,
    descripcion='Pajares en siete pulsos. Un reclamo de trompa pierde sus dos últimas notas en el túnel y las recupera al salir a Asturias.',
    mezcla=dict(rev=-.25,realce_mel=2.6,calor=.5))

# Pregunta al norte, en 3 + 2 + 2
A='''D4:1.5 A4:.5 C5:1 B4:1 A4:1 F4:1 E4:1|
D4:2 -:.5 A3:.5 C4:2 G4:1.5 E4:.5|
F4:1 A4:1 D5:1 C5:1.5 A4:.5 G4:1 F4:1|
E4:3 -:.5 E4:.5 G4:1 B4:1 A4:1|
Bb4:1.5 D5:.5 C5:1 A4:2 F4:.5 G4:.5 A4:1|
G4:1.5 E4:.5 C4:1 D4:2 A3:1 -:1'''
# El tercer grupo adelanta el acento en los compases pares, 2 + 2 + 3.
B='''A4:1.5 C5:.5 D5:2 F5:1 E5:1 D5:1|
C5:2 A4:1 G4:1 E4:1.5 F4:.5 G4:1|
A4:1 D5:1 G5:1.5 F5:.5 E5:2 C5:1|
D5:3 F5:1 A5:1 G5:.5 F5:.5 D5:1|
E5:1.5 G5:.5 A5:1 G5:1 E5:1 B4:1.5 C5:.5|
D5:2 B4:2 A4:1 E4:1 -:1'''
LLAVE='Dm9|Cadd9|Bbmaj7|Am7|Bbmaj9|C Dm'
CIMA='Dm7|Fmaj7|Cadd9|Bbmaj7|Em7|G A7sus4'


def componer(p):
    p.rubato(.018)
    i=escena(p,'En la boca sur','Dm9|C/D|Dm|G/D')
    a=escena(p,'La llave',LLAVE)
    b=escena(p,'Alta montaña',CIMA)
    c=escena(p,'Bajo la cordillera','Dm9|C/D|Bb/D|A7sus4')
    d=escena(p,'Las dovelas',LLAVE)
    e=escena(p,'Asturias',CIMA)
    z=escena(p,'La boca norte','Gmaj7|Cadd9|Asus4 A|D69')
    p.dinamica([(i,.8),(a,.97),(b,1),(c,.79),(d,.93),(e,1.05),(z,.93),(z+4,.72)])
    p.nivel('trompa',1)
    p.nivel('violines1',-1)
    p.nivel('yunque',-11)
    p.bajo('contrabajos',i,4,'pedal',.34)
    p.ostinato('chelos',i,4,'1..5..8...5.3.',.39,'pizz',lo=36,variar=0)
    eco(p,i,'trompa','-:1 D3:2 A3:1 C4:1 B3:1 A3:1 -:2 E3:1 G3:2 C4:2 F3:3 A3:2 D4:2 -:1 G4:1 D4:1 B3:2 A3:2',.47)
    p.colchon(i+2,2,DIVISI,.24,'trem')
    cantar(p,a,'clarinete',A,.59)
    p.bajo('contrabajos',a,6,[(0,1,2.7,1),(3,5,1.6,.85),(5,8,1.6,.9)],.44,'pizz')
    p.arpegio('piano',a,6,1,'quebrado',39,72,.41)
    p.colchon(a+2,4,MEDIOS,.35)
    p.golpes('caja',a+4,2,'X.....x...x.o.',.29,'sin_bordon')
    alzar(p,b,4,.4)
    cantar(p,b,'violines1',B,.59)
    cantar(p,b,'trompa',B,.45,-1,ini=2)
    p.arpegio('arpa',b,6,.5,'ola',45,77,.36)
    p.bajo('contrabajos',b,6,'largo',.43)
    p.colchon(b,6,DIVISI,.37)
    p.ostinato('chelos',b,6,'1.53..1.5.8.5.',.43,lo=36)
    p.golpes('bombo',b,6,'X.....x...x...|X...o...x...o.',.39,'seco')
    p.ritardando(b+5,c,.87)
    p.tempo(c,97)
    p.bajo('contrabajos',c,4,'pedal',.34)
    p.ostinato('vibrafono',c,4,'1..5..8...5...',.33,'normal',lo=55,dur=1.6,variar=0)
    eco(p,c,'fagot','D3:1.5 A3:.5 C4:1 B3:1 A3:1 -:2 D3:3 E3:1 G3:1 -:2 F3:1 A3:1 D4:1 C4:1.5 A3:.5 -:2 E3:3 -:2 E3:1 A3:1',.46)
    p.golpes('yunque',c,4,'x......|...o.x.',.32)
    p.colchon(c+2,2,DIVISI,.27,'trem',expr='cresc')
    p.tempo(c+2,108,d)
    cantar(p,d,'chelos',A,.51,-1,fin=3)
    cantar(p,d,'violin_solo',A,.54,0,ini=3)
    p.bajo('contrabajos',d,6,'dos',.41,'pizz')
    p.ostinato('violas',d,6,'158.531..53.5.',.42,lo=48)
    p.ostinato('violines2',d+2,4,'..3..5..3...5.',.33,lo=56)
    p.arpegio('piano',d,6,1,'sube',38,76,.38)
    p.colchon(d+3,3,'trompas',.33)
    p.tempo(d+3,112,e)
    alzar(p,e,5,.54,True)
    p.glissando('arpa',e-1,5,2,'D3','G6',.46)
    cantar(p,e,'violines1',B,.65)
    cantar(p,e,'trompas',B,.55,-1)
    cantar(p,e,'flauta',B,.44,0,ini=2)
    p.ostinato('chelos',e,6,'1585351.5.8.53',.51,lo=36)
    p.ostinato('violas',e,6,'1..53.5.3.8.5.',.43,lo=48)
    p.bajo('contrabajos',e,6,'dos',.47)
    p.colchon(e,6,'trombones',.4)
    p.colchon(e,6,DIVISI,.38)
    p.golpes('caja',e,6,'x.ofx.x.o.x.of',.35,'marcial')
    p.golpes('bombo',e,6,'X.....x...x...|X...o...x...o.',.46)
    timbal(p,e+3)
    p.ritardando(e+5,z,.87)
    p.tempo(z,104)
    eco(p,z,'trompa','D3:1.5 A3:.5 B3:1 D4:1 B3:1 G3:1 F#3:1 E3:3 G3:2 C4:2 D4:1.5 E4:.5 A3:1 C#4:2 E4:2 D4:5',.48)
    p.colchon(z,4,MEDIOS,.34)
    p.arpegio('arpa',z,3,1,'sube',44,77,.34)
    p.acorde_tutti(z+3,0,5.5,.4,('cuerda','madera'),bajo=('contrabajos',),expr='dim')
    p.ritardando(z+2,z+3.75,.7,False)
