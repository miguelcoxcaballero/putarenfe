"""Cambio de guardia. Original para la portada de Año Nuevo de 2027."""
from atriles import *
META=dict(id='relevo',titulo='Cambio de guardia',familia='red',animo='any',bpm=112,compas=4,
    descripcion='Una fanfarria de madera y metal estrena el año. El gesto de los tres silbidos reaparece en la orquesta completa.',
    mezcla=dict(rev=-.25,realce_mel=2.35,calor=.55))
TRES='''-:.5 G4:1 B4:.5 D5:1 A4:1|
F#4:1 A4:.5 B4:.5 D5:1 E5:1|
G5:1.5 F#5:.5 E5:1 B4:1|
C5:.5 E5:.5 G5:1 E5:1.5 D5:.5|
B4:1 G4:1 -:.5 D5:.5 E5:1|
C5:1.5 E5:.5 A5:1 G5:1|
F#5:.5 G5:.5 B5:1 A5:1 E5:1|
D5:2 -:.5 A4:.5 F#4:1'''
VUELO='''E5:1 B4:.5 D5:.5 G5:1.5 F#5:.5|
E5:2 D5:1 A4:1|
C5:1.5 G4:.5 A4:1 C5:1|
D5:.5 E5:.5 F#5:1 A5:1 D5:1|
B4:1 -:.5 B4:.5 E5:1 F#5:1|
G5:1.5 E5:.5 C5:1 A4:1|
D5:1 G5:1 F#5:.5 D5:.5 C5:1|
B4:2 A4:1 -:1'''
R='Gadd9|D/F#|Em9|Cmaj7|G/B|Am7|D6|D'
S='Em7|Dadd9|C6|D|Em9|Am7|G D7|G D'


def componer(p):
    p.rubato(.012)
    i=escena(p,'Año nuevo','Gadd9|D/F#|Em9|C D')
    a=escena(p,'La señal',R)
    b=escena(p,'Por las vías',S)
    c=escena(p,'El reloj',R)
    d=escena(p,'El relevo',S)
    j=escena(p,'Treinta y uno','Em7|Bm7|Cmaj7|D')
    e=escena(p,'Día uno',R)
    f=escena(p,'La nueva red',S)
    g=escena(p,'Mañana',R)
    z=escena(p,'El diario','Cmaj9|Am7|D7sus4 D7|G69')
    p.dinamica([(i,1.02),(a,.92),(b,1),(c,.89),(d,1.02),(j,.78),(e,.97),(f,1.09),(g,.99),(z,.94),(z+4,.78)])
    p.nivel('caja',-3)
    p.nivel('trompetas',-1)
    p.nivel('piano',1.4)
    p.nivel('platos',-2)
    p.nivel('glockenspiel',-4)
    eco(p,i,'trompeta','G4:.5 B4:.5 D5:1 -:.5 D5:.5 B4:1 A4:.5 D5:.5 F#5:1 E5:1 D5:1 B4:1.5 E5:.5 G5:1 E5:1 C5:1 G4:1 A4:1 -:1',.56)
    p.colchon(i,4,'trompas',.43)
    p.ostinato('chelos',i,4,'1.53.585',.44,lo=36)
    p.golpes('caja',i,4,'x..ox.oo|x.f.xoof',.32,'marcial')
    timbal(p,i,0,.47);timbal(p,i+2,0,.46)
    cantar(p,a,'clarinete',TRES,.56,-1)
    p.arpegio('piano',a,8,.5,'quebrado',40,72,.4)
    p.ostinato('violas',a,8,'1..53..5',.37,'pizz',lo=48)
    p.bajo('contrabajos',a,8,'dos',.42,'pizz')
    p.contracanto('flauta',a+4,4,.34,(71,82))
    alzar(p,b,2.6,.41)
    cantar(p,b,'violines1',VUELO,.6)
    cantar(p,b,'trompa',VUELO,.48,-1)
    p.bajo('contrabajos',b,8,'dos',.43)
    p.ostinato('chelos',b,8,'1.5.8.35',.46,lo=38)
    p.colchon(b,8,DIVISI,.35)
    p.arpegio('arpa',b,8,.5,'sube',45,78,.38)
    p.golpes('bombo',b,8,'X...o.x.|X.....o.',.41,'seco')
    cantar(p,c,'piano',TRES,.57)
    p.bajo('fagot',c,8,'dos',.46,'stac',lo=38)
    acentos(p,c,8,MEDIOS,'..x..o.x|...x..x.',.38,'pizz',1.3)
    p.golpes('caja_china',c,8,'x...o...|x..o..x.',.22)
    p.colchon(c+4,4,'trompas',.32)
    p.redoble('caja',c+7,2,2,.48,.16)
    cantar(p,d,'trompetas',VUELO,.53,-1)
    cantar(p,d,'flauta',VUELO,.49,0,ini=3)
    p.bajo('contrabajos',d,8,'dos',.45)
    p.colchon(d,8,MEDIOS,.36)
    acentos(p,d,8,'trombones','X..o..x.|x..x..o.',.4,'marc',1.25)
    p.ostinato('violas',d,8,'1.53.585',.39,lo=48)
    p.golpes('caja',d,8,'X.ofx.fox.ofx.oo',.34,'marcial')
    p.golpes('bombo',d,8,'X...o.x.|x..o..x.',.43,'seco')
    p.ritardando(d+6,j,.82)
    p.tempo(j,102)
    eco(p,j,'oboe','G4:.5 B4:.5 E5:1 -:1 G5:1 F#5:2 D5:1 B4:1 C5:1.5 G4:.5 E4:1 G4:1 A4:2 -:2',.46)
    p.arpegio('arpa',j,4,1,'sube',47,77,.36)
    p.nota('campanas',j+3,0,4,'D4',.28,'normal')
    p.tempo(j+2,112,e)
    cantar(p,e,'violin_solo',TRES,.55)
    p.arpegio('piano',e,8,.5,'ola',40,74,.4)
    p.bajo('chelos',e,8,'largo',.41,lo=37)
    p.colchon(e+2,6,DIVISI,.32)
    p.ostinato('contrabajos',e+4,4,'1..5..3.',.44,'spic',lo=28)
    p.tempo(e+4,117,f)
    alzar(p,f,4,.56,True)
    p.glissando('arpa',f-1,2,2,'D3','G6',.46)
    cantar(p,f,'violines1',VUELO,.65)
    cantar(p,f,'trompas',VUELO,.56,-1)
    cantar(p,f,'flauta',VUELO,.47)
    cantar(p,f,'glockenspiel',VUELO,.32,1,ini=4)
    p.bajo('contrabajos',f,8,'tresillo',.49)
    p.bajo('tuba',f,8,'largo',.45,lo=30)
    p.ostinato('chelos',f,8,'15853585',.48,lo=36)
    p.colchon(f,8,DIVISI,.42)
    p.colchon(f+4,4,'trombones',.43)
    p.golpes('caja',f,8,'X.oox.fox.ofx.oo',.4,'marcial')
    p.golpes('bombo',f,8,'X...x.x.|X..o..x.',.46)
    p.nota('platos',f+4,0,2,None,.48,'normal')
    p.tempo(g,111)
    cantar(p,g,'trompeta',TRES,.51,-1,fin=4)
    cantar(p,g,'clarinete',TRES,.51,-1,ini=4)
    cantar(p,g,'violines1',TRES,.53)
    p.bajo('contrabajos',g,8,'dos',.41,'pizz')
    p.colchon(g,8,MEDIOS,.36)
    p.arpegio('arpa',g,8,.5,'ola',45,78,.36)
    p.golpes('triangulo',g,8,'x...|..o.',.26)
    eco(p,z,'trompa','G3:.5 C4:.5 E4:1 -:.5 D4:.5 C4:1 A3:.5 C4:.5 E4:1 A4:1 G4:1 D4:1 A3:1 F#3:1 A3:1 G3:3',.55)
    p.ostinato('chelos',z,3,'1.53.585',.43,lo=36)
    p.colchon(z,3,DIVISI,.35)
    p.redoble('caja',z+2,0,3.9,.45,.17)
    alzar(p,z+3,3.5,.47,True)
    p.acorde_tutti(z+3,0,3.6,.54,cifra='G69',expr='dim')
    p.ritardando(z+1.6,z+3.2,.73,False)
