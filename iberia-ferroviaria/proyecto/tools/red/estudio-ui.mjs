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
  const overlay=async(id,count)=>{
    await page.locator('[data-track=overlay]').selectOption(id);
    assert.equal(await page.locator('[data-track=overlay]').inputValue(),id);
    assert.equal(await page.locator('.ev-diff').count(),count===2?1:0);
    if(local)await page.waitForFunction(n=>window.iberia.focus?.paths?.length===n,count);
  };
  try{
    await page.goto(url);
    await click('scenarios');await click('scenario','free');await click('launch');
    if(local){
      await page.waitForFunction(()=>window.iberia?.ready);
      await page.evaluate(()=>window.iberia.updatePreference('online',false));
    }
    await click('build');await click('example-work','mad,vll');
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
    await overlay('single',1);
    await overlay('time',2);
    for(const [index,other] of [[0,'time'],[1,'balanced'],[0,'time']]){
      const chosen=page.locator('.alt-choice[aria-pressed=true]');
      if(String(index)!==await chosen.getAttribute('data-id'))await click('alt',String(index));
      assert.equal(await chosen.getAttribute('data-id'),String(index));
      const view=await page.evaluate(()=>({
        ref:document.querySelector('[data-track=overlay]').value,
        paths:window.iberia?.focus?.paths.map(t=>[t.id,t.main,!!t.reference]),
        diff:document.querySelector('.ev-diff')?.innerText,width:document.body.scrollWidth
      }));
      assert.equal(view.ref,other);
      if(local)assert.deepEqual(view.paths,[[0,!index,!!index],[1,!!index,!index]]);
      assert.match(view.diff,/Inversión/);assert.doesNotMatch(view.diff,/NaN|undefined/);
      assert.ok(view.width<=width);
      assert.ok((await page.locator('[data-track=overlay]').boundingBox()).height<=48);
      assert.deepEqual(await snapshot(),start);
    }
    await overlay('all',4);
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
