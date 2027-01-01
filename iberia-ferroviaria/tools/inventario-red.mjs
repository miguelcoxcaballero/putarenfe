import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

// La versión actual lee módulos y cartografía desde dist. Se inventaría
// aparte para que la caché histórica de la edición clásica no los duplique.
export function liveFiles(project,sha){
  const folder=path.join(project,'dist'),rows=[];
  function walk(rel){
    const src=path.join(folder,rel),stat=fs.lstatSync(src);
    assert(!stat.isSymbolicLink(),rel);
    if(stat.isDirectory()){
      for(const name of fs.readdirSync(src).sort())if(!name.startsWith('.')&&!name.startsWith('__'))walk(rel+'/'+name);
    }else if(stat.isFile()&&!/\.(tmp|log|bak|pyc)$/.test(rel)){
      const body=fs.readFileSync(src);
      assert(body.length<100*1024*1024,rel);
      rows.push({url:'proyecto/dist/'+rel,bytes:body.length,sha256:sha(body)});
    }
  }
  for(const name of ['red','estaciones','complementos','fototeca','assets/musica','assets/renfe.json','assets/infra.js','data.js','infra.js']){
    if(fs.existsSync(path.join(folder,name)))walk(name);
  }
  assert(rows.some(q=>q.url.endsWith('/red/main.js')));
  return rows;
}
