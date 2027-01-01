import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import {leerDatos,encajarMarco} from '../../../dist/complementos/trenes/malla.js';

const root=new URL('../../../dist/complementos/trenes/modelos/s253/',import.meta.url);
const read=file=>readFileSync(new URL(file,root));
const ficha=JSON.parse(read('ficha.json'));

test('El marco de la 253 no tiñe las esquinas de la caja en ninguna distancia',async()=>{
  const [w,h]=ficha.lamina;
  const [old,modern]=await Promise.all(['antigua','nueva'].map(key=>
    sharp(read('libreas/mercancias-'+key+'.webp')).removeAlpha().raw().toBuffer()));
  const pixel=(uv,i)=>3*(Math.floor(uv[i]*w)+w*Math.floor(uv[i+1]*h));
  for(const name of ['cerca','medio','lejano']){
    const data=await leerDatos(read(name+'.malla'));
    const g=data.mallas.cabeza.find(m=>m.clase==='carroceria');
    const source=g.uv.slice(),pos=g.pos.slice();
    encajarMarco({...ficha,id:'s103'},data);
    assert.deepEqual(g.uv,source);
    encajarMarco(ficha,data);
    assert.deepEqual(g.pos,pos);
    let restored=0;
    for(let i=0;i<source.length;i+=2){
      assert.equal(source[i+1],g.uv[i+1]);
      if(g.uv[i]===source[i])continue;
      const a=pixel(source,i),b=pixel(g.uv,i);
      for(let j=0;j<3;j++){
        assert.equal(old[a+j],old[b+j],'Color anterior en '+name);
        assert.ok(modern[b+j]>218,'Blanco del frontal en '+name);
      }
      if(modern[a]<150)restored++;
    }
    assert.ok(restored>0,name);
    const once=g.uv.slice();encajarMarco(ficha,data);assert.deepEqual(g.uv,once);
  }
});
