import {clamp,rad,boundingBox} from './layout.js';
import {pose,orbitPose} from './controls.js';
import {buriedHallHeight,contains,localPoint,worldPoint} from './structure.js';
import {roomAt} from './rooms.js';
import {Paths} from './paths.js';
import {movingViews,cabinPose,interiorAt} from './carriage.js';
import {platformDoor,joinTrain,seatOfCoach} from './boarding.js';
import {liftTrip} from './lift.js';
import {excavation,streetLevel,surfacePlan,sectionTilt,trench} from './subsuelo.js';
import {Footpath} from './walking.js';
import {frente} from './encuadre.js';

function onRect(r,x,y,z){
  const q=worldPoint(r,x,z);
  return [q.x,r.y+y,q.z];
}
function inRoom(r,eye,target,walk=false){
  return pose(onRect(r,...eye),onRect(r,...target),walk);
}
const size=(a,b)=>b.w*b.d-a.w*a.d;
const findHall=level=>[...level.halls].sort(size).find(h=>h.style!=='sants-hotel');
const isLift=f=>f.kind==='lift';
const slopes=new Set(['escalator','stairs']);
const objects=new Set(['wc','ticket','retail','cafe','lounge','info','lift']);
const rectOfTrack=t=>({x:t.x,y:t.y,z:(t.z0+t.z1)*.5,w:3.26,d:t.z1-t.z0,level:t.level});

function targetForLevel(layout,level){
  const hall=findHall(level);
  const platforms=level.platforms;
  // Un distribuidor muy estrecho no representa toda la planta de andenes.
  if(hall&&(!platforms.length||level.y>=0||Math.min(hall.w,hall.d)>=8))return hall;
  if(platforms.length){
    const bounds=boundingBox(platforms);
    const longest=[...platforms].sort(size)[0];
    const terminal=level.tracks.filter(t=>!t.through);
    const z=terminal.length?Math.min(...terminal.map(t=>t.z0))+24:longest.z;
    return {...bounds,z,d:Math.min(bounds.d,Math.max(33,bounds.w*.71)),y:level.y,level:level.id};
  }
  return {...level.bounds,y:level.y,level:level.id};
}
// The main hall is the one with its own architecture, then the one the plan
// calls a concourse. Only after that the largest: a food court or a footbridge
// can be bigger than the building travellers know.
const plain=new Set(['modern','classic','slab']);
const named=/vest[ií]bulo|edificio|hist[oó]ric|antigu/i;
export function localHall(layout){
  const halls=layout.halls.filter(r=>r.style!=='sants-hotel').sort(size),top=halls[0];
  const rank=r=>(r.style==='atocha-historic'?4:plain.has(r.style)?0:2)+
    (named.test(r.name)&&r.w*r.d>top.w*top.d*.2?1:0);
  return halls.sort((a,b)=>rank(b)-rank(a)||size(a,b))[0];
}
// The Delicias concourses hang inside the train shed, so a view square to any
// of them starts indoors. This is the south front from Avenida de Navarra.
const fronts={'04040':[[-150,12,250],[-56,18,193],50],
  // Abando: the gallery on Plaza Circular stands in front of the stained glass.
  '13200':[[-66,9,-243],[-21,8.5,-206],50]};
function platformNear(layout,t){
  if(!t)return null;
  return layout.platforms.find(p=>p.level===t.level&&p.tracks.includes(String(t.n)))||
    [...layout.platforms].filter(p=>p.level===t.level).sort((a,b)=>Math.abs(a.x-t.x)-Math.abs(b.x-t.x))[0];
}
// These are calibrated photographic positions in the architectural packs.
// In a model with a low ceiling a generic orbit can end up inside a column
// or on the wrong side of a partition.
const cameras={
  '60000':{hall:'vestibulo',security:'control',facade:'fachada',platforms:'vista-anden'},
  // The first survey view of Sants now looks from inside a block of the city.
  '71801':{home:'paisos-catalans',hall:'corredor',security:'control',facade:'paisos-catalans',platforms:'anden-7-8'},
  '17000':{hall:'accesos',security:'embarque',facade:'entrada',platforms:'alta-velocidad'},
  '04040':{hall:'entre-escaleras',facade:'sur',platforms:'anden'},
  '51003':{hall:'vestibulo',facade:'portada',platforms:'via'},
  '65000':{hall:'vestibulo',facade:'portada',platforms:'anden'},
  '03216':{hall:'vestibulo',facade:'entrada',platforms:'tope'},
  '92102':{hall:'vestibulo',facade:'portada',platforms:'andenes',security:'control'},
  '79400':{hall:'vestibulo',facade:'portada',platforms:'cabecera'},
  '13200':{home:'portada',hall:'vidriera',security:'tornos',facade:'portada',platforms:'andenes'}
};
// Clear sightlines measured against the public concourse meshes. The default
// wide shot can fall behind a shopfront, notably in the short Sorolla hall.
const concourseEye={
  '04040':[-34.7,11.01,175.28],
  '51003':[-16.3,3.01,-234.4],
  '03216':[2.7,2.38,-182.4]
};
const hints={hall:/^(vestibulo|nave|hall|vestibulo-central|corredor)$/,
  security:/^(control|seguridad|filtro)$/,facade:/^(fachada|portada|fachada-principal|exterior)$/,
  platforms:/^(anden|andenes|vias|anden-ave)$/};
function surveyShot(id,views,name){
  if(!views?.length||!hints[name])return null;
  const key=cameras[id]?.[name];
  return views.find(v=>v.id===key)||views.find(v=>hints[name].test(v.id));
}

// Intersect a room-aligned rectangular volume with the cursor ray. Selecting a
// train at eye height must not depend on the ray eventually reaching the floor.
function volume(eye,ray,r,floor,height,pad=0){
  const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a);
  const p=localPoint(r,eye.x,eye.z);
  const axes=[[p.x,c*ray.x-s*ray.z,r.w*.5+pad],
    [eye.y-floor-height*.5,ray.y,height*.5+pad],
    [p.z,s*ray.x+c*ray.z,r.d*.5+pad]];
  let near=-Infinity,far=Infinity;
  for(const [x,v,half] of axes){
    if(Math.abs(v)<1e-8){
      if(Math.abs(x)>half)return Infinity;
      continue;
    }
    const u=(-half-x)/v,t=(half-x)/v;
    near=Math.max(near,Math.min(u,t));far=Math.min(far,Math.max(u,t));
    if(near>far)return Infinity;
  }
  return near>.06?near:Infinity;
}

function serviceHeight(f){
  return ({stairs:1.55,escalator:2.1,gate:1.25,garden:1.24,check:2.89,lift:3.3,
    ticket:2.61,metro:2.31,cafe:2.77,lounge:1.35,taxi:.93})[f.kind]||2.43;
}

export class Navigation {
  constructor(layout,model,rig,handlers={}){
    this.layout=layout;this.model=model;this.rig=rig;this.handlers=handlers;
    this.mode='exterior';this.level=layout.byId.get(layout.main.level);
    this.roof=true;this.item=null;this.selection=null;
    const street=streetLevel(layout);
    const cuts=new Map(layout.levels.filter(l=>l.y<street-.3).map(l=>[l.id,excavation(l)]));
    rig.sectionTilt=p=>!this.roof&&this.level&&p.y>=this.level.y-.15&&p.y<=this.level.y+3.1
      ?sectionTilt(p,street,cuts.get(this.level.id)):p.tilt;
    this.paths=new Paths(layout,model);
    this.paths.onGate=g=>this.handlers.note?.(g.kind==='check'?'Control de equipaje, acceso al embarque':'Salida al vestíbulo público');
    this.obstacles=new Map(model.levels.map(r=>[r.level.id,r.lighting.obstacles||[]]));
  }
  get status(){
    const walk=this.rig.walk&&!this.rig.inside;
    const near=walk&&!this.rig.animation&&!this.lift&&!this.guide;
    const boarding=near&&platformDoor(this.model.fleet,this.level,this.rig.pose);
    return {level:this.level,roof:this.roof,mode:this.mode,walk,inside:this.inside,
      interiors:this.mode==='train'?this.views():null,aboard:this.aboard,entered:!!this.boarding,
      links:walk?this.paths.links(this.level):null,
      access:walk?this.paths.security.level(this.level):null,
      connection:this.guide||this.lift?.link||boarding||(near?this.paths.nearby(this.level,this.rig.pose):null),
      train:this.item,selection:this.selection,room:this.room||this.level?.name||this.layout.name};
  }
  frame(rect,tilt=40,yaw=34,margin=1.25){
    const angle=rad(yaw),a=Math.abs(Math.sin(angle)),c=Math.abs(Math.cos(angle));
    const across=rect.w*c+rect.d*a,along=rect.w*a+rect.d*c;
    const cam=this.rig.camera,half=Math.tan(rad(cam.fov*.5));
    const fit=Math.max(across/Math.max(.16,cam.aspect),along*Math.sin(rad(tilt)));
    const radius=fit*margin/(2*half)+along*.21;
    return orbitPose([rect.x,(rect.y||0)+1.4,rect.z],Math.max(radius,11),yaw,tilt);
  }
  widthFit(span,minimum=5){
    const cam=this.rig.camera;
    return Math.max(minimum,span/(2*Math.tan(rad(cam.fov*.5))*cam.aspect));
  }
  face(rect){
    if(!this.layout.byId.has('P0')&&rect.y<streetLevel(this.layout)-.45){
      // La fachada está en la calle. Desde arriba de la boca se debe ver
      // el rótulo, la barandilla y el arranque de la escalera descendente.
      const distance=p=>Math.hypot(p.x-rect.x,p.z-rect.z);
      const portal=surfacePlan(this.layout).portals.sort((a,b)=>distance(a)-distance(b))[0];
      if(portal){
        this.rig.lens(43);
        const d=this.widthFit(portal.w+2.86,7.81);
        return inRoom(portal,[d*.247,3.8+d*.391,portal.d/2+d],[0,-.64,portal.d/2-3.68]);
      }
    }
    if(this.layout.id==='15100'){
      // La plaza separa la marquesina histórica de la terminal de superficie.
      const aspect=this.rig.camera.aspect;
      this.rig.lens(Math.min(78,Math.max(40,2*Math.atan(40/(84*aspect))*180/Math.PI)));
      const d=Math.min(43,this.widthFit(40,25));
      return pose([-28,3.6,-143+d],[-18,6.91,-147]);
    }
    if(['70807','71100'].includes(this.layout.id)&&rect.name==='Vestíbulo'){
      const goya=this.layout.id==='70807';
      this.rig.lens(41);
      const d=this.widthFit(goya?39:31,goya?19:22);
      return inRoom(rect,[rect.w/2+d,2.49+d*.089,d*(goya?.58:.291)],[rect.w/2,rect.h*.555,0]);
    }
    const w=rect.w;
    if(rect.style==='atocha-historic'){
      const d=this.widthFit(102,74.8);
      return inRoom(rect,[d*.303,7.36+d*.166,-rect.d*.5-d],[0,12.117,-rect.d*.5+17.1]);
    }
    const distance=this.widthFit(Math.max(28,w*1.14),w*.716);
    return inRoom(rect,[distance*.439,rect.h*.87+distance*.331,-rect.d*.5-distance],
      [0,rect.h*.55,-rect.d*.5+Math.min(26,rect.d*.31)]);
  }
  hall(r){
    const historic=r.style==='atocha-historic';
    if(historic)return inRoom(r,[.47,5.681,-r.d*.404],[.12,6.839,-r.d*.041]);
    const ceiling=buriedHallHeight(this.layout,r);
    const d=Math.min(32,r.d*.39),h=ceiling===null?Math.min(3.83,r.h*.623):Math.min(1.81,ceiling-.63),offset=Math.min(r.w*.236,14);
    const info=this.layout.byId.get(r.level)?.features.find(f=>f.kind==='info'&&contains(r,f.x,f.z));
    const target=info?[info.x,r.y+1.79,info.z]:onRect(r,0,1.684,0);
    const eyes=[1,.72,.46,-1,-.7].flatMap(k=>[.7,-.71,0,.33,-.43,1,-1].map(f=>onRect(r,offset*f,h,-d*k)));
    return this.avoidColumns(r.level,eyes,target,info);
  }
  avoidColumns(levelId,eyes,target,focus){
    const level=this.layout.byId.get(levelId);
    const blocks=this.obstacles.get(levelId)||[];
    const clearance=this.paths.available.get(levelId)?.clearance;
    let best=eyes[0],lowest=Infinity;
    for(let i=0;i<eyes.length;i++){
      const e=eyes[i],dx=target[0]-e[0],dz=target[2]-e[2];
      const norm=dx*dx+dz*dz;
      let penalty=i*.065+(clearance?.cost(e,target)||0);
      for(const q of blocks){
        if(q.stock?.retired)continue;
        const dot=(q.x-e[0])*dx+(q.z-e[2])*dz;
        const u=clamp(dot/Math.max(.01,norm),0,1);
        if(u>.916||e[1]+(target[1]-e[1])*u>level.y+q.height+.42)continue;
        const d=Math.hypot(e[0]+u*dx-q.x,e[2]+u*dz-q.z);
        penalty+=Math.max(0,1.984+q.r-d)*(2.33-1.6*u);
      }
      for(const f of level.features){
        if(f===focus||!objects.has(f.kind)&&!slopes.has(f.kind))continue;
        if(contains(f,e[0],e[2],.815))penalty+=8;
        if(contains(f,e[0]+dx*.437,e[2]+dz*.437,.241))penalty+=4;
        // Un quiosco o una taquilla a pocos metros llena el encuadre con su cartel.
        if(objects.has(f.kind)&&!isLift(f)){
          const n=Math.sqrt(norm)||1,x=f.x-e[0],z=f.z-e[2],half=Math.hypot(f.w||1,f.d||1)*.5,ahead=(x*dx+z*dz)/n,aside=Math.abs(x*dz-z*dx)/n-half;
          if(ahead>-half&&ahead<9+half&&aside<Math.max(0,ahead)*.55)penalty+=4.5*(1-Math.max(0,ahead)/(9+half));
        }
      }
      // A lift cabin a few metres away fills a corner of the picture even when
      // it stands clear of the line of sight. Count those from other floors too.
      for(const f of this.layout.features)if(isLift(f)&&(f.level===levelId||f.to===levelId)){
        const n=Math.sqrt(norm)||1,x=f.x-e[0],z=f.z-e[2],half=Math.hypot(f.w,f.d)*.5;
        const ahead=(x*dx+z*dz)/n,aside=Math.abs(x*dz-z*dx)/n-half;
        if(ahead>-half&&ahead<11&&aside<Math.max(0,ahead)*.85+.6)penalty+=5*(1-Math.max(0,ahead)/11);
      }
      if(penalty<lowest){lowest=penalty;best=e}
    }
    return pose(best,target);
  }
  findTrain(target){
    const items=this.model.fleet.items;
    // Sin tren concreto, uno que esté en la estación; si no hay ninguno, el de la vía más larga.
    if(target===undefined||target===null){
      const aqui=items.filter(i=>i.exposed&&i.inScene),largo=i=>i.track.z1-i.track.z0;
      return aqui.find(i=>i.track.through)||aqui[0]||[...items].sort((a,b)=>(b.track.through?1:0)-(a.track.through?1:0)||largo(b)-largo(a))[0];
    }
    if(target&&typeof target==='object'&&target.stock)return items.find(i=>i.key===target.key);
    if(target!==undefined&&target!==null){
      return items.find(i=>i.row.key===target)||items.find(i=>String(i.row.id)===String(target))||
        items.find(i=>String(i.track.n)===String(target));
    }
  }
  trainPose(item,overview=false){
    const t=item.track,p=platformNear(this.layout,t);
    const side=p&&p.x<t.x?-1:1;
    const width=p?Math.abs(p.x-t.x):5;
    let z=item.group.position.z;const x=item.x,y=t.y;
    if(overview){
      const size=this.widthFit(49,33);
      // Sin salirse del andén: un tren aún lejos dejaba la vista mirando a la topera.
      if(p&&p.d>size)z=clamp(z,p.z-p.d/2+size*.6,Math.max(p.z-p.d/2+size*.6,p.z+p.d/2-size*.9));
      return pose([x+side*size*.62,y+size*.427,z-size*.71],[x-side*2.56,y+1.26,z+size*.401]);
    }
    const distance=this.widthFit(7.6,6.96);
    const offset=Math.min(width*.68,4.866);
    const eyes=[[.994,.82],[.866,.856],[.746,.922],[1.115,1.073],[.851,1.148],[.724,.711],[1.33,.751],[.861,.595]]
      .map(([u,v])=>[x+side*offset*u,y+1.875,z-distance*v]);
    return this.avoidColumns(t.level,eyes,[x,y+1.387,z+3.285]);
  }
  replayPose(item,arrival){
    const t=item.track,p=platformNear(this.layout,t);
    const side=p&&p.x<t.x?-1:1;
    const width=p?Math.abs(p.x-t.x):5;
    const x=item.x,z=item.berth,y=t.y;
    const offset=Math.min(width*.68,4.866);
    // Through trains enter at the low-z end. At a terminal the approaching
    // cab is also the rear cab as the service pulls out of the platform.
    const toward=!t.through?1:arrival?item.row?.entra||-1:item.row?.sale||1;
    const distance=this.widthFit(8.42,7.36);
    const eyes=[[.98,.825],[.89,.792],[.82,1.03],[1.12,.93],[.746,.824],[.71,.66],[1.31,1.08],[1.16,.644]]
      .map(([u,v])=>[x+side*offset*u,y+2.058,z-toward*distance*v]);
    return this.avoidColumns(t.level,eyes,[x,y+1.429,z+toward*5.26]);
  }
  checkPose(f){
    if(f.kind==='check'){
      const bank=this.paths.security.level(f.level).checks;
      const first=bank.find(g=>g.original&&g.active)||bank.find(g=>g.active);
      if(first){
        const row=bank.filter(g=>g.angle===first.angle&&Math.hypot(g.x-first.x,g.z-first.z)<21);
        const mid=k=>row.reduce((sum,g)=>sum+g[k],0)/row.length;
        f={...f,x:mid('x'),z:mid('z'),angle:first.angle,w:Math.max(5,row.length*3.2)};
      }
    }
    const calibrated=this.model.building&&concourseEye[this.layout.id];
    if(calibrated&&this.layout.checkpoint===f){
      this.rig.lens(50);
      return pose(calibrated,[f.x,f.y+1.744,f.z]);
    }
    let d=this.widthFit(f.w*1.38,Math.min(f.w*.823,11.97));
    // Stay in the room of the control. In a shallow hall like Abando's the
    // full distance puts the camera inside the wall behind.
    const room=this.layout.byId.get(f.level).halls.find(r=>contains(r,f.x,f.z));
    const holds=d=>{const q=onRect(f,0,0,-f.d*.5-d*.832);return contains(room,q[0],q[2],-1.4)};
    if(room){
      let near=d;
      while(near>6.5&&!holds(near))near-=.6;
      if(holds(near))d=near;
    }
    const y=Math.min(f.y<0?2.387:3.974,2.38+d*.083);
    const x=Math.min(5.415,f.w*.428);
    const eyes=[.72,-.72,.237,-.237,0,.964,-.964].map(k=>onRect(f,x*k,y,-f.d*.5-d*.832));
    return this.avoidColumns(f.level,eyes,onRect(f,0,1.41,.039),f);
  }
  cutView(level){
    const terminal=level.tracks.filter(t=>!t.through);
    if(terminal.length>1){
      const x=terminal.reduce((v,t)=>v+t.x,0)/terminal.length;
      const z=terminal.reduce((v,t)=>v+t.z0,0)/terminal.length;
      const w=Math.min(132,Math.max(46,level.bounds.w*.77));
      const d=this.widthFit(w*1.13,w*.841);
      return pose([x+d*.497,level.y+d*.561,z-d*.531],[x,level.y+1.367,z+4]);
    }
    return this.frame(targetForLevel(this.layout,level),49,24,1.15);
  }
  floorPose(level){
    if(level.tracks.length&&!level.halls.length)return this.cutView(level);
    const rect=targetForLevel(this.layout,level);
    if(level.y<0&&level.platforms.length&&!rect.name)return this.frame(rect,58,14,1.14);
    return this.frame(rect,52,rect.angle?rect.angle+165:24,1.13);
  }
  topSurface(x,z,level=this.level){return this.paths.surface(level,x,z)}
  walkHere(level,preferred){
    const {layout,rig,paths}=this,p=rig.pose;
    if(preferred||level!==this.level)return paths.start(level,preferred,p.yaw);
    if(this.selection?.eye&&Math.abs(rig.camera.position.y-level.y-1.7)<2.06){
      return paths.start(level,rig.camera.position,p.yaw);
    }
    if(['exterior','facade','hall'].includes(this.mode)){
      const hall=localHall(layout);
      if(hall?.style==='atocha-historic'&&hall.level===level.id){
        // Pasado el cartel del jardín: desde -.399 tapaba media pantalla.
        const point=worldPoint(hall,0,-hall.d*.36);
        return paths.start(level,point,Math.PI+rad(hall.angle||0));
      }
    }
    if(this.mode==='train'||this.mode==='platforms'||this.mode==='track'){
      const item=this.item||this.findTrain(this.selection?.n);
      const track=this.mode==='track'?this.selection:item?.track;
      const pl=platformNear(layout,track)||level.platforms[0];
      if(pl){
        const toward=track&&track.x<pl.x?-1:1;
        const x=pl.x+toward*Math.min(2.532,pl.w*.286);
        const initial=item?item.group.position.z-3:track&&!track.through?track.z0+6:pl.z-12;
        const z=clamp(initial,pl.z-pl.d*.5+3,pl.z+pl.d*.5-5);
        const yaw=Math.atan2(x-(item?.x??track?.x??pl.x),-10);
        return paths.start(level,{x,z},yaw);
      }
    }
    const eye=rig.camera.position;
    if(rig.pose.range<62&&eye.y-level.y<8.51){
      const standing=paths.nextTo(level,eye,3.8);
      if(standing)return paths.start(level,standing,p.yaw);
    }
    if(rig.pose.range<35&&paths.surface(level,p.x,p.z)){
      return paths.start(level,p,p.yaw);
    }
    return paths.start(level);
  }
  useConnection(link){
    if(this.lift)return this.finishLift();
    if(!this.rig.walk||!link||link.level!==this.level?.id)return false;
    if(link.guided){
      this.guide=null;
      this.rig.change(false);return true;
    }
    if(link.board){
      if(platformDoor(this.model.fleet,this.level,this.rig.pose)!==link)return false;
      const boarding=joinTrain(link,this.level,this.rig.pose,this.paths);
      if(!boarding)return false;
      this.boarding=boarding;
      return this.focus('train',{train:link.item,inside:boarding.entry.id,through:boarding.through});
    }
    const dest=this.layout.byId.get(link.dest);
    if(!dest||!this.paths.approach(link,this.rig.pose))return false;

    if(link.lift&&this.canAnimateLift?.()){
      const placement=this.model.lift?.(link.feature);
      this.lift=liftTrip(placement,link,this.rig.pose,this.level,dest,this.paths);
      if(this.lift&&!this.paths.security.linked(this.level,this.rig.pose,dest,this.lift.landing))this.lift=null;
      if(this.lift){
        this.rig.release();this.rig.active=false;
        this.lift.tick(0);this.rig.change(false);
        this.handlers.change?.(this.status);return true;
      }
    }
    const next=this.paths.landing(link,this.rig.pose);
    if(!next)return false;
    return this.focus('walk',{level:dest,landing:next},true);
  }
  finishLift(complete=true){
    if(!this.lift)return false;
    const {release,to,landing}=this.lift;
    release(complete);this.lift=null;
    this.rig.active=true;
    return complete?this.focus('walk',{level:to,landing},true):false;
  }
  walkDelta(x,z,prior){
    const q=this.paths.move(this.level,x,z,prior);
    if(q.level!==this.level){
      this.level=q.level;this.rig.floor=q.level.y;
      this.room=q.level.name;
      this.model.section(q.level,this.roof,true);
      this.handlers.change?.(this.status);
    }
    return q;
  }
  // Andando: lo que se pisa se usa. Una puerta de tren abierta, un ascensor o una escalera a la
  // que se llega de frente no piden ningún botón.
  avanza(x,z,p){
    const dx=x-p.x,dz=z-p.z,q=this.walkDelta(x,z,p);
    return this.cruza(dx,dz,p,q)?null:q;
  }
  cruza(dx,dz,p,q){
    const n=Math.hypot(dx,dz),ahora=performance.now(),pausa=ahora-(this.ultimo||0)>420;
    this.ultimo=ahora;
    if(n<1e-5||this.rig.inside||this.lift||this.guide||this.rig.animation)return false;
    // Recién llegado, hay que apartarse o soltar antes de que vuelva a actuar lo mismo.
    if(this.recien){if(!pausa&&Math.hypot(q.x-this.recien.x,q.z-this.recien.z)<1.3)return false;this.recien=null}
    const usa=link=>{
      Object.assign(this.rig.pose,{x:q.x,y:q.y,z:q.z});
      if(!this.useConnection(link))return false;
      const a=this.rig.animation?.end||this.rig.pose;this.recien={x:a.x,z:a.z};return true;
    };
    const puerta=platformDoor(this.model.fleet,this.level,q);
    if(puerta){
      const {item,door}=puerta,t=item.group.position,fuera=item.side==='derecho'?1:-1;
      const hueco=(q.x-t.x)*fuera-item.stock.v.width*.5;
      if(hueco<.98&&-dx*fuera/n>.42&&Math.abs(q.z-t.z-door.z)<(door.ancho||.86)*.5+.34)return usa(puerta);
    }
    const avance=((q.x-p.x)*dx+(q.z-p.z)*dz)/n,{link,d}=this.paths.closest(this.level,q);
    if(!link||avance>n*.45||Math.abs(q.y-this.level.y-1.697)>.3)return false;
    const f=link.feature,hacia=link.lift?{x:f.x-q.x,z:f.z-q.z}:(()=>{const a=worldPoint(f,0,0);return {x:a.x-link.x,z:a.z-link.z}})();
    const frente=(hacia.x*dx+hacia.z*dz)/(n*Math.max(.01,Math.hypot(hacia.x,hacia.z)));
    return frente>.5&&d<(link.lift?1.25:2)&&usa(link);
  }
  // Dentro del tren: adelante se entra al salón y se recorre; hacia la puerta, se baja.
  pasea(metros){
    if(!this.inside||this.rig.animation)return false;
    const b=this.boarding,ref=this.reference;
    if(ref&&Math.cos(this.rig.pose.yaw-ref.yaw)<-.15)metros=-metros;
    if(this.aboard&&!this.aboard.seats){
      const antes=this.aboard.value;this.along(metros);
      if(!b||this.aboard.value!==antes||metros>0){this.empuje=0;return true}
    }else if(!b)return false;
    const ahora=performance.now();if(ahora-(this.pisa||0)>420)this.empuje=0;this.pisa=ahora;
    this.empuje=(this.empuje||0)+metros;
    if(this.aboard?.seats){
      // De asiento en asiento; por delante del primero, la puerta.
      if(Math.abs(this.empuje)<.8)return true;
      const sentido=Math.sign(this.empuje),antes=this.aboard.value;this.empuje=0;this.along(sentido);
      if(sentido>0||this.aboard.value!==antes)return true;
      this.empuje=-1;
    }
    if(this.empuje>.34&&this.inside===b.entry){
      const sigue=b.views.find(v=>v!==b.entry&&!v.id.startsWith('cabina')&&v.positions&&!v.positions.seats)||b.views.find(v=>v!==b.entry&&!v.id.startsWith('cabina'));
      this.empuje=0;if(sigue)this.focus('train',{train:b.item,inside:sigue.id});
    }else if(this.empuje<-.3){
      this.empuje=0;
      if(this.disembark()){const a=this.rig.pose;this.recien={x:a.x,z:a.z}}
    }
    return true;
  }
  walkTo(hit){
    const {rig,paths,level}=this;
    if(this.lift||rig.inside||!rig.walk||rig.moving)return false;
    if(Math.abs(rig.pose.y-level.y-1.697)>.035)return false;
    this.handlers.pick?.(null);
    this.guide=new Footpath(paths,level,rig.pose,hit);
    rig.change(false);
    return true;
  }
  ride(dt){
    const {rig}=this;
    if(this.lift){
      if(!this.canAnimateLift?.()||this.lift.tick(dt)>=1)return this.finishLift();
      rig.apply();return true;
    }
    if(!rig.walk||rig.inside||rig.moving||rig.animation)return false;
    if(this.guide){
      const guide=this.guide;
      const snap=!this.canAnimateLift?.();
      if(!guide.prepare(snap?96:4.7))return true;
      if(!guide.points.length)this.handlers.note?.('No hay paso directo. Prueba un punto más cercano.');
      if(!guide.advance(rig.pose,dt,snap))this.guide=null;
      rig.apply();return true;
    }
    const next=this.paths.ride(this.level,rig.pose,dt);
    if(!next)return false;
    const p=this.walkDelta(next.x,next.z,rig.pose);
    rig.pose.x=p.x;rig.pose.y=p.y;rig.pose.z=p.z;
    rig.apply();return true;
  }
  views(item=this.item,arrival=this.replay?.arrival){
    if(item?.inScene&&this.boarding?.item===item)return this.boarding.views;
    return movingViews(item,arrival);
  }
  disembark(){
    if(!this.boarding)return false;
    const {level,landing}=this.boarding;
    return this.focus('walk',{level,landing},true);
  }
  along(delta,absolute=false){
    if(!this.aboard)return false;
    const current=this.aboard.value;
    this.aboard=interiorAt(this.inside,absolute?delta:current+delta);
    if(current!==this.aboard.value){
      this.rig.stopTween();
      this.follow();
      this.rig.callbacks.invalidate?.();
    }
    return true;
  }
  follow(){
    if(!this.inside||this.rig.animation)return false;
    const {rig,item,inside:shot}=this;
    if(!this.views().includes(shot)){
      // El tren ya ha salido de la estación con el viajero dentro: sigue el viaje.
      if(!this.replay&&item?.offset>40&&!item.row.freight&&this.handlers.travel?.(item.row))return false;
      if(this.boarding)return this.disembark();
      if(item?.inScene)this.focus('train',{...this.replay,train:item.row.key},true);
      else this.focus('platforms',{},true);
      return true;
    }
    const ref=this.reference,p=rig.pose;
    const q=this.aboard||this.replay&&shot.travel||shot;
    const next=cabinPose(q,item.group);
    if(!ref||Math.abs(next.z-ref.z)+Math.abs(next.x-ref.x)+Math.abs(next.y-ref.y)<1e-5)return false;
    this.reference=next;
    p.z=next.z;p.x=next.x;p.y=next.y;
    p.yaw+=Math.atan2(Math.sin(next.yaw-ref.yaw),Math.cos(next.yaw-ref.yaw));
    p.tilt=clamp(p.tilt+next.tilt-ref.tilt,-1.47,1.49);
    rig.apply();
    return true;
  }
  focus(name,detail={},instant=false) {
    this.guide=null;
    if(this.lift)this.finishLift(false);
    const {layout,rig}=this;
    const selectedLevel=layout.byId.get(detail.level?.id||detail.level)||(this.mode==='floor'?this.level:null);
    const selectedHall=name==='hall'&&selectedLevel&&findHall(selectedLevel);
    const hall=selectedHall||localHall(layout);
    const trackLevel=layout.levels.find(l=>l.tracks.length);
    let next,level=this.level,roof=false,walk=false,room=null,item=null,selection=null,inside=null,aboard=null;
    if(name==='home'){
      if(this.model.building?.views?.length){
        name='view';detail={id:cameras[layout.id]?.home,...detail};
      }
      else if(hall?.style==='atocha-historic')name='facade';
      // Open on the building itself. A plan without its roof says nothing to
      // someone who has not yet seen the station; it stays under «Sección».
      else if(hall&&layout.tier==='plan')name='facade';
      else name=layout.tracks.length?'platforms':'exterior';
    }
    if(typeof name==='string'&&name.startsWith('view/')){
      detail={...detail,id:name.slice(5)};name='view';
    }
    const survey=!selectedHall&&!detail.track&&!detail.train&&surveyShot(layout.id,this.model.building?.views,name);
    if(name!=='view'&&!survey)rig.lens();
    if(survey){
      level=layout.byId.get(survey.level)||level;
      rig.lens(survey.fov);
      next=pose(survey.eye,survey.target);room=survey.name;
      selection=survey;roof=survey.roof;
    }else if(layout.byId.has(name)){
      level=layout.byId.get(name);room=level.name;
      next=this.floorPose(level);
      if(level.halls.every(r=>r.style==='sants-hotel')&&level.halls.length)roof=true;
      name='floor';
    }else switch(name){
      case 'view':{
        const views=this.model.building?.views;
        const shot=views?.find(v=>v.id===detail.id)||detail.view||views?.[0];
        if(!shot)return this.focus('exterior',detail,instant);
        level=layout.byId.get(shot.level)||level;
        rig.lens(shot.fov);
        next=pose(shot.eye,shot.target);
        room=shot.name;selection=shot;roof=shot.roof;
        break;
      }
      case 'exterior':case 'overview':{
        const bounds=layout.bounds;
        const yaw=bounds.d>bounds.w?61:31;
        next=this.frame({...bounds,y:(layout.top+layout.bottom)*.35},43,yaw,1.098);
        room='Vista general';roof=true;name='exterior';
        break;
      }
      case 'facade':
        if(!hall)return this.focus('exterior',detail,instant);
        level=layout.byId.get(hall.level);room=!layout.byId.has('P0')&&hall.y<0?'Acceso desde la calle':hall.name||'Fachada';
        if(layout.id==='15100')room='Estación del Norte';
        if(fronts[layout.id]&&!this.model.building){
          const [eye,target,fov]=fronts[layout.id];
          rig.lens(fov);next=pose(eye,target);
        }else{
          const f=!this.model.building&&hall.style!=='atocha-historic'&&frente(layout,rig.camera.aspect);
          if(f){rig.lens();next=pose(...f)}else next=this.face(hall);
        }
        roof=true;
        break;
      case 'cut':
        level=layout.kind==='terminus'&&trackLevel?trackLevel:
          (hall&&layout.byId.get(hall.level))||trackLevel||layout.levels[0];
        next=this.cutView(level);room='Sección, '+level.name;
        break;
      case 'hall':
        if(!hall)return this.focus('cut',detail,instant);
        level=layout.byId.get(hall.level);room=hall.name;
        next=this.hall(hall);roof=true;
        break;
      case 'track':{
        const track=typeof detail.track==='object'?detail.track:
          layout.tracks.find(t=>t.n===String(detail.track));
        if(!track)return false;
        level=layout.byId.get(track.level);
        room='Vía '+track.n+(track.projected?' en proyecto':track.historical?' histórica':'');
        const pl=platformNear(layout,track);
        const side=pl&&pl.x<track.x?-1:1;
        const z=track.through?pl?.z??(track.z0+track.z1)*.5:track.z0+8;
        if(pl&&level.y<streetLevel(layout)-.3&&!trench(level)){
          // La vista de una vía soterrada se toma desde el andén. La vista
          // Planta conserva la sección abierta para examinar el conjunto.
          const near=pl.z-pl.d/2,far=pl.z+pl.d/2;
          const eyeZ=clamp(z-12,near+Math.min(3,pl.d*.1),far-Math.min(16,pl.d*.4));
          const edge=pl.x-side*pl.w/2;
          const eyes=[];
          for(const dz of [0,4,-4,8,-8,12])for(const offset of [1.32,2.1,.94]){
            const zz=eyeZ+dz;
            if(zz>near+.32&&zz<far-2)eyes.push([edge+side*Math.min(offset,pl.w*.68),level.y+1.81,zz]);
          }
          if(eyes.length){
            rig.lens(54);
            next=this.avoidColumns(level.id,eyes,[track.x,level.y+1.41,Math.min(far,eyeZ+17)]);
            roof=true;
          }
        }
        next??=pose([track.x+side*8.46,level.y+8.891,z-18.944],[track.x,level.y+1.036,z+6.483]);
        selection=track;
        break;
      }
      case 'security':{
        const check=level.features.find(f=>f.kind==='check')||layout.checkpoint;
        if(!check)return this.focus('hall',detail,instant);
        level=layout.byId.get(check.level);room=check.name;
        next=this.checkPose(check);roof=true;selection=check;
        break;
      }
      case 'train':case 'platforms':{
        item=this.findTrain(detail?.train??detail?.track);
        level=layout.byId.get(item?.level)||trackLevel||level;
        if(!item){
          // Sin ningún tren a la vista, el andén que queda delante del edificio.
          const r=hall&&Math.abs(hall.y-level.y)<4?hall:null,vias=layout.tracks.filter(t=>t.level===level.id&&platformNear(layout,t));
          const t=vias.sort((a,b)=>(b.through?1:0)-(a.through?1:0)||Math.abs(a.x-(r?.x||0))-Math.abs(b.x-(r?.x||0)))[0];
          name='platforms';room=level.name;
          next=t&&level.y>-1?this.trainPose({track:t,x:t.x,group:{position:{z:clamp(r?.z??0,t.z0+20,t.z1-20)}}},true):this.cutView(level);
          break;
        }
        if(name==='train')this.model.fleet.promote(item);
        if(name==='train'&&detail.inside){
          inside=this.views(item,detail.arrival).find(v=>v.id===detail.inside)||null;
          if(inside){
            const coach=this.boarding?.item===item?this.boarding?.door.coche:null;
            const seat=coach&&inside.positions?.seats?seatOfCoach(inside,coach):undefined;
            aboard=interiorAt(inside,seat);
            const point=aboard||detail.replay&&inside.travel||inside;
            rig.lens(point.fov);next=cabinPose(point,item.group);
            roof=true;room=inside.name+', '+item.row.product;break;
          }
        }
        next=detail.replay?this.replayPose(item,detail.arrival):this.trainPose(item,name==='platforms');
        room=item.row.product+', vía '+item.track.n;
        roof=name==='train';break;
      }
      case 'walk':{
        level=detail.level||level;
        if(!this.paths.has(level)){
          level=layout.levels.filter(l=>this.paths.has(l)).sort((a,b)=>
            Math.abs(a.y-level.y)-Math.abs(b.y-level.y))[0];
        }
        if(!level)return false;
        if(!detail.landing&&rig.walk&&!rig.inside&&this.level===level&&detail.point)return this.walkTo(detail.point);
        next=detail.landing||this.walkHere(level,detail.point);
        if(!next)return false;
        // Orbit and photographic views can show the platform directly.
        // On foot, begin on the public side unless already on a valid trip.
        if(!detail.landing&&this.paths.security.level(level).secure(next.x,next.z)){
          const start=this.paths.publicStart(level);
          this.handlers.note?.(start?'Para embarcar, pasa por el control de equipaje.':'Esta zona no tiene acceso público.');
          if(!start)return false;
          level=start.level;next=start.pose;
        }
        roof=true;walk=true;room=level.name;
        break;
      }
      case 'feature':{
        const f=detail.feature;
        if(!f)return false;
        level=layout.byId.get(f.level)||level;room=f.name;selection=f;
        const lift=f.streetLift&&surfacePlan(layout).portals.find(p=>p.lift&&p.fid===f.fid);
        if(lift){
          const d=this.widthFit(lift.w+2.31,7.44);
          this.rig.lens(43);
          next=inRoom(lift,[-d*.41,2.7+d*.116,lift.d/2+d],[0,2.04,lift.d*.28]);
          roof=true;name='facade';
        }else if(f.kind==='check'||f.kind==='gate'){
          next=this.checkPose(f);roof=true;
        }else if(f.kind==='garden'&&hall){
          next=this.hall(hall);roof=true;
        }else{
          const distance=Math.max(9,Math.min(34,Math.max(f.w,f.d)*1.413));
          next=inRoom(f,[distance*.48,distance*.57,-distance*.617],[0,1.475,0]);
        }
        break;
      }
      case 'room':{
        const r=detail.room||hall;
        if(!r)return false;
        level=layout.byId.get(r.level)||level;room=r.name;selection=r;
        next=this.frame(r,49,32,1.104);break;
      }
      default:return false;
    }
    this.level=level;this.roof=roof;this.mode=name;this.room=room||level.name;
    this.item=item;this.selection=selection;
    this.model.fleet.focusKey=name==='train'?item?.key:null;
    this.replay=name==='train'&&detail.replay?{replay:true,train:detail.train,arrival:detail.arrival}:null;
    this.inside=inside;this.aboard=aboard;this.reference=inside?{...next}:null;
    if(!inside||item!==this.boarding?.item)this.boarding=null;
    this.rig.floor=level.y;
    this.model.section(level,roof,walk);
    if(!instant&&rig.rotate)rig.autorotate(false);
    rig.go(next,{instant,walk,inside:!!inside,through:detail.through,duration:detail.through?1680:walk?487:712});
    this.handlers.change?.(this.status);
    return true;
  }
  toggleRoof(){
    this.roof=!this.roof;
    this.model.section(this.level,this.roof,false);
    this.handlers.change?.(this.status);
    this.rig.change(false);
  }
  pick(x,y,twice){
    if(this.inside)return;
    if(this.guide){this.guide=null;this.rig.change(false)}
    const {rig,layout,level,model}=this;
    const hit=rig.ground(x,y,level.y);
    const eye=rig.camera.position,ray=rig.ray(x,y);
    const radius=clamp(rig.pose.range*.011,.374,3.456);
    let nearby=hit?eye.distanceTo(hit)+.79:220,feature,train;
    for(const f of level.features){
      const d=volume(eye,ray,f,f.y,serviceHeight(f),Math.min(radius*.314,.31));
      if(d<nearby){nearby=d;feature=f}
    }
    for(const t of model.fleet.items)if(t.group.visible&&t.level===level.id){
      const box={x:t.x,z:t.group.position.z+t.stock.length*.5,w:t.stock.v.width,d:t.stock.length};
      const d=volume(eye,ray,box,t.y,t.stock.v.height,.042);
      if(d<nearby){nearby=d;train=t;feature=null}
    }
    if(!feature&&!train&&hit){
      const features=level.features.filter(f=>contains(f,hit.x,hit.z,radius));
      feature=features.sort((a,b)=>a.w*a.d-b.w*b.d)[0];
    }
    if(rig.walk&&hit&&['garden','check'].includes(feature?.kind)&&this.topSurface(hit.x,hit.z))return this.walkTo(hit);
    if(feature){
      if(rig.walk&&(isLift(feature)||slopes.has(feature.kind))&&feature.to){
        const link=this.paths.links(level).find(l=>l.feature===feature);
        if(link&&this.useConnection(link))return;
      }
      if(twice){
        if(feature.to&&layout.byId.has(feature.to))return this.focus(feature.to);
        return this.focus('feature',{feature});
      }
      this.handlers.pick?.({feature,kind:'feature',x,y});return;
    }
    if(train){
      const door=rig.walk&&!rig.inside&&this.status.connection;
      if(door?.board&&door.item===train&&this.useConnection(door))return;
      if(twice)return this.focus('train',{train});
      this.handlers.pick?.({train,kind:'train',x,y});return;
    }
    if(!hit)return;
    const track=level.tracks.find(t=>contains(rectOfTrack(t),hit.x,hit.z,radius));
    if(track&&!twice){this.handlers.pick?.({track,kind:'track',x,y});return}
    if(rig.walk)return this.walkTo(hit);
    const hall=roomAt(level,hit.x,hit.z)||level.halls.find(r=>contains(r,hit.x,hit.z));
    if(twice){
      if(this.topSurface(hit.x,hit.z))this.focus('walk',{point:hit});
      else if(!rig.walk){
        rig.go({...rig.pose,x:hit.x,z:hit.z,range:Math.max(3,rig.pose.range*.484)});
      }
      return;
    }
    this.handlers.pick?.(hall?{room:hall,kind:'hall',x,y}:null);
  }
}
