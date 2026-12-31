import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {Catalogue} from '../../../dist/red/catalogo.js';
import {Towns} from '../../../dist/red/poblacion.js';

export const resource=nombre=>new URL('../../../dist/'+nombre,import.meta.url);
export async function leer(nombre){
  const data=await readFile(resource(nombre));
  return JSON.parse(nombre.endsWith('.bin')?gunzipSync(data):data);
}
export async function catalogo(){
  const [feed,links,plans,rows,stats,cargo,studies,rivals]=await Promise.all(['red/atlas/calendario.bin','red/atlas/trayectos.bin','estaciones/planos/index.json','red/atlas/nucleos.bin','red/atlas/estaciones.json','red/atlas/logistica.bin','red/atlas/proyectos.bin','red/atlas/rivales.json'].map(leer));
  return new Catalogue(feed,links,plans,new Towns(rows),stats,cargo,studies,rivals);
}
