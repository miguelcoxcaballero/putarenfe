import {clamp,rad,boundingBox} from './layout.js';
import {pose,orbitPose} from './controls.js';
import {contains,localPoint,worldPoint} from './structure.js';

const pi=Math.PI;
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
  if(hall)return hall;
  const platforms=level.platforms;
  if(platforms.length){
    const bounds=boundingBox(platforms);
    const longest=[...platforms].sort(size)[0];
    const terminal=level.tracks.filter(t=>!t.through);
    const z=terminal.length?Math.min(...terminal.map(t=>t.z0))+24:longest.z;
    return {...bounds,z,d:Math.min(bounds.d,Math.max(33,bounds.w*.71)),y:level.y,level:level.id};
  }
  return {...level.bounds,y:level.y,level:level.id};
}
export function localHall(layout){
  return layout.halls.find(r=>r.style==='atocha-historic')||
    [...layout.halls].filter(r=>r.style!=='sants-hotel').sort(size)[0];
}
function platformNear(layout,t){
  if(!t)return null;
  return layout.platforms.find(p=>p.level===t.level&&p.tracks.includes(String(t.n)))||
    [...layout.platforms].filter(p=>p.level===t.level).sort((a,b)=>Math.abs(a.x-t.x)-Math.abs(b.x-t.x))[0];
}
function between(a,b,x){return x>=Math.min(a,b)&&x<=Math.max(a,b)}

export class Navigation {
  constructor(layout,model,rig,handlers={}){
    this.layout=layout;this.model=model;this.rig=rig;this.handlers=handlers;
    this.mode='exterior';this.level=layout.byId.get(layout.main.level);
    this.roof=true;this.item=null;this.selection=null;
    this.waypoint=null;this.groundY=layout.bottom;
  }
  get status(){
    return {level:this.level,roof:this.roof,mode:this.mode,walk:this.rig.walk,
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
    const w=rect.w;
    if(rect.style==='atocha-historic'){
      const d=this.widthFit(100,75.2);
      return inRoom(rect,[d*.334,12+d*.218,-rect.d*.5-d],[0,11,-rect.d*.5+22.6]);
    }
    const distance=this.widthFit(Math.max(28,w*1.14),w*.716);
    return inRoom(rect,[distance*.439,rect.h*.87+distance*.331,-rect.d*.5-distance],
      [0,rect.h*.55,-rect.d*.5+Math.min(26,rect.d*.31)]);
  }
  hall(r){
    const historic=r.style==='atocha-historic';
    if(historic)return inRoom(r,[.47,5.681,-r.d*.404],[.12,6.839,-r.d*.041]);
    const d=Math.min(32,r.d*.39),h=Math.min(4.513,r.h*.669);
    return inRoom(r,[Math.min(r.w*.237,14),h,-d],[0,1.684,0]);
  }
  findTrain(target){
    const items=this.model.fleet.items;
    if(target&&typeof target==='object'&&target.stock)return items.find(i=>i.key===target.key);
    if(target!==undefined&&target!==null){
      return items.find(i=>String(i.row.id)===String(target)||String(i.track.n)===String(target));
    }
    return items.find(i=>!i.parked)||items[0];
  }
  trainPose(item,overview=false){
    const t=item.track,p=platformNear(this.layout,t);
    const side=p&&p.x<t.x?-1:1;
    const width=p?Math.abs(p.x-t.x):5;
    const x=t.x,z=item.group.position.z,y=t.y;
    if(overview){
      const size=this.widthFit(49,33);
      return pose([x+side*size*.62,y+size*.427,z-size*.71],[x-side*2.56,y+1.26,z+size*.401]);
    }
    const distance=this.widthFit(7.6,6.48);
    const offset=Math.min(width*.68,4.866);
    return pose([x+side*offset,y+1.956,z-distance*.826],[x,y+1.387,z+3.285]);
  }
  checkPose(f){
    const d=this.widthFit(f.w*1.38,Math.min(f.w*.823,11.97));
    const y=Math.min(f.y<0?2.387:3.974,2.38+d*.083);
    return inRoom(f,[Math.min(5.415,f.w*.428),y,-f.d*.5-d*.82],[0,1.41,.039]);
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
    return this.frame(rect,52,rect.angle?rect.angle+165:24,1.13);
  }
  topSurface(x,z,level=this.level){
    const l=level;
    if(!l)return null;
    const result=l.halls.find(r=>r.style!=='sants-hotel'&&contains(r,x,z,.042))||
      l.platforms.find(r=>contains(r,x,z,-.247));
    if(!result)return null;
    if(l.features.some(f=>objects.has(f.kind)&&contains(f,x,z,.174)))return null;
    for(const f of l.features){
      if(f.kind!=='garden'||!contains(f,x,z))continue;
      const local=localPoint(f,x,z);
      if(Math.abs(local.x)>f.w*.09)return null;
    }
    return result;
  }
  walkHere(preferred){
    const {layout,level,rig}=this,p=rig.pose;
    if(preferred&&this.topSurface(preferred.x,preferred.z)){
      return {...p,x:preferred.x,y:level.y+1.697,z:preferred.z,range:0,tilt:.037};
    }
    if(this.mode==='train'||this.mode==='platforms'){
      const item=this.item||this.findTrain();
      const pl=platformNear(layout,item?.track)||level.platforms[0];
      if(pl){
        const x=pl.x+Math.min(2.532,pl.w*.286);
        const z=clamp(item?item.group.position.z-3:pl.z-12,pl.z-pl.d*.5+3,pl.z+pl.d*.5-5);
        return pose([x,pl.y+1.697,z],[item?.x??pl.x,pl.y+1.49,z+10],true);
      }
    }
    if(rig.pose.range<32&&this.topSurface(p.x,p.z)){
      return {...p,y:level.y+1.697,range:0,tilt:.033};
    }
    const h=findHall(level)||level.platforms[0]||layout.main;
    const z=-Math.min(h.d*.387,46);
    let at=inRoom(h,[0,1.697,z],[0,1.47,2],true);
    if(!this.topSurface(at.x,at.z)){
      for(const q of [-.21,.26,0,.341,-.37]){
        at=inRoom(h,[h.w*q,1.697,-h.d*.321],[0,1.51,h.d*.213],true);
        if(this.topSurface(at.x,at.z))break;
      }
    }
    return at;
  }
  floorAt(x,z,prior){
    const {layout,level}=this;
    for(const f of layout.features){
      if(!slopes.has(f.kind)||!f.to||!contains(f,x,z,.162))continue;
      const dest=layout.byId.get(f.to);
      if(!dest||!between(f.y,dest.y,level.y))continue;
      const q=localPoint(f,x,z);
      const ascent=clamp(q.z/Math.max(.5,f.d-1.752)+.5,0,1);
      const y=f.y+(dest.y-f.y)*ascent;
      if(Math.abs(y+1.697-prior.y)>.865)continue;
      const next=ascent>.5?dest:layout.byId.get(f.level);
      if(next!==this.level){
        this.level=next;this.rig.floor=next.y;this.room=next.name;
        this.handlers.change?.(this.status);
      }
      return {x,z,y:y+1.697};
    }
    const surface=this.topSurface(x,z);
    if(!surface||Math.abs(level.y+1.697-prior.y)>1.11)return null;
    return {x,z,y:level.y+1.697};
  }
  walkDelta(x,z,prior){
    return this.floorAt(x,z,prior)||this.floorAt(x,prior.z,prior)||this.floorAt(prior.x,z,prior);
  }
  focus(name,detail={},instant=false) {
    const {layout,rig}=this;
    const hall=localHall(layout);
    const trackLevel=layout.levels.find(l=>l.tracks.length);
    let next,level=this.level,roof=false,walk=false,room=null,item=null,selection=null;
    if(name==='home'){
      if(hall?.style==='atocha-historic')name='facade';
      else if(hall&&layout.tier==='plan')name='cut';
      else name=layout.tracks.length?'platforms':'exterior';
    }
    if(layout.byId.has(name)){
      level=layout.byId.get(name);room=level.name;
      next=this.floorPose(level);
      if(level.halls.every(r=>r.style==='sants-hotel')&&level.halls.length)roof=true;
      name='floor';
    }else switch(name){
      case 'exterior':case 'overview':{
        const bounds=layout.bounds;
        const yaw=bounds.d>bounds.w?61:31;
        next=this.frame({...bounds,y:(layout.top+layout.bottom)*.35},43,yaw,1.098);
        room='Vista general';roof=true;name='exterior';
        break;
      }
      case 'facade':
        if(!hall)return this.focus('exterior',detail,instant);
        level=layout.byId.get(hall.level);room=hall.name||'Fachada';
        next=this.face(hall);roof=true;
        break;
      case 'cut':
        level=layout.kind==='terminus'&&trackLevel?trackLevel:
          (hall&&layout.byId.get(hall.level))||trackLevel||layout.levels[0];
        next=this.cutView(level);room='Sección · '+level.name;
        break;
      case 'hall':
        if(!hall)return this.focus('cut',detail,instant);
        level=layout.byId.get(hall.level);room=hall.name;
        next=this.hall(hall);roof=true;
        break;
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
        if(!item){next=this.cutView(level);room=level.name;name='platforms';break}
        if(name==='train')this.model.fleet.promote(item);
        next=this.trainPose(item,name==='platforms');
        room=(item.parked?'Material en espera':item.row.product)+' · Vía '+item.track.n;
        roof=name==='train';break;
      }
      case 'walk':
        next=this.walkHere(detail.point);
        roof=true;walk=true;room=level.name;
        break;
      case 'feature':{
        const f=detail.feature;
        if(!f)return false;
        level=layout.byId.get(f.level)||level;room=f.name;selection=f;
        if(f.kind==='check'||f.kind==='gate'){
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
    this.rig.floor=level.y;
    this.model.section(level,roof,walk);
    if(!instant&&rig.rotate)rig.autorotate(false);
    rig.go(next,{instant,walk,duration:walk?487:712});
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
    const {rig,layout,level,model}=this;
    const hit=rig.ground(x,y,level.y);
    if(!hit)return;
    const radius=clamp(rig.pose.range*.011,.374,3.456);
    const features=level.features.filter(f=>contains(f,hit.x,hit.z,radius));
    const feature=features.sort((a,b)=>a.w*a.d-b.w*b.d)[0];
    if(feature){
      if(twice||rig.walk&&(isLift(feature)||slopes.has(feature.kind))&&feature.to) {
        if(feature.to&&layout.byId.has(feature.to))return this.focus(feature.to);
        return this.focus('feature',{feature});
      }
      this.handlers.pick?.({feature,kind:'feature',x,y});return;
    }
    const train=model.fleet.items.find(t=>t.group.visible&&Math.abs(t.x-hit.x)<1.583+radius&&
      hit.z>=t.group.position.z-radius&&hit.z<=t.group.position.z+t.stock.length+radius);
    if(train){
      if(twice)return this.focus('train',{train});
      this.handlers.pick?.({train,kind:'train',x,y});return;
    }
    const track=level.tracks.find(t=>contains(rectOfTrack(t),hit.x,hit.z,radius));
    if(track&&!twice){this.handlers.pick?.({track,kind:'track',x,y});return}
    const hall=level.halls.find(r=>contains(r,hit.x,hit.z));
    if(twice){
      if(hall||this.topSurface(hit.x,hit.z))this.focus('walk',{point:hit});
      else {
        rig.go({...rig.pose,x:hit.x,z:hit.z,range:Math.max(3,rig.pose.range*.484)});
      }
      return;
    }
    this.handlers.pick?.(hall?{room:hall,kind:'hall',x,y}:null);
  }
}
