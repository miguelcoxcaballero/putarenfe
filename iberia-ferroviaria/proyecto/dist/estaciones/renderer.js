import {Curva,activarCurva,curvaActiva} from './curva.js';
import * as T from './vendor/three.js';
import {Look} from './materials.js';
import {clamp,rad} from './layout.js';
import {colour,blend,destroyTree} from './geometry.js';
import {Rig} from './controls.js';
import {Navigation} from './navigation.js';
import {stationModel} from './architecture.js';
import {loadBuilding} from './estacion3d.js';
import {equipment,warmEquipment} from './equipment.js';
import {StudioNavigation,studioLayout,studioModel} from './studio.js';
import {extensions} from './extensions.js';
import {selectiveDrawing} from './visibility.js';
import {Revelado} from './revelado.js';
import {aprieta,presupuesto} from '../complementos/memoria.js';
import {respira,quieto,toca} from '../complementos/turno.js';
import {traerVecina} from './vecina.js';
import {PAREJAS} from './parejas.js';
import {solar,atmosphere,precipitation,roofMap} from './weather.js';
export {studioLayout};

const soft=/swiftshader|llvmpipe|softpipe|software|basic render|microsoft.*warp/i;
const softwareAdapter=info=>!!(info?.isFallbackAdapter||soft.test([info?.architecture,info?.description,info?.device,info?.vendor].join(' ')));
const abort=signal=>{if(signal?.aborted)throw signal.reason||new DOMException('Cancelado','AbortError')};
const promiseFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const maxWait=(promise,ms)=>new Promise(resolve=>{
  const id=setTimeout(()=>resolve(null),ms);
  Promise.resolve(promise).then(v=>{clearTimeout(id);resolve(v)},()=>{clearTimeout(id);resolve(null)});
});

function glMachine(gl){
  if(!gl)return '';
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  return info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)||gl.getParameter(gl.RENDERER)||'';
}
async function device(canvas,options,signal){
  let adapter=null,slow=false;
  if(options.engine!=='webgl2'&&navigator.gpu&&window.isSecureContext){
    try{
      adapter=await maxWait(navigator.gpu.requestAdapter({powerPreference:'high-performance'}),2800);
      slow=softwareAdapter(adapter?.info);
      // Some software WebGPU adapters report readiness even when the browser
      // cannot present their swap chain. Prefer the reliable WebGL 2 path
      // there, and leave the native backend selectable for explicit testing.
      if(slow&&options.engine!=='webgpu')adapter=null;
    }catch{adapter=null}
  }
  abort(signal);
  let context=null;
  if(!adapter){
    const c=document.createElement('canvas'),probe=c.getContext('webgl2',{alpha:false});
    if(!probe)throw Error('No hay aceleración 3D disponible.');
    slow=soft.test(glMachine(probe));
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    c.width=c.height=1;
  }
  const compact=matchMedia('(pointer:coarse)').matches||Math.min(window.innerWidth,window.innerHeight)<525;
  const full=options.quality==='high';
  const low=options.quality==='low'||(slow&&!full);
  // «Ligero» prescinde de sombras y efectos, nunca de nitidez.
  // Con postproceso el suavizado va dentro: cuatro muestras por punto serían 80 MB sin uso en una tableta.
  const antialias=(!slow||full)&&(!compact||low||options.shadows===false||options.extensions?.imagen===false);
  if(!adapter){
    context=canvas.getContext('webgl2',{alpha:false,antialias,depth:true,stencil:false,
      powerPreference:'high-performance',preserveDrawingBuffer:false});
    if(!context)throw Error('No hay contexto de dibujo WebGL 2.');
  }
  const params={canvas,antialias,alpha:false,forceWebGL:!adapter,powerPreference:'high-performance'};
  if(low&&slow)params.outputBufferType=T.UnsignedByteType;
  if(context)params.context=context;
  const renderer=new T.WebGPURenderer(params);
  try{
    await renderer.init();
    abort(signal);
  }catch(error){try{renderer.dispose()}catch{}throw error}
  const engine=renderer.backend.isWebGPUBackend?'webgpu':'webgl2';
  if(engine==='webgl2'){
    context=renderer.backend.gl||context;
    slow=soft.test(glMachine(context));
  }
  const detailed=full||(!slow&&!low);
  return {renderer,engine,context,slow,detailed,compact,software:slow&&!full,
    shadows:detailed&&options.shadows!==false,full};
}

function buildSky(){
  const geo=new T.SphereGeometry(4800,30,22);
  const position=geo.attributes.position;
  const colors=new T.Float32BufferAttribute(new Float32Array(position.count*3),3);
  geo.setAttribute('color',colors);
  const material=new T.MeshBasicMaterial({side:T.BackSide,depthWrite:false,vertexColors:true,
    toneMapped:false,fog:false});
  const sky=new T.Mesh(geo,material);
  sky.frustumCulled=false;sky.renderOrder=-50;
  function paint(horizon,top){
    for(let i=0;i<position.count;i++){
      const altitude=clamp(position.getY(i)/4800,0,1);
      const c=blend(horizon,top,Math.pow(altitude,.461));
      colors.setXYZ(i,c.r,c.g,c.b);
    }
    colors.needsUpdate=true;
  }
  return {sky,paint};
}

const pi=Math.PI;
function lighting(scene,layout,look,device,studio){
  const {sky,paint}=buildSky();
  const roof=!studio&&roofMap(layout);
  const hemi=new T.HemisphereLight(0xfffaf0,0x93a2b3,1.14);
  const sun=new T.DirectionalLight(0xfff0d7,2.4);
  const fill=new T.DirectionalLight(0xa6cfff,.527);
  fill.position.set(-7,9,3);
  sun.castShadow=device.shadows;
  sun.shadow.mapSize.setScalar(device.compact?1536:2048);
  sun.shadow.bias=-.00023;sun.shadow.normalBias=.027;
  sun.shadow.radius=2;
  scene.add(sky,hemi,sun,sun.target,fill);
  scene.fog=new T.Fog(0xdee2e4,104,731);
  const local=[];
  if(!device.software){
    for(const c of [0xffedc4,0xaed8fc]){
      const light=new T.PointLight(c,0,27,1.85);
      scene.add(light);local.push(light);
    }
  }
  const data={daylight:1,elevation:.74,gold:0,yaw:-.618};
  const normal={};
  let dim=1;
  function day(options,preset,journey=false,location=layout){
    Object.assign(data,solar(location,options.minute,options.date,preset),atmosphere(options,!studio||journey),{journey});
    const {daylight:d,gold:g,cloud,fog}=data;
    const cover=clamp((cloud-.19)*1.13+fog*.32,0,1);
    const skyline=blend(blend(0x14273b,0xd7e3ed,d),0xf3bd93,g*.67);
    const top=blend(blend(0x071329,0x6199c2,d),0xa2b1c2,g*.52);
    skyline.lerp(blend(0x1b2a39,0xb7c4c9,d),cover);
    top.lerp(blend(0x11192c,0x7d8b98,d),cover);
    paint(skyline,top);
    scene.background=skyline;
    scene.fog.color.copy(skyline);
    hemi.color.copy(blend(0x718cba,0xfffcf7,d));
    hemi.groundColor.copy(blend(0x77727a,0xbdb9b2,d));
    hemi.intensity=(device.software?1.32:.914)*(.87+d*.18)*(1+cover*d*.235);
    sun.color.copy(blend(blend(0xa7bef3,0xfff5e6,d),0xffb06b,g*.82));
    sun.intensity=studio&&!journey?2.36:(.52+d*1.95-g*.24)*(1-cover*.69);
    sun.color.lerp(new T.Color(0xe4efff),cover*d*.74);
    fill.intensity=studio?.392:.22+(1-d)*.066;
    scene.environmentIntensity=(studio?.46:.36)*(.826+.174*d);
    Object.assign(normal,{hemi:hemi.intensity,sun:sun.intensity,fill:fill.intensity,
      environment:scene.environmentIntensity,skyline});
    dim=1;
    device.renderer.toneMappingExposure=studio?1.03:device.software?1.043:.986;
    look.night=d<.33;
    if(look.acabados?.noche)look.acabados.noche.value=clamp((.5-d)/.3,0,1);
    if(look.pondDay)look.pondDay.value=.346+.667*d;
  }
  let lastRadius=0;
  function update(rig){
    const p=rig.pose,eye=rig.camera.position;
    sky.position.copy(eye);
    const range=Math.max(2,p.range);
    const inside=roof&&eye.y<roof(eye.x,eye.z);
    const haze=clamp(data.fog*.82+data.intensity*.39,0,1)*(inside?.38:1);
    // Out in the street at night only the moon and the town are left. The
    // concourse and the platforms keep the light of their own lamps.
    // A baked station already brings its own night.
    const night=inside||studio||data.journey||data.baked?1:1-.62*(1-data.daylight);
    if(night!==dim){
      for(const l of [hemi,sun,fill])l.intensity*=night/dim;
      scene.environmentIntensity*=night/dim;
      dim=night;
    }
    scene.fog.near=data.journey?91*(1-.83*haze):studio?Math.max(28,range*1.31):Math.max((inside?104:62)*(1-.82*haze),range*.927);
    scene.fog.far=data.journey?1210*(1-.81*haze):studio?Math.max(128,range*3):Math.max((inside?987:PAREJAS[layout.id]?1480:layout.playa?960:652)*(1-.83*haze),
      range*(2.35-haze*.8)+251-180*haze);
    const r=clamp(range*.97,studio?15:23,studio?150:435);
    const height=clamp(data.elevation,.223,1.212);
    const radius=studio?70:Math.max(178,r*2.174);
    const yaw=studio&&!data.journey?.722-pi:data.yaw;
    const x=p.x+(rig.walk?-Math.sin(p.yaw)*6:0);
    const z=p.z+(rig.walk?-Math.cos(p.yaw)*6:0);
    const dir=studio&&!data.journey?.82:height;
    sun.target.position.set(x,p.y,z);
    sun.position.set(x+Math.sin(yaw)*Math.cos(dir)*radius,p.y+Math.sin(dir)*radius,z+Math.cos(yaw)*Math.cos(dir)*radius);
    if(device.shadows&&Math.abs(lastRadius-r)>.131){
      const cam=sun.shadow.camera;
      Object.assign(cam,{left:-r,right:r,top:r,bottom:-r,near:.1,far:radius+r*2.92+91});
      cam.updateProjectionMatrix();lastRadius=r;
    }
    if(local.length){
      const interior=clamp((56-range)/43,0,1);
      const k=(studio?.59:1)*(interior*.57+(1-data.daylight)*.75);
      local[0].position.set(x+3.46,p.y+4.087,z-3.87);
      local[1].position.set(x-6.349,p.y+4.762,z+5.357);
      local[0].intensity=31*k;local[1].intensity=24*k;
    }
  }
  const boreTint=new T.Color(0x191b21);
  function tunnel(k){
    hemi.intensity=normal.hemi*(1-k*.862);
    sun.intensity=normal.sun*(1-k*.989);
    fill.intensity=normal.fill*(1-k*.879);
    scene.environmentIntensity=normal.environment*(1-k*.817);
    scene.fog.color.copy(normal.skyline).lerp(boreTint,k);
    if(k>0)scene.fog.far*=1-k*.547;
  }
  return {day,update,sky,sun,data,tunnel};
}

function waitForDrawing(device,signal){
  const limit=device.slow&&device.full?48000:device.slow?16000:6000;
  if(device.engine==='webgpu')return maxWait(device.renderer.backend.device?.queue.onSubmittedWorkDone(),limit);
  const gl=device.context;
  if(!gl||gl.isContextLost())return Promise.resolve();
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)return Promise.resolve();
  gl.flush();
  return new Promise(resolve=>{
    const start=performance.now();
    const check=()=>{
      if(signal.aborted||performance.now()-start>limit||gl.isContextLost()){
        gl.deleteSync(fence);resolve();return;
      }
      const result=gl.clientWaitSync(fence,0,0);
      if(result===gl.TIMEOUT_EXPIRED){setTimeout(check,30);return}
      gl.deleteSync(fence);resolve();
    };
    setTimeout(check,17);
  });
}

// Los nodos comunes de la librería apuntan al último material que dibujaron, y ese material a toda la
// estación. Se apuntan aquí para soltarlos al salir.
const comunes=new Set(),refMaterial=T.TSL.materialReference?.('roughness','float')?.constructor?.prototype;
if(refMaterial?.isMaterialReferenceNode||refMaterial?.updateReference){
  const antes=refMaterial.updateReference;
  refMaterial.updateReference=function(e){if(this.material===null)comunes.add(this);return antes.call(this,e)};
}
function releaseDevice(device){
  const {renderer,context}=device;
  // three guarda en el módulo una referencia al último renderer: sin soltar sus avisos,
  // la estación entera seguía en memoria después de salir.
  renderer.onDeviceLost=renderer.onError=()=>{};
  try{renderer.dispose()}catch{}
  if(context&&!context.isContextLost())context.getExtension('WEBGL_lose_context')?.loseContext();
  // Ese último renderer arrastra el lienzo, y el lienzo la estación entera con sus trenes y su gente.
  // Cuando ya no queda nada en marcha se le vacían los bolsillos.
  setTimeout(()=>{
    // Los nodos compartidos de three recuerdan el último objeto dibujado, y el objeto toda su escena.
    for(const n of Object.values(T.TSL))if(n&&typeof n==='object'&&'object3d' in n)n.object3d=null;
    const b=renderer.backend;
    const vacia=(o,hondo)=>{
      for(const k of Object.keys(o)){
        const v=o[k];
        if(!v||typeof v!=='object'||k==='info'||k==='backend')continue;
        if(hondo&&/^_|^(bindings|nodes|textures|pipelines|attributes|geometries|objects)$/.test(k)&&Object.getPrototypeOf(v)!==Object.prototype)vacia(v,false);
        try{o[k]=null}catch{}
      }
    };
    if(b)vacia(b,false);vacia(renderer,true);
    if(b){b.parameters={};b.renderer=null}
    for(const n of comunes)n.reference=null;
    comunes.clear();
    device.renderer=device.context=null;
  },2500);
}

export async function makeView(canvas,options,layout,traffic,handlers,signal){
  const studio=layout.tier==='studio';
  const extraPromise=extensions(options,layout);
  const gpu=await device(canvas,options,signal);
  const {renderer,slow,software,engine,detailed,compact}=gpu;
  // Quedarse sin gráfica se trata como tal; un fallo suelto de dibujo, no.
  let perdida=null,listoYa=false,malos=0;
  const cae=razon=>{
    const e=Object.assign(Error('La gráfica se ha quedado sin memoria'),{memoria:true,razon});
    if(!listoYa)perdida=e;else if(!disposed&&active){active=false;handlers.issue?.(e)}
  };
  renderer.onDeviceLost=cae;
  renderer.onError=e=>{if(/OutOfMemory/i.test(e?.type))cae(e);else console.warn('Gráfica:',e?.message||e)};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(43,1,.075,7600);
  // Solo se dobla la estación que se visita. `vista` es la cámara del plano recto; sin curva, la misma.
  const curva=!studio&&layout.pliegue?new Curva(layout.pliegue):null,vista=curva?camera.clone():camera;
  activarCurva(curva);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=gpu.shadows;
  renderer.shadowMap.type=T.PCFShadowMap;
  const aborter=new AbortController();
  let active=true,disposed=false,model,rig,nav,resizeObserver,loaded=false,cull,building,props,pipeline,revelado;
  let raf=0,timer=0,dirty=true,busy=false,lastTime=0,lastDraw=0,lastCost=0;
  let preset=options.lighting||(studio&&!options.recorrido?'day':'auto'),settings={...options};
  let detailScale=1,liveScale=0,moved=false,activeSeconds=6;
  let moveVersion=0,paintedMove=0,vecina=null,citaVecina=0;
  let width=0,height=0,gestureUntil=0,frameNumber=0,drawCalls=0,triangles=0;
  const look=new Look({detailed,software,textures:options.textures!==false,invalidate});
  look.alAbrir=[];
  const light=lighting(scene,layout,look,gpu,studio);
  const weather=precipitation(scene,layout,gpu);
  let particles=0;
  let travelLight={};
  function applyLight(){
    const trip=model?.journey;
    if(trip?.active&&trip.clock){
      travelLight={minute:trip.minute,date:trip.date,yaw:trip.heading};
      const location={...trip.coords,bearing:trip.heading*180/pi+180};
      light.day({...settings,minute:trip.minute,date:trip.date},preset,true,location);
    }else light.day(settings,studio&&preset==='auto'?'day':preset,!!trip?.active);
    light.data.baked=!!building?.baked;
    if(building?.baked&&software)light.sun.intensity*=.29+.48*light.data.daylight;
    if(pipeline)pipeline.dia({...light.data,night:light.data.daylight<.3});
  }
  const reduced=()=>slow||motion.matches||!!options.reducedMotion;
  function hideLabels(){handlers.hide?.()}
  function schedule(delay=0){
    if(raf||disposed||!active||!loaded||document.hidden||busy)return;
    if(timer&&delay>0)return;
    if(timer){clearTimeout(timer);timer=0}
    if(delay){
      timer=setTimeout(()=>{timer=0;schedule()},delay);
    }else raf=requestAnimationFrame(draw);
  }
  function invalidate(){
    if(disposed)return;
    dirty=true;schedule();
  }
  function onMove(){
    if(nav?.guide)nav.guide=null;
    gestureUntil=performance.now()+181;toca(190);
    moveVersion++;
    moved=true;
    hideLabels();
  }
  function settleFrame(){
    // Holding a pointer still doesn't change the scene. When a transient
    // low-resolution drag ends, draw just one sharp frame after it settles.
    if(moved)schedule(Math.max(1,gestureUntil-performance.now()+8));
  }
  function info(){
    return {engine,detailed,software,slow,studio,particles,frames:frameNumber,frameMs:lastCost,
      drawCalls,triangles,
      scale:liveScale,width,height,bakedParts:building?.partCount||0,lightMaps:!!building?.baked,
      objects:(props?.count||0)+(building?.count||0),
      memoria:Math.round(renderer.info.memory.total/1048576),image:pipeline?.info()??null};
  }
  function resize(){
    if(disposed||canvas.hidden)return;
    const w=Math.max(1,Math.floor(canvas.clientWidth||canvas.parentElement?.clientWidth||1));
    const h=Math.max(1,Math.floor(canvas.clientHeight||canvas.parentElement?.clientHeight||1));
    if(w===width&&h===height)return;
    width=w;height=h;
    vista.aspect=width/height;
    rig.fov=vista.aspect<.82?(studio?53:57):studio?39:45;
    vista.fov=rig.inside?vista.fov:nav?.selection?.fov||rig.fov;
    vista.updateProjectionMatrix();rig.sincroniza();
    liveScale=0;invalidate();
  }
  function dimensions(activeGesture){
    if(pipeline){
      if(!liveScale)pipeline.resize(width,height);
      liveScale=pipeline.info().escala;
      return;
    }
    const ratio=window.devicePixelRatio||1;
    const base=software?Math.min(studio?1.1:1,Math.sqrt((studio?830000:655000)/(width*height))):
      Math.min(compact?1.75:1.75,Math.max(1,ratio),Math.sqrt((detailed?2950000:2400000)/(width*height)));
    const multiplier=activeGesture?(software?.449:.817):1;
    const target=Math.max(.31,Math.round(base*multiplier*detailScale*32)/32);
    if(Math.abs(liveScale-target)>.01){
      liveScale=target;
      renderer.setPixelRatio(1);
      renderer.setSize(Math.max(1,Math.round(width*target)),Math.max(1,Math.round(height*target)),false);
    }
  }
  function updateVisible(){
    if(studio){
      if(!pipeline)light.sky.visible=!model.journey?.active;
      model.journey?.sky(model.journey.active&&!pipeline,camera,light.data);
      // El taller retira sólo los paños y pórticos que ocultan la composición.
      model.shed.visible=!model.journey?.active&&nav.roof;
      return;
    }
    if(nav.roof&&['hall','train','security','feature'].includes(nav.mode)&&!rig.walk){
      const r=nav.selection||layout.main;
      const ceiling=(r.y??nav.level.y)+(r.h||6.48);
      const cut=(vista.position.y>Math.max(ceiling+.19,nav.level.y+5.73)&&rig.pose.tilt>.287)||
        (nav.level.y<model.table.userData.street-.3&&camera.position.y>model.table.userData.street+.01);
      model.section(nav.level,!cut,false);
    }
    model.exterior(nav.roof&&!rig.walk&&camera.position.y>model.table.userData.street+.14&&
      !model.table.userData.cut&&['exterior','facade','view'].includes(nav.mode));
    if(!gpu.software)return;
    const range=rig.pose.range;
    const [x,y,z]=vista.position.toArray();
    // In software rendering, skip geometry well beyond the current hall.
    for(const row of model.levels){
      const level=row.level;
      if(!row.container.visible)continue;
      if(range<45&&!row.pack){
        const dist=(q)=>Math.hypot(Math.max(0,Math.abs(q.x-x)-q.w*.5),
          Math.max(0,Math.abs(q.z-z)-q.d*.5));
        if(level.tracks.length&&level.platforms.length)row.rails.visible=level.platforms.some(p=>dist(p)<141);
        if(level.features.length)row.services.visible=level.features.some(p=>dist(p)<135)||
          level.halls.some(h=>dist(h)<92);
      }else row.rails.visible=row.services.visible=true;
    }
  }
  let firstTry=0,pace=1,pulse=16,tuned=0,litAt=NaN,presented=false,plazoEntrada=Infinity;
  function draw(now){
    raf=0;
    if(disposed||!active||!loaded||document.hidden||busy)return;
    // La maqueta del atlas ya es interactiva. Evita gastar cuadros en el
    // visor oculto hasta tener las superficies que dominan el encuadre.
    if(options.entrada&&!presented){
      // Con un tope: si la gráfica tarda en traducir los materiales, la estación entra igual y se
      // va vistiendo a la vista, con la franja de carga puesta. Nunca se queda la maqueta fija.
      if(frameNumber&&revelado?.trabajando&&!revelado.estructura&&now<plazoEntrada)return;
      // El primer cuadro completo es lo más pesado: nunca en mitad de un gesto.
      if(!quieto()&&now-(firstTry||=now)<2600){raf=requestAnimationFrame(draw);return}
    }
    const dt=clamp((now-(lastTime||now-16))*.001,.001,model.journey?.playing?.25:software?.184:.066);
    lastTime=now;
    let again=false;
    try{
      const travel=!!model.journey?.active&&model.journey.playing;
      const animate=travel||!reduced()&&settings.animate!==false;
      if(rig.moving&&nav.guide)nav.guide=null;
      const changedRig=rig.tick(dt,now);
      // Las puertas automáticas y los tornos también se abren para quien pasea.
      vista.userData.paseante=camera.userData.paseante=!!rig.walk&&!rig.inside;
      const changed=nav.follow?.()||changedRig||(animate||nav.guide)&&nav.ride?.(studio||nav.guide?dt:dt*(pace||1));
      // On software drivers a frame can run longer than the idle debounce.
      // Keep presenting lightweight geometry while fresh gestures are queued
      // and only restore full quality after the last input reached the screen.
      const gesture=now<gestureUntil||!!rig.animation||!!nav.guide||rig.moving||software&&moveVersion!==paintedMove;
      paintedMove=moveVersion;
      // La vida de la estación va al ritmo del reloj de visita; la cámara, no.
      // A partir de ocho veces, la gente ya no corre más: solo los trenes y el reloj.
      const life=studio?dt:dt*Math.min(pace,8);
      if(animate)activeSeconds+=life;
      let moving=false;
      if(model.fleet){
        moving=model.fleet.tick(dt*(pace||1),vista,animate,camera);
        // Con cada tren ya en su sitio: quien va dentro de uno se mueve con él.
        if(nav.abordo?.tick(dt))moving=true;
        moving=look.signs.tick(settings.minute)||moving;
        if(vecina?.tick(dt,camera))moving=true;
      }
      if(!dirty&&!changed&&!moving&&!animate&&!gesture&&!moved&&!pipeline?.pendiente&&!revelado?.pendiente)return;
      if(software&&!dirty&&!changed&&!moving&&animate&&!studio&&now-lastDraw<39){
        schedule(28);return;
      }
      dirty=false;lastDraw=now;
      look.preview=gesture;
      dimensions(gesture);
      let changedModel=false;
      if(studio){
        changedModel=model.tick?.(animate?dt:0,activeSeconds,camera);
        nav.followTrajectory(dt);
        const trip=model.journey;
        if(trip?.active)trip.eye(camera,rig.pose.range,model.train,model.aperture);
        if(trip?.active&&trip.clock&&(Math.abs(trip.minute-travelLight.minute)>2||
          trip.date!==travelLight.date||Math.abs(trip.heading-travelLight.yaw)>.108))applyLight();
      }
      updateVisible();if(!pipeline)light.update(rig.mundo);
      if(studio&&model.journey?.clock){
        const k=model.journey.active?model.journey.tunnel:0;
        if(!pipeline)light.tunnel(k);
        else{
          pipeline.sol.intensity=1-k*.989;
          pipeline.datos.u.sonda.value=1-k*.863;
        }
      }
      particles=weather(activeSeconds,camera,rig.pose.range,light.data,
        studio?!model.journey?.active||model.journey.tunnel>.08:!nav.roof&&!rig.walk||['security','hall'].includes(nav.mode),model.journey);
      model.daylight?.(light.data.daylight,light.data);
      vecina?.dia(light.data.daylight,light.data);
      if(look.vegetation)for(const plants of look.vegetation)plants.mira(camera);
      if(model.crowd)model.crowd.refresh(animate?activeSeconds:6,vista.position,changed||!animate,vista);
      if(!studio)changedModel=model.tick?.(animate?life:0,activeSeconds,vista);
      rig.sincroniza();
      const select=cull?(rings,quality)=>cull(camera,height*liveScale,rig.pose.range,gesture,rings,quality):null;
      const before=performance.now();
      if(pipeline){
        try{pipeline.render(rig.mundo,select)}
        catch(error){
          options.onExtensionIssue?.('imagen.render',error);
          pipeline.dispose();pipeline=null;camera.clearViewOffset();liveScale=0;
          if(detailed)look.environment(scene)?.then(invalidate);
          applyLight();light.update(rig.mundo);dimensions(gesture);
          select?.();renderer.render(scene,camera);
        }
      }else{select?.();renderer.render(scene,camera)}
      const present=!presented&&(!options.entrada||!revelado||revelado.estructura||now>=plazoEntrada);
      if(present)presented=true;
      revelado?.avanza();
      ({drawCalls,triangles}=renderer.info.render);
      lastCost=performance.now()-before;
      frameNumber++;malos=0;
      if(frameNumber%90===0)vigila();
      handlers.frame?.({pose:rig.pose,heading:rig.heading,project:(...p)=>rig.project(...p),
        status:nav.status,stats:info()});
      if(moved&&!gesture)moved=false;
      again=travel||!!rig.animation||rig.rotate||rig.moving||moving||(animate&&(!studio||!!changedModel))||!!pipeline?.pendiente||!!revelado?.pendiente;
      if(software||slow){
        busy=true;
        waitForDrawing(gpu,aborter.signal).then(()=>{
          if(disposed)return;
          busy=false;lastCost=performance.now()-before;
          if(present)handlers.ready?.(info());
          if(dirty||again)schedule();else settleFrame();
        });
      }else{
        // El primer cuadro no está en pantalla hasta que la gráfica compila sus
        // materiales: hasta entonces quien llama debe dejar puesto lo que había.
        if(present)waitForDrawing(gpu,aborter.signal).then(()=>{if(!disposed)handlers.ready?.(info())});
        // Sin postproceso la nitidez cede un poco antes que la fluidez.
        if(frameNumber>15&&!pipeline){
          pulse+=(dt*1000-pulse)*.06;
          if(now-tuned>900&&(pulse>21&&detailScale>.7||pulse<12.5&&detailScale<1)){
            detailScale=clamp(detailScale+(pulse>21?-.0625:.0625),.7,1);tuned=now;
          }
        }
        if(again)schedule();
        else settleFrame();
      }
    }catch(error){
      // Un cuadro malo se repite; si no hay manera, se rehace la vista.
      if(!disposed){busy=false;if(++malos<4){dirty=true;setTimeout(schedule,200)}else{active=false;handlers.issue?.(error)}}
    }
  }
  // La memoria de la gráfica se mira cada pocos segundos: si pasa del presupuesto se recorta
  // resolución interna y sombras antes de que el navegador cierre la vista.
  const tope=presupuesto();let recorte=0;
  function vigila(){
    const mb=renderer.info.memory.total/1048576;
    if(mb<tope||recorte>2)return;
    recorte++;aprieta(false);
    if(pipeline?.niveles&&pipeline.niveles.max>0){const n=pipeline.niveles;n.max--;if(n.n>n.max){n.n=n.max;dimensions(false)}}
    dirty=true;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;active=false;
    aborter.abort();
    cancelAnimationFrame(raf);clearTimeout(timer);
    resizeObserver?.disconnect();rig?.dispose();
    clearTimeout(citaVecina);vecina?.dispose();vecina=null;
    if(curva&&curvaActiva()===curva)activarCurva(null);
    revelado?.dispose();pipeline?.dispose();model?.dispose();props?.dispose();building?.dispose();destroyTree(scene);look.dispose();
    releaseDevice(gpu);
    canvas.width=canvas.height=1;
    model=props=building=pipeline=cull=revelado=null;traffic=[];
  }
  function visibility(on){
    active=Boolean(on);
    rig.active=active;
    if(!active){
      rig.release();cancelAnimationFrame(raf);clearTimeout(timer);raf=timer=0;
    }else{lastTime=0;resize();invalidate()}
  }
  function focus(name,detail={},instant=false){
    if(!active)visibility(true);
    pipeline?.cambia({fijo:true});
    return nav.focus(name,detail,instant);
  }
  function update(changes,rows){
    const before=settings;settings={...settings,...changes};
    traffic=rows;
    model.update(rows,settings);
    model.section(nav.level,nav.roof,rig.walk&&!rig.inside);
    // El sol apenas se mueve en un minuto: rehacer luz y sombras cada dos y medio
    // evita el tirón que se notaba con el reloj en marcha.
    if(!(Math.abs(settings.minute-litAt)<2.5)||['date','lighting','showCity','rain','snow','cloud','fog'].some(k=>before[k]!==settings[k])){
      litAt=settings.minute;applyLight();pipeline?.cambia();
    }
    if(nav.item)nav.item=nav.findTrain(nav.item);
    if(active)invalidate();
  }
  function seek(minute,rate){
    if(rate!==undefined)pace=rate;
    if(!model.fleet||disposed)return;
    if(Math.floor(settings.minute)!==Math.floor(minute)){
      update({minute},traffic);
    }else{
      const stage=settings.visiting&&!settings.replayKey&&Math.floor(settings.minute*(pace>5?4:12))!==Math.floor(minute*(pace>5?4:12));
      settings.minute=minute;
      if(stage){
        model.fleet.update(traffic,settings);
        if(nav.item)nav.item=nav.findTrain(nav.item);
      }
    }
    model.fleet.seek(minute);
    if(active)invalidate();
  }
  function command(name,arg){
    if(name==='disembark')return nav.disembark?.()||false;
    if(name==='aboard'){
      const moved=nav.along(arg,true);
      if(moved){pipeline?.cambia();invalidate()}
      return moved;
    }
    if(studio&&name==='journey'){
      const enable=!model.journey?.active;
      return model.setJourney(enable).then(changed=>{
        if(disposed||!changed)return false;
        if(nav.inside?.travel)focus('interior',{id:nav.inside.id},true);
        else if(enable&&!nav.inside&&model.interiors.some(v=>v.id==='cabina'))focus('cabina',{},true);
        else if(!enable&&!nav.inside&&nav.mode==='cargo')focus('front',{},true);
        applyLight();pipeline?.cambia({fijo:true});lastTime=0;invalidate();
        return true;
      });
    }
    if(studio&&name.startsWith('journey-')){
      const trip=model.journey;
      if(!trip?.active)return false;
      const result=trip.command(name.slice(8),arg);
      if(trip.clock&&['journey-seek','journey-next','journey-prev','journey-restart'].includes(name)){
        applyLight();pipeline?.cambia({fijo:true});
      }
      lastTime=0;invalidate();return result;
    }
    if(name==='cargo'&&studio){
      const payload=model.toggleCargo?.();
      if(nav.mode!=='cargo')focus(name,{},reduced());
      pipeline?.cambia({fijo:true});invalidate();return payload;
    }
    if(name==='doors'&&studio){
      const enabled=model.toggleDoors?.();
      if(nav.mode!=='doors')focus(name,{},reduced());
      invalidate();return enabled;
    }
    if(name==='pantograph'&&studio){
      const enabled=model.togglePantograph?.();
      if(nav.mode!=='pantograph')focus(name,{},reduced());
      invalidate();return enabled;
    }
    if(name==='transfer')return nav.useConnection?.(arg||nav.status.connection);
    if(name==='roof'){nav.toggleRoof();pipeline?.cambia({fijo:true});return true}
    if(name==='light'){
      preset=arg||'auto';applyLight();invalidate();return true;
    }
    if(name==='city'){model.context?.(arg);invalidate();return true}
    if(name==='north'){
      rig.go({...rig.pose,yaw:rad((layout.bearing||0)-180)-rig.giroLocal}, {walk:rig.walk,instant:reduced()});return true;
    }
    return rig.command(name);
  }
  try{
    const extra=await extraPromise;
    abort(signal);
    extra.curva=curva;
    handlers.progress?.('Preparando geometría',.48);
    await promiseFrame();
    abort(signal);
    light.day(settings,preset);
    if(extra.vestir){
      try{look.acabados=extra.vestir(look,{compacto:compact})}
      catch(error){extra.issue('acabados',error)}
    }
    if(!studio)warmEquipment(layout,extra.objetos);
    if(!studio&&extra.cargarEstacion3d){
      handlers.progress?.('Preparando la estación',.56);
      building=await loadBuilding(layout,look,settings,extra,signal);
      abort(signal);
      extra.building=building;extra.signal=signal;
      handlers.progress?.('Organizando las plantas',.72);
    }
    if(!studio&&extra.objetos){
      try{props=await equipment(layout,look,settings,traffic,extra,signal);extra.props=props}
      catch(error){extra.issue('objetos',error)}
      abort(signal);
    }
    await respira(signal);abort(signal);
    model=studio?studioModel(layout,look,settings,traffic,extra):await stationModel(layout,look,settings,traffic,extra);
    if(studio&&options.journey){
      try{await model.setJourney(true)}catch(error){extra.issue('paisaje',error)}
      abort(signal);
    }
    if(signal.aborted){model.dispose();abort(signal)}
    scene.add(model.group);
    await respira(signal);abort(signal);
    if(extra.crearImagen&&gpu.shadows&&!software&&(!slow||options.extensions?.imagen)){
      pipeline=extra.crearImagen({renderer,scene,camera,layout,model,gpu,studio,nivel:options.imageQuality});
    }
    building?.conecta?.(scene);
    // Nada se compila dentro de un cuadro: primero la maqueta, después los acabados.
    revelado=new Revelado({renderer,scene,camera,pide:invalidate,compacto:compact,
      entorno:fn=>pipeline?pipeline.comoEscena(fn):fn()});
    look.revelado=revelado;
    if(pipeline){pipeline.revelado=revelado;revelado.alAbrir=()=>pipeline?.preparaPases()}
    await respira(signal);abort(signal);
    if(!studio)cull=selectiveDrawing(model,{software:!detailed,sun:gpu.shadows?light.sun:null,hdr:!!pipeline});
    const lights=detailed&&!pipeline?look.environment(scene):null;
    const entrada=studio?null:options.entrada;
    rig=new Rig(canvas,vista,layout.bounds,{invalidate,reduced,onMove,onRotate:handlers.rotate,
      pullBack:(pose,next,pointers)=>entrada?.pullBack?.(curva?curva.poseReal(pose):pose,next,pointers),
      aisle:distance=>nav.pasea?nav.pasea(distance):nav.aboard&&!nav.aboard.seats&&nav.along(distance),
      onPick:(x,y,twice)=>nav.pick(x,y,twice),
      walk:(x,z,p)=>nav.avanza?nav.avanza(x,z,p):nav.walkDelta?.(x,z,p)});
    if(curva){rig.curva=curva;rig.lente=camera}
    nav=studio?new StudioNavigation(layout,model,rig,handlers):new Navigation(layout,model,rig,handlers);
    if(!studio)nav.canAnimateLift=()=>!reduced()&&settings.animate!==false&&!software;
    resize();
    const pedida=entrada?.pose?.(),start=curva&&pedida?curva.posePlano(pedida):pedida;
    const firstView=start?'exterior':options.focus||(studio&&options.journey?'cabina':'home');
    const detalle=options.lugar?{lugar:options.lugar,level:layout.byId.get(options.lugar.level),landing:studio?null:options.lugar}:{};
    const pendingFocus=!focus(firstView,detalle,true);
    if(pendingFocus)focus('home',{},true);
    if(start){
      rig.lens();rig.zoomMax=Math.max(rig.zoomMax,start.range*1.6);
      rig.go(start,{instant:true});
    }
    if(extra.crearCiudad&&!studio)model.context(options.showCity===true);
    handlers.progress?.('Ajustando la luz',.79);
    await maxWait(Promise.allSettled([...look.pending,lights]),options.embedded?40:2400);
    if(pendingFocus&&!focus(firstView,detalle,true)&&studio){
      // On a slow connection the lightweight train can become interactive
      // before its detailed carriage is ready. Respect a camera the user
      // has deliberately changed in the meantime.
      const startMode=nav.mode,version=moveVersion;
      model.ready.then(()=>{
        if(!disposed&&active&&!signal.aborted&&version===moveVersion&&nav.mode===startMode)
          focus(firstView,detalle,true);
      });
    }
    abort(signal);
    applyLight();
    resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas);
    document.addEventListener('visibilitychange',()=>{lastTime=0;invalidate()},{signal:aborter.signal});
    // Mientras se ve la maqueta del mapa, los materiales que llenan el encuadre y los
    // pases de imagen se compilan a trozos. El primer cuadro sale ya vestido.
    if(entrada&&!software){
      dimensions(false);updateVisible();rig.tick(.016,performance.now());
      if(pipeline)scene.background=null;
      await maxWait(Promise.all([pipeline?.preparaPases(),revelado.prepara(.05,signal)]),5000);abort(signal);
    }else if(pipeline){
      scene.background=null;await maxWait(pipeline.preparaPases(),4000);abort(signal);
    }
    if(perdida)throw perdida;
    listoYa=true;
    plazoEntrada=performance.now()+1500;
    loaded=true;invalidate();
    look.abierto=true;for(const f of look.alAbrir.splice(0))Promise.resolve().then(f).catch(error=>extra.issue?.('jardin',error));
    // La estación de al lado entra cuando esta ya está vestida.
    if(!studio&&PAREJAS[layout.id]){
      const busca=()=>{
        if(disposed)return;
        if(revelado?.pendiente){citaVecina=setTimeout(busca,600);return}
        traerVecina({layout,model,settings,extra,rig,signal:aborter.signal,invalidate,noche:look.night})
          .then(v=>{if(disposed){v?.dispose();return}vecina=v;if(v){v.dia(light.data.daylight,light.data);invalidate()}})
          .catch(error=>{if(!disposed)extra.issue?.('vecina',error)});
      };
      citaVecina=setTimeout(busca,1600);
    }
    return {
      // Vuelo hasta la otra estación antes de abrirla.
      async aVecina(){
        if(!vecina||rig.inside)return;
        const [x,z]=vecina.centro,yaw=rig.pose.yaw+vecina.rumbo;
        rig.go({x,y:layout.main.y+3,z,range:Math.max(90,vecina.radio*.9),yaw,tilt:.5},{duration:1300});
        invalidate();await new Promise(r=>setTimeout(r,reduced()?0:1250));
      },
      sounds(running){
        const list=model?.fleet?.sounds?.(running);if(!list)return null;
        const c=rig.camera,e=c.matrixWorld.elements;
        return {ojo:c.position.toArray(),derecha:[e[0],e[1],e[2]],trenes:list,ritmo:pace,dentro:nav?.inside?nav.item?.key||true:nav?.abordo?.item?.key||null};
      },
      engine,detailed,software,slow,info,model,layout,rig,nav,
      get status(){return nav.status},get preset(){return preset},
      get hasCity(){return !!extra.crearCiudad},
      command,focus,update,seek,dispose,visibility,invalidate,revelado:()=>revelado,
      key:(code,down)=>rig.key(code,down),
      project:(x,y,z)=>rig.project(x,y,z)
    };
  }catch(error){dispose();throw error}
}
