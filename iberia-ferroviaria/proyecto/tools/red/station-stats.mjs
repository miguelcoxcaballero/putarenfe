// Extract the measured track and platform counts used in the operational
// model. Quantities such as staffing and train demand are simulation inputs.
import {readFile,writeFile} from 'node:fs/promises';
const dir=new URL('../../dist/estaciones/planos/',import.meta.url);
const read=name=>readFile(new URL(name,dir),'utf8').then(JSON.parse);
const data={};
for(const item of await read('index.json')){
 const row=await read(item.file),tracks=row.tracks.filter(t=>!t.historical&&t.passenger!==false&&!t.projected);
 data[item.id]=[tracks.length,row.platforms.length,row.levels.length,Math.round(Math.max(0,...tracks.map(t=>t.z1-t.z0)))];
}
await writeFile(new URL('../../dist/red/atlas/estaciones.json',import.meta.url),JSON.stringify(data)+'\n');
