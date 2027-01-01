import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {cargoDraft,FREIGHT} from '../../../dist/red/logistica.js';
import {Simulation,parseSave} from '../../../dist/red/partida.js';
import {Traffic,trainDuty,serviceArrivals,tripLoad} from '../../../dist/red/circulacion.js';
import {projectServices} from '../../../dist/red/obras.js';
import {coordinates,distance} from '../../../dist/red/geo.js';
import {getGeometry} from '../../../dist/red/catalogo.js';
import {STOCK} from '../../../dist/red/material.js';
import {cargoPanel,terminalSheet} from '../../../dist/red/mercancias.js';
import {actions} from '../../../dist/red/lineas.js';

const cat=await catalogo();
const fresh=()=>Simulation.start(cat,{id:'today'},4411);
const facts=sim=>({sim,s:sim.s,cat,photos:{image:()=>''}});
test('Las zonas de carga tienen vías de ancho ibérico, accesos válidos y cabeceras reales',()=>{
  const sim=fresh();
  assert.equal(cat.terminals.length,72);
  for(const n of cat.terminals){
    assert.equal(n.linked,sim.net.adjacent(n.id).length>0,n.name);
    assert.ok(terminalSheet(facts(sim),n).content);
  }
  for(const e of cat.freight){
    const pts=getGeometry(e);
    assert.ok(pts.length>1);
    assert.equal(e.g,'ib');
    assert.ok(['3kv','no'].includes(e.e));
    assert.ok(distance(pts[0],coordinates(cat.node(e.a)))<.006);
    assert.ok(distance(pts.at(-1),coordinates(cat.node(e.b)))<.33);
  }
  const g=facts(sim);
  assert.ok(cargoPanel(g,{},'').content.includes('Coslada'));
  assert.ok(!sim.net.plan(['mg1','mg23'],'s130').ok);
  assert.ok(!sim.net.plan(['mad','bar'],'s253').ok);
});
test('La 253 exige catenaria. La 333.3 admite el acceso sin electrificar a Algeciras',()=>{
  const sim=fresh();
  const quote=(ids,model)=>sim.quote(cargoDraft(sim,ids,model));
  const port=quote(['mg1','mg23'],'s253');
  assert.ok(port.plan.ok);
  assert.ok(Math.abs(port.plan.km-496)<.5);
  assert.ok(port.stats.shunting>0);
  assert.equal(port.plan.diesel,0);
  assert.ok(quote(['mg0','mg22'],'s253').blocked);
  const a=quote(['mg0','mg22'],'s333');
  assert.ok(!a.blocked);
  assert.ok(a.plan.km>1000);
  assert.equal(a.plan.diesel,a.plan.km);
  assert.equal(a.plan.maxSpeed,100);
});
test('La tarifa, la carga, los vagones y el uso de capital pasan por una cuenta propia',()=>{
  const sim=fresh();
  for(const cargo of Object.keys(FREIGHT)){
    const d=cargoDraft(sim,['mg1','mg23'],'s253',cargo);
    const q=sim.quote(d);
    const r=sim.quote({...d,fare:Math.round(q.fare*2.7)});
    assert.equal(q.stats.teuCapacity,4*36);
    assert.ok(q.stats.tonnes>0);
    assert.equal(q.stats.tonnes,FREIGHT[cargo].mass*q.stats.teu);
    assert.ok(q.stats.teu<=q.stats.teuCapacity&&q.stats.teu>=r.stats.teu);
    assert.equal(q.stats.passengers,0);
    assert.equal(q.stats.income,q.fare*q.stats.teu/1e6);
    assert.equal(q.stats.grant,0);
    const times=sim.quote({...d,explicit:true,out:[320,440,555],back:[325,445,560]});
    assert.equal(times.stats.teuCapacity,6*36);
    assert.equal(times.count,3);
  }
  const active=sim.saveService(cargoDraft(sim,['mg1','mg23'],'s253'));
  const entry=sim.today.find(t=>t.service.id===active.id);
  const load=tripLoad(active,entry,0);
  assert.equal(load.teu,entry.teu);assert.equal(load.onboard,0);
  sim.to('2026-04-01',0);
  const r=sim.s.reports.at(-1);
  assert.ok(sim.s.all.tonnes>10000&&sim.s.all.tonnes===sim.s.all.teu*FREIGHT.general.mass);
  assert.ok(r.freight>0&&r.fares>0);
  assert.equal(r.byLine[active.id].riders,0);
  assert.equal(r.byLine[active.id].tonnes,sim.s.all.tonnes);
  assert.equal(sim.s.month.teu,0);
  assert.equal(sim.s.month.tonnes,0);
});
test('Un tren del viernes conserva la hora y carga el sábado después de las 06:40, aunque se pause o guarde',()=>{
  const sim=fresh();
  sim.to('2026-03-20',1000);
  const service=sim.saveService({...cargoDraft(sim,['mg0','mg22'],'s333'),explicit:true,out:[1400],back:[1405]});
  const slot=sim.today.find(t=>!t.back&&t.service.id===service.id);
  const id=slot.id+'.2026-03-20';
  const t=new Traffic(sim);
  assert.ok(!t.visible(null,{reference:false}).some(x=>x.id===slot.id));
  sim.to('2026-03-21',500);
  assert.ok(!sim.byDuty.has(slot.id));
  const volume=sim.s.all.tonnes;
  assert.ok(volume>0);
  sim.pauseService(service.id);
  const copy=new Simulation(cat,parseSave(JSON.stringify(sim.s),cat));
  for(const game of [sim,copy]){
    const traffic=new Traffic(game);
    const active=traffic.visible(null,{reference:false}).find(u=>u.id===id);
    assert.ok(active);
    assert.ok(!active.waiting);
    assert.equal(active.tonnes,slot.tonnes);
    assert.equal(traffic.unit(id).position.km,active.position.km);
    assert.equal(trainDuty(game,id).delay,slot.delay);
    const row=serviceArrivals(game,'mg22',0,100).find(r=>r.id===id);
    assert.equal(row.arrival,slot.arrival-1440);
    assert.equal(row.teu,slot.teu);
    game.to('2026-03-22',100);
    assert.equal(game.nights.length,0);
    assert.equal(game.s.all.tonnes,volume);
  }
});
test('Una vía propia a Motril puede iniciar su primer mercancías al inaugurarse',()=>{
  const sim=Simulation.start(cat,{id:'free'},888);
  const a=cat.node('mg12'),b=cat.node('mg0');
  const pts=[coordinates(a),[-4.34,36.73],coordinates(b)];
  const route={valid:true,pts,km:238,gauge:'ib',power:'no',speed:120,tracks:1,structures:[],
    cost:1620,months:52,min:0,max:830,tunnels:16,bridges:9,urban:4,depth:360,height:46,earth:60};
  const job=sim.build({nodes:[a,b]},route);
  sim.finishWork(job.id);
  const services=projectServices(sim,job);
  assert.ok(services.some(q=>q.freight));
  const g={...facts(sim),open(){}};
  actions['open-service'](g,job.id);
  const l=sim.saveService(g.line.draft);
  assert.ok(!l.blocked);assert.equal(l.model,'s333');
  assert.ok(l.plan.segments.some(seg=>seg.edge.custom===job.id));
  assert.equal(STOCK[l.model].teu,36);
  assert.ok(l.stats.tonnes>0);
});
test('La carga paga vagones y terminales, y los corredores cortos o desiguales rinden menos',()=>{
  const sim=fresh(),quote=(ids,cargo)=>sim.quote(cargoDraft(sim,ids,'s333',cargo)).stats;
  const good=quote(['mg1','mg23'],'general'),short=quote(['mg35','mg2'],'auto'),uneven=quote(['mg14','mg49'],'heavy');
  assert.ok(good.wagons>0&&good.profit>0);
  assert.ok(good.profit/good.income<.5);
  assert.ok(short.profit<0);
  assert.ok(uneven.balance<.9&&uneven.occupancy<=uneven.balance+.01);
  for(const q of [good,short,uneven])assert.ok(q.costs>=q.energy+q.access+q.lease+q.loading+q.shunting+q.wagons);
});
