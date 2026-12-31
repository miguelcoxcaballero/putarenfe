import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {Simulation} from '../../../dist/red/partida.js';
import {Traffic} from '../../../dist/red/circulacion.js';
import {nextDeparture,boardAt} from '../../../dist/red/embarque.js';
import {risks} from '../../../dist/red/regulacion.js';

const cat=await catalogo();
function game(scenario='today'){
  const sim=Simulation.start(cat,{id:scenario},4242);
  return {sim,s:sim.s,traffic:new Traffic(sim),speed:1,
    stopFollow(){},stopPlayback(){},setSpeed(level){this.speed=level},
    update(){if(sim.events.some(q=>q.key==='brand'))this.modalName='brand'},
    laterSave(){this.dirty=true},
    render(){},open(kind,id){this.page={kind,id}},
    do(key,id){if(key==='follow')this.follow=id}};
}
test('El primer tren de mi nueva línea se sigue en el reloj real de la partida',()=>{
  const g=game(),sim=g.sim;
  const line=sim.saveService({...sim.draft(['mad','sev']),model:'s103',explicit:true,out:[460,850],back:[502,851]});
  const first=nextDeparture(sim,sim.service(line.id));
  assert.ok(first.minute>=502);
  const t=sim.byDuty.get(first.id);
  if(first.decision)sim.dispatch(t.id,'carry');
  boardAt(g,first.day+'|'+first.id);
  assert.equal(g.s.minute,first.minute);
  assert.equal(g.page.kind,'journey');
  assert.equal(g.follow,first.id);
  assert.equal(g.traffic.unit(first.id).waiting,false);
  assert.ok(g.dirty);
  assert.ok(g.s.all.trips>0);
});
test('Un traslado al domingo respeta el calendario y descuenta los viajes intermedios',()=>{
  const g=game(),sim=g.sim;
  const line=sim.saveService({...sim.draft(['mad','sev']),model:'s103',days:'fri',first:605,last:605,count:1});
  assert.equal(nextDeparture(sim,sim.service(line.id)).day,'2026-03-20');
  sim.to('2026-03-20',1000);
  const t=nextDeparture(sim,sim.service(line.id),line.id+'.i.0');
  assert.equal(t.day,'2026-03-22');
  const before=sim.s.all.trips;
  boardAt(g,t.day+'|'+t.id);
  assert.equal(g.s.date,'2026-03-22');
  assert.ok(g.s.all.trips>before);
  assert.equal(g.page.id,t.id);
  sim.pauseService(line.id);
  assert.equal(nextDeparture(sim,sim.service(line.id)),null);
});
test('La central permite actuar antes de perder una salida por saltar al minuto exacto',()=>{
  const g=game(),t=risks(g.sim)[0];
  const stamp=g.s.date+'|'+t.id;
  boardAt(g,stamp);
  assert.equal(g.page.kind,'incident-train');
  assert.equal(g.s.minute,t.start);
  assert.ok(!g.s.operated[t.id]);
  const reply=g.sim.dispatch(t.id,'crew');
  boardAt(g,stamp);
  assert.equal(g.s.minute,t.start+reply.delay);
  assert.equal(g.follow,t.id);
});
test('El salto a la mañana siguiente también se detiene ante la edición del 1 de enero',()=>{
  const g=game('brand'),sim=g.sim;
  const line=sim.saveService({...sim.draft(['mad','sev']),model:'s103',first:605,last:605,count:1});
  const t=nextDeparture(sim,sim.service(line.id));
  assert.equal(t.day,'2027-01-01');
  boardAt(g,t.day+'|'+t.id);
  assert.equal(g.s.date,'2027-01-01');
  assert.equal(g.s.minute,0);
  assert.equal(g.modalName,'brand');
  assert.ok(!g.follow);
});
