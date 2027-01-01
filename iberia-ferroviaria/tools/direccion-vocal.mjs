// La validación de la toma original sigue siendo obligatoria. Las ediciones
// incluyen su SHA de origen para que sea imposible cambiar de intérprete por error.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function direction(root,output,catalogue,dialogues,assets,originals){
  const folder='assets/entonacion/',manifest=folder+'manifest.json';
  if(!fs.existsSync(path.join(root,manifest)))return x=>x;
  const byId=new Map(catalogue.rows.map(r=>[r.id,r]));
  const before=new Map([...assets,...originals].map(a=>[a.url,a.sha256]));
  const mapping=new Map();
  catalogue.originalAudio={...catalogue.audio};
  function include(url,kind,fields={}){
    const from=path.join(root,url),to=path.join(output,url),bytes=fs.readFileSync(from);
    if(from!==to){fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,bytes)}
    const item={url,bytes:bytes.length,sha256:hash(bytes),kind,...fields};
    assets.push(item);
    return item;
  }
  const {takes}=JSON.parse(fs.readFileSync(path.join(root,manifest)));
  include(manifest,'voice-direction');
  assert.equal(takes.length,byId.size);
  assert.equal(new Set(takes.map(r=>r.id)).size,takes.length);
  for(const q of takes){
    const r=byId.get(q.id),prev=catalogue.audio[q.id];
    assert.equal(r?.person,q.person);
    assert.equal(before.get(prev),q.source,'source '+q.id);
    assert.match(q.file,/^[\w-]+-[\da-f]{12}\.mp3$/);
    assert.equal(q.file,q.id+'-'+q.sha256.slice(0,12)+'.mp3');
    assert.ok(q.duration>0&&q.phrasings.length);
    const url=folder+q.file;
    const item=include(url,'voice-edit',{id:q.id,person:q.person,source:q.source,duration:q.duration});
    assert.equal(item.sha256,q.sha256);
    if(q.cues){
      assert.equal(q.cues.length,q.phrasings.length);
      for(const [i,pair] of q.cues.entries()){
        assert.equal(pair.length,2);
        for(const [j,t] of pair.entries())assert.ok(Number.isInteger(t)&&t>=0&&(!i||t>q.cues[i-1][j]));
        assert.ok(pair[1]<q.duration*100);
      }
      r.cues=q.cues;
    }
    Object.assign(r,{duration:q.duration,sha256:q.sha256});
    catalogue.audio[q.id]=url;
    if(dialogues[q.id])dialogues[q.id]={url};
    mapping.set(prev,url);
  }
  catalogue.label+=' · Dirección vocal';
  return script=>script.replace(/assets\/(?:narracion|rescate-voces|voces)\/[\w-]+\.mp3/g,url=>mapping.get(url)||url);
}

// El juego, la sala y los verificadores de reproducción identifican la misma
// toma. Se conserva la fuente íntegra para el selector A/B y las reconstrucciones.
export function publishedTakes(assets){
  const edits=new Map(assets.filter(t=>t.kind==='voice-edit').map(t=>[t.id,t]));
  return take=>{
    const edit=edits.get(take.id);
    if(!edit)return take;
    assert.equal(take.person,edit.person);
    assert.equal(take.sha256,edit.source);
    const {url,bytes,sha256,duration}=take;
    return {...take,url:edit.url,bytes:edit.bytes,sha256:edit.sha256,duration:edit.duration,
      original:{url,bytes,sha256,duration}};
  };
}

// Permite comparar una frase sin duplicar reproductores ni descargar dos
// grabaciones al abrir la sala. El juego permanece en la versión dirigida.
export function compareTake(text,replace){
  let script=replace(text,'player.src=data.audio[id];','clearCue();player.src=takeURL(id);','fuente del reproductor');
  script=replace(script,"$('download').href=data.audio[selected.id]","$('download').href=takeURL(selected.id)",'descarga de la toma');
  script=replace(script,"+selected.id+'.mp3'","+selected.id+(raw.checked?'-origen':'')+'.mp3'",'nombre de la descarga');
  const fragments=fs.readFileSync(new URL('./sala-frases.js',import.meta.url),'utf8');
  script=replace(script,"function select(id){",fragments+'\nfunction select(id,autoplay=true,index=-1){','comparación de la toma');
  script=replace(script,' player.play().catch(error=>{',` preparePhrases(row,index);
 if(!autoplay){status('Pulsa ▶ para escuchar esta toma.');return}
 player.play().catch(error=>{`,'inicio de la escucha');
  return script+'\nreadFragment();\n';
}
