import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {tripLoad,trainDuty,serviceDepartures,publishedDepartures} from '../../../dist/red/circulacion.js';
import {Simulation} from '../../../dist/red/partida.js';

test('La ocupación es la del tramo, con transbordos y límites de capacidad',()=>{
  const service={stats:{passengers:2000,trips:4,loads:[1400,800,400],capacity:1600}};
  assert.deepEqual(tripLoad(service,{passengers:500},1),{onboard:200,occupancy:.5});
  assert.deepEqual(tripLoad(service,{passengers:750},0),{onboard:400,occupancy:1});
  assert.deepEqual(tripLoad(service,{passengers:0},1),{onboard:0,occupancy:0});
  assert.deepEqual(tripLoad(service,null,2),{onboard:100,occupancy:.25});
});

test('Panel, cabina y pasajeros simulados toman la misma expedición en los dos sentidos',async()=>{
  const cat=await catalogo();
  const sim=Simulation.start(cat,{id:'today',teach:false},3223);
  const rows=new Map();
  let total=0,back=0;
  for(const entry of sim.today){
    const t=trainDuty(sim,entry.id);
    assert.ok(t.calls.length>=2);
    for(const c of t.calls){
      assert.ok(c.occupancy>=0&&c.occupancy<=1);
      assert.ok(c.onboard>=0&&Number.isInteger(c.onboard));
      const key=c.id;
      if(!rows.has(key))rows.set(key,serviceDepartures(sim,key,0,500,true));
      const row=rows.get(key).find(l=>l.id===t.id&&l.day===sim.s.date&&l.dep===c.departure);
      if(c===t.calls.at(-1)){assert.equal(c.onboard,0);continue}
      assert.equal(row?.occupancy,c.occupancy);
      assert.equal(row?.onboard,c.onboard);
      total+=c.onboard;
      if(!t.out)back+=c.onboard;
    }
  }
  assert.ok(total>back&&back>0);
  for(const r of publishedDepartures(cat,'mad',sim.s.date,540)){
    assert.equal(r.occupancy,undefined);
    assert.equal(r.onboard,undefined);
  }
});

test('El aforo de Cercanías distingue plazas sentadas y de pie',async()=>{
  const {STOCK,MODELS}=await import('../../../dist/red/material.js');
  assert.equal(STOCK.r465.seats,277);
  assert.equal(STOCK.r465.standing,720);
  assert.equal(STOCK.r465.capacity,997);
  assert.equal(STOCK.s452.capacity,927);
  for(const m of MODELS){
    if(m.freight){assert.equal(m.seats,0);assert.equal(m.capacity,0);assert.equal(m.teu,36);continue}
    assert.equal(m.seats+m.standing,m.capacity);
    assert.ok(Number.isInteger(m.capacity)&&m.seats>0&&m.standing>=0);
    if(!m.local)assert.equal(m.standing,0);
  }
});

test('Las llegadas GTFS incluyen fin de recorrido, no añaden autobuses y conservan la hora de parada',async()=>{
  const {board}=await import('../../../dist/red/circulacion.js');
  const cat=await catalogo();
  let finales=0,pasantes=0,origenes=0;
  for(const id of ['st60000','st71801','st04040','st17000','mad']){
    const b=board(cat,null,id,'2026-12-30',510,'real');
    assert.ok(b.arrivals.length&&b.departures.length,id);
    for(const [which,clock] of [['arrivals','arrival'],['departures','dep']]){
      let last=-Infinity;
      for(const row of b[which]){
        assert.ok(row[clock]>=last);last=row[clock];
        const src=cat.journey(row.id);
        assert.equal(src.bus,false);
        const j=src.calls.findIndex((a,k)=>k%4===0&&cat.byIndex[a].id===row.station&&src.calls[k+1]===row.arrival%1440);
        assert.ok(j>=0||row.arrival>=1440);
        assert.ok(!(row.first&&row.last));
        if(which==='arrivals'){
          assert.ok(!row.first);
          if(row.last)finales++;
          if(b.departures.some(r=>r.id===row.id&&r.station===row.station&&r.dep===row.dep)){
            assert.ok(!row.last&&row.arrival<=row.dep);pasantes++;
          }
        }else{
          assert.ok(!row.last);
          if(row.first)origenes++;
        }
      }
    }
  }
  assert.ok(finales&&pasantes&&origenes);
});

test('El panel de las 00:00 recupera servicios GTFS con hora 24:xx de la víspera',async()=>{
  const {publishedArrivals}=await import('../../../dist/red/circulacion.js');
  const cat=await catalogo();
  const r=cat.day(0).rows.find(r=>!r.bus&&r.arr>1440);
  const a=publishedArrivals(cat,r.to.id,'2026-12-31',1,200);
  assert.ok(a.some(t=>t.number===r.number&&t.day==='2026-12-30'&&t.arrival===r.arr-1440&&t.last));
});

test('La bajada en destino lleva la ocupación de entrada, sin una salida ficticia',async()=>{
  const {serviceArrivals,board}=await import('../../../dist/red/circulacion.js');
  const cat=await catalogo();
  const sim=Simulation.start(cat,{id:'today',teach:false},3223);
  const cached=new Map();
  let checked=0;
  for(const entry of sim.today){
    const t=trainDuty(sim,entry.id);
    for(let i=1;i<t.calls.length;i++){
      const c=t.calls[i];
      if(!cached.has(c.id))cached.set(c.id,serviceArrivals(sim,c.id,0,500,true));
      const row=cached.get(c.id).find(l=>l.id===t.id&&l.day===sim.s.date&&l.arrival===c.arrival);
      assert.equal(row?.last,i===t.calls.length-1);
      assert.equal(row?.first,false);
      assert.equal(row?.onboard,t.calls[i-1].onboard);
      assert.equal(row.delay,t.delay);checked++;
    }
    const last=t.calls.at(-1),b=board(cat,sim,last.id,sim.s.date,last.arrival-3);
    assert.equal(b.source,'simulated');
    assert.ok(b.arrivals.some(r=>r.id===t.id&&r.last));
    assert.ok(!b.departures.some(r=>r.id===t.id&&r.last));
  }
  assert.ok(checked);
});
