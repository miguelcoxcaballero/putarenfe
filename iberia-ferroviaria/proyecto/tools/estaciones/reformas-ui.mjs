// Con el juego servido por HTTP. El visor usa el mismo plano y el mismo
// almacenamiento que la visita independiente. No necesita aceleración 3D.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=new URL(process.env.GAME_URL||'http://127.0.0.1:8271/');
const host=new URL('proyecto/dist/estaciones/reforma-prueba.html',base);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  for(const width of [390,1300]){
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(host.href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><main style="position:fixed;inset:0"></main>'}));
    await page.goto(host.href);
    const open=async()=>{
      await page.evaluate(async()=>{
        window.visit?.dispose();
        const {openStation}=await import('./index.js');
        window.visit=await openStation(document.querySelector('main'),{station:'71801',minute:811,date:'2027-01-15',engine:'canvas2d',focus:'plan',quality:'low',textures:false,animate:false});
        await visit.ready;
      });
      await page.locator('#build-editor').tap();
      await page.locator('.refit select').selectOption('P0');
    };
    const item=k=>page.locator('.refit [data-ed="'+k+'"]');
    const use=k=>item(k).tap();
    const scale=()=>page.locator('.refit .rw-info b').textContent();
    const stored=()=>page.evaluate(()=>JSON.parse(localStorage['tenfe.reformas.1.71801']).items);
    const client=await page.context().newCDPSession(page);
    const pinch=async(x,y)=>{
      const move=(type,d)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:x-d,y,id:1},{x:x+d,y,id:2}]:[]});
      await move('touchStart',12);
      await move('touchMove',35);
      await move('touchMove',60);
      await move('touchEnd',0);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    };
    await open();
    const b=await page.locator('.refit canvas').boundingBox();
    const x=Math.round(b.x+b.width*.5),y=Math.round(b.y+b.height*.52);
    await use('seat');
    const scaleBefore=await scale();
    await pinch(x,y);
    assert.notEqual(await scale(),scaleBefore,'El gesto no cambió la escala');
    assert.ok(await item('apply').isDisabled(),'Se añadió algo al ampliar');
    await page.touchscreen.tap(x,y);
    assert.ok(await item('apply').isEnabled(),'Pulsación tras el gesto');
    await use('undo');
    assert.ok(await item('apply').isDisabled());
    await use('redo');
    await use('apply');
    assert.deepEqual((await stored()).map(r=>r.kind),['seat']);
    await open();
    await use('erase');
    const scale2=await scale();
    await pinch(x,y);
    assert.notEqual(await scale(),scale2);
    assert.ok(await item('apply').isDisabled(),'Se borró un objeto al ampliar');
    await page.touchscreen.tap(x,y);
    assert.ok(await item('apply').isEnabled(),'Borrado tras el gesto');
    await use('apply');
    assert.deepEqual(await stored(),[]);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width,'px · gesto, colocación, deshacer, guardado, restauración y borrado correctos');
  }
}finally{await browser.close()}
