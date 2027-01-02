import * as T from './vendor/three.js';
import {taller} from './taller-luz.js';
import {camaras} from './taller-vistas.js';
import {normalise,rad,clamp} from './layout.js';
import {displayedProduct} from './liveries.js';
import {stockFor,makeTrain} from './train.js';
import {orbitPose,pose} from './controls.js';
import {trainViews,cabinPose,interiorAt} from './carriage.js';
import {ViajeApie} from './viaje-apie.js';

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
  const room=taller(look),{backdrop,shed}=room;
  let showHall=true;
  const loadFraction=row=>Number.isFinite(row.teu)?
    clamp(row.teu/Math.max(3,3*((row.coches||13)-1)),0,1):
    Number.isFinite(row.occupancy)?clamp(row.occupancy,0,1):1;
  let cargo=loadFraction(settings);
  group.add(backdrop,shed);
  const replace=g=>{
    if(train){room.release(train);releaseStock(train,look)}
    entrances=g.userData.posicionesPuertas?.('derecho')||[];
    pantos=g.userData.posicionesPantos?.()||null;
    room.resize(selected.length,g.userData.trackGauge||settings.recorrido?.ancho||displayGauge(selected.v));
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
      journey.show(on);backdrop.visible=!on;shed.visible=showHall&&!on;
      look.invalidate();return true;
    },
    daylight(amount,data){
      if(journey?.active)journey.day(amount,data);
      else room.light(group.parent);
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
      if(!outside)room.eye(camera);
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
      room.show(train,camera,outside);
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
    section(level,enabled){showHall=enabled;shed.visible=showHall&&!journey?.active},
    dispose(){closed=true;token++;journey?.dispose();room.dispose(train);releaseStock(train,look)}
  };
}

// Encaje de la sección completa. El voladizo de los pórticos y el extremo
// cercano necesitan más margen que la mitad lejana de la composición.
function wholeView(camera,length){
  const portrait=clamp((1.28-camera.aspect)/.814,0,1);
  const yaw=129+26*portrait,tilt=23+20*portrait;
  const a=rad(yaw),b=rad(tilt),sx=Math.sin(a),cz=Math.cos(a);
  const sb=Math.sin(b),cb=Math.cos(b),v=Math.tan(rad(camera.fov*.5));
  const halfWidth=9.35,halfHeight=5.48,margin=19.1,centre=3.74;
  const fx=v*camera.aspect*.908,fy=v*.754;
  const rate=Math.min(.59,Math.max(-.59,cz*cb*fx/sx));
  const focus=length*.5+(length*.5+margin)*rate;
  let range=0;
  for(const x of [-halfWidth,halfWidth])for(const y of [-halfHeight,halfHeight])
    for(const z of [-margin-focus,length+margin-focus]){
      const along=x*sx+z*cz;
      const across=Math.abs(x*cz-z*sx)/fx,above=Math.abs(y*cb-along*sb)/fy;
      range=Math.max(range,along*cb+y*sb+Math.max(across,above));
    }
  return orbitPose([0,centre,focus],range,yaw,tilt);
}

export class StudioNavigation{
  constructor(layout,model,rig,handlers={}){
    this.layout=layout;this.model=model;this.rig=rig;this.handlers=handlers;
    this.mode='front';this.level=layout.levels[0];this.roof=true;
    rig.zoomMin=2.176;
  }
  get status(){
    if(this.pie)return {mode:'walk',walk:true,level:this.level,roof:true,room:this.pie.room,viaja:this.pie.abordo.item};
    return {mode:this.mode,walk:false,level:this.level,roof:this.roof,
      room:this.inside?.name||this.model.stock.v.label,inside:this.inside,aboard:this.aboard};
  }
  avanza(x,z,p){return this.pie?this.pie.avanza(x,z,p):null}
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
  followTrajectory(dt=0){
    if(this.pie){this.pie.tick(dt);return}
    if(!this.reference||this.rig.animation)return;
    const {rig,model,reference:r,inside}=this;
    // Reencuadrar al girar el móvil o al llegar la longitud exacta de la
    // composición, siempre que el jugador siga en la vista predefinida.
    const p=rig.pose,f=this.frame;
    if(f&&(f.aspect!==rig.camera.aspect||f.length!==model.stock.length)){
      this.frame=null;
      if(!model.journey?.active&&Math.cos(p.yaw-r.yaw)>.999999&&
        Math.hypot(p.x-r.x,p.y-r.y,p.z-r.z,p.range-r.range,p.tilt-r.tilt)<.0001){
        this.focus(this.mode,{},true);return;
      }
    }
    const next=inside?cabinPose(this.aboard||model.journey?.active&&inside.travel||inside,model.train):
      this.centre?this.projectCentre(this.centre):null;
    if(!next)return;
    const a=next.yaw-r.yaw;
    p.x+=next.x-r.x;p.y+=next.y-r.y;p.z+=next.z-r.z;
    p.yaw+=Math.atan2(Math.sin(a),Math.cos(a));p.tilt+=next.tilt-r.tilt;
    this.reference=next;
    rig.apply();
    if(inside&&Math.hypot(next.x-r.x,next.y-r.y,next.z-r.z)>.08)model.train.userData.actualizar?.(rig.camera);
  }
  focus(name,detail={},instant=false) {
    const {rig,model}=this;
    // Andando por el tren en marcha, con los mandos de la estación.
    if(name==='walk'){
      if(this.pie&&!detail.lugar)return true;
      if(!model.journey?.active||!model.train?.userData.addon)return false;
      const pie=new ViajeApie(this,detail.lugar);
      this.inside=this.aboard=this.selection=this.frame=this.reference=this.centre=null;rig.lens();
      if(!pie.sube())return false;
      this.pie=pie;this.mode='walk';this.handlers.change?.(this.status);return true;
    }
    if(this.pie){this.pie.abordo.olvida();this.pie=null}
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
      this.frame=this.selection=null;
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
    this.selection=null;rig.lens();
    const fit=w=>w/(2*Math.tan(rad(camera.fov*.5))*camera.aspect);
    let next;
    if(name==='home'||name==='train'||name==='facade')name='front';
    switch(name){
      case 'front':case 'rear':{
        const rear=name==='rear';
        const s=rear?-1:1;
        const origin=rear?length:0;
        if(model.journey?.active){
          const d=Math.max(10.98,fit(13.13)),z=v.cab*.737;
          next=pose([s*d*Math.sin(.605),2.491+.071*d,origin+s*(z-d*Math.cos(.515))],[0,v.height*.514,origin+s*z]);
        }else{
          // Cámara de catálogo. Un objetivo algo más largo mantiene las
          // verticales y deja ver la composición a través del puente grúa.
          const key=({s106f:'106',av2030:'future',ouigo:'euroduplex',iryo:'etr1000'})[v.model]
            ||v.model.replace(/^[rs](?=\d)/,'');
          const [x,y,z,turn,shift]=camaras[key]||camaras['103'];
          const run=x/Math.tan(rad(turn)),rise=Math.hypot(run,x)*shift*2/3;
          this.selection={get fov(){
            return Math.atan(12/54*Math.max(1,1.5/camera.aspect))*360/Math.PI;
          }};
          rig.lens(this.selection.fov);
          next=pose([s*x,y,origin+s*z],[0,y+rise,origin+s*(z+run)]);
        }
        this.roof=true;
        break;
      }
      case 'nose':
        next=pose([Math.max(1.71,v.width*.63),2.193,-Math.max(4.214,fit(5.2))],[0,2.032,2.203]);
        this.roof=true;break;
      case 'cargo':{
        if(!v.freight)return false;
        const q=v.head+v.car*.57;
        next=orbitPose([0,2.072,q],Math.max(17,fit(24)),63,14.61);
        this.roof=true;
        break;
      }
      case 'doors':{
        const q=model.door;
        if(!q)return false;
        const radius=Math.max(5.48,fit(Math.max(q.ancho*2.9,3.8)));
        next=pose([v.width*.5+radius,1.96,q.z-radius*.21],[v.width*.47,q.y+.841,q.z]);
        this.roof=true;
        if(Math.abs(rig.pose.z-q.z)>35)instant=true;
        break;
      }
      case 'pantograph':{
        const q=model.pantograph;
        if(!q)return false;
        const radius=Math.max(6.6,fit(4.54));
        next=pose([radius,6.31,q.z-radius*.24],[0,q.y+.54,q.z]);
        this.roof=true;
        if(Math.abs(rig.pose.z-q.z)>35)instant=true;
        break;
      }
      case 'side':{
        const focus=v.power?v.head*.78:v.head*.47;
        const radius=Math.max(12.248,fit(v.head*1.16));
        next=orbitPose([0,v.height*.461,focus],radius,90,4.96);
        this.roof=true;break;
      }
      case 'top':{
        const radius=Math.max(14.972,fit(v.head*1.17));
        next=orbitPose([0,v.height*.673,v.head*.5],radius,90,72.414);
        this.roof=true;break;
      }
      case 'exterior':case 'whole':case 'overview':{
        next=model.journey?.active?
          orbitPose([0,2,length*.496],Math.max(length*.494,fit(length*.954)),64,13.687):
          wholeView(camera,length);
        this.roof=true;name='whole';break;
      }
      default:return false;
    }
    this.mode=name;this.rig.floor=model.journey?.active?-.23:-.04;
    this.frame=model.journey?.active?null:{aspect:camera.aspect,length};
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
    if(!twice||this.inside||this.pie)return;
    const p=this.rig.ground(x,y,1.683);
    if(!p)return;
    const z=clamp(p.z,0,this.model.stock.length);
    this.rig.go({...this.rig.pose,x:0,z,y:1.961,range:8.158,tilt:.171});
  }
}
