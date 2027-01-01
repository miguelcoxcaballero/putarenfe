import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Luz} from '../../dist/complementos/estaciones3d/luz.js';

const url=new URL('../../dist/complementos/estaciones3d/modelos/60000/ficha.json',import.meta.url);
const ficha=JSON.parse(readFileSync(url));
const station=Object.assign(Object.create(Luz.prototype),{
  ficha,zonas:[],lejos:Infinity,kArt:1,u:{kDia:{value:{y:1}}}
});
const eye=id=>ficha.vistas.find(v=>v.id===id).ojo;
const exposure=id=>station.aperturaInterior(null,...eye(id));
const patch=light=>({media:()=>({valida:1,art:[0,0,0],dia:[light,light,light]})});

assert.equal(exposure('nave-alta'),1);
station.sondas=patch(.069);
assert.ok(exposure('nave-alta')>1.8);
assert.equal(station.aperturaInterior(null,300,18,300),1);
station.sondas=patch(1.95);
assert.equal(exposure('vestibulo'),1);
station.sondas=patch(.006);
assert.equal(exposure('nave-alta'),2.18);
station.lejos=0;station.zonas=[{brillo:.01875}];
assert.equal(station.aperturaInterior(station.zonas[0],...eye('nave-alta')),2);
console.log('Atocha · exposición del jardín, del exterior y de las salidas');
