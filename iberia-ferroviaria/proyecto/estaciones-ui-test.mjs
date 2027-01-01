// node estaciones-ui-test.mjs [--webgpu] [--high] [--data-only | --packs [04040 71801] | --portable | --adapter | --journey | --axis]
// QA local y reproducible sin servidor previo. UI_TEST_OUT=/ruta guarda capturas.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname,join,resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import sharp from 'sharp';
import {clock,normalise,servesPassengers,simulateTraffic,railOffsets,canStand,upcoming,upcomingArrivals} from './dist/estaciones/layout.js';
import {insideRoom} from './dist/estaciones/rooms.js';
import {displayedProduct,vehicleFor} from './dist/estaciones/liveries.js';
import {stageTrains} from './dist/estaciones/fleet.js';
import {stockFor} from './dist/estaciones/train.js';
import {lineProfile} from './dist/estaciones/travel.js';
import {routeAxis,TravelClock} from './dist/estaciones/alignment.js';
import {trainViews,interiorAt} from './dist/estaciones/carriage.js';
import {liftTrip,liftPlacement} from './dist/estaciones/lift.js';
import {stopPosition} from './dist/estaciones/line-station.js';
import {gardenPath} from './dist/estaciones/garden.js';
import {Paths} from './dist/estaciones/paths.js';
import {terminalHead} from './dist/estaciones/infrastructure.js';
import {approach,dwellTime,Replay,VisitClock} from './dist/estaciones/replay.js';
import {Pantallas} from './dist/complementos/objetos/pantallas.js';
import {boardContent} from './dist/estaciones/materials.js';

const root=fileURLToPath(new URL('./dist/',import.meta.url));
const plans=join(root,'estaciones','planos');
const json=async file=>JSON.parse(await readFile(join(plans,file),'utf8'));
const index=await json('index.json');
const current='2026-12-31',renewed='2027-01-01';
const departures=[
  {id:'A',number:'03063',product:'AVE',destination:'Barcelona Sants',dep:598,arrival:791,platform:'3',delay:0,model:'s103'},
  {id:'B',number:'03870',product:'AVE',destination:'Sevilla Santa Justa',dep:604,arrival:770,platform:'7',delay:0,model:'s112'},
  {id:'C',number:'26174',product:'Avlo',destination:'València Joaquín Sorolla',dep:610,arrival:742,platform:'13',delay:0,model:'s106avlo'},
  {id:'D',number:'43172',product:'Avant',destination:'Toledo',dep:614,arrival:644,platform:'2',delay:0,model:'s104'}
];
const webgpu=process.argv.includes('--webgpu');
const quality=process.argv.includes('--high')?'high':'auto';
const output=process.env.UI_TEST_OUT;
if(output)await mkdir(output,{recursive:true});

function sampleRoute(){
  const paradas=[
    {pk:0,id:'60000',nombre:'Madrid Puerta de Atocha',dep:1438,arrival:1438,visitable:true},
    {pk:1.75,id:'04040',nombre:'Zaragoza-Delicias',dep:1445,arrival:1444,visitable:true},
    {pk:4,id:'71801',nombre:'Barcelona Sants',dep:1452,arrival:1452,visitable:true}];
  const puntos=[];
  let x=0,y=0;
  for(let i=0;i<=400;i++){
    const s=i*10,b=.72*Math.sin((s-650)/590);
    const type=s>=835&&s<=1235?1:s>=442&&s<=783?2:0;
    puntos.push([-3.52+x/84412,40.12+y/111050,641+Math.sin(s/657)*14,s*.001,type]);
    x+=Math.sin(b)*10;y+=Math.cos(b)*10;
  }
  return {puntos,paradas,tramos:[{desde:0,hasta:2.2,vias:2,ancho:1435,tension:25000,velocidad:221},
    {desde:2.2,hasta:4,vias:1,ancho:1668,tension:3000,velocidad:101}],km:4,pk:0,vias:2,ancho:1435,tension:25000};
}

function checkAlignment(){
  const recorrido=sampleRoute(),options={recorrido,date:current,minute:1438};
  const profile={top:250,speed:178,gauge:1435,freight:false};
  assert.equal(routeAxis({km:10,puntos:[]}),null);
  const axis=routeAxis(recorrido,profile);
  assert.equal(axis.km,4);
  assert.equal(axis.works(450)?.type,2);
  assert.equal(axis.works(790)?.type,0);
  assert.equal(axis.works(840)?.type,1);
  assert.equal(axis.works(1240)?.type,0);
  assert.equal(axis.section(2200).ancho,1668);
  assert.equal(axis.section(1400).ancho,1435);
  for(let s=0;s<=4000;s+=137){
    axis.at(s);
    const p=axis.local(0);
    assert(Math.hypot(p.x,p.y,p.z)<1e-8);
    assert(Number.isFinite(axis.geo(s).altitude));
    for(let z=0;z<282;z+=.975){
      const a=axis.local(z),b=axis.local(z+1);
      assert(Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-1)<1e-4);
      assert(Math.abs(b.x-a.x-Math.sin(a.giro)*Math.cos(a.pendiente))<.007);
      assert(Math.abs(b.y-a.y+Math.sin(a.pendiente))<.002);
      assert(Math.abs(a.pendiente)<.041);
    }
  }
  const visit=new TravelClock(axis,options,profile);
  assert.equal(visit.tick(.2),0);
  assert.equal(visit.pk,0);
  visit.play();
  for(let i=0;i<5;i++)visit.faster();
  assert.equal(visit.rate,60);
  let last=0,stopped=false,opened=false;
  for(let i=0;i<170&&!visit.arrived;i++){
    const d=visit.tick(.094);
    assert(d>=0&&visit.s>=last);last=visit.s;
    assert(visit.velocity>=0&&visit.velocity<=178.01);
    if(visit.stop?.id==='04040'){
      assert.equal(visit.velocity,0);assert.equal(visit.pk,1.75);
      stopped=true;opened||=visit.doors;
    }
  }
  assert(visit.arrived&&!visit.playing&&opened&&stopped);
  assert.equal(visit.stop.id,'71801');
  assert.equal(visit.date,renewed);
  visit.jump(false);assert.equal(visit.pk,1.75);
  assert.equal(visit.minute,4);assert.equal(visit.dwell,60);
  visit.seek(.6);assert.equal(visit.terrain,2);
  visit.seek(1);assert.equal(visit.terrain,1);
  visit.seek(3.2);assert.equal(visit.limit,101);
  visit.jump(true);assert(visit.arrived);
  visit.play();assert.equal(visit.pk,0);
  assert.equal(options.minute,1438);assert.equal(options.date,current);
  assert.equal(recorrido.pk,0);
}

async function checkPlatformMatch(){
  const recorrido=sampleRoute(),profile={length:180,top:250,speed:178,gauge:1435,freight:false};
  for(const stop of recorrido.paradas)stop.plan=stop.id;
  const axis=routeAxis(recorrido,profile);
  for(const stop of axis.calls){
    const layout=normalise(await json(stop.id+'.json'));
    const site=stopPosition(layout,stop,axis,profile);
    assert(site,stop.id+' no tiene vía compatible para el viaje');
    assert(site.entry<stop.s-170&&site.exit>stop.s);
    assert.equal(site.track.gauge,stop.id==='71801'?1668:1435);
    assert.equal(site.y,site.track.y-.68);
    assert(layout.platforms.some(p=>p.level===site.level&&p.tracks.includes(String(site.track.n))));
    axis.at(stop.s);
    const q=axis.local(profile.length);
    assert(Math.abs(q.x)<.001&&Math.abs(q.y)<.001,stop.id+' desalineación de estación');
  }
}

async function dataCheck(){
  const cities=new Set(),ids=new Set();
  let floors=0,links=0;
  for(const entry of index){
    const raw=await json(entry.file),layout=normalise({...entry,...raw});
    assert.equal(layout.id,entry.id);
    assert(!ids.has(layout.id),'Ficha duplicada '+layout.id);
    ids.add(layout.id);cities.add(layout.city);
    assert(layout.bounds.w>0 && layout.bounds.d>0 && Number.isFinite(layout.top),layout.name);
    assert(layout.byId.has(layout.main.level),layout.name);
    for(const f of layout.features)if(f.to)assert(layout.byId.has(f.to),layout.name+' '+f.name+' → '+f.to);
    for(const t of layout.tracks)assert(t.z1>t.z0&&Number.isFinite(t.x),layout.name+' vía '+t.n);
    const traffic=simulateTraffic(layout,{minute:590,departures});
    const inactive=(layout.historical||layout.projected)&&!layout.tracks.some(servesPassengers);
    assert.equal(traffic.length,inactive?0:departures.length);
    for(const room of layout.rooms){
      assert(!/\bRenfe\b/.test(room.name),room.name);
      assert(insideRoom(room,room.anchor.x,room.anchor.z),layout.id+' '+room.name);
    }
    const paths=new Paths(layout,{levels:layout.levels.map(level=>{
      terminalHead(null,level);return {level,lighting:{obstacles:[]}};
    })});
    for(const level of layout.levels){
      if(!paths.has(level))continue;
      const start=paths.start(level);floors++;
      assert(start&&paths.surface(level,start.x,start.z),layout.id+' '+level.id);
      for(const link of paths.links(level)){
        if(!paths.approach(link,start))assert.equal(paths.landing(link,start),null);
        const approach=paths.approachPoint(link),target=approach&&paths.landing(link,approach),dest=layout.byId.get(link.dest);links++;
        assert(target&&paths.surface(dest,target.x,target.z),layout.id+' '+level.id+' → '+dest.id);
        assert(paths.links(dest).some(back=>back.feature===link.feature&&back.dest===level.id));
      }
    }
    assert.deepEqual(departures.map(r=>r.platform),['3','7','13','2']);
    assert(traffic.every(row=>!row.track||canStand(row.track,row)),layout.name+' vía excluida');
    const items=stageTrains(layout,traffic,590,current);
    assert.equal(items.length,new Set(items.map(item=>item.track)).size,layout.name+' vía ocupada dos veces');
    for(const item of items){
      assert(servesPassengers(item.track),layout.name+' vía no apta');
      assert(Number.isFinite(item.stock.length)&&Number.isFinite(item.z),layout.name+' tren mal formado');
    }
  }
  assert(ids.has('60000')&&ids.has('71801')&&ids.has('17000'));
  const mock=normalise({tracks:[{n:'0',passenger:false},{n:'1',historical:true},{n:'2',projected:true},{n:'3A'}]});
  assert.equal(simulateTraffic(mock,{departures:[{dep:7,platform:'1'}]})[0].platform,'3A');
  const mixed={gauge:1668,gauges:[1435,1668]};
  assert.equal(railOffsets(mixed).length,3);
  assert(canStand(mixed,{model:'s103'}));assert(!canStand(mixed,{model:'s2700'}));
  assert.equal(clock(1442),'00:02');assert.equal(clock(-1),'23:59');
  const night=simulateTraffic(mock,{minute:1434,departures:[
    {id:1,dep:6,destination:'Mañana'}, {id:2,dep:1437,destination:'Ahora'},
    {id:3,dep:1429,destination:'Anterior'}, {id:4,dep:1431,delay:18,destination:'Demora'}
  ]});
  assert.deepEqual(upcoming(night,1434).map(r=>r.id),[2,1,4]);
  assert(!boardContent(night,1434).includes('Anterior'));
  const local={dep:51,arrival:50,delay:2,track:{through:true},type:'cer'};
  assert.equal(dwellTime(local),1);
  assert(approach(local,51.7)<0);
  assert.equal(approach(local,52.4),0);
  assert(approach(local,53.35)>0);
  assert(approach({...local,track:{through:false}},51.7)>0);
  assert(!vehicleFor(departures[0],current).modern);
  assert(vehicleFor(departures[0],renewed).modern);
  assert.equal(displayedProduct('Alvia',renewed),'Intercity');
  assert.equal(displayedProduct('Euromed',renewed),'AVE Euromed');
  assert.equal(displayedProduct('Regional Exprés',renewed),'Regional');
  checkVisit(mock);
  checkRollingStock(mock);
  console.log(`${ids.size} estaciones de ${cities.size} ciudades. ${floors} plantas accesibles, ${links} conexiones. Planos, vías, trenes y libreas correctos.`);
}
function checkRollingStock(mock){
  for(const [model,length] of [['s253',255.78],['s333',259.21]]){
    const row={model,product:'Mercancías',freight:true,coches:13,dep:7,arrival:6};
    const stock=stockFor(row,renewed,Infinity);
    assert.equal(stock.count,13);
    assert(Math.abs(stock.length-length)<.001,model+' · longitud de la composición');
    const scene=lineProfile({speed:280,lat:40,lon:-3.67,altitude:635,date:renewed},stock,1668);
    assert.equal(scene.speed,120);
    assert.equal(scene.ac,false);
    assert.equal(scene.wireHeight>0,model==='s253');
    assert.equal(simulateTraffic(mock,{arrivals:[row],departures:[row]}).length,0);
    assert.equal(stockFor({...row,coches:2},renewed,Infinity).count,2);
  }
  const cab={id:'cabina',ojo:[1,2,3],mira:[1,2,-3],fov:66,viaje:{ojo:[1,2,2],mira:[1,2,-6],fov:58}};
  const fake={userData:{vistasInteriores:()=>[cab,{ojo:[],mira:null},{...cab,id:'ventanilla'}]}};
  const views=trainViews(fake);
  assert.equal(views.length,2);
  assert.equal(views[0].travel.fov,58);
  assert.deepEqual(views[0].travel.eye,cab.viaje.ojo);
  assert.equal(views[1].id,'ventanilla');
  const path=[{ojo:[0,1.58,2],mira:[0,1.6,6],coche:2},{ojo:[0,1.58,3.8],mira:[0,1.6,7.8],coche:2,piso:'Superior'}];
  const seatViews=trainViews({userData:{vistasInteriores:()=>[
    {...cab,id:'salon',ruta:path},{...cab,id:'ventanilla',asientos:path,indiceAsiento:1}]}});
  const interpolated=interiorAt(seatViews[0],.9).eye;
  assert(Math.hypot(interpolated[0],interpolated[1]-1.58,interpolated[2]-2.9)<1e-10);
  assert.equal(interiorAt(seatViews[1]).value,1);
  assert.equal(interiorAt(seatViews[1]).coach,1);
  assert.equal(interiorAt(seatViews[1]).coaches[1].name,'Coche 2 · Superior');
  assert.equal(interiorAt(seatViews[1],.28).value,0);
  for(const giro of [0,Math.PI,Math.PI*.62]){
    const dx=Math.sin(giro),dz=Math.cos(giro);
    const s={x:4,y:0,z:0,giro,datos:{fondo:2.86,alto:6.5},est:{}};
    const link={lift:true,feature:{x:4,z:0,d:3}};
    const cabin=liftPlacement([{id:'ascensor',sitios:[s]}],link.feature);
    const position={x:4+2.812*dx,z:2.812*dz,y:1.697,yaw:giro,tilt:.1,range:0};
    const ride=liftTrip(cabin,link,position,{y:0},{y:6.5},{surface:()=>true});
    assert(ride);
    let previous=0;
    for(let i=0;i<1300;i++){
      const progress=ride.tick(.01);
      assert(s.est.y>=previous&&s.est.y<=6.5+1e-5);
      assert(Math.abs(position.y-s.est.y-1.697)<.021);
      const distance=Math.hypot(position.x-s.x,position.z);
      if(s.est.y>0&&s.est.y<6.5-1e-6)assert(distance<.183&&s.est.puerta===0);
      if(distance>.76&&distance<1.46)assert.equal(s.est.puerta,1);
      if(progress>=1)break;
      previous=s.est.y;
    }
    ride.release();
    assert.equal(s.est.parada,1);
    assert(Math.abs(position.y-8.197)<1e-5);
    assert(!liftTrip(cabin,link,position,{y:6.5},{y:0},{surface:()=>false}));
  }
  const garden={x:0,z:0,w:31,d:104};
  assert(gardenPath(garden,1,7));
  assert(gardenPath(garden,10,-8));
  assert(!gardenPath(garden,10,1));
  assert(!gardenPath(garden,0,-50.8));
}
function checkVisit(mock){
  const first={id:'start',dep:1429,arrival:1429,first:true,destination:'Úbeda'},
    through={id:'stop',dep:1437,arrival:1435,day:current,origin:'Barcelona',destination:'Zaragoza',occupancy:.3},
    last={id:'end',dep:1433,arrival:1433,last:true,origin:'València',occupancy:.7};
  const options={minute:1428,date:current,departures:[first,through],arrivals:[last,{...through,occupancy:.6}]};
  const rows=simulateTraffic(mock,options);
  assert.deepEqual(upcoming(rows,1428).map(r=>r.id),['start','stop']);
  assert.deepEqual(upcomingArrivals(rows,1428).map(r=>r.id),['end','stop']);
  const throughStop=rows.find(r=>r.id==='stop');
  assert(throughStop.occupancy===.3&&throughStop.arrivalOccupancy===.6);
  const end=rows.find(r=>r.id==='end');
  assert.equal(approach(end,1433),0);
  assert.notEqual(approach(end,1432),0);
  const boards={rows,minute:1428,filas:()=>1};
  assert.equal(Pantallas.prototype.contenido.call(boards,{uso:'llegadas',pagina:1})[0].id,'stop');
  assert.equal(Pantallas.prototype.contenido.call(boards,{uso:'salidas'})[0].id,'start');
  const original=[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame];
  try{
    globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
    const visit=new VisitClock({...options,getBoard:()=>{}},()=>{});
    visit.start();visit.command('rate');visit.command('next');visit.command('next');visit.command('next');
    assert.equal(visit.state.date,renewed);assert.equal(visit.state.minute,3);
    visit.command('prev');assert.equal(visit.state.date,current);assert.equal(visit.state.minute,1438);
    visit.command('seek',201/1439);assert(Math.abs(visit.state.minute-201)<1e-8);assert(visit.state.running);
    visit.command('toggle');assert(!visit.state.running);
    visit.command('seek',200/1439);
    assert.equal(visit.state.minute,200);assert(!visit.state.running);
    visit.command('stop');assert(!visit.state);
    const replay=new Replay(rows,options,()=>{});
    assert(replay.select(end.key,true));assert(replay.state.arrival&&!replay.state.phase);
    assert(!replay.command('phase'));
    assert(replay.select(throughStop.key,true));assert(replay.command('phase'));
    assert(!replay.state.arrival);assert.equal(replay.state.row.id,'stop');
    replay.command('stop');
    assert.equal(options.minute,1428);assert.equal(options.date,current);
  }finally{[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame]=original}
}
await dataCheck();
checkAlignment();
await checkPlatformMatch();
if(process.argv.includes('--data-only'))process.exit(0);

const types={'.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'};
const html='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><body style="margin:0"><button id="outside">Red</button><main id="mount" style="position:fixed;inset:0"></main></body></html>';
const server=createServer(async(req,res)=>{
  try{
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(path==='/'){res.writeHead(200,{'Content-Type':'text/html'}).end(html);return}
    const file=resolve(root,'.'+path);
    if(!file.startsWith(resolve(root)+sep))throw Error();
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(data);
  }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
const failures=[];
const suffix=webgpu?'webgpu':'webgl2';
async function session(browser,mobile=false){
  const viewport=mobile?{width:390,height:844}:process.argv.includes('--axis')?{width:904,height:626}:{width:1216,height:732};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>failures.push(e.message.slice(0,500)));
  page.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,500))});
  page.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url())});
  await page.goto(url);
  await page.evaluate(async()=>{
    const module=await import('./estaciones/index.js');
    window.calls=[];
    window.openViewer=async(options,studio)=>{
      const fn=studio?module.openTrain:module.openStation;
      const mount=document.querySelector('#mount');
      window.controller=new AbortController();
      window.viewer=await fn(mount,{...options,signal:controller.signal,
        onClose:()=>calls.push(['close']),onSelectTrain:id=>calls.push(['train',id]),onStation:id=>calls.push(['station',id]),
        onAction:(key,id)=>calls.push([key,id]),
        onRendererIssue:e=>calls.push(['issue',String(e).slice(0,300)])});
      await viewer.ready;
      return viewer.info();
    };
  });
  const click=selector=>{
    if(process.env.UI_TEST_TRACE)console.log('Pulsar',selector);
    return page.locator(selector).first().click();
  };
  const action=(a,suffix='')=>click('[data-action="'+a+'"]'+suffix);
  const ready=async()=>{
    await page.evaluate(async()=>{await viewer.ready;await document.fonts.ready});
    await page.waitForFunction(()=>viewer.root.querySelector('#loader').hidden);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  };
  const open=(options,studio=false)=>page.evaluate(async arg=>openViewer(...arg),[options,studio]);
  const check=async name=>{
    await ready();
    const capture=await page.screenshot({timeout:180000});
    if(output)await writeFile(join(output,suffix+'-'+quality+'-'+name+'.png'),capture);
    const {width:w,height:h}=viewport;
    const center=await sharp(capture).extract({left:Math.floor(w*.2),top:Math.floor(h*.22),
      width:Math.floor(w*.6),height:Math.floor(h*.53)}).toBuffer();
    const {channels}=await sharp(center).stats();
    assert(channels.some(s=>s.stdev>6)&&channels[1].mean>4,'Fotograma vacío en '+name);
  };
  const expectCall=async(key,id)=>{
    const calls=await page.evaluate(()=>window.calls);
    assert(calls.some(([name,value])=>name===key&&value===id),JSON.stringify(calls));
  };
  const finish=async()=>{
    const issues=await page.evaluate(()=>calls.filter(row=>row[0]==='issue'));
    if(mobile)assert(issues.every(([,s])=>s.includes('No hay aceleración 3D disponible.')),JSON.stringify(issues));
    else assert.deepEqual(issues,[]);
    await page.close();
  };
  const current=()=>page.evaluate(()=>({mode:viewer.mode,floor:viewer.status.level.id,
    roof:viewer.status.roof,walk:viewer.status.walk,engine:viewer.engine}));
  return {page,viewport,click,action,open,check,expectCall,ready,finish,current};
}

async function desktop(browser){
  const {page,viewport,click,action,open,check,expectCall,ready,finish,current:status}=await session(browser);
  const info=await open({station:'60000',engine:suffix,quality,minute:590,date:current,departures,source:'scheduled'});
  assert.equal(info.engine,suffix,JSON.stringify(await page.evaluate(()=>calls)));
  assert.equal(await page.locator('#minute').textContent(),'09:50');
  assert.equal(await page.locator('.floor').count(),3);
  assert.equal(await page.locator('.credit').getAttribute('href'),'https://www.openstreetmap.org/copyright');
  assert(!/\bRenfe\b/.test(await page.locator('#title').textContent()));
  await check('atocha');
  await page.keyboard.press('h');
  assert(await page.locator('.restore').isVisible());
  assert(!await page.locator('.heading').isVisible());
  assert(await page.locator('.credit').isVisible());
  await page.keyboard.press('Escape');
  assert(await page.locator('.heading').isVisible());
  await action('sources');
  assert((await page.locator('#drawer .references a').count())>0);
  await page.keyboard.press('Escape');
  await action('station-menu');await action('change-station','[data-id="18000"]');
  await expectCall('change-station','18000');
  await action('new-service');await expectCall('new-service','60000');
  await click('button.time');
  assert((await page.locator('#drawer').textContent()).includes('Horario publicado'));
  await action('departure','[data-index="0"]');await expectCall('train','A');
  await action('timetable');await expectCall('timetable','60000');
  await click('button.time');await action('see-row','[data-index="0"]');
  assert.equal((await status()).mode,'train');
  await check('tren-2026');
  await page.mouse.click(viewport.width*.5,viewport.height*.5);
  await page.locator('#selection [data-action=train-detail]').click();
  await expectCall('train','A');
  await action('unpick');
  await click('button.time');await action('replay-start');
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(()=>viewer.replay.running),false);
  assert.equal(await page.locator('#minute').textContent(),'09:50');
  const preview=()=>page.evaluate(()=>{
    const r=viewer.replay;
    const train=viewer.model.fleet.items.find(t=>t.row.key===r.row.key);
    return {minute:r.minute,progress:r.progress,id:r.row.id,arrival:r.arrival,offset:train?.group.position.z-train?.berth};
  });
  const seek=progress=>page.locator('#replay-position').evaluate((input,v)=>{
    input.value=String(v);input.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
  },progress);
  await seek(0);assert.equal((await preview()).offset,0);
  await seek(392);assert((await preview()).offset>12);
  await check('circulacion');
  await action('replay-phase');await seek(0);
  assert((await preview()).arrival);assert((await preview()).offset>20);
  await action('replay-next');assert.equal((await preview()).id,'B');
  await action('replay-prev');assert.equal((await preview()).id,'A');
  await action('replay-stop');
  assert.equal(await page.evaluate(()=>viewer.replay),null);
  assert.equal(await page.locator('#minute').textContent(),'09:50');
  await page.evaluate(date=>viewer.update({minute:591,date}),renewed);
  assert.equal(await page.locator('#minute').textContent(),'09:51');
  assert(await page.evaluate(()=>viewer.model.fleet.items[0].stock.v.modern));
  await check('tren-2027');
  await click('[data-shot=security]');assert.equal((await status()).mode,'security');
  await check('control');
  await click('[data-shot=walk]');assert((await status()).walk);
  await page.keyboard.down('w');await page.waitForTimeout(100);await page.keyboard.up('w');
  await page.keyboard.press('m');
  assert.equal(await page.locator('#locator').getAttribute('aria-expanded'),'false');
  await page.keyboard.press('m');
  assert(await page.locator('#nearby').isVisible());
  await page.evaluate(()=>{
    viewer.focus('P0',{},true);
    const f=viewer.layout.features.find(f=>f.kind==='escalator'&&f.level==='P0'&&f.to==='P2'&&!f.angle);
    viewer.focus('walk',{point:{x:f.x+.74,z:f.z-f.d/2-1}},true);
    viewer.root.getElementById('space').focus();
  });
  await page.waitForFunction(()=>viewer.status.connection?.dest==='P2');
  await page.locator('#transfer').waitFor({state:'visible'});
  await page.keyboard.press('Enter');
  assert.equal((await status()).floor,'P2');
  assert((await status()).walk);
  await page.waitForFunction(()=>viewer.status.connection?.dest==='P0');
  await page.waitForFunction(()=>viewer.root.getElementById('transfer').title.includes('P0'));
  await action('transfer');
  assert.equal((await status()).floor,'P0');
  await page.keyboard.press('Escape');assert.equal((await status()).mode,'cut');
  for(const id of ['P2','P1','P0']){
    await click('#floors [data-id="'+id+'"]');
    assert.equal((await status()).floor,id);
  }
  const roof=(await status()).roof;
  await action('roof');assert.equal((await status()).roof,!roof);
  await page.keyboard.press('l');
  await page.locator('#find-place').fill('vIa 15');
  assert.equal(await page.locator('#found [data-kind=track]').count(),1);
  await page.keyboard.press('Enter');
  assert.equal((await status()).mode,'track');
  assert.equal(await page.evaluate(()=>viewer.status.selection.n),'15');
  await action('plan');await page.waitForFunction(()=>viewer.mode==='plan');
  await check('plano');
  await click('#floors [data-id=P1]');assert.equal((await status()).floor,'P1');
  await action('plan');assert.equal((await status()).floor,'P1');
  await action('lights');await action('light','[data-id=night]');
  await action('quality','[data-id=low]');await ready();
  assert.equal((await status()).engine,suffix);
  assert.equal((await status()).floor,'P1');
  await check('noche');
  await action('back');await expectCall('close');
  assert.equal(await page.locator('.estaciones-viewer').count(),0);
  const train=await open({model:'s130',product:'Alvia',engine:suffix,date:current,quality},true);
  assert.equal(train.engine,suffix);
  await click('[data-shot=side]');await action('modern');
  assert((await page.locator('#title').textContent()).includes('Intercity'));
  await check('galeria');
  await action('legacy');
  assert((await page.locator('#title').textContent()).includes('Alvia'));
  await page.evaluate(()=>{controller.abort();viewer.dispose()});
  assert.equal(await page.locator('.estaciones-viewer').count(),0);
  await buildingAdapter(page,click,action);
  await finish();
  console.log(`${suffix} ${quality}. Atocha, 3 plantas, trenes, control, navegación, cambio de calidad, colección y adaptador 3D correctos.`);
}

// Exercise the surveyed-model contract even when no binary assets are present.
async function buildingAdapter(page,click,action){
  const info=await page.evaluate(async engine=>{
    const T=await import('./estaciones/vendor/three.js');
    window.hooks={dispose:0,updates:0,frames:0,light:0};
    async function cargarEstacion3d({layout,look,date,minute,signal}){
      hooks.inputs=[layout.id,!!look,!!date,minute,signal.aborted];
      const levels=layout.levels.map(l=>({id:l.id,base:new T.Group(),cover:new T.Group(),
        rails:new T.Group(),services:new T.Group(),obstacles:[{x:10,z:5,r:.2,height:4}]}));
      const vistas=[
        {id:'a',nombre:'Vista desde el vestíbulo',ojo:[2,2,-7],mira:[0,1,1],nivel:'P0',fov:67,foto:'https://example.org/a'},
        {id:'b',nombre:'Vista desde la calle',ojo:[-1,2,-5],mira:[1,1,2],nivel:'P0',fov:41}
      ];
      return {levels,vistas,exactitud:[{}],tick(dt,seconds,camera){
        hooks.frames++;hooks.lens=camera.fov;
      },daylight(amount){hooks.light=amount},update(rows,settings){
        hooks.updates++;hooks.minute=settings.minute;
      },dispose(){hooks.dispose++}};
    }
    return openViewer({station:'05778',engine,minute:811,quality:'low',textures:false,
      extensions:{estaciones3d:{cargarEstacion3d},estaciones:false,ciudad:false,personas:false}});
  },suffix);
  assert.equal(info.engine,suffix);
  const detail=await page.evaluate(()=>({mode:viewer.mode,layers:viewer.model.levels.length*4,
    shot:viewer.status.selection?.id,
    marker:viewer.model.levels[0].lighting.obstacles.some(o=>o.x===10&&o.z===5&&o.r===.2),...hooks}));
  assert.equal(info.bakedParts,detail.layers);
  assert.equal(detail.mode,'view');assert.equal(detail.shot,'a');assert.equal(detail.lens,67);
  assert(detail.frames>0&&detail.light>.5&&detail.marker,JSON.stringify(detail));
  assert.deepEqual(detail.inputs,['05778',true,true,811,false]);
  await action('sources');
  assert.equal(await page.locator('#drawer a[href="https://example.org/a"]').count(),1);
  await page.keyboard.press('Escape');
  await action('locations');
  await click('[data-kind=view][data-index="1"]');
  await page.waitForFunction(()=>hooks.lens===41);
  await page.evaluate(()=>{viewer.update({minute:813});viewer.close();viewer.dispose()});
  const hooks=await page.evaluate(()=>window.hooks);
  assert.equal(hooks.dispose,1);assert.equal(hooks.updates,detail.updates+1);assert.equal(hooks.minute,813);
}
async function earlyPlan(browser){
  const {page,action,click,finish}=await session(browser);
  await page.evaluate(engine=>{
    const cargarEstacion3d=async()=>{
      await new Promise(resolve=>{window.resumeModel=resolve});
      return null;
    };
    window.starting=openViewer({station:'05778',engine,minute:811,quality:'low',textures:false,
      extensions:{estaciones3d:{cargarEstacion3d},estaciones:false,ciudad:false,personas:false}});
  },suffix);
  await page.waitForFunction(()=>window.resumeModel!==undefined);
  await action('quick-plan');
  await page.waitForFunction(()=>window.viewer?.mode==='plan');
  const first=await page.evaluate(()=>viewer.status.level.id);
  await click('button.time');
  await page.evaluate(()=>resumeModel());
  await page.waitForFunction(()=>window.viewer?.model!=null);
  assert.equal(await page.evaluate(()=>viewer.status.level.id),first);
  assert(await page.locator('#drawer').isVisible());
  await page.keyboard.press('Escape');
  await action('plan');
  await page.waitForFunction(()=>viewer.mode!=='plan'&&viewer.info().frames>0);
  assert.equal(await page.evaluate(()=>viewer.engine),suffix);
  await action('back');await finish();
}
async function journey(browser){
  const {page,action,open,click,finish,check}=await session(browser);
  const info=await open({model:'s103',product:'AVE',date:renewed,number:'03063',engine:suffix,quality,
    origin:'Madrid',destination:'Barcelona',speed:246,lat:40.13,lon:-1.28,altitude:715,
    occupancy:.42,onboard:170,minute:722},true);
  assert.equal(info.engine,suffix);
  await page.waitForFunction(()=>viewer.model.interiors.length>0);
  await action('journey');
  await page.waitForFunction(()=>viewer.journey?.active&&viewer.status.inside?.id==='cabina');
  assert.equal(await page.evaluate(()=>viewer.journey.speed),246);
  assert(!await page.evaluate(()=>viewer.journey.playing));
  await check('cabina-en-ruta');
  await action('window');
  assert.equal(await page.evaluate(()=>viewer.status.inside.id),'ventanilla');
  await check('ventanilla');
  assert(await page.evaluate(()=>viewer.status.aboard?.seats));
  const seat=await page.evaluate(()=>viewer.status.aboard.value);
  await action(seat?'aboard-prev':'aboard-next');
  assert.notEqual(await page.evaluate(()=>viewer.status.aboard.value),seat);
  const coach=await page.evaluate(()=>viewer.status.aboard.coach);
  await page.locator('#aboard-car').selectOption({index:coach?0:1});
  assert.notEqual(await page.evaluate(()=>viewer.status.aboard.coach),coach);
  await action('window');
  assert.equal(await page.evaluate(()=>viewer.status.inside.id),'ventanilla-izquierda');
  await action('journey-speed');
  assert.notEqual(await page.evaluate(()=>viewer.journey.speed),246);
  const position=await page.evaluate(()=>viewer.journey.distance);
  await action('journey-play');
  await page.waitForFunction(p=>viewer.journey.distance>p,position);
  await action('journey-play');
  assert(!await page.evaluate(()=>viewer.journey.playing));
  await action('journey');
  await page.waitForFunction(()=>!viewer.journey.active);
  await click('[data-shot=salon]');
  assert.equal(await page.evaluate(()=>viewer.status.inside.id),'salon');
  assert(await page.evaluate(()=>viewer.status.aboard?.max>1));
  await action('aboard-next');
  assert.equal(await page.evaluate(()=>viewer.status.aboard.value),1);
  await check('salon');
  await action('back');
  await open({model:'s253',product:'Mercancías',freight:true,engine:suffix,quality,
    date:renewed,coches:13,teu:17,tonnes:224,occupancy:17/36},true);
  const cargo=()=>page.evaluate(()=>viewer.model.train.userData.teu);
  await page.waitForFunction(()=>viewer.model.train.userData.teu?.capacidad===36);
  assert.equal((await cargo()).usados,17);
  await action('cargo');assert.equal((await cargo()).usados,36);
  await check('contenedores');
  await action('cargo');assert.equal((await cargo()).usados,0);
  await action('cargo');assert.equal((await cargo()).usados,17);
  await action('sources');
  assert((await page.locator('#drawer').textContent()).includes('17 de 36 TEU'));
  await page.keyboard.press('Escape');
  await action('back');await finish();
  console.log(`${suffix}. Cabina, dos ventanillas, viaje, salón y 36 TEU en la S-253 correctos.`);
}
async function stationDoor(browser){
  const {page,action,open,finish,check}=await session(browser);
  const departures=[{id:'door',platform:'3',dep:652,origin:'Madrid',destination:'Barcelona',
    first:true,model:'s103',number:'103',product:'AVE',occupancy:.39}];
  const info=await open({station:'60000',date:renewed,minute:640,departures,engine:suffix,quality,focus:'train'});
  assert.equal(info.engine,suffix);
  await page.waitForFunction(()=>viewer.model.fleet.items.some(i=>i.row.id==='door'&&i.aperture>.89));
  const coach=await page.evaluate(async()=>{
    const {Paths}=await import('./estaciones/paths.js');
    const paths=new Paths(viewer.layout,viewer.model);
    const item=viewer.model.fleet.items.find(i=>i.row.id==='door'),t=item.group;
    const open=t.userData.posicionesPuertas(item.side),level=viewer.layout.byId.get(item.level);
    const sign=item.side==='derecho'?1:-1;
    const x=t.position.x+sign*(item.stock.v.width/2+1.31);
    for(const door of open){
      const z=t.position.z+door.z;
      if(!door.salon?.ruta||!paths.surface(level,x,z))continue;
      const landing={x,y:level.y+1.697,z,yaw:sign*Math.PI*.5,tilt:.1,range:0};
      viewer.focus('walk',{level,landing},true);
      if(viewer.status.connection?.board)return door.coche;
    }
    return null;
  });
  assert(coach,'Ningún acceso al coche desemboca en el andén');
  await check('subir');
  await action('transfer');
  assert(await page.evaluate(()=>viewer.status.entered));
  assert.equal(await page.evaluate(()=>viewer.status.inside?.id),'vestibulo');
  await check('umbral');
  await action('car-room');
  assert(await page.evaluate(()=>viewer.status.aboard?.max>1));
  await action('aboard-next');
  assert.equal(await page.evaluate(()=>viewer.status.aboard.value),1);
  await action('car-window');
  assert.equal(await page.evaluate(()=>viewer.status.aboard.car),coach);
  await check('coche');
  await action('car-platform');
  assert(await page.evaluate(()=>viewer.status.walk&&!viewer.status.entered));
  await action('back');await finish();
  console.log(`${suffix}. Acceso desde el andén al coche ${coach}, pasillo, ventanilla y regreso correctos.`);
}
async function routeJourney(browser){
  const {page,action,open,finish,check,expectCall}=await session(browser);
  const recorrido=sampleRoute();recorrido.pk=.579;
  const info=await open({model:'s130',product:'Alvia',date:current,number:'03063',engine:suffix,quality,
    journey:true,focus:'cabina',recorrido,origin:'Madrid',destination:'Barcelona',speed:246,lat:40.13,lon:-1.28,altitude:715,
    occupancy:.42,onboard:170,minute:1439},true);
  assert.equal(info.engine,suffix);
  await page.waitForFunction(()=>viewer.model.interiors.length>0&&viewer.journey?.active);
  const snap=()=>page.evaluate(()=>viewer.activity());
  assert.equal((await snap()).terrain,2);
  await check('viaducto');
  await action('journey-rate');
  assert.equal((await snap()).rate,3);
  await page.evaluate(()=>viewer.travel('seek',1.104));
  await page.waitForFunction(()=>viewer.activity().terrain===1);
  await check('tunel');
  await action('journey-next');
  await page.waitForFunction(()=>viewer.activity().doors===1);
  assert((await snap()).stopped);
  assert.equal((await snap()).date,renewed);
  await action('window');
  await check('parada');
  await page.evaluate(()=>viewer.travel('seek',3));
  await page.waitForFunction(()=>viewer.model.train.userData.trackGauge===1668);
  await action('journey-next');
  assert((await snap()).arrived);
  await check('destino');
  await action('journey-station');await expectCall('station','71801');
  assert.equal(await page.locator('.estaciones-viewer').count(),0);
  await finish();
  console.log(`${suffix}. Curvas de vía, cambios de ancho, viaducto, túnel, parada y acceso a estación correctos.`);
}
async function portable(browser){
  const {page,click,action,open,check,expectCall,finish,current:status}=await session(browser,true);
  const info=await open({station:'71801',engine:'auto',minute:3,date:renewed,departures});
  assert.equal(info.engine,'canvas2d');
  assert.equal(await page.locator('#minute').textContent(),'00:03');
  assert.equal((await status()).mode,'plan');
  await check('sants-movil');
  const levels=await page.locator('.floor').evaluateAll(list=>list.map(b=>b.dataset.id));
  assert(levels.length>1);
  for(const id of levels){await click('#floors [data-id="'+id+'"]');assert.equal((await status()).floor,id)}
  await action('locations');await click('details[open] [data-action=level]');
  await click('[data-shot=train]');await action('zoom-in');
  await page.locator('#plan').tap({position:{x:162,y:423}});
  await click('button.time');await action('departure');await expectCall('train','A');
  await action('replay-start');
  await action('replay-toggle');
  assert(await page.locator('#playback').isVisible());
  await check('circulacion-movil');
  await page.keyboard.press('Escape');
  assert(!await page.locator('#playback').isVisible());
  await page.evaluate(()=>{
    const rows=[{id:'viaje',dep:1437,arrival:1436,origin:'València',destination:'Figueres',model:'s103',number:'103'}];
    viewer.update({date:'2026-12-31',minute:1430,arrivals:rows,departures:rows,
      getBoard:(date,minute)=>{
        calls.push(['board',date,Math.floor(minute)]);
        return {source:'scheduled',reference:date,departures:rows,arrivals:rows};
      }});
  });
  await click('button.time');await action('board-arrivals');
  assert((await page.locator('.departures').textContent()).includes('València'));
  await action('replay-start');assert(await page.evaluate(()=>viewer.replay.arrival));
  await action('replay-stop');
  await click('button.time');await action('replay-visit');await action('replay-toggle');
  assert(await page.evaluate(()=>viewer.replay.visit&&!viewer.replay.running));
  await action('replay-next');await action('replay-next');
  await expectCall('board',renewed);
  assert.equal(await page.evaluate(()=>calls.filter(row=>row[0]==='board').length),1);
  await action('replay-rate');
  assert.equal(await page.evaluate(()=>viewer.replay.rate),5);
  await page.locator('#replay-position').evaluate(el=>{
    for(let i=100;i<=270;i+=5){el.value=i;el.dispatchEvent(new Event('input',{bubbles:true}))}
  });
  await page.waitForFunction(()=>viewer.root.getElementById('minute').textContent==='04:30');
  assert.equal(await page.evaluate(()=>calls.filter(row=>row[0]==='board').length),2);
  await check('hora-de-visita');
  await page.evaluate(()=>viewer.update({minute:1431}));
  assert.equal(await page.locator('#minute').textContent(),'04:30');
  await action('replay-stop');
  assert.equal(await page.locator('#minute').textContent(),'23:51');
  await open({model:'s103',product:'AVE',date:current,engine:'canvas2d'},true);
  assert.equal(await page.locator('.estaciones-viewer').count(),1);
  await action('modern');await check('galeria-movil');
  await action('back');await expectCall('close');
  await finish();
  console.log('Sin GPU. Sants móvil y alzado interactivo correctos.');
}
let browser;
try{
  const args=webgpu?['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--use-vulkan=swiftshader',
    '--enable-features=Vulkan','--disable-vulkan-surface','--use-angle=swiftshader']:['--enable-unsafe-swiftshader'];
  browser=await chromium.launch({args});
  if(process.argv.includes('--packs')){
    const {testPacks}=await import('./tools/estaciones/pack-tests.mjs');
    await testPacks(browser,url,process.argv.filter(s=>/^\d{5}$/.test(s)));
  }else if(process.argv.includes('--adapter')){
    const s=await session(browser);
    await buildingAdapter(s.page,s.click,s.action);
    await s.finish();
    await earlyPlan(browser);
    console.log('Adaptador de edificios y cámaras correcto.');
  }else if(process.argv.includes('--journey')){
    await journey(browser);
  }else if(process.argv.includes('--boarding')){
    await stationDoor(browser);
  }else if(process.argv.includes('--axis')){
    await routeJourney(browser);
  }else{
    if(!process.argv.includes('--portable'))await desktop(browser);
    await browser.close();
    browser=await chromium.launch({args:['--disable-webgl','--disable-webgpu']});
    await portable(browser);
  }
  assert.deepEqual(failures,[]);
}finally{
  await browser?.close();
  server.closeAllConnections();server.close();
}
