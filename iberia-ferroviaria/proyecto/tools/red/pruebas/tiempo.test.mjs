import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {localWeather,normals} from '../../../dist/red/tiempo.js';
import {NORMALES} from '../../../dist/red/normales.js';
import {Simulation} from '../../../dist/red/partida.js';

const cat=await catalogo();
test('Las series tienen doce meses y la estación adecuada',()=>{
  assert.equal(NORMALES.length,85);
  for(const [, , ,lon,lat,h,period,months] of NORMALES){
    assert.equal(months.length,12);
    assert.ok(lon>-19&&lon<5&&lat>27&&lat<44&&Number.isFinite(h));
    assert.match(period,/^\d{4}-2010$/);
    for(const [max,min,precip,days] of months)assert.ok(max>=min&&days>=0&&precip>=0);
  }
  assert.equal(normals(cat,cat.node('st60000')).refs[0].r[0],'3195');
});
test('Una semilla reproduce el mismo tiempo, también entre dos días consecutivos',()=>{
  for(const n of cat.stations){
    const w=localWeather(cat,n,'2026-12-31',1440,487);
    const v=localWeather(cat,n,'2027-01-01',0,487);
    assert.ok(Number.isFinite(w.temperature));
    assert.ok(!w.rain||!w.snow);
    assert.ok(w.risk>=0&&w.risk<.23);
    assert.equal(w.temperature,v.temperature);
    assert.equal(w.kind,v.kind);
  }
});
test('En varias temporadas llueve más en la cornisa que en el sur y se distingue el invierno',()=>{
  const results=['ovi','sev','leo'].map(code=>{
    const n=cat.node(code);
    let rain=0,summer=0,winter=0,snow=0;
    for(let i=0;i<365*3;i++){
      const date=new Date(Date.UTC(2022,0,i+1)).toISOString().slice(0,10);
      let wet=false;
      for(let j=0;j<24;j+=2){
        const w=localWeather(cat,n,date,j*60,34782);
        if(w.rain||w.snow)wet=true;
        if(w.snow)snow++;
        if(date.slice(5,7)==='07')summer+=w.temperature;
        if(date.slice(5,7)==='01')winter+=w.temperature;
      }
      if(wet)rain++;
    }
    assert.ok(summer>winter);
    return {rain,snow};
  });
  assert.ok(results[0].rain>1.55*results[1].rain);
  assert.ok(results[2].snow>results[1].snow);
});
test('Recalcular trenes conserva las demoras y no reescribe los horarios de referencia',()=>{
  const sim=Simulation.start(cat,{id:'today',teach:false},3223);
  const horario=JSON.stringify(cat.feed.journeys[0][0]);
  let incidencias=0;
  for(let i=0;i<90;i++){
    const trenes=sim.today.map(t=>[t.id,t.weather,t.delay]);
    sim.generateDay();
    assert.deepEqual(sim.today.map(t=>[t.id,t.weather,t.delay]),trenes);
    for(const t of sim.today)if(t.weather){assert.ok(t.delay>=6);incidencias++}
    sim.advance(1440);
  }
  assert.ok(incidencias>0);
  assert.equal(JSON.stringify(cat.feed.journeys[0][0]),horario);
});
