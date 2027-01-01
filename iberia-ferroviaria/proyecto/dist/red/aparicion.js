// El mapa y el visor comparten plano, geometría urbana y sistema de coordenadas.
// No se detiene el mapa ni se cede la entrada hasta que hay un primer cuadro.
import {file,clamp,project,mix} from './geo.js';
import {District} from './barrio.js';
import {StationBuilder} from './preparador.js';
import {Survey,threshold,smooth} from './enlace.js';
import {resolveStation,simulateTraffic,stationName} from '../estaciones/layout.js';
import {faseDe} from '../estaciones/obras.js';
import {PAREJAS} from '../estaciones/parejas.js';
import {justa} from '../complementos/memoria.js';
import {toca} from '../complementos/turno.js';
import {reparte} from './turno-acceso.js';
import {ib} from './ui.js';
let pack=null;
export const engine=()=>pack||=Promise.all(['complementos/estaciones3d','estaciones','complementos/objetos','complementos/imagen','complementos/personas','complementos/acabados',
  'complementos/trenes','complementos/ciudad','complementos/estaciones','complementos/jardin'].map(f=>import(file(f+'/index.js'))).concat(import(file('estaciones/renderer.js')))).catch(()=>{pack=null});
// Las descargas de una visita que aún no se ha pedido ceden el sitio al
// gesto. No se envían diez modelos juntos a competir con las calles.
export function precalienta(atlas){
  if(navigator.connection?.saveData||!atlas.style.auto3d)return;
  const {signal}=atlas.abort;
  let timer=0,handle=0,modules;
  const jobs=[
    async()=>{modules=await engine()},
    ()=>modules?.[0].materialesComunes?.(),
    ...['banco-anden','banco-vestibulo','papelera','monitor-colgado','teleindicador','reloj-doble',
        'escalera-mecanica','ascensor','torno-paso','expendedora-tenfe'].map(id=>()=>modules?.[2].modelo?.(id))
  ];
  const schedule=delay=>{
    if(signal.aborted||!jobs.length)return;
    timer=setTimeout(()=>{
      if(window.requestIdleCallback)handle=requestIdleCallback(step,{timeout:1600});
      else step();
    },delay);
  };
  const step=async()=>{
    if(signal.aborted||navigator.connection?.saveData||!atlas.style.auto3d)return;
    if(document.hidden||atlas.hidden||atlas.quick||atlas.animation||atlas.pointer.size||
       atlas.ink.job||atlas.approach.entry||performance.now()-atlas.inkAt<425)return schedule(460);
    try{await jobs.shift()()}catch{}
    schedule(42);
  };
  signal.addEventListener('abort',()=>{
    clearTimeout(timer);
    if(handle)window.cancelIdleCallback?.(handle);
  },{once:true});
  schedule(3100);
}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const next=()=>new Promise(r=>requestAnimationFrame(r));
const pieces=()=>Promise.all([import('./maqueta.js'),import('./relieve-urbano.js'),import('../complementos/ciudad/index.js')]);
const now=()=>performance.now();

// La salida usa el mismo eje óptico. Al invertir el gesto no se vuelve a
// solicitar una estación cancelada mientras siga bajo el cursor.
export class Approach {
  constructor(atlas){
    this.district=new District(atlas.streetChange,atlas.ink.press,()=>atlas.surface.dark>.42);
    atlas.streets.district=this.district;
    this.atlas=atlas;this.tile=null;this.entry=null;this.compact=justa();
    this.builder=new StationBuilder(this.compact);
    const el=this.canvas=document.createElement('canvas');
    el.className='urban-relief';el.setAttribute('aria-hidden','true');
    el.width=el.height=1;el.hidden=true;atlas.canvas.canvas.before(el);
  }
  clear(){
    if(this.tile)this.district.cancel();
    this.tile?.ctrl.abort();this.tile?.warm?.abort();this.tile=null;
    this.atlas.refreshInk=true;
    this.canvas.hidden=true;
    this.scene?.clear();
    cancelAnimationFrame(this.frame);this.frame=0;
    this.ink(1);
  }
  ink(opacity){
    const a=this.atlas;
    const value=opacity===1?'':opacity.toFixed(3);
    if(a.top.canvas.style.opacity!==value)a.top.canvas.style.opacity=value;
    a.ink.opacity();
  }
  dispose(){
    this.district.dispose();this.clear();this.builder.stop();this.scene?.dispose();this.canvas.remove();
    this.entry?.abort.abort();this.entry=null;
  }
  // Descarga una única zona. El plano y la playa se reutilizan en openStation.
  prepare(plan){
    const date=this.atlas.data.s?.date,prev=this.tile;
    if(prev?.id===plan.id&&!prev.ctrl.signal.aborted&&(!prev.obra||faseDe(prev.obra,date)===prev.fase))return prev;
    this.clear();
    const ctrl=new AbortController(),{signal}=ctrl;
    const t=this.tile={id:plan.id,plan,ctrl};
    const fail=e=>{if(!signal.aborted)console.warn('Entorno de '+plan.name,e.message)};
    t.periphery=this.district.seek(plan.id);
    const modules=pieces();
    const builder=this.builder;
    builder.warm();
    const compact=this.scene?.compact??(this.compact||this.atlas.surface.software||this.atlas.opts?.graphics==='flat');
    t.plano=resolveStation({station:plan.id,date},signal);
    t.plano.then(({layout})=>{
      if(signal.aborted)return;
      t.obra=layout.obra;t.fase=layout.fase;
      t.survey=new Survey(layout);
      builder.open(layout,signal);
      t.yard=builder.run(signal,'yard');
      t.shell=builder.run(signal,'station');
      t.buildings=builder.run(signal,'city',{compact});
      if(layout.fase&&layout.piezas?.length)t.site=builder.run(signal,'works');
      // El visor puede empezar antes que la maqueta. Los dos reciben la
      // misma hoja aunque termine de llegar con la cámara ya en vuelo.
      if(!this.district.attach(layout,t.survey)&&t.periphery){
        const ready=t.periphery.ready.then(()=>!signal.aborted&&this.district.attach(layout,t.survey));
        Object.defineProperty(layout,'districtReady',{value:ready,configurable:true});
        ready.finally(()=>{delete layout.districtReady});
      }
      if(this.entry?.tile===t)this.fly(this.entry);
    }).catch(()=>{});
    // El volumen y el barrio pueden terminar en cualquier orden.
    t.relieve=Promise.all([modules,t.plano]).then(async([[,,city],{layout}])=>{
      const prepared=await t.buildings;
      if(signal.aborted)return null;
      if(!prepared)return city.leerCiudad(layout,signal);
      t.block=prepared.block;t.prepared=true;
      t.buildings=null;
      return city.recibirCiudad(layout,compact,prepared);
    }).catch(e=>{fail(e);return null});
    const other=PAREJAS[t.id];
    if(other&&!navigator.connection?.saveData){
      t.vecina=resolveStation({station:other,date},signal).catch(()=>null);
    }
    const exterior=Promise.all([modules,t.plano]).then(async([[m],{layout}])=>{
      const batch=await t.shell;
      t.shell=null;
      return signal.aborted?null:batch||m.hull(t.id,signal,layout);
    }).catch(fail);
    Promise.all([modules,t.plano]).then(async([[m,{Town}],{layout}])=>{
      await reparte(signal);
      if(signal.aborted)return;
      if(!this.scene){
        if(!this.atlas.surface.software&&this.atlas.opts?.graphics!=='flat'){
          try{
            const scene=new Town(this.canvas,this.compact);
            if(!scene.soft)this.scene=scene;
            else{
              const next=this.canvas.cloneNode();this.canvas.replaceWith(next);this.canvas=next;
              scene.dispose();
            }
          }catch{
            const next=this.canvas.cloneNode();this.canvas.replaceWith(next);this.canvas=next;
          }
        }
        if(!this.scene){
          const {CanvasTown}=await import('./maqueta-cpu.js');
          if(signal.aborted)return;
          this.scene=new CanvasTown(this.canvas);
        }
      }
      const scene=this.scene;
      const late=layout.districtReady;
      const sheet=await builder.paper(signal,layout,scene);
      if(signal.aborted){sheet?.image.close?.();return}
      scene.paper(layout,t.survey,sheet);
      late?.then(async painted=>{
        if(!painted||signal.aborted)return;
        // Deja responder a la rueda aun si el papel ha tardado en llegar.
        await reparte(signal);
        if(signal.aborted||!layout.district?.image.width)return;
        const fresh=await builder.paper(signal,layout,scene);
        if(signal.aborted){fresh?.image.close?.();return}
        scene.replacePaper(layout,t.survey,fresh);this.refresh();
      }).catch(fail);
      await reparte(signal);if(signal.aborted)return;
      const yard=await t.yard;t.yard=null;
      if(signal.aborted)return;
      scene.batch('yard',yard||m.yard(layout));
      t.start=now();this.atlas.refreshInk=true;this.atlas.schedule();
      await reparte(signal);
      if(signal.aborted)return;
      const station=async()=>{
        const hull=await exterior;await reparte(signal);if(signal.aborted)return;
        scene.batch('station',hull||m.massing(layout));
        t.hull=!!hull;t.station=now();this.refresh();
      };
      const works=async()=>{
        const site=await t.site;t.site=null;
        if(signal.aborted)return;
        const batch=site||await m.works(layout,signal).catch(fail);
        if(!batch||signal.aborted)return;
        scene.batch('works',batch);t.works=layout.fase;this.refresh();
      };
      const city=async()=>{
        await t.relieve;if(signal.aborted)return;
        const block=t.prepared&&scene.compact===compact?t.block:await m.blocks(layout,t.relieve,scene.compact,signal);
        t.block=null;
        if(signal.aborted||!block)return;
        await reparte(signal);if(signal.aborted)return;
        scene.batch('city',block);t.blocks=block.count;t.city=now();this.refresh();
      };
      const trees=async()=>{
        const group=await m.grove(layout,t.relieve,scene.compact,signal,date);
        if(signal.aborted||!group)return;
        scene.batch('trees',group);t.trees=group.count;t.groveAt=now();this.refresh();
      };
      const pair=async()=>{
        if(!t.vecina)return;
        const twin=await t.vecina;
        if(!twin||signal.aborted)return;
        let pair=await builder.pair(signal,twin.layout);
        if(signal.aborted)return;
        if(!pair){
          const [shell,site]=await Promise.all([m.hull(other,signal,twin.layout).catch(fail),m.works(twin.layout,signal).catch(fail)]);
          if(signal.aborted)return;
          pair=m.paired(layout,twin.layout,shell,site);
        }
        await reparte(signal);if(signal.aborted)return;
        scene.batch('other',pair);t.pair=other;this.refresh();
      };
      t.stock=({minute,date,...data})=>{
        if(signal.aborted)return;
        t.sky=m.sky(layout,{minute,date,...data});
        const rows=simulateTraffic(layout,{...data,minute,date});
        const train=m.stock(layout,rows,minute,date,scene.compact?6:9);
        scene.batch('trains',train);t.trains=train.indices.length;this.refresh();
      };
      if(t.board)t.stock(t.board);
      await Promise.all([station(),city(),pair(),works(),trees().catch(fail)]);
      if(!signal.aborted)t.complete=true;
    }).catch(fail);
    return t;
  }
  // Evita descargar interiores al sobrevolar España o editar una línea.
  observe(){
    if(this.entry||this.returning)return;
    const a=this.atlas,c=a.cam,gate=threshold(c);
    if(!a.style.auto3d||a.data.focus?.planning||c.scale<Math.min(62,gate*.31)){
      if(this.tile)this.clear();
      if(c.scale>18&&a.style.streets!==false&&a.style.layer!=='aerial'){
        const plan=a.closest(...(this.cursor||[c.cx,c.cy]),Math.min(246,c.w*.42));
        if(plan&&a.style.auto3d&&!a.data.focus?.planning&&!navigator.connection?.saveData)this.builder.warm();
        else this.builder.cool();
        this.district.seek(plan?.id);
      }else{this.district.cancel();this.builder.cool()}
      this.skip=null;return;
    }
    const focus=this.cursor||[c.cx,c.cy];
    const plan=a.closest(...focus,Math.max(145,Math.min(c.w,c.h)*.39));
    if(!plan){
      this.district.cancel();this.builder.cool();
      if(this.tile)this.clear();
      this.skip=null;return;
    }
    if(this.skip){
      const pan=this.skip;
      if(Math.hypot(pan.x-c.x,pan.y-c.y)*c.scale<Math.min(c.w,c.h)*.36)return;
      this.skip=null;
    }
    if(navigator.connection?.saveData&&c.scale<gate*.73)return;
    const t=this.prepare(plan);
    if(!t.warm&&c.scale>=gate*.72&&!navigator.connection?.saveData){
      t.warm=new AbortController();
      const {signal}=t.warm;
      engine().then(m=>{
        if(!signal.aborted&&this.entry?.tile!==t)return m?.[0].precarga(t.id,signal);
      }).catch(()=>{});
    }
  }
  refresh(){
    if(this.frame)return;
    this.frame=requestAnimationFrame(()=>{this.frame=0;this.paint()});
  }
  paint(){
    const a=this.atlas,t=this.tile,c=a.cam;
    if(!t?.start||a.disposed||a.hidden)return false;
    const time=now(),gate=threshold(c),e=this.entry;
    const fade=smooth((c.scale-Math.min(60,gate*.30))/(gate*.63));
    const k=phase=>reduced()?1:clamp(phase,0,1);
    const age=t.start?time-t.start:0;
    const phase=e?.phase??this.returning?.phase??0;
    const sun=t.sky;
    const growth={
      sun,
      yard:k(age/490),
      city:t.city?k((time-t.city)/925)*(.26+.74*fade):0,
      trees:t.groveAt?k((time-t.groveAt)/780)*(.26+.74*fade):0,
      station:t.station?k((time-t.station)/990)*(.52+.48*fade):0
    };
    const dark=sun?mix(a.surface.dark,sun.night,smooth(phase)):a.surface.dark;
    if(!this.scene.draw(c,phase,dark,growth,a.quick&&phase<1)){
      this.refresh();
      return t.drawnPhase===1&&phase===1;
    }
    // Sólo ocultamos el mapa cuando la cámara y el fotograma coinciden.
    // El gesto de salida recupera la cartografía ya en el primer cuadro,
    // aunque la maqueta aún conserve la perspectiva de la visita.
    const shown=Math.min(phase,this.scene.visiblePhase??phase);
    const alpha=k(age/360)*Math.max(fade,shown);
    this.canvas.hidden=false;
    this.canvas.style.opacity=alpha.toFixed(3);
    this.ink(1-smooth(shown*1.14)*(1-(this.scene.exposed||0)));
    t.drawnPhase=this.scene.pending?Math.min(shown,.999):shown;
    if(this.scene.pending||!reduced()&&(age<500||t.city&&time-t.city<930||
        t.groveAt&&time-t.groveAt<785||t.station&&time-t.station<995))this.refresh();
    return shown>.998&&alpha>.997&&!this.scene.exposed;
  }
  // Recorta sólo la infraestructura de la tinta. Los nombres, los hitos y
  // los trenes se siguen pintando encima en su propia posición geográfica.
  cut(ctx,c){
    const t=this.tile;if(!t?.start)return;
    const s=t.survey,{x,z}=s.bounds,[u,v]=c.xy(...s.map(x,z));
    const r=Math.min(1950,this.scene.span)*c.scale/s.k;
    const opacity=smooth((c.scale-Math.min(60,threshold(c)*.30))/(threshold(c)*.63));
    if(!opacity)return;
    ctx.save();ctx.translate(u,v);ctx.scale(1,c.ct);
    ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=opacity;
    const wash=ctx.createRadialGradient(0,0,r*.26,0,0,r*.485);
    wash.addColorStop(0,'black');wash.addColorStop(.38,'rgba(0,0,0,.92)');wash.addColorStop(1,'transparent');
    ctx.fillStyle=wash;ctx.fillRect(-r*.5,-r*.5,r,r);
    ctx.restore();
  }
  // Se llama también en los cuadros rápidos donde la tinta sólo se desplaza.
  draw(){
    this.observe();
    return this.paint();
  }
  start(plan,mount,close,automatic){
    const a=this.atlas,c=a.cam;
    const reverse=this.tile?.id===plan.id&&this.tile.complete&&this.returning;
    this.returning=null;this.skip=null;
    a.interrupt();a.ink.finish();a.click=null;a.overlay.hidden=true;
    const tile=this.prepare(plan),abort=new AbortController();
    const e=this.entry={tile,close,mount,automatic,abort,original:reverse?.original||c.state(),phase:reverse?.phase||0,extra:1,last:0};
    const root=a.el.parentElement;e.locked=[];
    root.classList.add('approaching');
    for(const n of root.children)if(n!==a.el&&!n.inert){n.inert=true;e.locked.push(n)}
    mount.inert=true;mount.classList.add('blending');
    const back=document.createElement('div');back.className='atlas-return';
    back.innerHTML=ib('back-to-map','Volver al mapa','arrow-left');
    const heading=document.createElement('div'),title=document.createElement('b'),subtitle=document.createElement('small');
    title.textContent=stationName(plan.name);
    subtitle.textContent='Vista general';
    heading.append(title,subtitle);back.append(heading);
    back.querySelector('button').onclick=()=>close({reverse:true});
    document.body.append(back);e.back=back;
    a.el.focus({preventScroll:true});
    window.addEventListener('keydown',event=>{
      if(e.live||event.altKey||event.metaKey||event.ctrlKey)return;
      if(event.key==='Escape'){event.preventDefault();close({reverse:true})}
      if(event.key==='-'||event.key==='PageDown'){event.preventDefault();this.zoom(.76)}
      if(event.key==='+'||event.key==='='||event.key==='PageUp'){event.preventDefault();this.zoom(1.37)}
    },{signal:abort.signal,capture:true});
    if(tile.survey)this.fly(e);
    else if(!automatic){
      // Incluso mientras llega el plano ya podemos volar a la coordenada del catálogo.
      const [x,y]=project([plan.lon,plan.lat]);
      this.travel(e,{x,y,bearing:c.bearing,pitch:c.pitch,scale:threshold(c)*.72,cxRatio:.5,cyRatio:.5},900,false);
    }
    return {
      plano:tile.plano,relieve:tile.relieve,vecina:tile.vecina,
      traffic:options=>{tile.board=options;tile.stock?.(options)},
      pose:()=>!e.live&&this.entry===e&&tile.survey?tile.survey.pose(e.goal?{...e.goal,w:c.w,h:c.h}:c):null,
      leavePlan:pointers=>{
        if(this.entry!==e||!e.live)return false;
        close({reverse:true,pointers:new Map(pointers)});return true;
      },
      pullBack:(pose,next,pointers)=>{
        if(this.entry!==e||!e.live||!tile.survey)return false;
        const limit=focalRange(c,tile.survey,e);
        if(next<limit)return false;
        close({reverse:true,pose,next,pointers:new Map(pointers)});return true;
      }
    };
  }
  fly(e){
    const c=this.atlas.cam,s=e.tile.survey;
    const dest=s.approach(c);
    e.baseScale=dest.scale;
    dest.scale=clamp(Math.max(c.scale,dest.scale)*e.extra,threshold(c)*1.12,c.maxScale);
    this.travel(e,dest,e.automatic?850:clamp(600+145*Math.log(Math.max(1,dest.scale/c.scale)),740,1580),true);
  }
  travel(e,goal,duration,finish){
    const a=this.atlas,c=a.cam,start=now(),from=c.state(),was=e.phase;
    a.interrupt();e.goal=goal;e.done=false;
    // Interpolar el desplazamiento en píxeles impide barrer kilómetros
    // hacia un lado al entrar desde un mapa de toda la península.
    const step=time=>{
      if(this.entry!==e||a.disposed)return;
      toca(70);
      const f=reduced()?1:clamp((time-start)/duration,0,1),t=smooth(f);
      const scale=Math.exp(mix(Math.log(from.scale),Math.log(goal.scale),t));
      const d=(1-t)*Math.min(1,from.scale/scale);
      const dest={scale,x:goal.x+(from.x-goal.x)*d,y:goal.y+(from.y-goal.y)*d};
      for(const k of ['cxRatio','cyRatio','pitch','bearing'])dest[k]=mix(from[k],goal[k],t);
      c.assign(dest);
      if(finish)e.phase=was+(1-was)*smooth(clamp((c.scale/threshold(c)-.65)/.95,0,1)*t);
      if(f>=1&&finish){e.phase=1;e.done=true}
      if(f<1)a.rollingFrame();
      else{a.quick=false;a.schedule(true)}
      a.animation=f<1?requestAnimationFrame(step):0;
    };
    a.animation=requestAnimationFrame(step);
  }
  // Recibe rueda, botones, teclado y las dos direcciones de un pellizco.
  drag(dx,dy,rotate){
    toca();
    const e=this.entry,s=e?.tile.survey;
    if(!s||e.live)return;
    const c=this.atlas.cam,goal={...e.goal};
    if(rotate){
      goal.bearing-=dx*.006;goal.pitch=clamp(goal.pitch+dy*.0045,.035,1.15);
    }else{
      const p=s.pose({...goal,w:c.w,h:c.h});
      const ray=s.ray(c,p,c.w/2-dx,c.h/2-dy);
      Object.assign(goal,s.center(p,ray.x,ray.z));
    }
    e.last=now();this.travel(e,goal,clamp(54+390*(1-e.phase),54,444),true);
  }
  zoom(mult,px,py){
    toca(220);
    const e=this.entry,c=this.atlas.cam;
    // Un trackpad envía decenas de fracciones de rueda. Se acumulan sobre el
    // destino en curso para no cortar la transición con el segundo impulso.
    if(!e&&this.returning){
      if(mult<=1&&!this.returning.released){
        this.returning.scale=Math.max(c.minScale,this.returning.scale*mult);
        return true;
      }
      if(mult>1&&this.tile?.complete&&this.returning.phase>0&&this.atlas.style.auto3d&&
        !this.atlas.data.focus?.planning&&c.scale*mult>=threshold(c)){
        // Si el dedo cambia de dirección a mitad de la salida sigue habiendo
        // una maqueta válida a la vista. No se vuelve a erigir desde cero.
        this.atlas.events.visit?.(this.tile.plan,'atlas');
        if(this.entry)return this.zoom(mult,px,py);
      }
    }
    if(!e||e.live){
      if(!e&&mult<1&&this.tile?.warm){
        this.tile.warm.abort();this.tile.warm=null;this.skip=c.state();
      }
      return false;
    }
    if(mult<.99999){
      e.close({reverse:true,factor:mult});return true;
    }
    if(mult>1){
      e.last=now();
      if(!e.tile.survey)e.extra=Math.min(3,e.extra*mult);
      else{
        const goal={...e.goal,scale:clamp(e.goal.scale*mult,c.minScale,c.maxScale)};
        if(Number.isFinite(px)&&Number.isFinite(py)&&e.phase>.22){
          const s=e.tile.survey,p=s.pose({...e.goal,w:c.w,h:c.h});
          const q=s.ray(c,p,px,py),u=e.phase*(1-e.goal.scale/goal.scale);
          Object.assign(goal,s.center(p,u*q.x,u*q.z));
        }
        this.travel(e,goal,clamp(110+470*(1-e.phase),110,580),true);
      }
    }
    return true;
  }
  async reveal(api){
    const a=this.atlas,e=this.entry;
    if(!e)return;
    if(api.mode==='plan'&&e.automatic){
      // Si no hay aceleración se puede seguir explorando el exterior en
      // tres dimensiones. El diagrama se abre sólo si lo pide el viajero.
      const option=document.createElement('button');
      option.type='button';option.className='btn';option.textContent='Ver plano';
      e.back.append(option);
      await new Promise(resolve=>{
        option.onclick=resolve;e.abort.signal.addEventListener('abort',resolve,{once:true});
      });
      if(this.entry!==e)return;
    }
    // No se roba la captura al dedo que aún está en el mapa.
    for(;;){
      await next();
      if(this.entry!==e)return;
      if(e.done&&!a.pointer.size&&now()-e.last>75){
        if(e.tile.start&&e.tile.drawnPhase!==1&&this.scene&&!this.scene.gl?.isContextLost()){
          this.paint();continue;
        }
        const moved=api.align?.(e.tile.survey.pose(a.cam));
        if(!moved)break;
        const frame=api.info().frames,start=now();
        while(this.entry===e&&now()-start<1800&&api.info().frames===frame)await next();
      }
    }
    if(this.entry!==e)return;
    e.live=true;e.back.remove();a.el.parentElement.inert=true;
    e.mount.inert=false;e.mount.classList.remove('blending');
    a.setHidden(true);
    e.mount.querySelector('.estaciones-viewer')?.shadowRoot?.querySelector('canvas:not([hidden])')?.focus({preventScroll:true});
  }
  end(back={}){
    const e=this.entry;if(!e)return;
    this.entry=null;e.abort.abort();this.district.cancel();
    if(!e.tile.complete)e.tile.ctrl.abort();
    e.tile.warm?.abort();e.tile.warm=null;e.back.remove();
    const a=this.atlas,c=a.cam,root=a.el.parentElement;
    a.interrupt();
    this.cursor=this.preferred=null;
    root.inert=false;root.classList.remove('approaching');
    for(const n of e.locked){
      n.inert=false;
      if(!reduced()&&n.matches('.cockpit,.sheet,#floater')&&!n.hidden)n.animate?.([{opacity:0},{opacity:1}],{duration:245,easing:'ease-out'});
    }
    if(a.hidden)a.setHidden(false);
    const s=e.tile.survey;
    if(back.pose&&s)c.assign(s.atlas(c,back.pose));
    this.skip=c.state();
    if(back.pointers?.size>1)a.adopt(back.pointers);
    if(back.reverse||e.automatic){
      const start=now(),from=c.state(),scale=Math.min(from.scale*(back.factor||.92),threshold(c)*.77);
      const state=this.returning={phase:e.phase,scale:Math.max(c.minScale,scale),original:e.original};
      const duration=reduced()?0:back.pointers?.size>1?185:495;
      const step=time=>{
        if(this.entry||this.returning!==state||a.disposed)return;
        toca(90);
        const f=duration?smooth((time-start)/duration):1;
        state.phase=e.phase*(1-f);
        c.assign({scale:Math.exp(mix(Math.log(from.scale),Math.log(state.scale),f)),pitch:mix(from.pitch,e.original.pitch,f),
          cxRatio:mix(from.cxRatio,e.original.cxRatio,f),cyRatio:mix(from.cyRatio,e.original.cyRatio,f)});
        if(f<1)a.rollingFrame();
        a.animation=f<1?requestAnimationFrame(step):0;
        if(f===1){this.returning=null;a.settle()}
      };
      if(!this.paint())a.draw();
      a.animation=requestAnimationFrame(step);
    }else{
      c.assign(e.original);this.clear();a.settle();
    }
    a.el.focus({preventScroll:true});
  }
  interrupt(){
    const state=this.returning,a=this.atlas;
    if(!state||state.released)return;
    if(a.disposed||a.hidden||reduced()||!state.phase){this.returning=null;return}
    // Arrastrar durante la vuelta entrega inmediatamente la cámara al
    // usuario. Se desvanece sólo la perspectiva, sin saltar de escala.
    state.released=true;
    const start=now(),phase=state.phase;
    const step=time=>{
      if(this.returning!==state||a.disposed||a.hidden)return;
      const f=clamp((time-start)/175,0,1);
      state.phase=phase*(1-smooth(f));
      if(f<1)requestAnimationFrame(step);
      else this.returning=null;
      a.schedule(true);
    };
    requestAnimationFrame(step);
  }
}
function focalRange(c,s,e){
  // Permite recorrer el edificio de cerca y volver a la red al rebasar
  // su encuadre general incluso en una ficha pequeña o en vertical.
  const gate=Math.max(1.04*threshold(c),e.baseScale*.86);
  return s.pose({...c,scale:gate}).range;
}
