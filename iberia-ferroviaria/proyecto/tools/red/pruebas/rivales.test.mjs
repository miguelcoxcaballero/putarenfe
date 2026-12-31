import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {Simulation} from '../../../dist/red/partida.js';
import {board} from '../../../dist/red/circulacion.js';
const cat=await catalogo();
const nueva=(id='today')=>Simulation.start(cat,{id},7);
test('los trenes rivales tienen trazado completo',()=>{
  for(const r of cat.rivals.rows)for(let i=0;i<r.calls.length-4;i+=4)assert.ok(cat.segment(r.calls[i],r.calls[i+4],2),r.number);
});
test('ninguna vía aloja dos trenes a la vez',()=>{
  const s=nueva();
  for(const vias of Object.values(s.slots.libro))for(const v of vias){
    const q=[...v].sort((a,b)=>a.a-b.a);
    for(let i=1;i<q.length;i++)assert.ok(q[i].a>=q[i-1].b);
  }
});
test('el tablón y el reparto dan la misma vía',()=>{
  const s=nueva(),L=board(cat,s,'st60000',s.s.date,480).departures.filter(r=>r.rival&&r.day===s.s.date);
  assert.ok(L.length>5);
  for(const r of L)assert.equal(r.platform,s.slots.byTrain.get(r.id).via.st60000);
});
test('una puja se puede igualar o ceder y se guarda',()=>{
  for(const accion of ['matchBid','yieldBid']){
    const s=nueva();for(let i=0;i<24&&!s.s.surcos.subasta;i++)s.advance(1440*30);
    const b=s.s.surcos.subasta;assert.ok(b);const n=s.s.surcos.extra.length;s[accion]();
    assert.equal(s.s.surcos.subasta,null);
    if(accion==='matchBid')assert.ok(600+s.service(b.linea).canon>b.oferta);
    else assert.equal(s.s.surcos.extra.length,n+1);
    const copia=new Simulation(cat,JSON.parse(JSON.stringify(s.s)));
    assert.deepEqual(copia.s.surcos,s.s.surcos);
  }
});
test('antes de su estreno no circula ningún rival',()=>assert.equal(cat.rivals.activos('2020-01-15').length,0));
