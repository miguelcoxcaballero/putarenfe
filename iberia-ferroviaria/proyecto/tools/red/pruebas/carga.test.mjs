import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
const R=new URL('../../../dist/red/',import.meta.url);
test('las diez maquetas de la carga tienen sus dos luces y su trazado',async()=>{
  const {OBRAS}=await import(new URL('carga/relieve.js',R));assert.equal(OBRAS.length,10);assert.equal(new Set(OBRAS.map(o=>o[0])).size,10);
  for(const [id] of OBRAS){for(const s of ['-a.webp','-b.webp','.json'])assert.ok(existsSync(new URL(`media/carga/relieve/${id}${s}`,R)),id+s);
    const d=JSON.parse(readFileSync(new URL(`media/carga/relieve/${id}.json`,R)));assert.ok(d.pts.length>20);for(const p of d.pts)assert.ok(p[0]>-.2&&p[0]<1.2&&p[1]>-.2&&p[1]<1.2,id)}
});
test('los billetes cambian de viaje y llevan la marca del juego',async()=>{
  const {VIAJES}=await import(new URL('carga/billete.js',R));assert.ok(VIAJES.length>=24);assert.equal(new Set(VIAJES.map(v=>v[0]+v[1])).size,VIAJES.length);
  const vistos=new Set;for(let n=2;n<100;n+=4)vistos.add((n*7+Math.floor(n/4)*5)%VIAJES.length);assert.ok(vistos.size>=8,'rotan '+vistos.size);
  for(const [,,s,l] of VIAJES)assert.ok(+l>+s,'llega después de salir');
  for(const f of ['billete','paletas','ventanilla','relieve'])assert.doesNotMatch(readFileSync(new URL(`carga/${f}.js`,R),'utf8'),/renfe|adif|iryo|ouigo/i);
});
test('la ventanilla tiene completos todos sus paisajes',async()=>{
  const {SITIOS,paisaje}=await import(new URL('carga/ventanilla.js',R));assert.ok(SITIOS.length);assert.equal(paisaje(1,43.3),'norte');
  const b=new URL('media/carga/ventanilla/',R);for(const s of SITIOS)for(const c of ['cielo','a','b','c','d','e'])assert.ok(existsSync(new URL(`${s}-${c}.webp`,b)),s+c);
  for(const f of ['interior.webp','noche.webp','interior.json'])assert.ok(existsSync(new URL(f,b)),f);
});
test('las dos páginas traen los estilos de las pantallas de carga',()=>{
  for(const f of ['../../../../index.html','../../../dist/red/index.html'])
    assert.match(readFileSync(new URL(f,import.meta.url),'utf8'),/<link rel="stylesheet" href="carga\.css">/,f);
});
