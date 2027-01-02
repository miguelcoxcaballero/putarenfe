import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {liftDoor} from '../../dist/estaciones/layout.js';

// La cabina se dibuja con una sola puerta. Embarcar, llegar y guiar al viajero
// tienen que usar ese mismo lado: por la espalda no hay viaje animado.
test('El ascensor se dibuja, se embarca y se señala por el mismo lado',async()=>{
  assert.equal(liftDoor({}),-1);
  assert.equal(liftDoor({liftExit:-1}),-1);
  assert.equal(liftDoor({liftExit:1}),1);
  for(const f of ['paths','directions','interiors']){
    const s=await readFile(new URL(`../../dist/estaciones/${f}.js`,import.meta.url),'utf8');
    assert.match(s,/liftDoor\(/,f);
    assert.doesNotMatch(s,/liftExit\|\|/,f+' vuelve a elegir lado por su cuenta');
  }
});
