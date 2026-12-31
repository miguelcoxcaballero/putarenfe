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
test('Los tres lados del nudo de Bergara sólo permiten circular al abrirse la Y',()=>{
  const past=Simulation.start(cat,{id:'free',startYear:2030},1119);
  const links=cat.junctions.map(e=>e.id);
  assert.deepEqual(links.sort(),['yb-o-yb-e','yb-s-yb-e','yb-s-yb-o']);
  const youth=past.public.find(j=>j.id==='basque');
  assert.equal(youth.segments.length,6);
  assert.ok(youth.km>158&&youth.km<161);
  for(const key of links)assert.equal(past.net.byId.get(key).built,false);
  const expected=[
    ['vit','bil','vit-ber-av','yb-s-yb-o','ber-bil-av'],
    ['vit','don','vit-ber-av','yb-s-yb-e','ber-don-av'],
    ['bil','don','ber-bil-av','yb-o-yb-e','ber-don-av']
  ];
  past.to('2030-11-30',1380);
  assert.ok(links.every(n=>!past.net.byId.get(n).built));
  past.to('2030-12-01',0);
  assert.ok(links.every(n=>past.net.byId.get(n).built));
  for(const [a,b,...route] of expected){
    for(const reverse of [false,true]){
      const plan=past.net.plan(reverse?[b,a]:[a,b],'s103',{prefer:route[0]});
      assert.ok(plan.ok,a+'–'+b+' '+plan.error);
      const segments=plan.segments.map(t=>t.edge.id);
      assert.deepEqual(segments,reverse?route.slice().reverse():route);
      const km=route.reduce((n,id)=>n+cat.proposals[id].km,0);
      assert.ok(Math.abs(km-plan.km)<.01);
    }
  }
});
test('Cada tramo en estudio informa de la procedencia de su eje y mantiene sus estructuras',()=>{
  const all=Object.values(cat.proposals);
  assert.equal(all.length,23);
  for(const r of all){
    assert.ok(r.pts.length>2&&r.profile.length>2,r.id);
    assert.ok(Math.abs(r.profile.at(-1)[0]-r.km)<.002,r.id);
    assert.ok(Math.abs(r.spans.at(-1)[1]-r.km)<.002,r.id);
    assert.ok(Math.abs(r.km-Object.values(r.types).reduce((a,b)=>a+b))<.003,r.id);
    assert.ok(Math.abs(r.km-r.tunnels-r.bridges-r.surface)<.025,r.id);
    assert.ok(r.structures.every((s,i)=>s.length>0&&s.from>=0&&s.to<=r.km+.01&&(!i||s.from>=r.structures[i-1].to-.002)),r.id);
  }
  assert.ok(cat.proposals['leo-pol'].tunnels>40);
  assert.ok(cat.proposals['yb-o-yb-e'].types.obra>8.7);
  assert.equal(cat.proposals['our-pon-av'].types.calculo,cat.proposals['our-pon-av'].km);
});
test('Los 23 perfiles publicados usan el servicio MDT05 a cinco metros',()=>{
  let total=0;
  for(const r of Object.values(cat.proposals)){
    assert.equal(r.survey.level,'mdt05',r.id);
    assert.equal(r.survey.step,5);
    assert.ok(r.survey.coverage>99);
    assert.ok(r.survey.count>r.km*195);
    total+=r.survey.count;
  }
  assert.ok(total>350000);
});
