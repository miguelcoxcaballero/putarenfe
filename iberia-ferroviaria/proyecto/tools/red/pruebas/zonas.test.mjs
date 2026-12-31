import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {zonaDe,deZona} from '../../../dist/complementos/pantallas/zonas.js';
const plano=id=>{
  const p=JSON.parse(fs.readFileSync(new URL('../../../dist/estaciones/planos/'+id+'.json',import.meta.url)));
  for(const l of p.levels){l.halls=p.halls.filter(h=>h.level===l.id);l.features=p.features.filter(f=>f.level===l.id)}
  return p;
};
test('Chamartín separa alta velocidad, cercanías y pantallas generales',()=>{
  const p=plano('17000');
  assert.equal(zonaDe(p,{x:-56,y:12,z:-233}),'av');
  assert.equal(zonaDe(p,{x:-24,y:12,z:-241}),'av');
  assert.equal(zonaDe(p,{x:85,y:12,z:-244}),'cer');
  assert.equal(zonaDe(p,{x:38,y:12,z:-234}),null);
});
test('Sants y Santa Justa usan el control y los tornos del plano',()=>{
  const s=plano('71801'),j=plano('51003');
  assert.equal(zonaDe(s,{x:40.5,y:3,z:-53}),'av');
  assert.equal(zonaDe(s,{x:-36,y:3.4,z:-53}),'cer');
  assert.equal(zonaDe(j,{x:-14,y:7,z:-218}),'av');
  assert.equal(zonaDe(j,{x:33,y:7,z:-218}),'cer');
  assert.equal(zonaDe(j,{x:2,y:7,z:-218}),null);
});
test('Cada zona enseña solo sus trenes y nunca se queda en blanco',()=>{
  const f=[['AVE'],['C4',1],['Regional'],['OuiOui'],['YaIré'],['Alvia',0,1435],['Alvia',0,1668]].map(([product,local,g])=>({product,local:!!local,gauge:g}));
  assert.deepEqual(deZona(f,'av').map(r=>r.product),['AVE','OuiOui','YaIré','Alvia']);
  assert.deepEqual(deZona(f,'cer').map(r=>r.product),['C4']);
  assert.equal(deZona(f,null).length,7);
  assert.equal(deZona(f.slice(0,1),'cer').length,1);
});
