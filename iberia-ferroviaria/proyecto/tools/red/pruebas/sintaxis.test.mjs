// Todos los módulos del juego se pueden leer, y los complementos del visor cargan de verdad.
// Un complemento que falla no rompe la visita (se sigue sin él), así que sin esta prueba pasa desapercibido.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const corre=promisify(execFile),raiz=path.resolve(import.meta.dirname,'../../../dist');
const lista=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.name==='vendor'||e.name==='media'?[]:e.isDirectory()?lista(path.join(d,e.name)):e.name.endsWith('.js')?[path.join(d,e.name)]:[]);
test('todos los módulos tienen una sintaxis correcta',async()=>{
  const cola=['red','estaciones','complementos'].flatMap(d=>lista(path.join(raiz,d))),mal=[];
  assert.ok(cola.length>200);
  await Promise.all(Array.from({length:4},async()=>{for(let f;f=cola.pop();)await corre(process.execPath,['--check',f]).catch(e=>mal.push(path.relative(raiz,f)+': '+String(e.stderr).split('\n').find(l=>/Error/.test(l))))}));
  assert.deepEqual(mal,[]);
});
test('los acabados del visor cargan y se ofrecen',async()=>{
  const m=await import(path.join(raiz,'complementos/acabados/index.js'));
  assert.equal(typeof m.vestir,'function');assert.ok(m.hayNodos);assert.ok(Object.keys(m.recetas).length>20);
});
for(const k of ['estaciones','estaciones3d','trenes','objetos','ciudad','jardin','personas','imagen'])test('carga el complemento '+k,async()=>{
  const m=await import(path.join(raiz,'complementos',k,'index.js'));assert.ok(Object.keys(m).length);
});
