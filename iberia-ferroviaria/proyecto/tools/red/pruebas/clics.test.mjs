import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Clics,receta} from '../../../dist/red/clics.js';
import {SONGS} from '../../../dist/red/repertorio.js';
const carpeta=new URL('../../../dist/red/',import.meta.url);
const lee=nombre=>readFileSync(new URL(nombre,carpeta));
const banco=nombre=>JSON.parse(lee('sonidos/'+nombre+'.json'));
const muestras={...banco('botones'),...banco('gestos')};
const botones=(g,k,v=false,id='')=>{
  const r=receta(g,k,v,id);
  assert.ok(Array.isArray(r)&&r.length,k);
  for(const [m,t,ret=0,nivel=1] of r){
    assert.ok(Object.hasOwn(muestras,m),k+' '+m);
    assert.ok(t>0&&ret>=0&&nivel>0,k);
  }
  return r;
};
test('Los índices de los efectos tienen nombres únicos y los cortes no se solapan',()=>{
  let total=0;
  for(const nombre of ['botones','gestos']){
    let fin=0;
    for(const [k,[t,d]] of Object.entries(banco(nombre))){
      assert.ok(t>=fin&&d>0, k);
      fin=t+d;total++;
    }
    assert.ok(lee('sonidos/'+nombre+'.mp3').length>100000);
  }
  assert.equal(Object.keys(muestras).length,total);
  assert.ok(total>=81);
});
test('Trámites, cambios de trazado y acciones del taller tienen su propio gesto',()=>{
  const sonidos=['new-line','order-study','contract-track','mesh-auto','mesh-apply','incident-train','pop-ver','pop-compra','view-train','save-line'].map(k=>botones({},k)[0][0]);
  assert.equal(new Set(sonidos).size,sonidos.length);
  for(const [k,L] of Object.entries({'alt':[0,1,2,3],'work-tab':['path','details','cost'],'plate-mode':['s104|pair','s104|slide'],'design-at':[80,160,250,350],'pop-n':[-1,1],'dispatch-action':['crew','care','carry']})){
    assert.equal(new Set(L.map(id=>JSON.stringify(botones({},k,false,String(id))))).size,L.length,k);
  }
  const proyecto={page:{kind:'build'},work:{chosen:0,routes:[{structures:[{type:1},{type:2}]}]}};
  assert.notDeepEqual(botones(proyecto,'structure',false,'0'),botones(proyecto,'structure',false,'1'));
  assert.deepEqual(botones({confirmSound:'study'},'confirm').map(v=>v[0]),['pinza','selloObra']);
  assert.deepEqual(botones({confirmSound:'works'},'confirm').map(v=>v[0]),['firma','sello']);
});
test('La visita distingue las plantas, la herramienta, el montaje y la confirmación',()=>{
  const g={viewer:{api:{status:{level:{id:'P0'}}}}};
  const asc=botones(g,'level',true,'P1'),baj=botones(g,'level',true,'P-1');
  assert.ok(asc[1][1]>baj[1][1]);
  for(const [k,list] of [['tool',['wall','window','door','tile','seat','board','clock','secure','check','exit','apply']],['place-piece',['seat','board','clock','secure','check','exit','fail']]]){
    const l=list.map(m=>botones(g,k,true,m)[0][0]);
    assert.equal(new Set(l).size,l.length,k);
  }
  assert.notDeepEqual(botones(g,'tool',true,'seat'),botones(g,'place-piece',true,'seat'));
});
test('La pérdida de un MP3 no inutiliza el otro banco ni el juego',async t=>{
  const tocados=[];
  const nodo=()=>({gain:{},playbackRate:{},connect(){},start(...a){tocados.push(a)}});
  const ctx={currentTime:7,createGain:nodo,createBufferSource:nodo,decodeAudioData:async()=>({duration:80})};
  t.mock.method(globalThis,'fetch',async u=>({
    ok:!u.pathname.endsWith('botones.mp3'),
    arrayBuffer:async()=>new ArrayBuffer(16),
    json:async()=>banco(u.pathname.split('/').pop().split('.')[0])
  }));
  const c=new Clics(ctx,nodo());const a=await c.listo;
  assert.deepEqual(a.map(s=>s.status),['rejected','fulfilled']);
  c.toca([['palanca',1],['palanca',1],['pinza',1,.2]]);
  assert.deepEqual(tocados,[[7,...muestras.palanca],[7.2,...muestras.pinza]]);
  c.toca([['moneda']]);
  assert.deepEqual(tocados.at(-1),[7,...muestras.teclaCorta]);
});
test('Ambos temas de guitarra tienen dos arreglos publicados y título propio',()=>{
  assert.equal(new Set(SONGS.map(s=>s.id)).size,SONGS.length);
  for(const id of ['ronda','patios']){
    const s=SONGS.find(s=>s.id===id);
    assert.ok(s.title&&s.duration>120);
    const [normal,suave]=['','calma/'].map(p=>lee('../assets/musica/'+p+id+'.mp3'));
    assert.ok(suave.length>1000000&&normal.length>1000000&&!normal.equals(suave));
  }
});
test('Cada portada de estación del visor está codificada en WebP',()=>{
  const lista=lee('ventanas.js').toString().match(/const FOTOS=new Set\(\[(.+?)\]\)/)[1].match(/\d{5}/g);
  assert.ok(lista.length>=11);
  for(const id of lista){
    const f=lee('media/estaciones/'+id+'.webp');
    assert.equal(f.toString('ascii',8,12),'WEBP',id);
    assert.ok(f.length>4096,id);
  }
});
