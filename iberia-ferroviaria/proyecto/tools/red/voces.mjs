// Usa las mismas tomas completas y los mismos identificadores del auditorio.
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=new URL('../../../',import.meta.url);
const dist=new URL('proyecto/dist/',root);
// El auditorio conserva el guion original. En la partida la marca se escribe siempre «ten fe».
const marca=t=>t.replace(/(^|[.!?]\s+)Tenfe\b/g,'$1Ten fe').replace(/\bTenfe\b/g,'ten fe');
const read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
export async function roster({verify=true,write=true}={}){
  const [dialogues,release]=await Promise.all([read('web-source/dialogue-catalogue.json'),read('release.json')]);
  const {rows,characters}=dialogues;
  const recordings=new Map(release.recordings.map(q=>[q.id,q]));
  const keys=new Set();
  const takes=[];
  for(const entry of rows){
    const {id,person,mood,title,kind,text}=entry;
    assert.ok(!keys.has(id),'Diálogo duplicado '+id);keys.add(id);
    const rec=recordings.get(id);
    if(!rec)continue;
    assert.equal(rec.person,person);
    if(entry.sha256)assert.equal(rec.sha256,entry.sha256);
    if(verify){
      const raw=await readFile(new URL(rec.url,root));
      assert.equal(createHash('sha256').update(raw).digest('hex'),rec.sha256);
      assert.ok(rec.duration>0);
      assert.ok((await stat(new URL('fototeca/portraits/'+person+'/'+mood+'.webp',dist))).size>800);
    }
    takes.push({id,person,mood,title,kind,text:marca(text),url:rec.url,duration:rec.duration});
  }
  assert.equal(takes.length,release.availableWholeDialogues);
  const target=new URL('red/reparto.js',dist);
  const body=['// Generado por tools/red/voces.mjs. Una toma íntegra por intervención.',
    'export const CAST='+JSON.stringify(characters)+';',
    'export const VOICES=[',takes.map(q=>'  '+JSON.stringify(q)).join(',\n'),'];',''].join('\n');
  if(write)await writeFile(target,body);
  else assert.equal(await readFile(target,'utf8'),body);
  return {count:takes.length,actors:characters.length,duration:takes.reduce((n,a)=>n+a.duration,0)};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(await roster({write:!process.argv.includes('--check')}));
