// Posición de terminales, bifurcaciones y curvas heredadas de la red.
import {TRAMOS,tramoGeom} from '../../dist/infra.js';
import {writeFile,mkdir} from 'node:fs/promises';
const rows=TRAMOS.filter(t=>t.plan||t.hist?.length).map(t=>({
  id:t.id,a:t.a,b:t.b,plan:t.plan||'',km:t.km,gauge:t.gauge,power:t.elec,speed:t.speed,pts:tramoGeom(t).pts
}));
const dir=process.argv[2]+'/proyectos';
await mkdir(dir,{recursive:true});
await writeFile(dir+'/base.json',JSON.stringify(rows)+'\n');
