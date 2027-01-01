import test from 'node:test';
import assert from 'node:assert/strict';
import {MODELS,STOCK,productName,poster} from '../../../dist/red/material.js';
import {nuevos,busca} from '../../../dist/red/segunda.js';
import {PhotoLibrary} from '../../../dist/red/ui.js';
import {readFile} from 'node:fs/promises';
const catalogo=JSON.parse(await readFile(new URL('../../../dist/fototeca/manifest.json',import.meta.url)));
const fotos=new PhotoLibrary;
fotos.items=new Map(catalogo.items.map(q=>[q.id,q]));
const ayer={date:'2026-12-31'}, hoy={date:'2027-01-01'};
test('Los 29 modelos conservan su propio encuadre y ofrecen dos libreas, incluidas las dos rodaduras del Avril',()=>{
  assert.equal(new Set(MODELS.map(m=>m.photo)).size,MODELS.length);
  assert.notEqual(STOCK.s106f.photo,STOCK.s106v.photo);
  for(const a of nuevos(hoy)){
    const previo=busca(ayer,a.id);
    assert.equal(previo.model,a.model);assert.equal(previo.precio,a.precio);
    const id=a.foto?'rescate/tren-'+a.foto:'train-photos/'+a.m.photo;
    const item=fotos.items.get(id);
    assert.equal(item.modelo3d,a.model);
    assert.notEqual(item.sha256,item.sha2562027);
    for(const [dia,sufijo] of [[ayer,''],[hoy,'2027']]){
      assert.ok(fotos.url(id,dia.date).endsWith(item['url'+sufijo]));
      const ficha=fotos.image(id,dia.date,a.m.name,'',true,true);
      assert.ok(ficha.includes(item['mini'+sufijo].url));
      assert.ok(ficha.includes('data:image/webp;base64,'+item['mini'+sufijo].sample));
      assert.ok(!ficha.includes('undefined'));
      const grande=fotos.image(id,dia.date,a.m.name);
      assert.ok(grande.includes(item['url'+sufijo])&&!grande.includes('fototeca/fichas/'));
    }
  }
});
test('La oferta del 120 y la portada cambian de nombre y de imagen en Año Nuevo',()=>{
  for(const [s,nombre]of [[ayer,'Alvia'],[hoy,'Intercity']]){
    const a=busca(s,'n-dorfler');
    assert.equal(a.titulo,nombre+' a medida');assert.equal(productName(a.m,s.date),nombre);
    assert.equal(a.foto,'dorfler');
  }
  assert.notEqual(poster(ayer.date),poster(hoy.date));
  assert.ok(poster(hoy.date).endsWith('red/media/anden-2027.webp'));
});
test('La serie 1000 conserva el mismo nombre en el taller, la competencia y su modelo en 3D',async()=>{
  const {MARCAS}=await import('../../../dist/red/rivales.js');
  const modelo=JSON.parse(await readFile(new URL('../../../dist/complementos/trenes/modelos/iryo/ficha.json',import.meta.url)));
  assert.equal(MARCAS.iryo.tren,'Caracol Rossa');
  assert.equal(STOCK.etr1000.name,'ETR 1000 '+MARCAS.iryo.tren);
  assert.equal(modelo.nombre.replace(' · ',' '),STOCK.etr1000.name);
});
