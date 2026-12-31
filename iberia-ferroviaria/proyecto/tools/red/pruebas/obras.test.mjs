import assert from 'node:assert/strict';
import test from 'node:test';
import {catalogo} from './archivo.mjs';
import {Simulation,parseSave} from '../../../dist/red/partida.js';
import {projectServices,proposed,upgradeOptions,publicJobs} from '../../../dist/red/obras.js';
import {cargoDraft} from '../../../dist/red/logistica.js';
import {actions} from '../../../dist/red/lineas.js';

const cat=await catalogo();
const sim=Simulation.start(cat,{id:'free',startYear:2031},17921);
const g={sim,s:sim.s,cat,open(){}};
function check(job){
  const options=projectServices(sim,job);
  assert.ok(options.length,job.id);
  for(const [i,p] of options.entries()){
    const name=job.id+' '+p.stations.join(' ');
    actions['open-service'](g,job.id+'|'+i);
    const q=g.line.snapshot;
    assert.equal(q.plan.ok,true,name+' '+q.blocked);
    assert.ok(!q.blocked,name+' '+q.blocked);
    assert.ok(q.plan.segments.some(seg=>seg.edge.id===p.prefer||seg.edge.custom===p.prefer),name+' debe utilizar la obra');
    assert.ok(q.plan.km<job.km*2+125,name+' tiene rodeo '+q.plan.km);
    assert.equal(q.freight,p.freight);
  }
  return options;
}
test('Cada obra pública inaugurada crea un borrador comercial por esa vía',()=>{
  let n=0;
  for(const job of sim.public){
    assert.ok(job.done);
    n+=check(job).length;
  }
  assert.equal(n,9);
});
test('Las siete propuestas conservan itinerario, coste y ramales al guardar',()=>{
  for(const j of proposed(sim.s,sim.net)){
    const job=sim.develop(j.id);
    assert.ok(job.paid<job.cost);
    sim.finishWork(job.id);
    assert.equal(job.cost,job.paid);
    check(job);
  }
  assert.equal(sim.s.jobs.filter(j=>j.type==='project').length,7);
  const loaded=new Simulation(cat,parseSave(JSON.stringify(sim.s),cat));
  for(const job of loaded.s.jobs)assert.ok(loaded.net.byId.get(job.segments[0])?.built);
});
test('Los itinerarios logísticos no ofrecen contratos sobre geometrías solapadas',()=>{
  for(const e of cat.freight)assert.equal(upgradeOptions(sim.s,sim.net,e.id).length,0);
});
test('El día público de apertura de Pajares reduce el trayecto de carga',()=>{
  const past=Simulation.start(cat,{id:'pajares'},332);
  const draft=cargoDraft(past,['mg14','mg49'],'s333');
  const before=past.quote(draft);
  assert.ok(before.plan.km>170&&before.plan.km<180);
  past.to('2023-11-29',0);
  const after=past.quote(draft);
  assert.ok(after.plan.km>137&&after.plan.km<139);
  assert.ok(after.plan.minutes<before.plan.minutes);
  assert.ok(publicJobs(past.s).find(e=>e.id==='pajares').done);
});
