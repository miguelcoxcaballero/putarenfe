// Comprueba que las composiciones de la tienda, la fototeca y la maqueta
// montan la misma serie. Funciona sobre los archivos instalados de la web.
import {readFile,stat} from 'node:fs/promises';
import {MODELS,productName} from '../../dist/red/material.js';

const dist=new URL('../../dist/',import.meta.url);
const base=new URL('complementos/trenes/modelos/',dist);
const json=async ruta=>JSON.parse(await readFile(ruta,'utf8'));
const indice=await json(new URL('indice.json',base));
const fotos=await json(new URL('fototeca/manifest.json',dist));
const atrasos=[];
let coches=0,asientos=0,pie=0,teu=0;
for(const m of MODELS){
  const id=m.id;
  const fallo=msg=>atrasos.push(id+' · '+msg);
  const cotejar=(nombre,actual,ref)=>{
    if(actual!==ref)fallo(nombre+' en la partida '+ref+' y en la composición '+actual);
  };
  const serie=Object.keys(indice).find(k=>k===id||indice[k].alias.includes(id));
  if(!serie){fallo('serie sin modelo');continue;}
  const ficha=await json(new URL(serie+'/ficha.json',base));
  const f={...ficha,...ficha.variantes?.[id]};
  const galga={std:1435,ib:1668,met:1000}[m.gauge];
  if(galga)cotejar('Ancho de vía',f.ancho_via,galga);
  cotejar('Longitud total',f.largo_total,m.length);
  cotejar('Velocidad máxima',f.vmax,m.speed);
  cotejar('Asientos',f.plazas||0,m.seats);
  cotejar('Plazas de pie',f.de_pie||0,m.standing);
  cotejar('Carga en TEU',f.teu||0,m.teu);
  const foto=fotos.items.find(a=>a.id==='train-photos/'+m.photo);
  for(const epoca of ['antigua','nueva']){
    const nueva=epoca==='nueva';
    const producto=productName(m,nueva?'2027-01-01':'2026-12-31');
    const familia=({local:'cercanias',freight:'mercancias',intercity:nueva?'intercity':'alvia',narrow:'regional'})[m.family]||m.family;
    const nombre=familia+'-'+epoca;
    if(!f.libreas.includes(nombre))fallo('falta pintura de '+producto+' ('+nombre+')');
    const campo=nueva?'url2027':'url';
    if(!foto?.[campo])fallo('falta foto '+epoca);
    else {
      const archivo=await stat(new URL(foto[campo],dist));
      cotejar('Bytes de foto '+epoca,archivo.size,foto[nueva?'bytes2027':'bytes']);
    }
  }
  asientos+=m.seats;pie+=m.standing;teu+=m.teu;coches+=f.formacion.length;
}
if(atrasos.length){
  console.error(atrasos.join('\n'));
  process.exitCode=1;
}else {
  console.log('Tiendas y servicios del jugador verificados · '+MODELS.length+' configuraciones');
  console.log(coches+' vehículos · '+asientos+' plazas sentadas · '+pie+' plazas de pie · '+teu+' TEU');
}
