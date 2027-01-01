// Escucha directa y comparación entre las dos locuciones de una misma frase.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';

const base=new URL(process.env.GAME_URL||'http://127.0.0.1:8271/');
const file=new URL('../../../assets/entonacion/manifest.json',import.meta.url);
const {takes}=JSON.parse(await fs.readFile(file,'utf8'));
// El original con la mayor espera inicial es especialmente sensible a que
// una comparación intente copiar el tiempo sin realinear la frase.
const take=takes.filter(t=>t.cues.length>=3).sort((a,b)=>b.cues[0][0]-a.cues[0][0])[0];
assert.ok(take.cues[0][0]-take.cues[0][1]>100);
const url=new URL('dialogos.html',base);
url.hash='toma='+encodeURIComponent(take.id)+'&frase=3';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  for(const width of [390,1300]){
    const page=await browser.newPage({viewport:{width,height:844}});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    const player=page.locator('#player'),raw=page.locator('#raw-take');
    const picker=page.locator('#phrase'),play=page.locator('#from-phrase');
    assert.equal(await picker.inputValue(),'2');
    assert.equal(await player.evaluate(p=>p.paused),true);
    assert.ok((await player.getAttribute('src')).endsWith(take.file));
    const total=await page.evaluate(()=>{
      const data=JSON.parse(document.querySelector('#dialogue-data').textContent);
      if(document.documentElement.scrollWidth>innerWidth+1)throw Error('Desborde de la sala');
      return data.rows.reduce((s,r)=>s+r.cues.length,0);
    });
    assert.equal(total,takes.reduce((s,t)=>s+t.cues.length,0));
    // Capturar el primer instante de audio tras el cambio. El reloj puede
    // continuar avanzando aunque el ordenador esté ocupado renderizando.
    const arm=()=>player.evaluate(p=>{
      window.lastStart=null;
      p.addEventListener('playing',()=>window.lastStart=p.currentTime,{once:true});
    });
    const check=async(i,col)=>{
      await page.waitForFunction(()=>window.lastStart!==null);
      const start=await page.evaluate(()=>window.lastStart);
      assert.ok(Math.abs(start-take.cues[i][col]/100)<.45,[width,i,col,start]);
    };
    await arm();await play.click();await check(2,1);
    await player.evaluate(p=>p.pause());
    await raw.check();
    assert.equal(await player.evaluate(p=>p.paused),true);
    assert.ok(!(await player.getAttribute('src')).includes('entonacion/'));
    await arm();await play.click();await check(2,0);
    await player.evaluate(p=>p.pause());
    await picker.selectOption('1');
    await arm();await play.click();await check(1,0);
    await arm();await raw.uncheck();await check(1,1);
    await page.locator('#stop').click();
    assert.equal(await player.evaluate(p=>p.paused),true);
    assert.deepEqual(errors,[]);
    console.log(width,'px ·',total,'frases · enlace directo, reproducción, pausa y cambio de toma');
    await page.close();
  }
}finally{await browser.close()}
