// Usa las mismas tomas completas y los mismos identificadores del auditorio.
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=new URL('../../../',import.meta.url);
const dist=new URL('proyecto/dist/',root);
// El auditorio conserva el guion original. En la partida la marca se escribe siempre «ten fe».
const marca=t=>t.replace(/(^|[.!?]\s+)Tenfe\b/g,'$1Ten fe').replace(/\bTenfe\b/g,'ten fe')
  .replace('Benito Balasto, Adif:', 'Benito Balasto, de Admin:');
const read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
export async function roster({verify=true,write=true,edition}={}){
  const [dialogues,release]=await Promise.all([read('web-source/dialogue-catalogue.json'),edition||read('release.json')]);
  const {rows,characters}=dialogues;
  const recordings=new Map(release.recordings.map(q=>[q.id,q]));
  const edited=new Map((release.assets||[]).filter(q=>q.kind==='voice-edit').map(q=>[q.id,q]));
  const keys=new Set();
  const takes=[];
  for(const entry of rows){
    const {id,person,mood,title,kind,text}=entry;
    assert.ok(!keys.has(id),'Diálogo duplicado '+id);keys.add(id);
    const playing=recordings.get(id);
    if(!playing)continue;
    const rec=playing.original?{...playing,...playing.original}:playing;
    assert.equal(rec.person,person);
    if(entry.sha256)assert.equal(rec.sha256,entry.sha256);
    if(verify){
      const raw=await readFile(new URL(rec.url,root));
      assert.equal(createHash('sha256').update(raw).digest('hex'),rec.sha256);
      assert.ok(rec.duration>0);
      assert.ok((await stat(new URL('fototeca/portraits/'+person+'/'+mood+'.webp',dist))).size>800);
    }
    const edit=edited.get(id);
    if(edit){
      assert.equal(edit.source,rec.sha256);assert.equal(edit.person,person);
      if(verify)assert.equal(createHash('sha256').update(await readFile(new URL(edit.url,root))).digest('hex'),edit.sha256);
    }
    const audio=edit||rec;
    if(playing.original){
      assert.ok(edit,'edición ausente '+id);
      for(const field of ['sha256','url','bytes','duration'])assert.equal(playing[field],edit[field],id+' '+field);
    }
    takes.push({id,person,mood,title,kind,text:marca(text),url:audio.url,duration:audio.duration});
  }
  assert.equal(takes.length,release.availableWholeDialogues);
  const target=new URL('red/reparto.js',dist);
  const body=['// Generado por tools/red/voces.mjs. Una toma íntegra por intervención.',
    'export const CAST='+JSON.stringify(characters)+';',
    'export const VOICES=[',takes.map(q=>'  '+JSON.stringify(q)).join(',\n'),'];',''].join('\n');
  if(write)await writeFile(target,body);
  else assert.equal(await readFile(target,'utf8'),body);
  // Los módulos de la edición local se cargan desde proyecto/dist. Deja
  // intactos los catálogos de la producción original y del paquete sin red.
  if(edited.size){
    const files=[...edited.values()].map(q=>[q.id,q.url,q.duration]);
    assert.equal(new Set(files.map(q=>q[0])).size,545);
    const boot=new URL('ediciones.js',dist);
    const local=`// Generado por tools/red/voces.mjs para la edición modular.
import {DIALOGUES} from './assets/voice-dialogues.js';
import {NARRATION_VOICES} from './assets/narration-voices.js';
import {RESCUE_VOICES} from './assets/rescate-voices.js';
const files=${JSON.stringify(files)};
for(const [id,file,duration] of files){
  const rescue=id.startsWith('rescate-'), key=rescue?id.slice(8):id;
  const store=rescue?RESCUE_VOICES:NARRATION_VOICES[id]?NARRATION_VOICES:DIALOGUES;
  store[key]={...store[key],url:new URL('../../'+file,import.meta.url).href,duration};
}
`;
    if(write)await writeFile(boot,local);
    else assert.equal(await readFile(boot,'utf8'),local);
  }
  return {count:takes.length,actors:characters.length,duration:takes.reduce((n,a)=>n+a.duration,0)};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(await roster({write:!process.argv.includes('--check')}));
