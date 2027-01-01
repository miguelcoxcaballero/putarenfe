// El personal de cada tren: baja, trabaja junto al tren y sube antes de que cierren las puertas.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {normalise} from '../../../dist/estaciones/layout.js';
import {Conducta} from '../../../dist/complementos/personas/conducta.js';
import {Vestuario} from '../../../dist/complementos/personas/reparto.js';
import {medir} from '../../../dist/complementos/personas/animacion.js';
import {uniformeDe} from '../../../dist/complementos/personas/tripulacion.js';
import {stockFor} from '../../../dist/estaciones/train.js';

const file=p=>readFileSync(new URL('../../../dist/'+p,import.meta.url)),json=p=>JSON.parse(file(p));
const b=gunzipSync(file('complementos/personas/viajeros.bin')),cab=JSON.parse(b.subarray(4,4+b.readUInt32LE(0)));
for(const c of cab.cuerpos)c.kp=medir(c.juntas,c.fin).kp;
const planos=json('estaciones/planos/index.json');

function monta(id,product,stay){
  const s=normalise({...planos.find(p=>p.id===id),...json('estaciones/planos/'+id+'.json')});
  const fleet={items:[],visiting:true},c=new Conducta(s,new Vestuario(cab,'2027-01-02'),true,fleet);
  for(const e of c.tren)if(e.papel==='personal'){
    const t=e.sitio.t;if(fleet.items.some(i=>i.track===t))continue;
    const row={product,key:'x'+t.n,occupancy:.6,arrivalOccupancy:.6},stock=stockFor(row,'2027-01-02');
    fleet.items.push({key:t.n+'|x',track:t,row,stock,stay,minutes:stay-.1,offset:0,z:(t.z0??0)+6});
  }
  return {s,fleet,c};
}
for(const [id,product,stay,cuantos] of [['60000','AVE',8,4],['17000','YaIré',6,4],['54413','AVE',5,4],['61200','Cercanías',1.5,3],['79400','Regional',5,3],['71801','AVE',50,4]])
  test(`${id} ${product}: el personal baja, atiende y sube a tiempo`,()=>{
    const {fleet,c}=monta(id,product,stay),E={},vistos=new Set(),gestos=new Map();let completos=0,total=0;
    c.trenes();
    const grupos=new Map();
    for(const e of c.tren)if(e.papel==='personal'&&e.turnos)(grupos.get(e.sitio.t.n+'|'+e.sitio.s)||grupos.set(e.sitio.t.n+'|'+e.sitio.s,[]).get(e.sitio.t.n+'|'+e.sitio.s)).push(e);
    assert(grupos.size>0,'ningún tren lleva personal');
    for(const g of grupos.values()){total++;if(g.length===cuantos)completos++}
    assert(completos>=total*.6,`${completos} de ${total} trenes con los ${cuantos}`);
    for(let t=0;t<=stay*60;t+=stay>20?7:.5){
      for(const i of fleet.items)i.minutes=stay-t/60;
      for(const e of c.tren)if(e.papel==='personal'&&e.turnos&&c.estado(e,t,E)){
        vistos.add(e);assert(Number.isFinite(E.x+E.y+E.z+E.yaw));gestos.set(E.gesto,(gestos.get(E.gesto)||0)+1);
        assert(stay*60-t>6.4,`fuera del tren a ${(stay*60-t).toFixed(1)} s de la salida`);
      }
    }
    let suben=0;for(let t=0;t<=stay*60;t+=stay>20?7:.5){for(const i of fleet.items)i.minutes=stay-t/60;for(const e of c.tren)if(e.papel==='embarca'&&e.turnos&&c.estado(e,t,E)){suben++;assert(stay*60-t>7,'un viajero sube con la puerta cerrada')}}
    assert(suben>0,'nadie embarca');
    assert(vistos.size>0);assert(gestos.get('escanear')>0,'nadie revisa billetes');
  });
test('cada compañía lleva su uniforme y cambia con la imagen de 2027',()=>{
  const c=(p,d)=>uniformeDe({product:p},'',d).abrigo;
  assert.equal(new Set(['AVE','OuiOui','YaIré','Avmi','Cercanías','Regional','Intercity'].map(p=>c(p,'2027-03-01'))).size,7);
  assert.notEqual(c('AVE','2026-12-31'),c('AVE','2027-01-01'));
});
