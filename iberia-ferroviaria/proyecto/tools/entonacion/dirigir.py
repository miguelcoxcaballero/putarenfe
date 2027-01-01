"""Dirección y montaje por toma. Preserva el intérprete, el texto y sus formantes.
Usa la pista original y su alineación local. No sintetiza ni sustituye palabras.
"""
from pathlib import Path
import tempfile, argparse, subprocess, re, time
import numpy as np
from scipy.ndimage import gaussian_filter1d
import parselmouth as pm
from parselmouth.praat import call
import soundfile as sf
from catalogo import leer, escribir, tomas, sha

# Cierre de cada escena larga en el orden fijo del catálogo. La intención
# de un remate seco difiere de una pregunta, un contraste o una explicación.
CIERRES = """
inauguración experiencia tren tuya proteger alcalde tijeras ajenas magia ocurrencia
capaces becario codazos nómina recortar practicando caras siglas chapuzas todavía
investigación foto lumbreras mañana intenciones soplando gabinete decorativos pasajeros titulares
siguen meses llegar evitamos tren billetes sola números gratuita importa
ancho obra falta dinero recurrentes límites electricidad compatibles presupuesto prometer
cumplirlo cobras puerta bloquéalo política estupendamente cara cintas mapa demasiado
maqueta más foto pie espabila sinceramente tuyo flota decentes trabajar
largas explicaciones eternidad americana prometes cuál aguanta tendencia acostumbres tijera
qué puede casco historia paciencia arreglo peor preocuparme asfalto oír
linternas días tuya grandes funcione magos tetris
""".split()
assert len(CIERRES)==97
# Amplitud relativa, pendiente de las afirmaciones, tiempo de reacción.
ROLES={'minister':(1.05,1.08,.94),'adif':(.89,.97,1.03),'treasury':(.96,1.16,1.12),
       'president':(1.12,1.,.98),'workshop':(.91,1.05,1.04),'mayor':(1.18,.88,1.08),
       'riders':(1.05,.94,.96),'rival':(1.09,1.09,.98),'successor':(.97,.94,1.04)}
MOOD={'determined':(.91,.92),'worried':(1.02,1.12),'angry':(1.17,.82),'proud':(1.02,1.07),
      'surprised':(1.19,.88),'happy':(1.10,.96),'disappointed':(.82,1.18)}
ATONAS=set('a al de del desde un una en el la los las por para sin con que y o e a lo su sus mi mis tus te me le se nos os les si ni como es son ha han hemos hay ya pues más no pero otro esta ese esa está muy va tan voy este sobre hasta aún así tú yo tu muy porque unos unas aquí cuando fuera eso hacer buen bien'.split())
FOCO=set('no sí nunca tampoco otra primero segundo tercer última ahora hoy mañana más menos mucho mucho otra siempre mejor dinero horas viajeros gente trenes plazas meses deuda caja coste precio gratis huelga déficit presupuesto mercancías obra obras control retraso falta nuevo nueva fecha culpa vía estación alquiler andén oferta mejora plazas horarios cantábrico tarde temprano tarde precios gobierno prensa foto sueldo salarios votos titulares pueblo demanda bloqueo fin fiesta tajo taller huelga maquinistas aprobado cancelado cancelada firmada completa terminada listo lista urgente atención desastre políticos conductor asesores aquí tú yo nosotros ellos encima jodas valiente cartera entusiasmo medalla imprescindible confeti sondeos suficiente suficientes'.split())
INTER=set('qué cómo cuánto cuánta cuántos cuántas quién dónde cuándo cuál cuáles paraqué'.split())
VOWELS='aeiouáéíóúü'
def tonic(word):
    for i,c in enumerate(word):
        if c in 'áéíóú':return i
    groups=re.findall('[aeiouü]+',word)
    starts=list(re.finditer('[aeiouü]+',word))
    if not starts:return max(0,len(word)//2)
    where=starts[-2 if (word[-1] in 'aeiouns' and len(groups)>1) else -1]
    return next((i for i in range(where.start(),where.end()) if word[i] in 'aeo'),where.end()-1)

def direct(row,words,pitch,times,median):
    gain,cadence,pace=ROLES[row['person']]
    swing,delay=MOOD[row['mood']]
    focus=CIERRES[row['n']-1] if row['n']<=97 else ''
    tones=[];pauses=[];notes=[];timing=[]
    start=0
    def add(t,shift,width):
        tones.append((t,shift,width))
    for j,(word,punct,chars,conf) in enumerate(words):
        final=j+1==len(words)
        end=final or any(c in '.!?…' for c in punct)
        if not (end or re.search('[,;:—]',punct)):continue
        part=words[start:j+1]
        a,b=part[0][2][0],chars[-1]
        # Se evita separar sujeto y verbo por una simple pausa del reconocedor.
        query='?' in punct
        wh=query and any(w[0] in INTER for w in part)
        exclaim='!' in punct
        if query:shape='abierta' if wh else 'pregunta'
        elif exclaim:shape='exclamación'
        elif not end:shape='enumeración' if ',' in punct else 'suspensión'
        else:shape='cierre' if final else 'afirmación'
        weights=[]
        for k,(w,_,tt,q) in enumerate(part):
            weight=1.5*(w in FOCO)+.13*min(8,len(w))+.7*k/max(1,len(part)-1)+.33*q
            if w in ATONAS:weight-=1.1
            if w in INTER and query:weight+=3
            if w==focus and j>=len(words)-12:weight+=6
            weights.append(weight)
        k=int(np.argmax(weights))
        peaks=[k]
        if len(part)>=8:
            extra=max((i for i in range(len(part)) if abs(i-k)>=3),key=weights.__getitem__,default=None)
            if extra is not None and weights[extra]>1.05:peaks.append(extra)
        # Ajustes relativos al registro local y las inflexiones ya presentes.
        # Ritmo de las sílabas tónicas y ralentización antes de un punto.
        timing.append((chars[tonic(word)],.113 if end else .066,.113))
        if b-a>1.3:timing.append((a+(b-a)*.32,-.027,min(.32,(b-a)*.13)))
        def relative(t,r=.09):
            ph=pitch[(np.abs(times-t)<r)&(pitch>0)]
            return 12*np.log2(np.median(ph)/median) if len(ph) else 0
        if b-a>.49:
            add(a+.08, np.clip(.54-.09*relative(a+.08),-.26,1.05),.13)
        for i in peaks:
            w,_,ts,q=part[i];t=ts[tonic(w)]
            if i==k:timing.append((t,.11,.08))
            strength=(1.69 if i==k else .97)*(.55+.45*q)
            if len(part)==1:strength*=.73
            add(t-.108,-.26,.072)
            add(t,np.clip(strength-.19*relative(t),.27,1.95),.082+min(.051,.16*(ts[-1]-ts[0])))
        stop=chars[tonic(word)]
        bb=max(b-.04,stop)
        if shape=='pregunta':target=2.73
        elif not end:target=1.03 if ':' not in punct else .41
        else:target=(-1.79 if final else -1.39)*cadence
        # Un final ya ascendente/descendente necesita menos corrección.
        delta=np.clip(target-.33*(relative(bb)-relative(max(a,bb-.24))),-2.37,2.58)
        if query and not wh:add(max(a,bb-.2),-.55,.09)
        if end and not query and b-a>.57:add(b-.255,-.39,.19)
        add(bb,delta,.123 if end else .092)
        notes.append([start,j,shape,[start+i for i in peaks],round(float(delta),2)])
        if not final:
            next_t=words[j+1][2][0]
            target=(.29 if end else .205 if ':' in punct or ';' in punct else .122)
            if query:target+=.065
            if end and words[j+1][0] in ['pero','no','yo','tú','o']:target+=.034
            if end and len(part)<4:target+=.041
            pauses.append((b,next_t,target*pace*delay))
        start=j+1
    y=np.zeros_like(times)
    for t,height,width in tones:
        mask=np.abs(times-t)<width*3.4
        y[mask]+=height*np.exp(-.5*((times[mask]-t)/width)**2)
    # No trasladar el registro del personaje, moldear solo su frase.
    y-=np.mean(y[pitch>0]) if np.any(pitch>0) else 0
    y=np.clip(y*gain*swing*1.17,-2.54,2.72)
    return y,pauses,notes,timing

def space(wave,sr,pauses):
    # Los límites del CTC no son cortes de audio. Solo se edita el interior
    # de silencios reales sostenidos, nunca una ese, una oclusiva o un ataque.
    hop=int(.005*sr)
    env=np.sqrt(np.mean(wave[:len(wave)//hop*hop].reshape(-1,hop)**2,axis=1))
    silent=env<min(.006,max(.00045,np.percentile(env,83)*.042))
    jumps=np.diff(np.r_[False,silent,False].astype(int))
    regions=np.column_stack([np.where(jumps==1)[0],np.where(jumps==-1)[0]])*hop
    changes=[]
    for a,b,target in pauses:
        matching=[(s,e) for s,e in regions if e-s>.057*sr and s>=(a-.079)*sr and e<=(b+.084)*sr]
        gap=b-a
        if not matching:
            # Buscar el valle entre un cierre y la consonante siguiente.
            # Un hiato sin valle se conserva entero. El efecto debe descansar
            # en la prosodia y no puede cortar una sílaba sostenida.
            if gap<.078 or gap>target+.04:continue
            u=int((a+.026)*sr/hop)
            v=min(len(env)-2,int((b-.012)*sr/hop))
            if v-u<5:continue
            quiet=np.convolve(env[u:v]**2,np.ones(4)/4,mode='valid')
            hit=int(np.argmin(quiet))
            if quiet[hit]>.024**2:continue
            m=(u+hit+2)*hop
            delta=int(min(.168,.73*(target-max(0,gap-.075)))*sr)
            if delta<.026*sr:continue
        else:
            s,e=max(matching,key=lambda q:q[1]-q[0])
            delta=int(np.clip(.78*(target*sr-max(e-s,(gap-.116)*sr)),-.24*sr,.162*sr))
            if abs(delta)<.023*sr:continue
            if delta<0:delta=max(delta,-int((e-s)*.61))
            m=int((s+e+min(0,delta))//2)
        changes.append((m,delta))
    block=wave[:len(env)*hop].reshape(-1,hop)[silent]
    for m,d in reversed(changes):
        n=int(.009*sr);mix=np.linspace(1.,0.,n)
        if d>0:
            wave[m-n:m]*=mix;wave[m:m+n]*=mix[::-1]
            # Mantener el ambiente de esta misma toma sin repetir respiraciones.
            # El fondo se filtra con el espectro de sus tramos más silenciosos.
            ambience=np.zeros(d)
            if np.count_nonzero(silent)>=4:
                power=np.sqrt(np.mean(abs(np.fft.rfft(block,axis=1))**2,axis=0))
                freq=np.interp(np.linspace(0,1,d//2+1),np.linspace(0,1,len(power)),power)
                phases=np.random.default_rng(m).uniform(0,2*np.pi,len(freq))
                ambience=np.fft.irfft(freq*np.exp(1j*phases),n=d)
                ambience*=min(.002,np.median(env[silent]))/max(1e-10,np.std(ambience))
                ambience[:n]*=mix[::-1];ambience[-n:]*=mix
            wave=np.r_[wave[:m],ambience,wave[m:]]
        else:
            wave[m-n:m]=wave[m-n:m]*mix+wave[m-d-n:m-d]*mix[::-1]
            wave=np.r_[wave[:m],wave[m-d:]]
    return wave,[[round(m/sr,3),round(d/sr,3)] for m,d in changes]

def edit(row,cache,out,*,intensity=1.,master=False,rhythm_scale=1.,trim=None):
    al=leer(cache/(row['id']+'.json'))
    assert row['source']==al['source']==sha(row['file'])
    wave,sr=sf.read(row['file'])
    snd=pm.Sound(wave,sampling_frequency=sr)
    sample=snd.to_pitch(time_step=.01,pitch_floor=70,pitch_ceiling=475)
    hz=sample.selected_array['frequency']
    median=float(np.median(hz[hz>0]))
    lo=max(63,median*.50);hi=min(525,max(265,median*2.08))
    sample=snd.to_pitch(time_step=.01,pitch_floor=lo,pitch_ceiling=hi)
    ts=sample.xs();hz=sample.selected_array['frequency']
    curve,pauses,notes,timing=direct(row,al['words'],hz,ts,median)
    curve*=intensity
    if rhythm_scale!=1:
        timing=[(t,amount*rhythm_scale,w) for t,amount,w in timing]
        pauses=[(a,b,(b-a)+rhythm_scale*(q-b+a)) for a,b,q in pauses]
    manipulation=call(snd,'To Manipulation',.01,lo,hi)
    tier=call(manipulation,'Extract pitch tier')
    arr=call(call(tier,'Down to TableOfReal','Hertz'),'To Matrix').values.copy()
    assert len(arr)>4,row['id']
    tt=arr[:,0]
    delta=np.interp(tt,ts,curve)
    arr[:,1]*=2**(delta/12)
    with tempfile.NamedTemporaryFile('w',suffix='.PitchTier') as f:
        f.write('File type = "ooTextFile"\nObject class = "PitchTier"\n\n0\n'+str(snd.duration)+'\n'+str(len(arr))+'\n')
        np.savetxt(f,arr.reshape(-1),'%.9f')
        f.flush()
        updated=pm.read(f.name)
    call([updated,manipulation],'Replace pitch tier')
    rhythm=np.ones_like(ts)
    for t,amount,width in timing:
        rhythm+=amount*np.exp(-.5*((ts-t)/width)**2)
    rhythm=np.clip(rhythm,.94,1.19)
    with tempfile.NamedTemporaryFile('w',suffix='.DurationTier') as f:
        f.write('File type = "ooTextFile"\nObject class = "DurationTier"\n\n0\n'+str(snd.duration)+'\n'+str(len(ts))+'\n')
        np.savetxt(f,np.column_stack([ts,rhythm]).reshape(-1),'%.9f')
        f.flush()
        speed=pm.read(f.name)
    call([speed,manipulation],'Replace duration tier')
    changed=call(manipulation,'Get resynthesis (overlap-add)').values[0].copy()
    new=ts[0]+np.r_[0,np.cumsum(.5*(rhythm[1:]+rhythm[:-1])*np.diff(ts))]
    # Se desplazan también los anclajes de volumen y de silencios.
    amp=np.interp(np.arange(len(changed))/sr,new,gaussian_filter1d(curve,4))
    changed*=10**(np.clip(amp*.54,-.58,.95)/20)
    pauses=[(np.interp(a,ts,new),np.interp(b,ts,new),q) for a,b,q in pauses]
    changed,gaps=space(changed,sr,pauses)
    target=np.sqrt(np.mean(wave**2)/np.mean(changed**2))
    if master:
        # Un pico aislado de solapamiento puede bajar toda la frase varios dB.
        # Se comprime únicamente la cresta con ataque anticipado y relajación suave.
        from scipy.ndimage import maximum_filter1d
        changed*=target
        gain=np.minimum(1,.795/np.maximum(np.abs(changed),1e-8))
        env=1/maximum_filter1d(1/gain,size=int(.036*sr))
        smooth=gaussian_filter1d(env[::12],.004*sr/12)
        changed*=np.interp(np.arange(len(env)),np.arange(0,len(env),12),smooth)
        changed*=min(1,.84/np.max(np.abs(changed)))
    else:
        changed*=min(.89/max(abs(changed)),target)
    assert np.isfinite(changed).all() and .80<len(changed)/len(wave)<1.25
    margins={}
    if trim:
        # Tiempo de reacción de la voz. Se calcula sobre la segunda escucha
        # y se corta el PCM reconstruido a partir del original, antes del MP3.
        raw=len(changed)/sr
        a,b=[round(t*sr) for t in trim]
        assert a>=0 and b>=0 and a+b<len(changed)-sr*.3
        changed=changed[a:len(changed)-b].copy()
        fade=np.sin(np.linspace(0,np.pi/2,round(.024*sr)))**2
        if a:changed[:len(fade)]*=fade
        if b:changed[-len(fade):]*=fade[::-1]
        gaps=[[round(t-a/sr,3),v] for t,v in gaps if a/sr<t<raw-b/sr]
        margins={'trim':[round(a/sr,4),round(b/sr,4)],'uncut':round(raw,4)}
    tmp=out/(row['id']+'.tmp.mp3')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-threads','1','-f','f32le','-ar',str(sr),'-ac','1','-i','-',
        '-codec:a','libmp3lame','-b:a','80k','-map_metadata','-1',str(tmp)],input=changed.astype('<f4').tobytes(),check=True)
    checksum=sha(tmp);dst=out/(row['id']+'-'+checksum[:12]+'.mp3');tmp.replace(dst)
    sound,sr=sf.read(dst)
    assert np.max(abs(sound))<1.005
    return dict(id=row['id'],person=row['person'],serie=row['serie'],file=dst.name,sha256=checksum,source=row['source'],
        bytes=dst.stat().st_size,duration=round(len(sound)/sr,4),hz=round(median,2),peak=round(float(np.max(abs(sound))),4),
        **({'retake':[intensity,rhythm_scale]} if master else {}),
        movement=round(float(np.std(delta)),3),phrasings=notes,pauses=gaps,**margins)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--cache',type=Path,required=True)
    p.add_argument('--salida',type=Path,required=True)
    p.add_argument('--limite',type=int,default=545)
    p.add_argument('--seguir',action='store_true')
    p.add_argument('--originales',type=Path)
    opt=p.parse_args()
    opt.salida.mkdir(parents=True,exist_ok=True)
    metadata=opt.salida/'manifest.json'
    rows=list(tomas(directorio=opt.originales))[:opt.limite]
    ready={x['id']:x for x in leer(metadata)['takes']} if metadata.exists() else {}
    results=[]
    for r in rows:
        path=opt.cache/(r['id']+'.json')
        while opt.seguir and not path.exists():time.sleep(12)
        old=ready.get(r['id'])
        if old and (opt.salida/old['file']).exists() and old['source']==r['source'] and sha(opt.salida/old['file'])==old['sha256']:
            results.append(old);continue
        x=edit(r,opt.cache,opt.salida);results.append(x)
        print(r['n'],r['id'],x['duration'],x['movement'],len(x['pauses']),flush=True)
        escribir(metadata,{'version':1,'takes':results})
