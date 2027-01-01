import test from 'node:test';import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
const {visitDayBoard,visitPasos}=await import('../../../dist/red/circulacion.js');
const {resolveStation,simulateTraffic}=await import('../../../dist/estaciones/layout.js');
const {approach}=await import('../../../dist/estaciones/replay.js');
const cat=await catalogo();
// El plano y su playa de vías se leen del disco, como en el navegador.
const red=globalThis.fetch;
globalThis.fetch=async(u,o)=>{const q=String(u);if(!q.startsWith('file:'))return red(u,o);const {readFile}=await import('node:fs/promises');try{const b=await readFile(new URL(q.split('?')[0]));return new Response(b)}catch{return new Response('',{status:404})}};
const DIA='2026-06-02';
const sitio=async(code,min)=>{
  const id=cat.byCode[code].id,{layout}=await resolveStation({station:code,date:DIA});
  const d=f=>visitDayBoard(cat,null,id,DIA,min,'real',f);
  return {layout,rows:simulateTraffic(layout,{date:DIA,minute:min,departures:d(false),arrivals:d(true),pasos:visitPasos(cat,null,id,DIA)})};
};
// Lado geográfico de una boca: se deshace el giro del plano.
const rumbo=(layout,lado)=>{const a=(layout.bearing||0)*Math.PI/180;return [lado*Math.sin(a),lado*Math.cos(a)]};
test('en una estación pasante cada tren sale hacia su destino y entra desde su origen',async()=>{
  // Ciudad Real: Madrid al norte y Andalucía al suroeste. Camp de Tarragona: Barcelona al nordeste.
  for(const [code,lejos] of [['37200',{'Madrid':[0,1],'Sevilla':[-1,-1],'Málaga':[-.3,-1]}],['04104',{'Barcelona':[1,.5],'Madrid':[-1,.1]}],['04040',{'Barcelona':[1,0],'Madrid':[-1,-.4]}]]){
    const {layout,rows}=await sitio(code,600);let n=0;
    for(const r of rows){
      if(!r.track?.through)continue;
      for(const [nombre,v] of Object.entries(lejos)){
        const ok=(lado,q)=>{const [x,y]=rumbo(layout,lado);return x*q[0]+y*q[1]>0};
        if(!r.last&&!r.arrivalOnly&&r.destination.startsWith(nombre)&&r.hacia){n++;assert.ok(ok(r.sale,v),code+' '+r.product+' a '+r.destination+' sale al revés')}
        if(!r.first&&r.origin.startsWith(nombre)&&r.desde){n++;assert.ok(ok(r.entra,v),code+' '+r.product+' de '+r.origin+' entra al revés')}
      }
    }
    assert.ok(n>10,code+': solo '+n+' comprobaciones');
  }
});
test('la marcha lleva el signo de la boca por la que se entra y se sale',()=>{
  const track={through:true},r={type:'av',dep:600,at:600,arrival:597,entra:1,sale:-1,track,estancia:{llega:597,sale:600}};
  assert.ok(approach(r,596.7)>1);assert.equal(approach(r,598),0);assert.ok(approach(r,600.5)<-1);
});
test('los que no paran cruzan por vías sin andén y sin chocar con nadie',async()=>{
  let total=0,directas=0;
  for(const code of ['03208','04104','04007','02030','37200'])for(const min of [500,640,780,1020,1180]){
    const {rows}=await sitio(code,min),v=new Map();
    for(const p of rows.pasos){
      total++;if(p.track.passenger===false)directas++;
      assert.ok(p.v*3.6>=50&&p.v*3.6<=330);
      for(const q of v.get(p.track)||[])assert.ok(Math.abs(q-p.at)>=1.7,'dos trenes de paso a la vez en '+code);
      v.set(p.track,[...(v.get(p.track)||[]),p.at]);
    }
  }
  console.log('pasos',total,'por vía directa',directas);
  assert.ok(total>15&&directas>total*.8);
});
