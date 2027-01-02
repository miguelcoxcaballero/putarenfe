// Desde proyecto, sirve ../ por HTTP. Por ejemplo, python3 -m http.server 8271 --directory ..
// GAME_URL también puede apuntar a la portada ya publicada. La prueba usa una partida local nueva.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--disable-gpu','--disable-webgl','--disable-dev-shm-usage']
});
const url=process.env.GAME_URL||'http://127.0.0.1:8271/proyecto/dist/red/';
// En producción no hay una instancia global del juego. En ambas pruebas
// recorremos el flujo visible. En desarrollo comprobamos también el estado.
const local=['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname);
async function study(width){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:width<600});
  const errors=[];
  // Los titulares de prensa tapan la pantalla. Se silencian al salir el primero.
  await page.addLocatorHandler(page.locator('.titular-calla'),b=>b.click());
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(180000);
  const click=(key,id)=>page.locator(`[data-do="${key}"]${id?`[data-id="${id}"]`:''}`).filter({visible:true}).first().click();
  // El botón del ojo deja en el mapa los cuatro trazados o solo el elegido.
  const enMapa=async(solo,count)=>{
    const b=page.locator('[data-do=route-solo]').filter({visible:true}).first();
    if(/los cuatro/i.test(await b.getAttribute('aria-label')||await b.getAttribute('title')||'')!==solo)await b.click();
    if(local)await page.waitForFunction(n=>window.iberia.focus?.paths?.length===n,count);
  };
  try{
    await page.goto(url);
    await click('scenarios');await click('scenario','free');await click('launch');
    if(local){
      await page.waitForFunction(()=>window.iberia?.ready);
      await page.evaluate(()=>window.iberia.updatePreference('online',false));
    }
    await click('build');await page.locator('[data-do=example-work]').first().click();
    if(width>600){
      await page.locator('.ob-camino [data-do=work-point]').first().click();
      await click('axis-open');await click('axis-offset','5');await click('axis-confirm');
    }
    await click('order-study');await click('confirm');await click('skip');
    await page.locator('.alt-choice').nth(3).waitFor();
    if(local)await page.waitForFunction(()=>window.iberia.work.routes.length===4&&window.iberia.work.stage==='done');
    assert.equal(await page.locator('.alt-choice').count(),4);
    await click('alt','0');
    const snapshot=()=>local?page.evaluate(()=>[window.iberia.work.order,window.iberia.s.cash]):
      page.locator('.alt-choice').allTextContents();
    const start=await snapshot();
    await enMapa(true,1);
    for(const index of [1,0]){
      await click('alt',String(index));
      const chosen=page.locator('.alt-choice[aria-pressed=true]');
      assert.equal(await chosen.getAttribute('data-id'),String(index));
      if(local)assert.deepEqual(await page.evaluate(()=>window.iberia.focus.paths.map(t=>[t.id,t.main])),[[index,true]]);
    }
    await enMapa(false,4);
    for(const index of [1,0]){
      await click('alt',String(index));
      if(local)assert.deepEqual(await page.evaluate(()=>window.iberia.focus.paths.map(t=>t.main)),[0,1,2,3].map(i=>i===index));
      const tabla=await page.locator('.alt-list').innerText();
      assert.match(tabla,/Tu parte/);assert.doesNotMatch(tabla,/NaN|undefined/);
      assert.ok(await page.evaluate(()=>document.body.scrollWidth)<=width);
      assert.deepEqual(await snapshot(),start);
    }
    await click('work-tab','cost');await click('contract-track');await click('confirm');
    await click('finish-work');
    await page.getByText('inauguración',{exact:true}).first().waitFor();
    assert.equal(await page.locator('[data-do=finish-work]').count(),0);
    if(local){
      const job=await page.evaluate(()=>window.iberia.s.jobs.at(-1));
      assert.ok(job.done);assert.equal(job.stops.length,width>600?3:2);
    }
    assert.deepEqual(errors,[]);
    console.log(`${width} px · estudio, cuatro alternativas, comparación y obra con ${width>600?3:2} estaciones`);
  }finally{await page.close()}
}
try{for(const width of [1366,390])await study(width)}finally{await browser.close()}
