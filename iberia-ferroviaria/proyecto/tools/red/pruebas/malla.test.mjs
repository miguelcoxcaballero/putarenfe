import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {Simulation,parseSave} from '../../../dist/red/partida.js';
import {Traffic} from '../../../dist/red/circulacion.js';
import {coordinate,connectionsFor,connectionIndex} from '../../../dist/red/coordinacion.js';
import {checkedTimes,departuresOf} from '../../../dist/red/horas.js';
const service=(id,origin,destination,start,days='all',minutes=58)=>({
  id,days,explicit:true,out:[start],back:[792],plan:{ok:true,km:55,minutes,stops:[
    {id:origin,km:0,arrival:0,departure:0},{id:destination,km:55,arrival:minutes,departure:minutes}
  ]}
});
const station={node:k=>({trunk:k==='A'})};
test('Se enlaza en la estación física, con tiempo para cambiar, también a medianoche',()=>{
  const a=service('L1','B','A',1380,'work'),b=service('L2','A','C',8,'rest');
  const index=()=>connectionIndex([a,b],station,{});
  const match=()=>connectionsFor(a,index()).items.filter(r=>!r.back&&r.stop==='A');
  assert.equal(match().length,1);
  assert.equal(match()[0].wait,10);
  assert.equal(match()[0].days,16);
  assert.equal(match()[0].departure,1448);
  assert.equal(connectionsFor(b,index()).items.find(r=>!r.back&&r.stop==='A').days,32);
  b.out=[7];assert.deepEqual(match(),[]);
  b.out=[8];b.paused=true;assert.deepEqual(match(),[]);
  b.paused=false;b.freight=true;assert.deepEqual(match(),[]);
  b.freight=false;b.plan.stops[1].id='B';assert.deepEqual(match(),[]);
  b.plan.stops[1].id='C';b.plan.stops[0].id='Z';assert.deepEqual(match(),[]);
});
test('Coordinar mantiene los trenes en orden y busca margen en los dos sentidos',()=>{
  const a=service('L1','B','A',50),b=service('L2','A','C',104);
  const i=connectionIndex([a,b],station,{});
  const before=connectionsFor(b,i).score;
  const r=coordinate(b,i);
  assert.ok(r.changes>0);assert.equal(r.out[0],123);
  assert.ok(connectionsFor({...b,...r},i).score>before);
  b.out=[0,3,7,9+1,91,95,98,103,104+2,130,1439];
  const tight=coordinate(b,i);
  assert.ok(checkedTimes(tight.out));
  assert.ok(tight.out.every((t,k)=>Math.abs(t-b.out[k])<=30));
  const other=coordinate(b,i,30,{back:false,i:5});
  assert.ok(other.out.every((t,k)=>k===5||t===b.out[k]));
});
const cat=await catalogo();
test('El relevo inicial incorpora el tráfico anterior sin modificar el presupuesto ni volver a pasar caja',()=>{
  const sim=Simulation.start(cat,{id:'today'},4242),s=sim.s;
  const early=sim.today.filter(t=>t.start<s.minute);
  assert.ok(early.length>0&&new Traffic(sim).visible(null,{reference:false}).length>0);
  assert.equal(s.cash,2750);
  assert.equal(s.all.riders,early.reduce((n,t)=>n+t.passengers,0));
  assert.equal(s.month.trips,early.length);
  assert.ok(Math.abs(s.initialCash+s.month.income-s.month.expenses-s.cash)<1e-6);
  const reloaded=new Simulation(cat,parseSave(JSON.stringify(s),cat));
  reloaded.replan();reloaded.advance(.01);
  assert.equal(reloaded.s.month.trips,early.filter(t=>t.start<reloaded.s.minute).length+sim.today.filter(t=>t.start===s.minute).length);
});
test('La malla de una línea real de la partida repercute en demanda, material y persistencia',()=>{
  const sim=Simulation.start(cat,{id:'today'},311);
  const line=sim.service('L1'),r=coordinate(line,sim.ops.index);
  assert.ok(r.changes>0);
  const d={...sim.s.services[0],out:r.out,back:r.back,explicit:true};
  const proposed=sim.quote(d);
  assert.ok(proposed.coordination.score>line.coordination.score);
  assert.ok(proposed.stats.potential>line.stats.potential);
  assert.ok(proposed.stats.occupancy<=1&&proposed.stats.peak<=1);
  sim.saveService(d);
  const recovered=new Simulation(cat,parseSave(JSON.stringify(sim.s),cat));
  assert.deepEqual(departuresOf(recovered.service('L1'),true),r.back);
  assert.equal(recovered.service('L1').stats.potential,proposed.stats.potential);
});
