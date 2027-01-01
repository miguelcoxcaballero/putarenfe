// Cada tren que llega puede reutilizar la misma lámina. La GPU ya ha
// recibido la imagen cuando se pide el segundo material de la misma serie.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=new URL(process.env.GAME_URL||'http://127.0.0.1:8271/');
const host=new URL('proyecto/dist/estaciones/prueba-lamina.html',base);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  const page=await browser.newPage();
  const issues=[];
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',e=>{if(/Tren 3D no disponible/.test(e.text()))issues.push(e.text())});
  await page.route(host.href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
  await page.goto(host.href);
  const versions=await page.evaluate(async()=>{
    const {cargarTren}=await import('../complementos/trenes/index.js');
    const titles=[];
    for(const fecha of ['2026-12-31','2027-01-01']){
      const args={modelo:'s103',producto:'AVE',coches:8,calidad:1,fecha};
      const first=await cargarTren(args);
      if(!first)throw Error('No llegó el primer tren');
      let sheet;
      first.traverse(child=>{
        for(const m of [child.material].flat())if(m?.map?.image instanceof ImageBitmap)sheet=m.map;
      });
      if(!sheet?.onUpdate)throw Error('No se encontró la lámina compartida');
      sheet.onUpdate();
      if(sheet.image.width)throw Error('Sigue en memoria la copia para la CPU');
      const second=await cargarTren(args);
      if(!second||second.userData.livery!==first.userData.livery)throw Error('No se pudo repetir el tren');
      titles.push(second.userData.livery);
      second.userData.dispose();first.userData.dispose();
    }
    return titles;
  });
  assert.deepEqual(issues,[]);
  assert.notEqual(versions[0],versions[1]);
  console.log(versions.join(' → '),'· dos trenes por librea tras liberar su mapa de bits');
}finally{await browser.close()}
