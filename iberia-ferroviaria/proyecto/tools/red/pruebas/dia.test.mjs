import test from 'node:test';
import assert from 'node:assert/strict';
import {juntaDia,filasQueCaben} from '../../../dist/complementos/pantallas/dia.js';
const t=(id,dep,x={})=>({id,dep,arrival:dep-2,delay:0,...x});
test('el día entero conserva la vía de los trenes cercanos y no repite ninguno',()=>{
  const dia=[t('a',400),t('b',500),t('c',900)],cerca=[t('b',500,{key:'b@500',platform:'7',delay:4}),t('z',1900,{key:'z'})];
  const {filas,inicio}=juntaDia(dia,cerca,501);
  assert.deepEqual(filas.map(r=>r.id),['a','b','c']);
  assert.equal(filas[1].platform,'7');assert.equal(inicio,1);
});
test('de noche se ven los primeros de mañana y los finales de trayecto no salen',()=>{
  const {filas,inicio}=juntaDia([t('a',400),t('f',700,{last:true})],[t('m',1800,{key:'m'})],1430);
  assert.deepEqual(filas.map(r=>r.id),['a','m']);assert.equal(inicio,1);
});
test('en llegadas manda la hora de llegada',()=>{
  const {filas}=juntaDia([t('o',300,{first:true}),t('b',500,{arrival:480}),t('a',490,{arrival:489})],[],470,true);
  assert.deepEqual(filas.map(r=>r.id),['b','a']);
});
test('las filas se ajustan al hueco',()=>{assert.equal(filasQueCaben(920,460),7);assert.equal(filasQueCaben(346,2000),11);assert.equal(filasQueCaben(900,60),3)});
test('un tren propio sustituye al del horario que hace el mismo viaje',async()=>{
  const {conHorario}=await import('../../../dist/red/circulacion.js');
  const L=conHorario([{id:'L1',dep:480,destination:'Segovia'}],[{id:'x',dep:485,destination:'Segovia'},{id:'y',dep:482,destination:'Parla'},{id:'w',dep:600,destination:'Segovia'}],false);
  assert.deepEqual(L.map(t=>t.id),['L1','y','w']);
});
