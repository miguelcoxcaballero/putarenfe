import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo,leer} from './archivo.mjs';
import {findConnections,INTERCHANGES,sortOptions} from '../../../dist/red/enlaces.js';
import {addDays,referenceDay} from '../../../dist/red/catalogo.js';
import {publishedDepartures} from '../../../dist/red/circulacion.js';

const cat=await catalogo();
const day=cat.feed.dates.indexOf('2027-01-12');
test('GTFS · 27 jornadas, 155.498 servicios, 1.503 estaciones. Las 3 fechas anteriores se conservan exactamente',async()=>{
  const {feed}=cat;
  assert.equal(feed.dates.length,27);
  assert.equal(feed.journeys.reduce((n,t)=>n+t.length,0),155498);
  assert.equal(feed.stations.length,1503);
  assert.deepEqual(feed.dates.slice().sort(),Array.from({length:27},(_,i)=>addDays('2026-12-29',i)));
  const old=await leer('assets/renfe.json');
  assert.deepEqual(feed.journeys.slice(0,3),old.journeys);
  assert.deepEqual(feed.stations.slice(0,old.stations.length),old.stations);
  for(const rows of feed.journeys)for(const [,,,stops] of rows){
    for(let i=0;i<stops.length;i+=4)if(!cat.byIndex[stops[i]])assert.fail('Parada sin estación');
  }
});
test('En la red se elige la fecha publicada, Reyes, Año Nuevo o el mismo día semanal de referencia',()=>{
  const {feed}=cat;
  feed.dates.forEach((iso,k)=>assert.equal(referenceDay(iso,feed),k));
  assert.equal(feed.dates[referenceDay('2038-01-06',feed)],'2027-01-06');
  assert.equal(feed.dates[referenceDay('2022-01-01',feed)],'2027-01-01');
  assert.equal(feed.dates[referenceDay('2030-12-31',feed)],'2026-12-31');
  for(let i=0;i<7;i++){
    const date=addDays('2026-03-16',i),ref=feed.dates[referenceDay(date,feed)];
    assert.equal(new Date(date).getUTCDay(),new Date(ref).getUTCDay());
  }
  assert.ok(publishedDepartures(cat,'st60000','2027-01-06',600).some(e=>e.reference==='2027-01-06'));
  assert.ok(cat.journey('gt24-325'));
  assert.equal(cat.journey('gt98-325'),null);
  for(let i=0;i<10;i++)cat.day(i);
  // Una visita usa cinco días seguidos (7 MB cada uno): con menos se recalculaban en bucle.
  assert.ok(cat.dayIndexes.size<=5);
  while(cat.calienta("2027-01-07"));
  for(let k=-2;k<3;k++)assert.ok(cat.dayIndexes.has(referenceDay(addDays("2027-01-07",k),feed)));
});
function verify(v,margin){
  assert.ok(v.legs.length>=1&&v.legs.length<=3);
  for(const [i,t] of v.legs.entries()){
    const train=cat.journey(t.id);
    assert.ok(train&&!train.bus);
    const c=train.calls;
    assert.equal(c[t.j],t.from);
    assert.equal(c[t.k],t.to);
    assert.ok(t.k>t.j&&t.arr>=t.dep);
    assert.ok(!(c[t.j+3]&1)&&!(c[t.k+3]&2));
    if(i>0){
      const last=v.legs[i-1];
      assert.ok(t.dep-last.arr>=margin&&t.dep-last.arr<=180);
      if(t.from!==last.to){
        const p=INTERCHANGES.find(pair=>pair.slice(0,2).includes(cat.byIndex[t.from].code)&&pair.slice(0,2).includes(cat.byIndex[last.to].code));
        assert.ok(p&&t.walk?.minutes===p[2]&&t.dep-last.arr>=p[2]);
      }
    }
  }
}
test('Chamartín a Sants, con Cercanías y margen a pie para pasar a las vías de alta velocidad',()=>{
  const q={station:'st17000',to:'st71801',from:375,day,changes:1,margin:12};
  const rows=findConnections(cat,q);
  assert.ok(rows.length>8);
  assert.equal(rows[0].dep,381);
  assert.equal(rows[0].arr,599);
  assert.equal(rows[0].legs[1].walk.minutes,24);
  for(const item of rows)verify(item,12);
  for(const item of findConnections(cat,{...q,margin:30}))verify(item,30);
});
test('La combinación incluye dos transbordos reales para ir de Gijón a Málaga y uno de Barcelona a Cádiz',()=>{
  const q={station:'gij',to:'mal',from:375,day,changes:2,margin:12};
  const rows=findConnections(cat,q);
  assert.ok(rows.length>0&&rows[0].changes===2);
  assert.ok(!findConnections(cat,{...q,changes:1}).length);
  for(const item of rows)verify(item,12);
  const two=findConnections(cat,{...q,station:'bcn',to:'cad'});
  assert.equal(cat.byIndex[two[0].legs[0].to].code,'51003');
  assert.equal(two[0].changes,1);
  for(const item of two)verify(item,12);
  const fastest=sortOptions(two,'duration');
  assert.equal(fastest[0].minutes,Math.min(...two.map(r=>r.minutes)));
});
test('Un tren que se vende con varios productos circula una sola vez y conserva sus paradas',()=>{
  const {rows}=cat.day(day),seen=new Map();
  let twice=0;
  for(const r of rows)if(!r.section&&!r.bus&&!r.rival)for(let i=0;i<r.calls.length-4;i+=4){
    const c=r.calls,k=[c[i],c[i+4],c[i+2],c[i+5]].join(),o=seen.get(k);
    if(o&&(o.number===r.number||o.number.slice(-3)===r.number.slice(-3)))twice++;
    seen.set(k,r);
    assert.ok(c[i+2]<=c[i+5],'Paradas en orden');
  }
  assert.ok(twice<6,'Repetidos: '+twice);
  // Málaga y Sevilla a Barcelona se acoplan en Córdoba: siguen siendo dos.
  for(const n of ['03991','03941'])assert.ok(rows.some(r=>r.number===n&&!r.section));
});
