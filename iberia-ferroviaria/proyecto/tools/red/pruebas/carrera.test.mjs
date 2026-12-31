import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {Simulation,parseSave} from '../../../dist/red/partida.js';
import {density} from '../../../dist/red/demografia.js';
import {panels} from '../../../dist/red/direccion.js';
import {meta} from '../../../dist/red/metas.js';
import {assumeStation,manageStation} from '../../../dist/red/terminales.js';
import {proposed} from '../../../dist/red/obras.js';
import {mejoras} from '../../../dist/complementos/estacion-viva/index.js';

const cat=await catalogo();
const nueva=(id='today')=>Simulation.start(cat,{id},4242);
function abrir(sim,ids,model='s103',count=5){
  const q=sim.saveService({...sim.draft(ids.split(' ')),model,count});
  assert.equal(q.plan.ok,true);
  return q;
}
test('El mapa representa la misma población con todos los niveles de detalle',()=>{
  const sim=nueva(),p=sim.purpose.region;
  assert.equal(p.pueblos.size,cat.towns.rows.filter(r=>r[3]>=1).length);
  for(const size of [0,2,4,8,16,32]){
    const densityMap=density(p,size);
    assert.equal(densityMap.reduce((n,q)=>n+q.total,0),p.pais.poblacion);
    assert.equal(densityMap.reduce((n,q)=>n+q.n,0),p.pueblos.size);
    for(const q of densityMap)assert.ok(Number.isFinite(q.access)&&Number.isFinite(q.growth));
  }
});
test('Las seis campañas con premio se pueden completar. No se repite el pago al cargar',()=>{
  const setup={
    today(sim){
      abrir(sim,'zar bcn');sim.to('2026-04-02');
      assert.ok(!sim.s.completed,'Una sola línea no completa la campaña');
      abrir(sim,'mad vll');abrir(sim,'mad cor');
      const e=assumeStation(sim,'st60000');
      manageStation(sim,'st60000','works',mejoras(e).filter(m=>m.disponible).sort((a,b)=>a.coste-b.coste)[0].id);
      sim.develop(proposed(sim.s,sim.net)[0].id);
      sim.to('2026-07-02');
    },
    brand(sim){sim.to('2027-01-01');abrir(sim,'bcn zar');sim.to('2027-07-02')},
    empty(sim){abrir(sim,'mad zar bcn','s103',15);sim.to('2026-12-01')},
    basque(sim){sim.to('2031-02-01');abrir(sim,'bil vit don','s130');sim.to('2031-07-02')},
    history(sim){sim.to('2022-08-01');abrir(sim,'mad vll bur','s130');abrir(sim,'leo ovi','s130',5);sim.to('2023-01-02')},
    pajares(sim){sim.to('2023-12-01');abrir(sim,'leo ovi','s130',6);sim.to('2024-07-02')}
  };
  const failed=[];
  for(const [id,play] of Object.entries(setup)){
    try{
      const sim=nueva(id);
      assert.ok(!sim.s.completed);
      play(sim);
      assert.ok(sim.s.completed,JSON.stringify(meta(sim).tareas));
      const cash=sim.s.cash;
      const loaded=new Simulation(cat,parseSave(JSON.stringify(sim.s),cat));
      loaded.changed();
      assert.equal(loaded.s.cash,cash);
      assert.equal(loaded.s.completed.id,id);
    }catch(error){failed.push([id,error.message])}
  }
  assert.deepEqual(failed,[]);
  assert.equal(meta(nueva('free')).premio,0);
});
test('La propuesta elegida centra la ciudad correcta y admitirla dos veces es imposible',()=>{
  const sim=nueva();
  const offer=sim.purpose.estado().encargos.find(e=>e.id==='h-eclipse-26');
  assert.ok(offer);
  const a=sim.decision(offer.id,'leon');
  assert.equal(a.encargo.donde,'León');
  assert.equal(a.encargo.fase,'curso');
  assert.throws(()=>sim.decision(offer.id,'leon'));
  assert.ok(sim.purpose.estado().encargos.some(e=>e.id===offer.id));
  const saved=JSON.stringify(sim.s),after=new Simulation(cat,parseSave(saved,cat));
  assert.equal(after.purpose.estado().encargos.find(e=>e.id===offer.id).donde,'León');
  after.decision(offer.id,'renunciar');
  assert.ok(!after.purpose.estado().encargos.some(e=>e.id===offer.id));
});
test('Las fichas de dirección muestran valores completos antes y después de un ejercicio',()=>{
  const sim=nueva();
  for(const date of [null,'2027-01-01']){
    if(date)sim.to(date);
    const g={sim,s:sim.s,cat,photos:{image:()=>''},atlas:{style:{layer:'atlas'}}};
    const q=sim.purpose,d=q.estado();
    const cases={town:[cat.node('mad',sim.s).town],assignment:[d.dilema,...d.encargos].filter(Boolean).map(m=>m.id),
      measure:q.politicas().familias.flatMap(f=>f.politicas.map(m=>m.id)),
      'request-line':Object.values(q.region.peticiones).flatMap(a=>a.map(v=>v.id))};
    for(const [kind,f] of Object.entries(panels))for(const id of cases[kind]||['']){
      const m=f(g,{kind,id});
      assert.ok(m.content.length>30,kind);
      assert.doesNotMatch(m.content,/NaN|undefined|object Object|Invalid Date/,kind);
    }
    if(date){
      assert.equal(d.informe.anio,2026);
      assert.equal(sim.s.press.filter(o=>o.key==='2027-marca').length,1);
      assert.ok(sim.s.press.find(o=>o.key==='anual-2026'));
    }
  }
});
