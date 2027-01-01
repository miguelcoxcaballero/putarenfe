import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shadeMap,shadeTable} from '../../../dist/red/sombras-urbanas.js';
const survey={floor:17,bounds:{x:-80,z:10,w:400,d:300}};
function bridge(h){
  const vertices=[];
  for(const [x,z] of [[-5,-16],[5,-16],[5,16],[-5,16]])vertices.push(-80+x,17+h,10+z,0,4);
  return {vertices,indices:[0,1,2,2,3,0]};
}
test('La sombra de un edificio sigue al sol y se proyecta desde la rasante real',()=>{
  const batches=new Map([['station',bridge(20)],['city',bridge(30)]]);
  const sample=(map,x)=>map.field[512*1024+Math.floor(512+x*map.scale)];
  const sun={dx:1,dz:0},a=shadeMap(batches,survey,sun);
  assert.equal(sample(a,0),0);
  assert.equal(sample(a,20),32);
  assert.equal(sample(a,30),4);
  assert.equal(shadeMap(batches,survey,sun,a),a);
  const b=shadeMap(batches,survey,{dx:-1,dz:0},a);
  assert.equal(sample(b,20),0);
  assert.equal(sample(b,-20),32);
});
test('No se duplican sombras en una acera común y la obra puede aparecer por separado',()=>{
  const cover=shadeMap(new Map([['station',bridge(12)],['city',bridge(12)],['works',bridge(12)]]),survey,{dx:0,dz:0});
  assert.equal(cover.field[512*1025],36);
  const a=shadeTable(.25,.5,.25);
  assert.equal(a[36],.125);
  assert.equal(a[4],.0625);
  assert.equal(a[32],.125);
});
