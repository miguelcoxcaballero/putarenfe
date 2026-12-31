"""Horarios de la competencia a partir de los GTFS públicos de los dos operadores.

python3 -I convierte.py ouigo.zip iryo.zip salida.json
Se toma una semana tipo (la que más circulaciones tiene entre enero y marzo) y se
guarda cada tren con los días en que circula. Fuentes: Punto de Acceso Nacional de
Transporte (Ministerio de Transportes) y «iryo GTFS» de Clément Desouche, CC BY 4.0."""
import csv,io,json,sys,zipfile
from datetime import date,timedelta
def lee(z,n): return list(csv.DictReader(io.TextIOWrapper(z.open(n),'utf-8-sig')))
def m(t): h,mi,s=t.split(':'); return int(h)*60+int(mi)+round(int(s)/60)
def dia(t): return date(int(t[:4]),int(t[4:6]),int(t[6:]))
D='monday tuesday wednesday thursday friday saturday sunday'.split()
def carga(f,op):
    z=zipfile.ZipFile(f);cal={r['service_id']:r for r in lee(z,'calendar.txt')};ex={}
    for r in lee(z,'calendar_dates.txt'): ex[(r['service_id'],r['date'])]=r['exception_type']
    st={}
    for r in lee(z,'stop_times.txt'): st.setdefault(r['trip_id'],[]).append(r)
    trips=lee(z,'trips.txt')
    def va(s,d):
        k=d.strftime('%Y%m%d');e=ex.get((s,k))
        if e: return e=='1'
        c=cal.get(s);return bool(c) and dia(c['start_date'])<=d<=dia(c['end_date']) and c[D[d.weekday()]]=='1'
    L=[date(2027,1,11)+timedelta(7*i) for i in range(10)]
    sem=max(L,key=lambda l:sum(va(t['service_id'],l+timedelta(i)) for t in trips for i in range(7)))
    out={}
    for t in trips:
        dias=[i for i in range(7) if va(t['service_id'],sem+timedelta(i))]
        if not dias: continue
        c=[]
        for r in sorted(st[t['trip_id']],key=lambda r:int(r['stop_sequence'])):
            cod=r['stop_id'][-5:] if op=='iryo' else r['stop_id'][-5:]
            c+=[cod,m(r['arrival_time']),m(r['departure_time'])]
        n=''.join(x for x in t['trip_short_name'] if x.isdigit()).lstrip('0') or t['trip_id']
        k=(n,tuple(c));out.setdefault(k,set()).update(dias)
    return sem,[{'o':op,'n':n,'d':sum(1<<((i+1)%7) for i in ds),'c':list(c)} for (n,c),ds in sorted(out.items(),key=lambda q:q[0][1][2])]
s1,a=carga(sys.argv[1],'ouigo');s2,b=carga(sys.argv[2],'iryo')
json.dump({'semana':{'ouigo':str(s1),'iryo':str(s2)},'trenes':a+b},open(sys.argv[3],'w'),separators=(',',':'))
print(s1,len(a),s2,len(b));print(sorted({x for t in a+b for x in t['c'][::3]}))
for d in range(7): print(d,sum(t['d']>>d&1 for t in a),sum(t['d']>>d&1 for t in b),end=' | ')
