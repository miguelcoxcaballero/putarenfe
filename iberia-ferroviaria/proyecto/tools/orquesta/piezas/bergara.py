"""Tres ramales. Compás de cinco pulsos con acentos de zortziko y final en canon."""
from atriles import *
META=dict(id='bergara',titulo='Tres ramales',familia='red',animo='day',bpm=99,compas=5,
    descripcion='Tres motivos de cinco pulsos confluyen en Bergara. El clarinete, el oboe y la flauta ocupan por turnos el mismo cruce.',
    mezcla=dict(sala='camara',rev=1.,realce_mel=2.2))
RAMA1='''G4:1 B4:1.5 D5:.5 E5:1 D5:1|
A4:1.5 C5:.5 E5:1.5 D5:.5 C5:1|
B4:1 -:.5 D5:.5 G5:1.5 F#5:.5 E5:1|
D5:1.5 A4:.5 B4:1 A4:.5 F#4:.5 D4:1|
E4:1 A4:1.5 C5:.5 D5:1 E5:1|
F#5:1.5 D5:.5 B4:1.5 G4:.5 A4:1|
B4:1 D5:.5 E5:.5 C5:1.5 A4:.5 F#4:1|
G4:3 -:1 D4:1'''
RAMA2='''E5:1.5 G5:.5 F#5:1 D5:.5 C5:.5 B4:1|
C5:2 G4:1 -:.5 B4:.5 E5:1|
D5:1.5 B4:.5 A4:1 F#4:1 A4:1|
B4:1 G4:1 D4:1.5 E4:.5 G4:1|
A4:1 E5:1.5 D5:.5 C5:1 B4:1|
A4:1.5 D5:.5 F#5:1.5 E5:.5 D5:1|
G5:1 F#5:.5 E5:.5 D5:1 B4:1 D5:1|
E5:2 D5:1 -:1 G4:1'''
RAMA3='''D4:2 G4:1 B4:2|
C5:1 E4:1 G4:1 A4:2|
G4:2 D4:1 E4:2|
F#4:1 A4:1 D4:2 -:1|
C4:2 G4:1 E4:2|
D4:1 B3:1 D4:1 F#4:2|
G4:1 E4:1 C4:1 D4:2|
D4:2 B3:1 G3:2'''
AA='G6|Am7|Em7|D|Am7|Bm7|C D7|G'
BB='Em7|Cmaj7|D|G|Am9|D|G6|C D'


def componer(p):
    p.rubato(.018)
    i=escena(p,'El enlace','G|Am7|Em7|D')
    a=escena(p,'Primer ramal',AA)
    b=escena(p,'Segundo ramal',BB)
    c=escena(p,'Tercer ramal',AA)
    d=escena(p,'El túnel',BB)
    e=escena(p,'La bifurcación',AA)
    z=escena(p,'Encuentro','Em7|Am7|D7|G69')
    p.dinamica([(i,.86),(a,.97),(b,1),(c,.94),(d,.8),(d+5,.96),(e,1.08),(z,.98),(z+4,.72)])
    p.nivel('flauta_pico',-3)
    p.nivel('pandereta',-3)
    p.nivel('caja',-3)
    p.nivel('flauta',-1)
    p.ostinato('chelos',i,4,'1.53..5..3',.4,'pizz',lo=37)
    cantar(p,i,'piano',RAMA1,.53,0,fin=4)
    p.golpes('caja',i+2,2,'X..o.x..o.',.27,'sin_bordon')
    cantar(p,a,'clarinete',RAMA1,.56)
    p.bajo('contrabajos',a,8,[(0,1,1.65,1),(2,5,1.2,.8),(3.5,1,1.25,.78)],.41,'pizz')
    acentos(p,a,8,MEDIOS,'..x..o..x.|..o..x..o.',.36,'pizz',1.25)
    p.golpes('caja',a+2,6,'X..o.x..o.|x..o.x..of',.32,'sin_bordon')
    p.arpegio('arpa',a+4,4,1,'sube',45,70,.36)
    p.contracanto('oboe',a+4,4,.34,(61,74))
    cantar(p,b,'oboe',RAMA2,.55)
    cantar(p,b,'flauta',RAMA2,.38,0,ini=4)
    p.bajo('contrabajos',b,8,'largo',.4)
    p.colchon(b,8,MEDIOS,.33)
    p.ostinato('piano',b,8,'1..53..58.',.37,'normal',lo=43,dur=1.6)
    p.golpes('pandereta',b,8,'x..o.x..o.',.27)
    p.ritardando(b+7,c,.9)
    cantar(p,c,'trompa',RAMA3,.52)
    cantar(p,c,'violin_solo',RAMA1,.44,0,ini=4)
    p.arpegio('arpa',c,8,.5,'ola',45,74,.35)
    p.ostinato('violines2',c,8,'..3..5..3.',.32,'pizz',lo=56)
    p.bajo('chelos',c,8,'largo',.39,lo=39)
    p.golpes('caja',c+4,4,'X..o.x..o.',.3,'sin_bordon')
    p.tempo(d,93)
    cantar(p,d,'piano',RAMA2,.53,-1,fin=4)
    cantar(p,d,'flauta_pico',RAMA2,.48,1,ini=4)
    p.colchon(d,8,'cuerda_grave',.28)
    p.ostinato('violas',d+4,4,'1.53..5..3',.39,'spic',lo=48)
    p.golpes('pandereta',d+4,4,'x..o.x..o.',.3)
    p.tempo(d+3,104,e)
    alzar(p,e,3.8,.46,True)
    cantar(p,e,'violines1',RAMA1,.59)
    cantar(p,e,'trompa',RAMA3,.48)
    cantar(p,e,'flauta',RAMA1,.4,0,ini=4)
    p.ostinato('chelos',e,8,'1..58.5.35',.45,lo=36)
    p.bajo('contrabajos',e,8,'dos',.45)
    p.colchon(e,8,DIVISI,.35)
    acentos(p,e,8,'trombones','X..o.x..o.',.4,'marc',1.5)
    p.golpes('caja',e,8,'X..o.x..of|x..x.o..xo',.39,'marcial')
    p.golpes('bombo',e,8,'X....x....',.39,'seco')
    p.golpes('pandereta',e,8,'x..o.x..o.',.28)
    p.tempo(z,98)
    eco(p,z,'clarinete','G4:1 B4:1.5 D5:.5 E5:1 D5:1 C5:2 A4:1 G4:2',.46)
    eco(p,z+1,'oboe','A4:1 C5:1.5 E5:.5 G5:1 E5:1 D5:2 F#5:1 A5:2',.42)
    eco(p,z+2,'flauta','D5:1 F#5:1.5 A5:.5 C6:1 A5:1 G5:3.5',.44)
    p.colchon(z,4,MEDIOS,.32)
    p.arpegio('arpa',z,3,.5,'sube',46,79,.32)
    p.acorde_tutti(z+3,0,3.7,.45,('cuerda','metal'),bajo=('contrabajos',),expr='dim')
    p.ritardando(z+2,z+3.3,.73,False)
