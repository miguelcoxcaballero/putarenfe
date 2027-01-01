// Ejecutar con la publicación servida por HTTP. GAME_URL apunta a la portada.
// Comprueba las tomas completas que llegan al navegador, incluido Rescate.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
const release=JSON.parse(readFileSync(new URL('../../../release.json',import.meta.url)));
const base=new URL(process.env.GAME_URL||'http://127.0.0.1:8271/');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  const page=await browser.newPage();
  await page.goto(new URL('dialogos.html',base).href,{timeout:90000});
  const rows=[...release.recordings,...release.narration.recordings,...release.rescue.recordings];
  assert.equal(new Set(rows.map(t=>t.id)).size,rows.length);
  assert.equal(rows.length,release.editedTakes);
  const proof=await page.evaluate(async rows=>{
    const data=JSON.parse(document.getElementById('dialogue-data').textContent);
    const table=new Map(data.rows.map(row=>[row.id,row]));
    const ctx=new AudioContext(),bad=[];
    let next=0,count=0,duration=0;
    async function audit(){
      while(next<rows.length){
        const take=rows[next++],{id,original}=take;
        try{
          const row=table.get(id);
          if(!row?.available||row.person!==take.person||row.sha256!==take.sha256||
            row.duration!==take.duration||data.audio[id]!==take.url||data.originalAudio[id]!==original.url||
            original.url===take.url)throw Error('Discrepancia entre la sala y el manifiesto');
          const r=await fetch(take.url,{signal:AbortSignal.timeout(60000)});
          if(!r.ok)throw Error('HTTP '+r.status);
          const bytes=await r.arrayBuffer();
          const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
          if(bytes.byteLength!==take.bytes||Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==take.sha256)
            throw Error('Toma distinta de la publicada');
          const audio=await ctx.decodeAudioData(bytes);
          if(Math.abs(audio.duration-take.duration)>.17)throw Error('Duración incorrecta');
          const pcm=audio.getChannelData(0);
          let power=0;
          for(let i=0;i<pcm.length;i+=12)power+=pcm[i]**2;
          if(!Number.isFinite(power)||power/Math.ceil(pcm.length/12)<1e-8)throw Error('PCM inválido o sin señal');
          duration+=audio.duration;count++;
        }catch(e){bad.push([id,e.message])}
      }
    }
    try{await Promise.all(Array.from({length:4},audit))}
    finally{await ctx.close()}
    return {bad,count,listed:table.size,duration:Math.round(duration)};
  },rows);
  assert.deepEqual(proof.bad,[]);
  assert.equal(proof.count,rows.length);
  assert.equal(proof.listed,proof.count);
  console.log(`${proof.count} tomas · ${new Set(rows.map(t=>t.person)).size} voces · ${proof.duration} s decodificados`);
}finally{await browser.close()}
