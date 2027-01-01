import test from 'node:test';import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {fromSchedule,STOCK} from '../../../dist/red/material.js';
import {viaDe} from '../../../dist/red/asignacion.js';
import {familyOf} from '../../../dist/estaciones/liveries.js';
const cat=await catalogo(),DIAS=['0','1','7'];
const filas=DIAS.flatMap(d=>cat.day(d).rows).filter(r=>!r.bus&&!r.rival);
test('ningún tren pisa una vía que no admite',()=>{
  const mal=new Set;
  for(const r of filas){
    const m=STOCK[fromSchedule(r,cat,'2027-01-02')],v=viaDe(r,cat);assert.ok(m,r.product);
    if(m.power==='electric'&&v.sinCatenaria||m.gauge==='std'&&v.iberica||(m.gauge==='met')!==v.met)mal.add(m.id+' '+r.product+' '+r.from.name+' '+r.to.name);
  }
  assert.deepEqual([...mal],[]);
});
test('cada ruta lleva su serie',()=>{
  const de=(p,a,b,f)=>new Set(filas.filter(r=>r.product===p&&(a.test(r.from.name)&&b.test(r.to.name)||b.test(r.from.name)&&a.test(r.to.name))).map(r=>fromSchedule(r,cat,f||'2027-01-02')));
  const es=(s,...x)=>{assert.ok(s.size);for(const q of s)assert.ok(x.includes(q),q)};
  es(de('AVE',/Atocha/,/Barcelona-Sants/),'s103');es(de('AVE',/Chamart/,/Coruña|Vigo|Gijón/),'s106v');es(de('AVE',/Barcelona/,/Lyon/),'s100');
  es(de('AVE Euromed',/Alicante/,/Barcelona/),'s130');es(de('Intercity',/Chamart/,/Badajoz/),'s730');es(de('Intercity',/Chamart/,/Santander/),'s130');
  es(de('Intercity',/Chamart/,/Bilbao|Irun/),'s120');es(de('AVANT',/Coruña/,/Ourense/),'s120');es(de('Regional',/Coruña/,/Ferrol/),'s594');
  es(de('Regional',/Cáceres/,/Madrid/),'r599');es(de('Regional',/Cádiz/,/Sevilla|Jaén/),'s449');es(de('C1',/Bilbao/,/Santurtzi/),'s446');
  es(de('C1',/Fuengirola/,/Málaga/),'r465');
  assert.ok(de('C7',/Alcalá/,/Príncipe/).has('s452'));assert.ok(!de('C7',/Alcalá/,/Príncipe/,'2022-03-01').has('s452'));
});
test('las líneas catalanas visten de Retardies y las demás, de Cercanías',()=>{
  for(const p of ['R1','R2','R4','R11','RG1','RT2','RL4','Retardies'])assert.equal(familyOf(p,'r465'),'rodalies',p);
  for(const p of ['C1','C4a','C10','Cercanías'])assert.equal(familyOf(p,'r465'),'cercanias',p);
  for(const p of ['Regional','Media Distancia'])assert.equal(familyOf(p,'s449'),'regional',p);
});
test('tus Cercanías en Cataluña salen como Retardies y las de Madrid no',async()=>{
  const {Simulation}=await import('../../../dist/red/partida.js');const {serviceProduct}=await import('../../../dist/red/material.js');
  const sim=Simulation.start(cat,{id:'today',teach:false});
  const de=(...c)=>{const plan=sim.net.plan(c.map(k=>cat.byCode[k].id),STOCK.r465,{});assert.ok(plan.ok,plan.reason);return serviceProduct({plan,model:'r465'},'2027-01-02')};
  assert.equal(de('71801','79400'),'Retardies');assert.equal(de('17000','70103'),'Cercanías');
});
