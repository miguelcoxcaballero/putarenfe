// Regresión de la primera pulsación en un visor 3D con los modelos reales.
// La cámara y el reparto por distancia funcionan sin que Playwright necesite GPU.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=new URL(process.env.GAME_URL||'http://127.0.0.1:8271/');
const host=new URL('proyecto/dist/estaciones/piezas-prueba.html',base);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(host.href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">'}));
  await page.goto(host.href);
  const states=await page.evaluate(async()=>{
    const [{fittingsLayer},{Look},obj,T]=await Promise.all([
      import('./reforma3d.js'),import('./materials.js'),import('../complementos/objetos/index.js'),import('./vendor/three.js')
    ]);
    const look=new Look({software:true,detailed:false});
    const container=new T.Group(),level={id:'P0',name:'Vestíbulo',y:0,halls:[]};
    const layout={levels:[level],platforms:[],gates:[],features:[],plan:{id:'60000'}};
    const date='2026-03-16',minute=512;
    const objects=obj.crearObjetos({look,layout,date,minute,taller:obj.crearPaleta(look)});
    objects.layout=null;
    objects.actualizar({date,minute,rows:[]});
    const pending=[],place=objects.colocar.bind(objects);
    objects.colocar=(p,a)=>{const job=place(p,a);pending.push(job);return job};
    const view=fittingsLayer(layout,[{container,level}],look,{minute,date},[],{reforma:objects});
    const camera=new T.PerspectiveCamera(42,1.77,.1,1000);
    camera.position.set(-2,14,-159);camera.lookAt(3.5,0,-171.75);camera.updateMatrixWorld(true);
    const states={};
    async function check(name){
      await Promise.all(pending.splice(0));
      container.updateMatrixWorld(true);
      objects.tick(.1,{camera,minute});
      const positions=[];
      container.traverse(o=>{
        if(!o.isInstancedMesh||!o.visible||!o.count||!o.name.startsWith('banco-vestibulo'))return;
        const m=new T.Matrix4();o.getMatrixAt(0,m);
        positions.push([...m.elements.slice(12,15),Math.round(m.elements[8])]);
      });
      states[name]={models:objects.tipos.size,positions};
    }
    const seat={id:'asiento',kind:'seat',level:'P0',w:2.2,d:.72,x:3.5,z:-171.75,angle:0};
    view.phantom(seat);await check('primera');
    view.phantom({...seat,x:3.75,angle:90});await check('giro');
    view.phantom(null);
    view.show({items:[seat]});await check('puesto');
    view.show({items:[]});await check('borrado');
    view.show({items:[seat]});view.show({items:[]});await check('deshacer');
    view.phantom(seat);view.phantom({...seat,x:3.75,angle:90});await check('arrastre');
    view.phantom(null);view.phantom(seat);view.dispose();await check('cerrar');
    objects.dispose();
    return states;
  });
  assert.deepEqual(errors,[]);
  for(const [name,{models,positions}] of Object.entries(states)){
    const removed=['deshacer','borrado','cerrar'].includes(name);
    const rotated=['giro','arrastre'].includes(name);
    assert.equal(models,removed?0:1,name);
    assert.equal(positions.length>0,!removed,name);
    for(const position of positions)assert.deepEqual(position,[rotated?3.75:3.5,0,-171.75,rotated?1:0],name);
  }
  console.log('Correcto el banco en el primer gesto, el giro, el arrastre, la compra y la retirada durante la carga.');
}finally{await browser.close()}
