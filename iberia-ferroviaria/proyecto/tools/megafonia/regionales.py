"""Textos de la megafonía en catalán, valenciano, gallego y euskera.

Mismas claves que el español (voces.py), para montar los avisos en el mismo orden.
Voces: ca_ES-upc_ona (Festcat, UPC, CC BY-SA 3.0; en valenciano, con fonética valenciana),
eu_ES-maider (CC BY 4.0). El gallego usa la voz de es_ES-sharvard con su fonética adaptada.
"""
import re,unicodedata
CA='zero u dos tres quatre cinc sis set vuit nou deu onze dotze tretze catorze quinze setze disset divuit dinou'.split()
def nca(n,g='m',va=False):
    f=g=='f'
    if n<20:
        s=CA[n]
        if va: s={'vuit':'huit','disset':'dèsset','divuit':'díhuit','dinou':'dènou'}.get(s,s)
        return {'u':'una' if f else 'un','dos':'dues' if f and not va else 'dos'}.get(s,s) if n in(1,2) else s
    d=['vint','trenta','quaranta','cinquanta','seixanta'][n//10-2];u=n%10
    if not u: return d
    return d+('-i-' if n<30 else '-')+nca(u,g,va)
GL='cero un dous tres catro cinco seis sete oito nove dez once doce trece catorce quince dezaseis dezasete dezaoito dezanove'.split()
def ngl(n,f=False):
    if n<20: return {1:'unha',2:'dúas'}.get(n,GL[n]) if f else GL[n]
    d=['vinte','trinta','corenta','cincuenta','sesenta'][n//10-2];return d+(' e '+ngl(n%10,f) if n%10 else '')
EU='zero bat bi hiru lau bost sei zazpi zortzi bederatzi hamar hamaika hamabi hamahiru hamalau hamabost hamasei hamazazpi hemezortzi hemeretzi'.split()
def neu(n):
    if n<20: return EU[n]
    b=['hogei','berrogei','hirurogei'][n//20-1];return b+('ta '+EU[n%20] if n%20 else '')
def oeu(n):
    if n==1: return 'lehenengo'
    s=neu(n);return {'bat':'batgarren','bost':'bosgarren'}.get(s,re.sub('bost$','bosgarren',s) if s.endswith('bost') else s+'garren')
def llano(n):
    s=re.sub(r'([^\s/-]+(?: [^\s/-]+)?)/[^\s-]+',r'\1',n)
    for a,b in [('M.Z.','María Zambrano'),(' J. ',' Joaquín '),(' P.V.',''),(' N. Langreo-N. Llangréu',''),('Polidep.','Polideportivo'),('Intermod.','Intermodal'),('Pta.','Puerta'),('Avda.','Avenida')]: s=s.replace(a,b)
    return re.sub(r'\s+',' ',re.sub(r'\bAV$','Alta Velocidad',s).replace('-',' ')).strip()
def vasco(s):
    # Los nombres castellanos, con ortografía vasca para que la voz los lea bien.
    for a,b in [('qu','k'),('Qu','K'),('ce','ze'),('ci','zi'),('cé','zé'),('cí','zí'),('Ce','Ze'),('Ci','Zi'),('ch','tx'),('Ch','Tx'),('ç','z'),('gue','ge'),('gui','gi'),('v','b'),('V','B'),('c','k'),('C','K')]: s=s.replace(a,b)
    return s.replace('ll','il') if 'lla' not in s else s
def clave(s): return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode()).strip()
PR=dict(ave='AVE',avlo='Avlo',avant='Avant',alvia='Alvia',intercity='Intercity',euromed='Euromed',ouigo='Uigo',iryo='Irio')
def textos(l,fin,lineas,parte,dicho=str):
    c={}
    if l in('ca','va'):
        va=l=='va';N=lambda n,g='m':nca(n,g,va);su='seua' if va else 'seva';sal='eixida' if va else 'sortida'
        for k,t in PR.items(): c['p:'+k]=f'Tren {t},'
        c.update({'p:md':'Tren de Mitjana Distància,','p:regional':'Tren regional,','p:cercanias':'Tren de Rodalia,' if va else 'Tren de Rodalies,','p:tren':'Tren,'})
        for x in lineas: a,n,b=parte(x);c['l:'+x]=('Tren de Rodalia, línia ' if va else 'Tren de Rodalies, línia ')+{'C':'ce','R':'erra','RG':'erra ge','RT':'erra te','RL':'erra ela','T':'te'}[a]+' '+(N(n) if n>1 else 'u')+(f' {b}' if b else '')+','
        for h in range(24): c[f'h:{h}']=f'efectuarà la {su} {sal} a '+('la ' if h==1 else 'les ')+N(h,'f')+(' hora' if h==1 else ' hores')
        for m in range(1,60): c[f'm:{m}']='i '+N(m)+(' minuts,' if m>1 else ' minut,')
        for v in range(1,41): q=N(v) if v>1 else 'u';c[f'v:{v}']=f'per la via {q}.';c[f'V:{v}']=f'estacionat en la via {q},' if va else f'estacionat a la via {q},'
        for r in range(5,61,5): c[f'r:{r}']=f'circula amb un retard aproximat de {N(r)} minuts.'
        c.update({'f:atencion':'Atenció, per favor.' if va else 'Atenció, si us plau.','f:llegada':f'efectuarà la {su} entrada','f:enbreve':f'efectuarà la {su} {sal}.','f:entra':'Pròxim tren.',
          'f:disculpas':'Disculpen les molèsties.' if va else 'Disculpin les molèsties.','f:acceso':'Preguem als senyors viatgers que es dirigisquen al control d\'accés.' if va else 'Preguem als senyors viatgers que es dirigeixin al control d\'accés.',
          'f:fin':('Este' if va else 'Aquest')+f' tren finalitza ací el seu recorregut.'.replace('ací','ací' if va else 'aquí'),
          'f:equipaje':'Per la seua seguretat, mantinguen el seu equipatge sempre controlat.' if va else 'Per la seva seguretat, mantinguin el seu equipatge sempre controlat.',
          'f:humo':'Els recordem que no està permés fumar en l\'estació.' if va else 'Els recordem que no està permès fumar a l\'estació.',
          'f:abandono':'Si observen algun objecte abandonat, comuniquen-ho al personal de l\'estació.' if va else 'Si observen algun objecte abandonat, comuniquin-ho al personal de l\'estació.','f:gracias':'Moltes gràcies.'})
        for n in fin: c['d:'+clave(n)]=f'amb destinació {llano(n)},';c['o:'+clave(n)]=f'procedent de {llano(n)},'
    elif l=='gl':
        for k,t in dict(PR,ave='ave',avant='Avánt',intercity='intersiti',euromed='euroméd').items(): c['p:'+k]=f'Tren {t},'
        c.update({'p:md':'Tren de Media Distancia,','p:regional':'Tren rexional,','p:cercanias':'Tren de Proximidade,','p:tren':'Tren,'})
        for x in lineas: a,n,b=parte(x);c['l:'+x]='Tren de Proximidade, liña '+{'C':'ce','R':'erre','RG':'erre ge','RT':'erre te','RL':'erre ele','T':'te'}[a]+' '+ngl(n)+(f' {b}' if b else '')+','
        for h in range(24): c[f'h:{h}']='efectuará a súa saída '+('á ' if h==1 else 'ás ')+ngl(h,True)+(' hora' if h==1 else ' horas')
        for m in range(1,60): c[f'm:{m}']='e '+ngl(m)+(' minutos,' if m>1 else ' minuto,')
        for v in range(1,41): c[f'v:{v}']=f'pola vía {ngl(v)}.';c[f'V:{v}']=f'estacionado na vía {ngl(v)},'
        for r in range(5,61,5): c[f'r:{r}']=f'circula cun atraso aproximado de {ngl(r)} minutos.'
        c.update({'f:atencion':'Atención, por favor.','f:llegada':'vai efectuar a súa entrada','f:enbreve':'vai efectuar a súa saída.','f:entra':'Próximo tren.','f:disculpas':'Desculpen as molestias.',
          'f:acceso':'Rogamos aos señores viaxeiros que se dirixan ao control de acceso.','f:fin':'Este tren remata aquí o seu percorrido.','f:equipaje':'Pola súa seguridade, manteñan a súa equipaxe sempre controlada.',
          'f:humo':'Lembrámoslles que non está permitido fumar na estación.','f:abandono':'Se observan algún obxecto abandonado, comuníquenllo ao persoal da estación.','f:gracias':'Moitas grazas.'})
        for n in fin: c['d:'+clave(n)]='con destino '+dicho(n)+',';c['o:'+clave(n)]='procedente de '+dicho(n)+','
    else:
        for k,t in PR.items(): c['p:'+k]=f'{vasco(t) if k not in("intercity",) else "Intersiti"} trena,'
        c.update({'p:md':'Distantzia Ertaineko trena,','p:regional':'Eskualdeko trena,','p:cercanias':'Aldirietako trena,','p:tren':'Trena,'})
        for x in lineas: a,n,b=parte(x);c['l:'+x]='Aldirietako trena, '+{'C':'ze','R':'erre','RG':'erre ge','RT':'erre te','RL':'erre ele','T':'te'}[a]+' '+neu(n)+(f' {b}' if b else '')+' linea,'
        for h in range(24): c[f'h:{h}']='irteera ordua, '+neu(h)
        for m in range(1,60): c[f'm:{m}']='eta '+neu(m)+','
        for v in range(1,41): c[f'v:{v}']=f'{oeu(v)} bidetik.';c[f'V:{v}']=f'{oeu(v)} bidean dago,'
        for r in range(5,61,5): c[f'r:{r}']=f'{neu(r)} minutu inguruko atzerapenarekin dabil.'
        c.update({'f:atencion':'Adi, mesedez.','f:llegada':'sartzera doa','f:enbreve':'eta irtetera doa.','f:entra':'Hurrengo trena.','f:disculpas':'Barkatu eragozpenak.',
          'f:acceso':'Bidaiariok, mesedez, joan sarbide kontrolera.','f:fin':'Tren honek hemen amaitzen du bere ibilbidea.','f:equipaje':'Zuen segurtasunerako, zaindu ekipajea uneoro.',
          'f:humo':'Gogoratu geltokian debekatuta dagoela erretzea.','f:abandono':'Jabe gabeko objekturen bat ikusten baduzue, jakinarazi geltokiko langileei.','f:gracias':'Eskerrik asko.'})
        for n in fin: c['d:'+clave(n)]=f'helmuga, {vasco(llano(n))},';c['o:'+clave(n)]=f'jatorria, {vasco(llano(n))},'
    return c
