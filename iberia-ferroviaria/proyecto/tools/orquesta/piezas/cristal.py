"""Reflejos en la gran marquesina. Ocho compases de 3/4 contra seis de 4/4."""
from atriles import *
META=dict(id='cristal',titulo='Marquesinas de cristal',familia='estacion',animo='any',bpm=91,compas=3,
    descripcion='Pequeño ballet de arpa, madera, piano y campanillas. Seis pasos de cuatro tiempos cruzan ocho compases de vals.',
    mezcla=dict(sala='gran_sala',rev=-1.3,realce_mel=2.25,rev_fam={'afinada':-1.6}))
LUZ='''B4:.5 C#5:.5 F#5:1 D#5:.5 C#5:.5|
A4:1.5 E5:.5 C#5:1|
G#4:.5 B4:.5 E5:1 B4:1|
F#4:1 -:.5 A4:.5 B4:.5 D#5:.5|
C#5:1.5 A4:.5 F#4:1|
E4:.5 G#4:.5 B4:.5 C#5:.5 D#5:1|
E5:1 G#5:.5 F#5:.5 C#5:1|
B4:1.5 -:.5 G#4:1'''
CRISTAL='''E5:1 B5:.5 A5:.5 G#5:1|
F#5:1.5 C#5:.5 D#5:1|
E5:1 G#5:1 C#6:1|
B5:2 -:.5 A5:.5|
G#5:1 B5:.5 G#5:.5 E5:1|
F#5:1.5 D#5:.5 B4:1|
C#5:.5 E5:.5 F#5:1 A5:.5 G#5:.5|
F#5:1 D#5:1 -:1'''
SOL='Emaj9|Amaj7|C#m7|B7|F#m7|G#m7|Amaj9|E/B'
SOMBRA='Amaj9|Badd9|C#m7|E/B|Amaj7|G#m7|F#m9|B7'


def gotas(p,s,n,inst,lo,v):
    # Dos direcciones alternas. El acento del cuarto tiempo va cambiando de compás.
    for j in range(n*3):
        nota=p.acorde(p.pulso(s,j))
        grado=nota.grado((1,5,3,5)[j%4])
        midi=en_rango(grado,lo,lo+11)[0]
        if j%4==0:midi+=12
        if j%8==7:continue
        pulso=0 if j%2==0 else .5
        p.nota(inst,s,j+pulso,.42 if pulso else .86,midi,v*(1.15 if j%4==0 else .77),'normal')


def componer(p):
    p.rubato(.021)
    i=escena(p,'Cristal biselado','Emaj9|C#m7|Amaj7|B7')
    a=escena(p,'La vidriera',SOL)
    b=escena(p,'El reflejo',SOMBRA)
    c=escena(p,'Dos sombras',SOL)
    d=escena(p,'Viajeros',SOMBRA)
    j=escena(p,'El reloj','C#m7|G#m7|F#m7|B7')
    e=escena(p,'La plaza',SOL)
    f=escena(p,'Un rayo de sol',SOMBRA)
    g=escena(p,'A media voz',SOL)
    z=escena(p,'Se apaga el cristal','Amaj7|F#m7|B7|Emaj9')
    p.dinamica([(i,.8),(a,.94),(b,.98),(c,.91),(d,1.04),(j,.8),(e,.94),(f,1.05),(g,.9),(z,.85),(z+4,.69)])
    p.nivel('glockenspiel',-6)
    p.nivel('campanillas',-4)
    p.nivel('arpa',.7)
    p.nivel('piano',1.6)
    gotas(p,i,4,'vibrafono',60,.35)
    p.colchon(i,4,DIVISI,.24)
    eco(p,i,'piano','B4:1 E5:.5 F#5:.5 G#5:1 E5:1 B4:1 G#4:1 A4:2 C#5:1 F#4:1 D#5:1 -:1',.46)
    cantar(p,a,'piano',LUZ,.57)
    gotas(p,a,8,'arpa',46,.39)
    p.bajo('chelos',a,8,'vals',.43,'pizz',lo=39)
    p.colchon(a+4,4,DIVISI,.29)
    cantar(p,b,'flauta',CRISTAL,.52)
    cantar(p,b,'clarinete',CRISTAL,.38,-1,ini=4)
    p.bajo('contrabajos',b,8,'vals',.39,'pizz')
    p.arpegio('arpa',b,8,.5,'ola',45,79,.38)
    p.colchon(b,8,MEDIOS,.32)
    gotas(p,b+4,4,'glockenspiel',79,.24)
    p.ritardando(b+7,c,.87)
    cantar(p,c,'violin_solo',LUZ,.56)
    p.bajo('fagot',c,8,'vals',.42,'stac',lo=40)
    acentos(p,c,8,TECLA,'..x.o.|..o.x.',.35,largo=1.3)
    gotas(p,c,8,'vibrafono',56,.34)
    p.contracanto('oboe',c+4,4,.34,(61,73))
    alzar(p,d,2.4,.33,False,False)
    cantar(p,d,'violines1',CRISTAL,.59)
    cantar(p,d,'trompa',CRISTAL,.47,-1)
    p.ostinato('chelos',d,8,'1.53.5',.41,lo=37)
    p.bajo('contrabajos',d,8,'largo',.4)
    acentos(p,d,8,MADERA,'..x.o.',.33,'stac',1.15)
    p.arpegio('piano',d,8,.5,'ola',40,74,.38)
    p.colchon(d+4,4,DIVISI,.34)
    p.glissando('arpa',j-1,1.5,1.46,'F#6','B3',.36)
    p.tempo(j,85)
    gotas(p,j,4,'campanillas',60,.31)
    eco(p,j,'clarinete','C#4:1 G#4:1 E4:1 B3:1.5 D#4:.5 F#4:1 A4:1 C#5:.5 A4:.5 G#4:1 F#4:2 -:1',.48)
    p.tempo(j+2,94,e)
    cantar(p,e,'oboe',LUZ,.54,0,fin=4)
    cantar(p,e,'vibrafono',LUZ,.55,0,ini=4)
    p.arpegio('arpa',e,8,.5,'sube',46,74,.38)
    p.bajo('contrabajos',e,8,'vals',.39,'pizz')
    p.colchon(e,8,MEDIOS,.33)
    p.tempo(e+4,97,f)
    alzar(p,f,2.9,.45,True)
    cantar(p,f,'violines1',CRISTAL,.62)
    cantar(p,f,'violines2',CRISTAL,.46,-1)
    cantar(p,f,'flauta',CRISTAL,.4,0,ini=4)
    p.colchon(f,8,'trompas',.38)
    p.bajo('contrabajos',f,8,'vals',.46)
    p.ostinato('chelos',f,8,'1.53.5',.43,lo=38)
    p.arpegio('piano',f,8,.5,'ola',40,77,.41)
    gotas(p,f,8,'glockenspiel',79,.28)
    p.golpes('triangulo',f,8,'x..|.o.',.26)
    p.ritardando(f+6,g,.87)
    p.tempo(g,90)
    cantar(p,g,'clarinete',LUZ,.52,-1,fin=4)
    cantar(p,g,'piano',LUZ,.52,0,ini=4)
    p.colchon(g,8,DIVISI,.28)
    gotas(p,g,8,'arpa',44,.36)
    p.bajo('chelos',g,8,'largo',.33,lo=39)
    eco(p,z,'violin_solo','C#5:1 E5:.5 F#5:.5 A5:1 G#5:1 F#5:1 E5:1 D#5:1 F#5:1 B4:1 E5:2.5',.46)
    p.colchon(z,4,MEDIOS,.31,expr='dim')
    p.arpegio('arpa',z,3,.5,'sube',48,76,.34)
    p.nota('piano',z+3,0,3,['E2','B2','G#3','D#4','F#4'],.36,'normal')
    p.nota('campanillas',z+3,.1,2.7,'B5',.32,'normal')
    p.ritardando(z+2,z+3.6,.68,False)
