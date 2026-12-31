import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo,leer} from './archivo.mjs';
import {itinerary} from '../../../dist/red/recorrido.js';
import {Simulation} from '../../../dist/red/partida.js';
import {cargoDraft} from '../../../dist/red/logistica.js';
import {callRows,trainDuty} from '../../../dist/red/circulacion.js';
import {decode} from '../../../dist/red/catalogo.js';
import {distance,coordinates} from '../../../dist/red/geo.js';
const cat=await catalogo();
const shapes=(await leer('red/atlas/vias.bin')).filter(row=>row[3]).map(([g,e,v,type,geom])=>({g,e,v,type,pts:decode(geom)}));
const painter={rails:new Map([[0,shapes]]),railDetails:()=>{}};
const atlas={painter,surface:{raw:(x,y)=>Math.abs(x)%700}};
const sim=Simulation.start(cat,{id:'free',startYear:2026},757);
const g={sim,s:sim.s,cat,atlas};
function ownTrip(l,back=false){
  const t=trainDuty(sim,l.id+(back?'.v.':'.i.')+'0');
  return {own:t,calls:t.calls,start:t.start,end:t.end,delay:t.delay};
}
function check(a,r){
  assert.ok(r);
  assert.ok(Math.abs(r.paradas[0].pk)<1e-4);
  assert.ok(Math.abs(r.paradas.at(-1).pk-r.km)<1e-4);
  assert.equal(r.paradas.length,a.calls.length);
  for(const stop of r.paradas)assert.equal(stop.plan,cat.plan(stop.id,g.s)?.id||null);
  assert.ok(distance(coordinates(cat.node(a.calls[0].id,sim.s)),r.puntos[0])<1.6);
  assert.ok(distance(coordinates(cat.node(a.calls.at(-1).id,sim.s)),r.puntos.at(-1))<1.6);
  assert.equal(r.puntos[0][3],0);
  assert.ok(r.puntos.every((v,i)=>v.every(n=>Number.isFinite(n))&&(!i||r.puntos[i-1][3]<v[3])));
  assert.ok([1000,1435,1668].includes(r.ancho));
  assert.ok(r.pk>=0&&r.pk<=r.km);
}
const total=(r,kind)=>r.puntos.slice(1).reduce((n,t,i)=>n+(r.puntos[i][4]===kind?t[3]-r.puntos[i][3]:0),0);
test('Kilómetros, andenes, bocas y puentes en ambos sentidos por Pajares',async()=>{
  const l=sim.saveService(cargoDraft(sim,['mg14','mg49'],'s333'));
  for(const back of [false,true]){
    const a=ownTrip(l,back),r=await itinerary(g,a,a.start+a.delay+(a.end-a.start)*.5);
    check(a,r);
    assert.ok(Math.abs(r.pk-r.km*.5)<.001);
    assert.ok(total(r,1)>23,'Faltan túneles de base');
    assert.ok(total(r,2)>.15,'Faltan viaductos');
    assert.equal(r.ancho,1668);
  }
});
test('En las obras propias la visita respeta los PK proyectados y la rasante',async()=>{
  const a=cat.node('mg12'),b=cat.node('mg0');
  const route={valid:true,pts:[coordinates(a),[-4.34,36.73],coordinates(b)],km:238,gauge:'ib',power:'no',speed:120,tracks:1,
    profile:[[0,0,20,0],[100,600,120,1],[190,29,30,0],[238,3,7,0]],
    structures:[{type:1,from:91.345,to:107.345},{type:2,from:162.222,to:171.222}],
    cost:1620,months:52,min:0,max:830,tunnels:16,bridges:9,urban:4,depth:360,height:46,earth:60};
  const job=sim.build({nodes:[a,b]},route);
  sim.finishWork(job.id);
  const l=sim.saveService({...cargoDraft(sim,['mg12','mg0'],'s333'),prefer:job.id});
  for(const back of [false,true]){
    const trip=ownTrip(l,back),r=await itinerary(g,trip,trip.start);
    check(trip,r);
    assert.equal(r.vias,1);assert.equal(r.tension,0);
    assert.equal(r.puntos[0][2],back?7:20);
    assert.ok(Math.abs(total(r,1)-16)<.00001);
    assert.ok(Math.abs(total(r,2)-9)<.00001);
  }
});
test('Las circulaciones GTFS se orientan desde el andén de salida, incluso al recorrer la vía al revés',async()=>{
  for(const [ac,bc] of [['mad','bcn'],['bcn','mad'],['sev','mad'],['mad','sev']]){
    const row=cat.day(0).rows.find(q=>q.from.city===ac&&q.to.city===bc&&q.kind===2);
    assert.ok(row,ac+' → '+bc);
    const calls=callRows(cat,row),a={rt:row,calls,start:row.dep,end:row.arr};
    const r=await itinerary(g,a,row.dep+10);check(a,r);
    assert.ok(r.pk>0&&r.pk<72);
    assert.ok(total(r,1)>1);
    assert.ok(total(r,2)>.5);
  }
});
test('Hay un eje o una estancia en estación para todos los segmentos ferroviarios publicados',async()=>{
  const data=await leer('red/atlas/trayectos.bin');
  assert.equal(data.links.length,2215);
  assert.equal(data.sameStation.length,5);
  assert.deepEqual(data.missing,[]);
  assert.equal(data.foreignPairs.length,12);
  assert.equal(data.igr.length,8);
  assert.equal(cat.segment(150,153,2).g,'std');
  assert.ok(cat.segment(150,153,2).km<16);
  assert.equal(cat.segment(1397,1398,1).source,'GTFS');
  assert.equal(cat.segment(35,86,2).source,'IGN IGR-RT');
  assert.ok(cat.segment(35,86,2).km<176);
  let dwell=0,rail=0;
  for(let day=0;day<cat.feed.dates.length;day++)for(const r of cat.day(day).rows){
    if(r.bus)continue;
    for(let i=0;i<r.calls.length-4;i+=4){
      const a=r.calls[i],b=r.calls[i+4],seg=cat.segment(a,b,r.kind);
      assert.ok(seg,'Servicio '+r.id+' '+a+' → '+b);
      if(seg.sameSite){
        const p=cat.position(r,r.calls[i+2]+.01);
        assert.ok(!p||p.waiting);
        assert.ok(distance(coordinates(cat.byIndex[a]),coordinates(cat.byIndex[b]))<.001);
        assert.ok(!sim.net.byId.has(seg.id));
        dwell++;
      }else{rail++;assert.ok(seg.km>0)}
    }
  }
  assert.ok(dwell>0&&rail>100000);
});
