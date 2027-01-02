// Desde proyecto: node tools/red/taller-ui.mjs. Usa la versión local del
// juego. MUESTRA=s103 limita el recorrido a un par ya renderizado en edición.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {MODELS,STOCK} from '../../dist/red/material.js';
const url=process.env.GAME_URL||'http://127.0.0.1:8271/proyecto/dist/red/';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))throw Error('Esta prueba requiere el inspector de desarrollo local');
const out=process.env.PRUEBAS,sample=process.env.MUESTRA;
if(out)await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-rasterization',
    '--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors=[];
async function run(mobile){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:800};
  const page=await browser.newPage({viewport,hasTouch:mobile});
  page.setDefaultTimeout(135000);
  const mark=async name=>{
    if(out)await page.screenshot({path:`${out}/taller-${mobile?'movil':'pc'}-${name}.jpg`,quality:94});
  };
  page.on('pageerror',e=>errors.push(String(e.stack||e)));
  const click=(key,id)=>page.locator(`[data-do="${key}"]${id?'[data-id="'+id+'"]':''}`).filter({visible:true}).first().click();
  const select=page.locator('select[data-compare]');
  // Las fotos son de 3:2 y llenan su hueco. En el anuncio abierto va a sangre y en vertical a propósito.
  const aspect=async (selector,menor=1)=>{
    const loc=page.locator(selector).filter({visible:true}).first();
    await loc.waitFor();
    const {width:w,height:h}=await loc.boundingBox();
    assert.ok(w>0&&w/h>menor&&w/h<2.25,selector+' recorta el encuadre del catálogo '+w+'×'+h);
  };
  const check=async model=>{
    await page.waitForFunction(id=>document.querySelector('[data-gallery][aria-busy=false]')?.dataset.train===id,model.id);
    const images=await page.locator('.gallery .catalogue img').evaluateAll(async pics=>{
      await Promise.all(pics.map(p=>p.decode()));
      return pics.map(p=>[new URL(p.currentSrc).pathname.split('/fototeca/')[1],p.naturalWidth,p.naturalHeight]);
    });
    const path='train-photos/'+model.photo+'.webp';
    assert.deepEqual(images,[[path,1536,1024],['2027/'+path,1536,1024]],model.id);
    assert.equal(await page.locator('.gallery .catalogue').evaluate(n=>/NaN|undefined|Infinity/.test(n.textContent)),false);
    assert.equal(await page.locator('.gallery .modal-body').evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
  };
  // Tener instalada la ruta antes de que el menú precargue el módulo.
  let resume;
  const block=new Promise(resolve=>{resume=resolve});
  await page.route('**/dist/estaciones/index.js',async route=>{
    await block;await route.continue().catch(()=>{});
  });
  try{
    await page.goto(url);
    await page.waitForFunction(()=>window.iberia?.pref);
    await page.evaluate(()=>Object.assign(iberia.pref,{sound:false,online:false,graphics:'flat'}));
    await click('scenarios');await click('scenario','free');await click('launch');
    await page.waitForFunction(()=>window.iberia.ready);
    await page.evaluate(()=>{iberia.closePage();iberia.setSpeed(0);iberia.pref.graphics='webgl'});
    await click('fleet');
    const cards=await page.locator('.em-via[data-do=model] .em-perfil').evaluateAll(async pics=>{
      await Promise.all(pics.map(img=>img.decode()));
      return pics.map(img=>[img.closest('[data-do=model]').dataset.id,new URL(img.currentSrc).pathname,img.naturalWidth,img.naturalHeight]);
    });
    assert.equal(await page.locator('#sheet .panel-body').evaluate(n=>n.scrollHeight>n.clientHeight+1),false);
    assert.ok(cards.length>0);
    for(const [id,path,w,h] of cards){
      if(sample&&id!==sample)continue;
      assert.match(path,new RegExp('/media/coches/'+id+'(?:-2027)?\\.webp$'),id);
      assert.ok(h===140&&w>440&&w<=1400,id+' '+w);
    }
    await mark('parque');
    await click('compare-fleet');
    await select.waitFor();
    assert.equal(await select.locator('option').count(),MODELS.length);
    const chosen=sample||'etr1000';
    for(const m of sample?[STOCK[sample]]:MODELS){
      await select.selectOption(m.id);
      await check(m);
    }
    await select.selectOption(chosen);await check(STOCK[chosen]);await mark('par');
    await click('plate-mode',chosen+'|slide');
    const range=page.locator('input[data-curtain]');
    await range.waitFor();await page.locator('.plate-lens img').evaluateAll(pics=>Promise.all(pics.map(p=>p.decode())));
    const cut=()=>range.evaluate(n=>n.parentElement.style.getPropertyValue('--cut'));
    const rect=await range.boundingBox();
    assert.ok(rect.width>260&&rect.height>155);
    await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);await page.mouse.down();
    await page.mouse.move(rect.x+rect.width*.74,rect.y+rect.height*.5,{steps:5});
    assert(parseInt(await cut())>=70,'No sigue al ratón mientras se arrastra');
    await page.mouse.up();
    await range.focus();await page.keyboard.press('End');assert.equal(await cut(),'100%');
    await page.keyboard.press('Home');assert.equal(await cut(),'0%');
    await range.evaluate(el=>{el.value='51';el.dispatchEvent(new Event('input',{bubbles:true}))});
    assert.equal(await cut(),'51%');await mark('cambio');
    await page.getByRole('button',{name:'Modelo siguiente'}).click();
    await page.waitForSelector('[data-gallery][aria-busy=false]');
    assert.notEqual(await select.inputValue(),chosen);
    assert.equal(await cut(),'51%');
    await page.getByRole('button',{name:'Modelo anterior'}).click();
    await page.waitForSelector('[data-gallery][aria-busy=false]');
    assert.equal(await select.inputValue(),chosen);
    assert.equal(await cut(),'51%');
    await range.evaluate(el=>{el.value='67';el.dispatchEvent(new Event('input',{bubbles:true}))});
    assert.equal(await cut(),'67%');
    // Retener el módulo comprueba que atrás funciona desde el primer instante.
    await click('era-train',chosen+'|2027-01-01');
    await page.waitForSelector('.train-plate img');
    await page.locator('.train-plate img').evaluate(img=>img.decode());
    assert.match(await page.locator('.train-plate img').getAttribute('src'),/\/2027\/train-photos\//);
    await mark('vista');
    if(mobile)await click('leave-plate');else await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!iberia.viewer&&!document.querySelector('.train-plate,.visitor'));
    resume();
    assert.equal(await page.evaluate(()=>iberia.atlas.hidden),false);
    await range.waitFor();
    assert.equal(await select.inputValue(),chosen);
    assert.equal(await cut(),'67%');
    await page.keyboard.press('Escape');
    await select.waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>iberia.root.inert),false);
    await page.evaluate(()=>{iberia.closePage()});
    await click('fleet');await click('model','s103');
    await aspect('.em-foto');
    await page.locator('.em-foto img').evaluate(img=>img.decode());
    await mark('ficha');
    await click('compare-fleet');
    assert.equal(await select.inputValue(),'s103');
    await page.keyboard.press('Escape');
    await select.waitFor({state:'detached'});
    await page.evaluate(()=>{iberia.closePage()});
    await click('fleet');await click('trenespop');
    await aspect('.tp-photo');
    await mark('venta');
    await page.locator('.tp-open').filter({visible:true}).first().click();
    await aspect('.tp-big',.8);
    await mark('oferta');
    console.log(mobile?'móvil':'ordenador',sample?'un par':MODELS.length+' pares','y regreso correctos');
  }catch(e){await mark('error');console.error(errors.slice(0,3));throw e}
  finally{resume();await page.close()}
}
try{
  if(process.env.SOLO!=='movil')await run(false);
  if(process.env.SOLO!=='pc')await run(true);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
