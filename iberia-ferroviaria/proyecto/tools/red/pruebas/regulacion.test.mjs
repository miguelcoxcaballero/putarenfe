import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {Simulation,parseSave} from '../../../dist/red/partida.js';
import {serviceDepartures,trainDuty,Traffic} from '../../../dist/red/circulacion.js';
import {risks,effect,connections} from '../../../dist/red/regulacion.js';
import {panels} from '../../../dist/red/control.js';
import {cargoDraft} from '../../../dist/red/logistica.js';

const cat=await catalogo();
const fresh=()=>Simulation.start(cat,{id:'today'},4242);
const save=sim=>new Simulation(cat,parseSave(JSON.stringify(sim.s),cat));
const t1=sim=>risks(sim).sort((a,b)=>b.delay-a.delay)[0];
test('La central recupera minutos y descuenta una sola intervención en caja, tablones y mapa',()=>{
  const sim=fresh(),t=t1(sim),s=sim.s;
  const before=s.cash,priorExpenses=s.month.byLine[t.service.id].expenses;
  const paper=panels['incident-train']({cat,s,sim},{id:t.id});
  assert.ok(paper.content.includes('Movilizar al equipo'));
  const r=sim.dispatch(t.id,'crew');
  assert.equal(r.delay,Math.round(t.delay*.30));
  assert.equal(r.initial,t.delay);
  assert.ok(Math.abs(before-s.cash-.018)<1e-8);
  assert.ok(Math.abs(s.month.byLine[t.service.id].expenses-priorExpenses-.018)<1e-8);
  assert.equal(s.month.incidents,.018);
  const loaded=save(sim);
  for(const game of [sim,loaded]){
    assert.equal(game.byDuty.get(t.id).delay,r.delay);
    assert.throws(()=>game.dispatch(t.id,'care'));
    const task=trainDuty(game,t.id);
    assert.equal(task.delay,r.delay);
    const start=task.calls[0];
    const visible=serviceDepartures(game,start.id,0,500).find(l=>l.id===t.id);
    assert.equal(visible.delay,r.delay);
    const traffic=new Traffic(game);
    assert.equal(traffic.unit(t.id,t.start+r.delay-1).waiting,true);
    assert.equal(traffic.unit(t.id,t.start+r.delay+1).waiting,false);
  }
  assert.equal(loaded.s.cash,s.cash);
  assert.ok(!risks(loaded).some(q=>q.id===t.id));
});
test('Proteger al viajero conserva su tren y la demora, mantener el plan no cuesta dinero',()=>{
  const a=fresh(),b=save(a),t=t1(a),before=b.s.cash;
  const x=a.dispatch(t.id,'care'),y=b.dispatch(t.id,'carry');
  assert.equal(b.s.cash,before);
  assert.equal(x.delay,y.delay);
  assert.equal(x.protectedCount,t.passengers);
  assert.ok(a.byDuty.get(t.id).satisfaction>b.byDuty.get(t.id).satisfaction);
  a.to('2026-03-17',0);
  assert.ok(!Object.keys(a.s.responses).length);
  assert.equal(a.s.control[0].number,x.number);
  assert.equal(a.s.month.incidents,.009);
  assert.equal(a.s.month.minutesSaved,0);
});
test('Crear una línea a mediodía o volver a editarla no crea viajes en el pasado ni repite cobros',()=>{
  const sim=fresh();
  sim.to(sim.s.date,790);
  const l=sim.saveService({...sim.draft(['mad','sev']),explicit:true,out:[460,834],back:[502,851],model:'s103'});
  assert.deepEqual(sim.today.filter(t=>t.service.id===l.id).map(t=>t.start),[834,851]);
  sim.advance(52);
  assert.equal(sim.s.month.byLine[l.id].trips,1);
  sim.saveService({...sim.s.services.find(t=>t.id===l.id),out:[460,912]});
  sim.advance(100);
  assert.equal(sim.s.month.byLine[l.id].trips,2);
  assert.ok(!sim.today.some(t=>t.service.id===l.id&&t.start===912));
  sim.to('2026-03-17',0);
  assert.deepEqual(sim.today.filter(t=>t.service.id===l.id).map(t=>t.start),[460,502,851,912]);
});
test('Los viajeros en enlace comparten estación y el refuerzo protege las conexiones que se alcanzan',()=>{
  const sim=fresh();
  const first=sim.saveService({...sim.draft(['bcn','zar']),model:'s103',count:1,first:535,last:535});
  const t=sim.today.find(d=>d.service.id===first.id);
  const second=sim.saveService({...sim.draft(['zar','mad']),model:'s103',count:1,first:t.arrival+11,last:t.arrival+11});
  const e=sim.byDuty.get(t.id);
  const a=sim.today.find(q=>q.service.id===second.id&&!q.back);
  // Caso de prueba de 18 minutos de demora y un enlace de 11 minutos.
  e.delay=e.baseDelay=18;a.delay=0;
  const link=connections(sim,e).find(v=>v.id===a.id);
  assert.ok(link?.projected>0);
  assert.equal(link.station,e.service.plan.stops.at(-1).id);
  assert.equal(link.extra,18+link.minChange-11);
});
