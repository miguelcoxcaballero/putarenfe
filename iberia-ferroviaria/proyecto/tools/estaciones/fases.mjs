// fases.mjs <dist/estaciones> <carpeta> [código…]: exporta el plano de cada fase para generar su playa.
import fs from 'node:fs';
const [d,sal,...c]=process.argv.slice(2);const o=await import(d+'/obras.js');fs.mkdirSync(sal,{recursive:true});
for(const id of c){const ob=await o.cargarObra(id),raw=JSON.parse(fs.readFileSync(`${d}/planos/${id}.json`));
 for(const f of o.FASES)if(ob.fases[f]){const p=o.planoDeFase(raw,ob,f);fs.writeFileSync(`${sal}/${id}-${f}.json`,JSON.stringify(p));console.log(id,f,o.archivoPlaya(ob,id,f),'vías',p.tracks.length,'andenes',p.platforms.length,'salas',p.halls.length,'piezas',p.piezas?.length)}}
