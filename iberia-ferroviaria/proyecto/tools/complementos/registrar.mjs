#!/usr/bin/env node
// Escribe dist/complementos/estaciones/registro.js con los edificios de edificios/*.js.
// Así nadie edita a mano un fichero común: cada cual toca solo su módulo.
//   node registrar.mjs            comprueba que cada módulo se importa y reescribe el registro
// Quedan fuera los que fallen al importarse y los que exporten `borrador = true`.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const aqui=path.dirname(fileURLToPath(import.meta.url));
const casa=path.resolve(aqui,'../../dist/complementos/estaciones');
globalThis.self??=globalThis;
const dentro=[],fuera=[];
for(const f of fs.readdirSync(casa+'/edificios').filter(f=>/^[\w-]+\.js$/.test(f)).sort()){
  const clave=f.slice(0,-3);
  try{
    const m=await import(pathToFileURL(casa+'/edificios/'+f));
    if(typeof m.hall!=='function'&&typeof m.roof!=='function')throw Error('no exporta hall ni roof');
    if(m.borrador)fuera.push(clave+' (borrador)');else dentro.push(clave);
  }catch(e){fuera.push(clave+' ('+String(e.message).split('\n')[0]+')')}
}
const id=c=>c.replace(/-(\w)/g,(_,l)=>l.toUpperCase());
const texto=`// Generado por tools/complementos/registrar.mjs: no lo edites a mano.
// Para añadir un edificio basta con dejar edificios/<estilo>.js y volver a ejecutarlo.
${dentro.map(c=>`import * as ${id(c)} from './edificios/${c}.js';`).join('\n')}

export const registro={
${dentro.map(c=>`  '${c}':${id(c)},`).join('\n')}
};
`;
const destino=casa+'/registro.js';
if(!fs.existsSync(destino)||fs.readFileSync(destino,'utf8')!==texto){
  fs.writeFileSync(destino+'.'+process.pid,texto);fs.renameSync(destino+'.'+process.pid,destino);
}
console.log('En el registro:',dentro.join(', ')||'ninguno');
if(fuera.length)console.log('Fuera:',fuera.join(' · '));
process.exit(0);
