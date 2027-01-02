// Los viajeros siguen itinerarios de verdad: de la calle al tren y del tren a la calle.
// Recorre medio millar de ellos, segundo a segundo, en estaciones de todos los tamaños.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {normalise,simulateTraffic,terminalAprons,seeded} from '../../dist/estaciones/layout.js';
import {contains} from '../../dist/estaciones/structure.js';
import {puertasDe} from '../../dist/estaciones/puertas.js';
import {fachadaPropia} from '../../dist/estaciones/fachadas.js';
import {securityPlan} from '../../dist/estaciones/seguridad.js';
import {Conducta} from '../../dist/complementos/personas/conducta.js';
import {Vestuario} from '../../dist/complementos/personas/reparto.js';
import {medir} from '../../dist/complementos/personas/animacion.js';
import {recorridoValido,pisaVia} from '../../dist/complementos/personas/guion.js';
import {CIERRE} from '../../dist/complementos/personas/tripulacion.js';

const file=p=>readFileSync(new URL('../../dist/'+p,import.meta.url)),json=p=>JSON.parse(file(p));
const b=gunzipSync(file('complementos/personas/viajeros.bin')),cab=JSON.parse(b.subarray(4,4+b.readUInt32LE(0)));
for(const c of cab.cuerpos)c.kp=medir(c.juntas,c.fin).kp;
const planos=json('estaciones/planos/index.json'),FECHA='2027-03-10';

// Un tablón parecido al de la partida: larga distancia que pasa, que nace y que termina, y cercanías.
function tablon(s,minuto){
  const departures=[],arrivals=[],r=seeded('tablon'+s.id),cer=s.tracks.filter(t=>/cer/.test(t.type)).length,av=s.tracks.length-cer;
  const cada=Math.max(5,60/Math.max(1,av)),corto=Math.max(2,15/Math.max(1,cer));
  for(let t=minuto-28;t<minuto+110;t+=cada){
    const dep=Math.round(t);
    departures.push({id:'s'+dep,dep,product:'AVE',type:'av',occupancy:.4+r()*.5,...(r()<.5?{first:true}:{arrival:dep-3,arrivalOccupancy:.5})});
    arrivals.push({id:'l'+dep,arrival:dep+2,last:true,product:'AVE',type:'av',occupancy:.4+r()*.5});
  }
  if(cer)for(let t=minuto-28;t<minuto+110;t+=corto)departures.push({id:'c'+Math.round(t*10),dep:Math.round(t),arrival:Math.round(t),product:'Cercanías',type:'cer',occupancy:.5,arrivalOccupancy:.5});
  return simulateTraffic(s,{minute:minuto,departures,arrivals,date:FECHA});
}
function monta(id,minuto){
  const s=normalise({...planos.find(p=>String(p.id)===id),...json('estaciones/planos/'+id+'.json')});
  for(const l of s.levels){l.puertas=puertasDe(s,l,fachadaPropia);l.aprons=terminalAprons(l)}
  const fleet={items:[],visiting:true,minute:minuto},c=new Conducta(s,new Vestuario(cab,FECHA),true,fleet,undefined,undefined,undefined,[],{rows:tablon(s,600)});
  c.viajeros.fecha=FECHA;
  const planifica=m=>{fleet.minute=m;for(let k=0;!c.viajeros.avanza(m,1e9)&&k<9;k++);};
  planifica(minuto);
  return {s,c,fleet,planifica,I:c.viajeros,plan:securityPlan(s)};
}
const fuera=(I,x,y,z)=>I.accesos.some(a=>{
  for(let d=-1.5;d<=a.lejos+5;d+=.5){const p=a.P(0,-a.den*d);if(Math.hypot(p.x-x,p.z-z)<a.w/2+3.2&&Math.abs(y-a.y)<1.8)return true}return false});
for(const id of ['17000','60000','71801','14100','18101','79300','78804'])test(id+': de la calle al tren y del tren a la calle',()=>{
  const {s,c,I,plan}=monta(id,600),E={},papeles={},avisos=[],mal=(p,t,m)=>avisos.push(`${p.papel} ${p.tren}#${p.orden} a los ${t.toFixed(1)} s: ${m}`);
  assert(I.gente.length>20,'apenas hay gente: '+I.gente.length);
  for(const p of I.gente){
    papeles[p.papel]=(papeles[p.papel]||0)+1;
    const P=[...I.planes.values()].find(P=>P.gente.includes(p)),q=P.q,g=p.g;let antes=null,V=null,primera=null,ultima=null,tMal=-9;
    const enTren=(x,y,z)=>!q.visita&&Math.abs(x-q.p.x)>q.p.w/2-.1&&Math.sign(x-q.p.x)===q.s&&Math.abs(z-p.puertaTren)<1&&Math.abs(y-q.l.y)<1.2;
    if(!recorridoValido(s,plan,q.l||s.levels[0],g))mal(p,0,'cruza una mampara o un control al revés');
    for(const l of s.levels)if(l.tracks.length&&pisaVia(l,g)&&!(q.l===l))mal(p,0,'pisa la vía en '+l.id);
    for(let t=0;t<g.T;t+=.5){
      if(!g.en(t,E,p.zancada,p.fase)){if(antes)V=antes;antes=null;continue}
      const {x,y,z}=E;assert(Number.isFinite(x+y+z+E.yaw));
      if(!primera)primera={x,y,z};ultima={x,y,z};
      if(antes){const d=Math.hypot(x-antes.x,z-antes.z);if(d>1.95&&t-tMal>5){mal(p,t,'salta '+d.toFixed(1)+' m');tMal=t}}
      else if(V){const d=Math.hypot(x-V.x,z-V.z);if(d>1.6)mal(p,t,'reaparece a '+d.toFixed(1)+' m');}
      antes={x,y,z};V=null;
      // Siempre sobre suelo que pisa el jugador, en una escalera, en la puerta del tren o en la de la calle.
      const l=s.levels.find(l=>Math.abs(y-l.y)<.14),pl=l&&c.rutas.planta(l);
      const firme=pl&&pl.cerca(x,z,.55)||s.features.some(f=>['stairs','escalator','lift','wc','gate'].includes(f.kind)&&contains(f,x,z,.9))||
        enTren(x,y,z)||fuera(I,x,y,z)||['sentado','movilSentado','sentarse'].includes(E.gesto)&&pl?.cerca(x,z,1.2)||I.sitios.some(q=>q.silla&&Math.hypot(q.silla.x-x,q.silla.z-z)<1);
      if(!firme&&t-tMal>5){mal(p,t,`fuera del suelo en ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);tMal=t}
    }
    // Solo se aparece y se desaparece por la calle o dentro de un tren con las puertas abiertas.
    if(p.papel==='baja'){if(!enTren(primera.x,primera.y,primera.z))mal(p,0,'no sale de su tren');assert(p.t0>q.llega+2&&p.t0<q.sale-CIERRE)}
    else if(!fuera(I,primera.x,primera.y,primera.z))mal(p,0,`aparece en ${primera.x.toFixed(1)}, ${primera.z.toFixed(1)}`);
    if(p.papel==='sube'||p.papel==='corre'){
      if(!enTren(ultima.x,ultima.y,ultima.z))mal(p,g.T,'no acaba en su tren');
      assert(p.t1<q.sale-CIERRE+.1&&p.t1>q.llega+2,`${p.tren}#${p.orden} sube con la puerta cerrada`);
      const d=q.puertas.find(d=>d.z===p.puertaTren);
      if(d.lado===2)assert(p.control,`${p.tren}#${p.orden} llega a un andén cerrado sin pasar el control`);
    }else if(!fuera(I,ultima.x,ultima.y,ultima.z))mal(p,g.T,`desaparece en ${ultima.x.toFixed(1)}, ${ultima.z.toFixed(1)}`);
  }
  assert.deepEqual(avisos.slice(0,12),[],avisos.length+' avisos');
  assert(papeles.sube>10&&papeles.baja>5,JSON.stringify(papeles));
});
test('llegan escalonados: unos con una hora y otros con el tiempo justo',()=>{
  for(const id of ['17000','60000','71801','14100']){
    const {I}=monta(id,610);let mirados=0;
    for(const P of I.planes.values()){
      if(!P.sube||!P.hecho||P.q.local||P.gente.length<8)continue;mirados++;
      const t=P.gente.filter(p=>p.papel==='sube').map(p=>(P.q.prevista-p.t0)/60).sort((a,b)=>a-b);
      assert(t.at(-1)-t[0]>12,`${id} ${P.key}: llegan todos en ${(t.at(-1)-t[0]).toFixed(1)} min`);
      assert(t[0]>1&&t.at(-1)<75,`${id}: ${t[0].toFixed(1)} a ${t.at(-1).toFixed(1)} min antes`);
      for(let i=3;i<t.length;i++)assert(t[i]-t[i-3]>.08,`${id} ${P.key}: cuatro a la vez`);
    }
    assert(mirados>0,id);
  }
});
test('en cada cinta pasa una persona por turno, y nadie comparte puesto en la cola',()=>{
  for(const id of ['17000','60000','71801']){
    const {I}=monta(id,600),n=new Map();let m=0;
    for(const p of I.gente)if(p.control){const k=p.control.id;(n.get(k)||n.set(k,[]).get(k)).push(p.t0+p.control.inicio);m++}
    assert(m>20,id);
    for(const [k,t] of n){t.sort((a,b)=>a-b);for(let i=1;i<t.length;i++)assert(t[i]-t[i-1]>7,`${id} ${k}: dos a la vez`)}
  }
});
test('a la misma hora, la misma gente en el mismo sitio, se llegue como se llegue',()=>{
  const a=monta('71801',600),b=monta('71801',585);for(let m=585.5;m<=600;m+=.5)b.planifica(m);
  const clave=p=>p.papel+p.tren+'#'+p.orden,vistos=new Map(b.I.gente.map(p=>[clave(p),p]));let iguales=0,otros=0;
  for(const p of a.I.gente){const o=vistos.get(clave(p));if(o&&Math.abs(o.t0-p.t0)<.01&&Math.abs(o.g.T-p.g.T)<.01)iguales++;else otros++}
  assert(otros<=iguales*.03,`${otros} distintos de ${iguales+otros}`);
});
