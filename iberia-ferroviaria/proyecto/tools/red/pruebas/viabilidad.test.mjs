import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {Simulation,parseSave} from '../../../dist/red/partida.js';
import {distance} from '../../../dist/red/geo.js';
import {alternatives,solution} from '../../../dist/red/alineacion.js';
import {stationPlans,bearing,deltaAngle} from '../../../dist/red/accesos.js';
import {customTracks,followPlan} from '../../../dist/red/red.js';
import {plusMonths} from '../../../dist/red/estudios.js';
const cat=await catalogo();
const ground={resolution:225,at:()=>610,flags:()=>0,contains:()=>true};
function check(r){
  assert.ok(r.valid,r.errors.join(' '));
  assert.ok(r.maxGrade<=r.grade+.02);
  for(const s of r.markers){
    const p=r.pts[s.index],a=r.pts[s.index-1],b=r.pts[s.index+1];
    if(a)assert.ok(deltaAngle(s.direction,bearing(a,p))<.05);
    if(b)assert.ok(deltaAngle(s.direction,bearing(p,b))<.05);
  }
}
test('Estudio de pago, reanudación, información pública y servicio en ambos sentidos',()=>{
  let sim=Simulation.start(cat,{id:'free',startYear:2026},412);
  const old=JSON.parse(JSON.stringify(sim.s));delete old.studies;delete old.proposal;
  sim=new Simulation(cat,parseSave(JSON.stringify(old),cat));
  const nodes=[cat.node('st60000'),{kind:'site',name:'Centro',id:'pt1',lon:-3.73,lat:40.16,bearing:50},cat.node('st92102')];
  const d={nodes,speed:210,gauge:'std',power:'25kv'};
  assert.throws(()=>sim.requestStudy(d),/orientación/);
  nodes[1].confirmed=true;
  const before=sim.s.cash,t=sim.requestStudy(d);
  assert.equal(sim.s.cash,before-t.fee);assert.equal(sim.s.jobs.length,0);
  assert.equal(plusMonths('2023-11-30',3),'2024-02-29');
  const stations=stationPlans(sim.net,nodes,d);
  const {route}=solution(ground,stations.map(q=>q.point),{...d,stations},null,'balanced');
  check(route);d.studyId=t.id;
  assert.throws(()=>sim.build(d,route),/informe/);
  sim=new Simulation(cat,parseSave(JSON.stringify(sim.s),cat));
  sim.to(t.due);
  assert.ok(sim.s.press.some(q=>q.link?.id===t.id));
  sim.archiveStudy(t.id);assert.throws(()=>sim.build(d,route));sim.archiveStudy(t.id,true);
  const j=sim.build(d,route);
  assert.throws(()=>sim.build(d,route));assert.ok(j.noticeRemaining>=40);
  sim.to(j.consultation);assert.equal(j.progress,0);
  sim.to(j.initialDate);
  if(!j.done)sim.to(plusMonths(j.initialDate,40));
  assert.ok(j.done);assert.equal(j.stops.length,3);
  const [a,b]=customTracks(j);
  assert.ok(distance(a.pts.at(-1),b.pts[0])<1e-6);
  assert.ok(distance(a.pts.at(-1),[-3.73,40.16])<1e-6);
  const p=sim.net.plan(j.stops.map(q=>q.id),'s103',{prefer:j.id});
  assert.ok(p.ok,p.reason);assert.equal(p.segments.length,2);
  for(const reverse of [false,true])assert.ok(followPlan(p,1,reverse).kmh<=210);
  sim=new Simulation(cat,parseSave(JSON.stringify(sim.s),cat));
  assert.ok(sim.net.plan(j.stops.map(q=>q.id),'s103',{prefer:j.id}).ok);
});
test('Atocha a Chamartín conserva el sentido de salida y limita la velocidad en las cuatro variantes',()=>{
  const sim=Simulation.start(cat,{id:'free'},13);
  const stations=stationPlans(sim.net,['st60000','st17000'].map(k=>cat.node(k)),{speed:300});
  const variants=alternatives(ground,stations.map(s=>s.point),{stations,speed:300});
  for(const r of variants){check(r);assert.ok(r.limits.some(z=>z.limit<300));assert.ok(r.minRadius>=210)}
  assert.equal(new Set(variants.map(r=>r.km)).size,4);
});
test('Dos terminales próximas en València no repiten el mismo lazo cuatro veces',()=>{
  const sim=Simulation.start(cat,{id:'free'},13);
  const stations=stationPlans(sim.net,['st03216','st65000'].map(k=>cat.node(k)),{speed:300});
  const variants=alternatives(ground,stations.map(s=>s.point),{stations,speed:300});
  for(const r of variants)check(r);
  assert.equal(new Set(variants.map(r=>r.km)).size,4);
});
test('La transición a una vía heredada deja el haz por la tangente en ambos sentidos',async()=>{
  const {joinPlatform}=await import('../../../dist/red/curvas.js');
  const stop={bearing:0,lon:-4,lat:40,terminal:true,half:75};
  // El dibujo GTFS solo tiene dos coordenadas y no llega al eje de vía.
  const old=[[-3.9999,40],[-3.9981,40.00005]];
  const joined=joinPlatform(old,false,stop);
  assert.deepEqual(joinPlatform(old.slice().reverse(),true,stop).reverse(),joined);
  assert.deepEqual(joined[0],[-4,40]);assert.deepEqual(joined.at(-1),old.at(-1));
  assert.ok(joined.length>8);
  assert.ok(deltaAngle(bearing(...joined.slice(0,2)),0)<.01);
  assert.ok(deltaAngle(bearing(...joined.slice(-2)),bearing(...old))<.01);
});
