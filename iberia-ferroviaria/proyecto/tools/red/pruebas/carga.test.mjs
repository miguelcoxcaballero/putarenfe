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
    assert.equal(m.seats+m.standing,m.capacity);
    assert.ok(Number.isInteger(m.capacity)&&m.seats>0&&m.standing>=0);
    if(!m.local)assert.equal(m.standing,0);
  }
});
