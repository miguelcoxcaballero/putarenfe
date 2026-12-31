import * as T from './vendor/three.js';
import {Batch,span,centers} from './geometry.js';
import {normalise,rad,clamp} from './layout.js';
import {displayedProduct} from './liveries.js';
import {stockFor,makeTrain} from './train.js';
import {orbitPose,pose} from './controls.js';
import {signBox} from './infrastructure.js';
import {trainViews,cabinPose,interiorAt} from './carriage.js';

const rails=0x9a968d,steel=0x48535a,chrome=0xc4c6c3,light=0xfff0ce;
const displayGauge=v=>v.width<2.6?1000:['ave','avlo','avant','iryo','ouigo'].includes(v.family)?1435:1668;
export function studioLayout(options){
  const {length}=stockFor(options,options.date,Infinity);
  return normalise({
    id:'studio',city:'studio',name:displayedProduct(options.product,options.date),lat:options.lat,lon:options.lon,
    kind:'through',tier:'studio',style:'studio',
    levels:[{id:'P0',name:'Material rodante',y:0}],
    tracks:[{n:'1',x:0,z0:-4,z1:length+4,level:'P0',through:true}],
    halls:[{x:0,z:length*.5,w:23,d:length+34,h:13,name:'Sala de material',level:'P0',style:'studio'}]
  });
}

function trackBed(b,L,v){
  const mid=L*.5,d=L+48;
  b.floor(0,-.209,mid,650,650,0xf5f2ec,'granite');
  b.box(0,-.186,mid,3.717,.064,d,0x646665,'paint');
  const g=displayGauge(v)/2000+.0365;
  for(const s of [-1,1]){
    b.box(s*g,-.128,mid,.155,.037,d,0x5e4937,'rail');
    b.box(s*g,-.067,mid,.051,.098,d,0x654b3f,'steel');
    b.box(s*g,-.02,mid,.071,.044,d,0xd7d8d6,'metal');
    b.box(s*1.867,-.145,mid,.057,.154,d,0x767774,'aluminium');
    b.floor(s*2.32,-.183,mid,.096,d,0xd8af4b,'paint');
    b.floor(s*2.47,-.183,mid,.021,d,0xf6f2df,'paint');
    b.floor(s*4.68,-.184,mid,.034,d,0x7d817e,'paint');
    for(let i=0;i<Math.floor(d);i++){
      const z=-24+i;
      const big=i%5===4,w=big?.171:.077;
      b.floor(s*(4.68-w*.5),-.176,z,w,.025,0x424e52,'flat');
    }
    for(let z=0;z<L+.01;z+=10){
      b.floorLabel(s*4.217,-.169,z,.451,.319,String(z)+' m',
        {bg:'#6b7273',fg:'#f0f3ed',fontSize:.571,weight:570});
    }
  }
  centers(-24,L+24,.646,(z)=>{
    b.box(0,-.142,z,2.52,.087,.237,0xb1aea5,'paint');
    if(b.detailed&&z<32)for(const s of [-1,1]){
      b.box(s*g,-.106,z,.429,.083,.176,0x4c4945,'steel');
      for(const q of [-1,1])b.column(s*g+q*.134,-.048,z,.031,.061,0x8e8272,'metal','tube');
    }
  });
  // Contact shadows under the bogies and underfloor equipment remain
  // visible in the non-shadow-mapped path used on battery-limited devices.
  for(let z=1.8;z<L;z+=7.8)b.contact(0,-.057,z,5.77,14.4,1);
}

function glassShed(b,L){
  const d=L+46,mid=L*.5,width=33.2,h=11.6;
  b.at(0,0,mid,0,()=>{
    b.box(0,h+.147,0,width,.302,d,0x838785,'paint');
    for(const s of [-1,1]){
      const x=s*width*.5;
      b.wall(x,1.52,0,d,3.501,0x9a9a94,'concrete',s*Math.PI*.5);
      b.wall(x,7.44,0,d,8.391,0x80a1af,'skylight',s*Math.PI*.5);
      b.box(x,3.311,0,.409,.354,d,0x334651,'steel');
      for(let y=4.91;y<h;y+=1.797)b.box(x,y,0,.117,.127,d,0x607079,'steel');
      b.box(0,5.49,s*d*.5,width,11.337,.23,0xa9aea9,'paint');
      b.box(0,2.76,s*d*.5-s*.251,6.712,5.548,.147,0x485059,'metal');
      span(.212,5.383,.293,y=>b.box(0,y,s*d*.5-s*.336,6.641,.037,.067,0x8a8f92,'aluminium'));
      signBox(b,0,6.931,s*d*.5-s*.428,5.473,.921,'ten fe',s===1?Math.PI:0,
        {bg:'#5b1547',fg:'#fffaf3',style:'logo'},false);
      for(const k of [-1,1])b.box(k*8.46,8.226,s*d*.5-s*.241,8.056,4.379,.161,0x889da7,'window');
    }
    span(-d*.5,d*.5,3.142,(z,i)=>{
      for(const s of [-1,1]){
        const x=s*width*.5;
        b.box(x,7.532,z,.084,h-3.432,.093,steel,'steel');
        if(!(i%3)){
          b.box(x-s*.184,h*.5,z,.377,h,.416,steel,'steel');
          b.box(x-s*.242,1.182,z,.54,2.4,.51,0xc0ad72,'paint');
          b.beam([x-s*.324,6.88,z],[x*.647,h-.68,z],.314,.312,steel);
        }
      }
      if(!(i%3)){
        b.box(0,h-.542,z,width-.502,.514,.421,steel,'steel');
        b.box(0,h-1.071,z,width-.456,.221,.209,chrome,'aluminium');
        for(const s of [-1,1]){
          b.box(s*6.375,h-1.324,z,8.327,.171,.387,steel,'metal');
          b.box(s*6.375,h-1.436,z,8.161,.052,.281,light,'light');
        }
      }
    });
    for(const x of [-10.63,-3.826,3.826,10.63]){
      b.box(x,h-.324,0,.285,.368,d,0x788385,'steel');
      b.box(x,h-.56,0,.144,.069,d,0xf4f1de,'light');
    }
  });
}
function studioBackdrop(b,L){
  // A seamless light cyclorama, with a gentle gradient that is unaffected
  // by the camera yaw. A separate shed can be switched on for a sense of scale.
  const n=48,x=0,z=L*.5,r=Math.max(150,L*.98);
  const path=[];
  for(let i=0;i<=n;i++){
    const a=2*Math.PI*i/n;
    path.push([x+r*Math.cos(a),z+r*Math.sin(a)]);
  }
  for(let i=1;i<=n;i++){
    const a=path[i-1],q=path[i];
    b.panel([[a[0],-.276,a[1]],[q[0],-.276,q[1]],[q[0],34,q[1]],[a[0],34,a[1]]],
      [0xdddcd5,0xdddcd5,0xf1efe9,0xf1efe9],'flat');
  }
}
function releaseStock(group,look) {
  if(!group)return;
  if(group.userData.addon){group.removeFromParent();group.userData.dispose?.();return}
  const geo=new Set(look.geometry.values());
  group.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    if(o.geometry&&!geo.has(o.geometry))o.geometry.dispose();
  });
  group.removeFromParent();group.clear();
}

export function studioModel(layout,look,options,rows,extra={}){
  const group=new T.Group();
  let selected,train,token=0,closed=false,settings={...options};
  let journey=null,loadingRoute=null,lastSpan=null,lastPosition=null,lastVehicle,doorSide='ambos';
  let doors=false,aperture=0,pantograph=true,reach=1;
  let entrances=[],pantos=null;
  const fixed=new Batch(look,'Banco de exposición');
  const hall=new Batch(look,'Nave de exposición');
  const initial=stockFor(settings,settings.date,Infinity);
  const loadFraction=row=>Number.isFinite(row.teu)?
    clamp(row.teu/Math.max(3,3*((row.coches||13)-1)),0,1):
    Number.isFinite(row.occupancy)?clamp(row.occupancy,0,1):1;
  let cargo=loadFraction(settings);
  trackBed(fixed,initial.length,initial.v);
  studioBackdrop(fixed,initial.length);
  glassShed(hall,initial.length);
  const backdrop=fixed.finish(),shed=hall.finish();
  group.add(backdrop,shed);shed.visible=true;
  const replace=g=>{
    if(train)releaseStock(train,look);
    entrances=g.userData.posicionesPuertas?.('derecho')||[];
    pantos=g.userData.posicionesPantos?.()||null;
    train=g;group.add(g);look.invalidate();
  };
  const load=async row=>{
    const seq=++token;
    doors=false;aperture=0;pantograph=true;reach=1;
    selected=stockFor(row,row.date,Infinity);
    replace(makeTrain(look,selected,look.detailed?2:1));
    if(!extra.cargarTren)return;
    try{
      const glb=await extra.cargarTren({modelo:selected.v.model,producto:row.product,
        ocupacion:!selected.v.freight&&Number.isFinite(row.occupancy)?clamp(row.occupancy,0,1):0,
        carga:selected.v.freight?cargo:undefined,
        destino:row.destination,linea:String(row.line?.name||row.line?.id||(typeof row.line==='string'?row.line:'')),
        fecha:row.date,coches:selected.count,ancho:row.recorrido?.ancho||displayGauge(selected.v),
        tension:row.recorrido?.tension,calidad:2,look});
      if(!glb?.isObject3D)return;
      glb.userData.addon=true;
      if(seq!==token||closed){releaseStock(glb,look);return}
      if(glb.userData.length)selected={...selected,length:glb.userData.length,count:glb.userData.count||selected.count};
      replace(glb);
    }catch(error){extra.issue?.('trenes',error)}
  };
  const ready=load(settings);
  look.pending.push(ready);
  return {group,backdrop,shed,
    ready,
    get journey(){return journey},
    get aperture(){return aperture},
    async setJourney(on){
      if(on&&!journey){
        loadingRoute||=import('./travel.js').then(({previewRoute})=>{
          if(closed)return;
          journey=previewRoute(settings,selected,displayGauge(selected.v),look);
          group.add(journey.group);
        }).catch(error=>{loadingRoute=null;extra.issue?.('paisaje',error);throw error});
        await loadingRoute;
      }
      if(closed||!journey)return false;
      if(on){
        doors=false;aperture=0;pantograph=true;reach=1;
        const d=train?.userData;
        d?.puertas?.('ambos',0);d?.pantografo?.(1);
      }
      if(!on&&journey.clock){
        doors=false;aperture=0;
        train?.userData.puertas?.('ambos',0);
        train?.userData.cambiarVia?.({ancho:displayGauge(selected.v),tension:displayGauge(selected.v)===1435?25000:3000});
        lastSpan=null;
      }
      journey.show(on);backdrop.visible=!on;shed.visible=!on;
      look.invalidate();return true;
    },
    daylight(amount,data){
      if(journey?.active)journey.day(amount,data);
    },
    get interiors(){return trainViews(train)},
    get train(){return train},get stock(){return selected},
    get door(){return entrances[0]},
    get pantograph(){return pantos?.find(p=>p.activo)||pantos?.[0]},
    get controls(){
      const d=train?.userData;
      if(journey?.active&&journey.clock)return {cargo:null,doors:null,pantograph:null};
      return {
        cargo:d?.teu&&d.cargarContenedores?d.teu.usados:null,
        doors:d?.addon&&d.puertas&&entrances.length?doors:null,
        pantograph:d?.addon&&d.pantografo&&(pantos?pantos.length:!/^(r59|s59|s33[34]|s2400|s2700)/i.test(selected.v.model))?pantograph:null
      };
    },
    toggleDoors(){doors=!doors;return doors},
    togglePantograph(){pantograph=!pantograph;return pantograph},
    toggleCargo(){
      const d=train?.userData;
      if(!d?.teu||!d.cargarContenedores)return null;
      // Explore the three loads locally. A real intermediate load is kept
      // in the cycle so the operator can return to the service as scheduled.
      const {usados,capacidad}=d.teu;
      const actual=loadFraction(settings);
      const part=actual>0&&actual<1?actual:.5;
      cargo=usados===capacidad?0:usados===0?part:1;
      d.cargarContenedores(cargo);
      return d.teu;
    },
    tick(dt,seconds,camera){
      const d=train?.userData;
      const outside=!!journey?.active;
      const dist=outside?journey.tick(dt,camera):0;
      if(!d?.addon)return !!dist;
      const clock=outside&&journey.clock;
      if(clock){
        doors=clock.doors;
        const span=journey.section;
        if(lastSpan!==span||lastVehicle!==train){
          d.cambiarVia?.({ancho:span.ancho,tension:span.tension,animar:lastSpan!==null&&dist>0&&clock.playing});
          pantos=d.posicionesPantos?.()||null;
          lastSpan=span;
        }
      }
      const goal=doors?1:0,raised=pantograph?1:0;
      const side=clock?journey.station?.side||'derecho':'ambos';
      if(aperture!==goal||side!==doorSide){
        if(side!==doorSide){d.puertas?.('ambos',0);doorSide=side}
        const delta=clock?clock.playing?dt*clock.rate:0:dt;
        aperture=delta?clamp(aperture+(doors?delta:-delta)/1.94,0,1):goal;
        d.puertas?.(side,aperture*aperture*(3-2*aperture));
      }
      if(reach!==raised){
        reach=dt?clamp(reach+(pantograph?dt:-dt)/2.541,0,1):raised;
        d.pantografo?.(reach*reach*(3-2*reach));
      }
      const position=clock?clock.s:null;
      const trazado=position!==lastPosition||lastVehicle!==train?clock?journey.alignment:null:undefined;
      lastPosition=position;lastVehicle=train;
      const moving=d.tick?.(dt,{camara:camera,minuto:clock?clock.minute:settings.minute,
        fecha:clock?clock.date:settings.date,trazado,
        velocidad:clock?-clock.velocity/3.6:dt?-dist/dt:0,distancia:-dist,
        proxima:clock?clock.stop?.nombre||clock.nextStop?.nombre||'':'',
        llegada:clock&&!clock.stop?clock.nextStop?.arrival??null:null,
        lluvia:outside&&journey.tunnel<.18&&Boolean(settings.rain||settings.snow)});
      return moving||aperture!==goal||reach!==raised||!!dist;
    },
    update(rows,changes){
      const next={...settings,...changes};
      const changed=next.occupancy!==settings.occupancy||next.teu!==settings.teu||next.coches!==settings.coches;
      if(changed)cargo=loadFraction(next);
      if(next.date!==settings.date||next.model!==settings.model||next.product!==settings.product||next.coches!==settings.coches)load(next);
      else if(changed){
        if(selected.v.freight)train?.userData.cargarContenedores?.(cargo);
        else train?.userData.ocupacion?.(clamp(next.occupancy||0,0,1));
      }
      settings=next;
    },
    section(level,enabled){shed.visible=enabled&&!journey?.active},
    dispose(){closed=true;token++;journey?.dispose();releaseStock(train,look)}
  };
}

export class StudioNavigation{
  constructor(layout,model,rig,handlers={}){
    this.layout=layout;this.model=model;this.rig=rig;this.handlers=handlers;
    this.mode='front';this.level=layout.levels[0];this.roof=true;
    rig.zoomMin=2.176;
  }
  get status(){
    return {mode:this.mode,walk:false,level:this.level,roof:this.roof,
      room:this.inside?.name||this.model.stock.v.label,inside:this.inside,aboard:this.aboard};
  }
  along(delta,absolute=false){
    if(!this.aboard)return false;
    const current=this.aboard.value;
    const next=absolute?delta:current+delta;
    this.aboard=interiorAt(this.inside,next);
    if(current!==this.aboard.value){
      this.handlers.change?.(this.status);this.rig.callbacks.invalidate?.();
    }
    return true;
  }
  // The user's head rotation and zoom are independent of the carriage.
  // Apply only the change of its local pose after the bogies have advanced.
  projectCentre(p){
    const journey=this.model.journey;
    if(!journey?.active||!journey.alignment)return {...p};
    const q=journey.alignment(p.z);
    return {...p,x:q.x+p.x*Math.cos(q.giro),y:p.y+q.y,z:q.z-p.x*Math.sin(q.giro),yaw:p.yaw+q.giro};
  }
  followTrajectory(){
    if(!this.reference||this.rig.animation)return;
    const {rig,model,reference:r,inside}=this;
    const next=inside?cabinPose(this.aboard||model.journey?.active&&inside.travel||inside,model.train):
      this.centre?this.projectCentre(this.centre):null;
    if(!next)return;
    const a=next.yaw-r.yaw;
    const p=rig.pose;
    p.x+=next.x-r.x;p.y+=next.y-r.y;p.z+=next.z-r.z;
    p.yaw+=Math.atan2(Math.sin(a),Math.cos(a));p.tilt+=next.tilt-r.tilt;
    this.reference=next;
    rig.apply();
    if(inside&&Math.hypot(next.x-r.x,next.y-r.y,next.z-r.z)>.08)model.train.userData.actualizar?.(rig.camera);
  }
  focus(name,detail={},instant=false) {
    const {rig,model}=this;
    const {v,length}=model.stock;
    const camera=rig.camera;
    if(['cabina','salon','interior','ventanilla','ventanilla-izquierda','cabina-cola','superior','cafeteria','preferente','vestibulo','club','mirador'].includes(name)){
      const views=model.interiors.filter(q=>name==='interior'||name==='ventanilla'&&q.id.startsWith(name)||
        name==='salon'&&!/^(cabina|ventanilla)/.test(q.id)||name==='cabina'&&q.id.startsWith(name)||q.id===name);
      // Some formations start with a panoramic end car. «Salón» opens the
      // traversable central aisle first. Further presses still cycle through
      // every compartment, including the panoramic end and vestibules.
      views.sort((a,b)=>Number(b.id===name)-Number(a.id===name));
      const i=views.findIndex(v=>this.inside?.id===v.id);
      const q=views.find(v=>v.id===detail.id)||views[(i+1)%views.length];
      if(!q)return false;
      this.inside=q;this.mode=q.id.startsWith('cabina')?'cabina':q.id.startsWith('ventanilla')?'ventanilla':'salon';this.roof=true;
      this.aboard=interiorAt(q);
      const point=model.journey?.active&&q.travel||q;
      rig.autorotate(false);rig.lens(point.fov);
      this.reference=cabinPose(this.aboard||point,model.train);
      rig.go({...this.reference},{inside:true});
      model.section(this.level,true);
      this.handlers.change?.(this.status);return true;
    }
    this.inside=null;this.aboard=null;
    rig.lens();
    const fit=w=>w/(2*Math.tan(rad(camera.fov*.5))*camera.aspect);
    const d=Math.max(10.98,fit(13.13)),z=v.cab*.737;
    let next;
    if(name==='home'||name==='train'||name==='facade')name='front';
    switch(name){
      case 'front':case 'rear':{
        const rear=name==='rear';
        const s=rear?-1:1;
        const origin=rear?length:0;
        const depth=d*Math.cos(.515);
        next=pose([s*d*Math.sin(.605),2.491+.071*d,origin+s*(z-depth)],[0,v.height*.514,origin+s*z]);
        this.roof=d<23;
        break;
      }
      case 'nose':
        next=pose([Math.max(1.71,v.width*.63),2.193,-Math.max(4.214,fit(5.2))],[0,2.032,2.203]);
        this.roof=true;break;
      case 'cargo':{
        if(!v.freight)return false;
        const q=v.head+v.car*.57;
        next=orbitPose([0,2.072,q],Math.max(17,fit(24)),63,14.61);
        this.roof=false;
        break;
      }
      case 'doors':{
        const q=model.door;
        if(!q)return false;
        const radius=Math.max(5.48,fit(Math.max(q.ancho*2.9,3.8)));
        next=pose([v.width*.5+radius,1.96,q.z-radius*.21],[v.width*.47,q.y+.841,q.z]);
        this.roof=radius<13;
        if(Math.abs(rig.pose.z-q.z)>35)instant=true;
        break;
      }
      case 'pantograph':{
        const q=model.pantograph;
        if(!q)return false;
        const radius=Math.max(6.6,fit(4.54));
        next=pose([radius,6.31,q.z-radius*.24],[0,q.y+.54,q.z]);
        this.roof=radius<14;
        if(Math.abs(rig.pose.z-q.z)>35)instant=true;
        break;
      }
      case 'side':{
        const focus=v.power?v.head*.78:v.head*.47;
        const radius=Math.max(12.248,fit(v.head*1.16));
        next=orbitPose([0,v.height*.461,focus],radius,90,4.96);
        this.roof=radius<15.68;break;
      }
      case 'top':{
        const radius=Math.max(14.972,fit(v.head*1.17));
        next=orbitPose([0,v.height*.673,v.head*.5],radius,90,72.414);
        this.roof=false;break;
      }
      case 'exterior':case 'whole':case 'overview':{
        next=orbitPose([0,2,length*.496],Math.max(length*.494,fit(length*.954)),64,13.687);
        this.roof=false;name='whole';break;
      }
      default:return false;
    }
    this.mode=name;this.rig.floor=-.23;
    this.centre={...next};this.reference=this.projectCentre(this.centre);
    rig.go({...this.reference},{instant:instant||!!model.journey?.clock,duration:759});
    this.model.section(this.level,this.roof);
    this.handlers.change?.(this.status);return true;
  }
  toggleRoof(){
    this.roof=!this.roof;
    this.model.section(this.level,this.roof);
    this.handlers.change?.(this.status);
    this.rig.change(false);
  }
  pick(x,y,twice){
    if(!twice||this.inside)return;
    const p=this.rig.ground(x,y,1.683);
    if(!p)return;
    const z=clamp(p.z,0,this.model.stock.length);
    this.rig.go({...this.rig.pose,x:0,z,y:1.961,range:8.158,tilt:.171});
  }
}
