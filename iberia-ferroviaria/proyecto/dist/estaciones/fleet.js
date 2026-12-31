import * as T from './vendor/three.js';
import {stockFor,makeTrain} from './train.js';
import {servesPassengers,trackGauge,trackWidths,canStand} from './layout.js';

const productFor={av:'AVE',cer:'Cercanías',ld:'Alvia',md:'Media Distancia'};
const reserve={av:['s103','s112','s106avlo','s104'],cer:['r465','s446'],md:['s449','r599'],ld:['s130','s120']};
function minutesTo(row,minute){
  let t=row.dep+row.delay-minute;
  if(t < -720)t+=1440;
  return t;
}
function startZ(track,stock){
  const space=track.z1-track.z0-stock.length;
  return track.z0+(track.through?space*.5:Math.min(Math.max(2,space*.24),12));
}

// An attribution in the UI distinguishes simulated platform use from a
// published departure. Never add invented trains to the real timetable.
export function stageTrains(layout,traffic,minute,date,limit=9){
  const seen=new Set(),staged=[];
  const place=(track,row,parked=false)=>{
    if(!track||seen.has(track)||staged.length>=limit)return;
    const available=track.z1-track.z0;
    const gauge=trackGauge(track,row),widths=trackWidths(track);
    const spec={...row,gauge};
    if(!row.model&&gauge===1000)spec.model=track.electrified===false?'s2700':'s3600';
    const stock=stockFor(spec,date,available-8);
    if(stock.length>available+8)return;
    const t=minutesTo(row,minute);
    const berth=startZ(track,stock);
    const stay=track.through?(row.type==='cer'?3.5:9):(row.type==='cer'?9:32);
    let offset=0;
    // Near the stopping point speed tends continuously to zero. The front
    // of a terminating service runs towards the buffer, then reverses.
    if(!parked&&t<0)offset=Math.min(available,Math.pow(-t*60,2)*.164);
    else if(!parked&&t>stay){
      const seconds=(t-stay)*60;
      offset=Math.min(available,seconds*seconds*.137)*(track.through?-1:1);
    }
    const z=berth+offset;
    if(z>track.z1||z+stock.length<track.z0)return;
    const offsetX=widths.length>1?(gauge-Math.max(...widths))/2000:0;
    staged.push({row,track,stock,parked,berth,z,x:track.x+offsetX,y:track.y-.68,
      level:track.level,minutes:t,offset,stay,key:track.n+'|'+stock.key+'|'+row.key});
    seen.add(track);
  };
  const sorted=traffic.filter(r=>r.track)
    .map(r=>[r,minutesTo(r,minute)]).sort((a,b)=>a[1]-b[1]);
  for(const [row,t] of sorted){
    if(t< -1.05||t>34)continue;
    place(row.track,row);
  }
  // With a sparse game timetable leave a few idle consists stabled as scale
  // references. They have no destination, time, real service ID or action.
  const available=layout.tracks.filter(t=>servesPassengers(t)&&layout.platforms.some(p=>
    p.level===t.level&&p.tracks.includes(t.n)));
  const target=Math.min(limit,Math.ceil(available.length*.34));
  if(staged.length<target){
    const choices=available.slice();
    for(let i=0;i<target;i++){
      const index=Math.min(choices.length-1,Math.floor((i+.5)*choices.length/target));
      const track=choices[index];
      if(!track||seen.has(track))continue;
      const type=track.type||'md';
      const choicesFor=(trackGauge(track)===1000?['s3600','s2700','s2400']:[
        ...reserve[type]||reserve.md,...reserve.ld]).filter(model=>canStand(track,{model}));
      if(!choicesFor.length)continue;
      const model=choicesFor[i%choicesFor.length];
      const product=model==='s106avlo'?'Avlo':model==='s104'?'Avant':productFor[type]||'Regional';
      place(track,{parked:true,key:'depósito-'+track.n,product,type,model,dep:minute,delay:0,track,
        platform:track.n,destination:'Sin servicio',number:''},true);
      if(staged.length>=target)break;
    }
  }
  return staged;
}

// Only the instanced buffers and merged skin belong to an individual train.
// Unit geometry, PBR finishes and atlases belong to the station's shared Look.
function freeTrain(group,look) {
  const shared=new Set(look.geometry.values());
  group.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    if(o.geometry&&!shared.has(o.geometry))o.geometry.dispose();
  });
  group.removeFromParent();
  group.clear();
}

export class Fleet {
  constructor(layout,look,extra={}){
    this.cargarTren=extra.cargarTren;this.disposed=false;this.pending=new Set();
    this.layout=layout;this.look=look;this.items=[];this.used=new Set();
    this.group=new T.Group();this.group.name='Material rodante';
    this.capacity=look.detailed?9:5;
  }
  update(traffic,options){
    this.date=options.date;
    const next=stageTrains(this.layout,traffic,options.minute,options.date,this.capacity);
    const existing=new Map(this.items.map(item=>[item.key,item]));
    for(const entry of next){
      const old=existing.get(entry.key);
      if(old){
        entry.group=old.group;
        existing.delete(entry.key);
      }else{
        entry.group=makeTrain(this.look,entry.stock,this.look.detailed?1:0);
        this.group.add(entry.group);
      }
      if(!old)entry.group.position.set(entry.x,entry.y,entry.z);
      entry.group.userData.entry=entry;
    }
    for(const item of existing.values())freeTrain(item.group,this.look);
    this.items=next;
    const used=new Set(this.items.map(item=>'Esmalte '+item.stock.v.key));
    for(const key of this.used)if(!used.has(key)){
      const mat=this.look.materials.get(key);
      mat?.map?.dispose();mat?.dispose();this.look.materials.delete(key);
    }
    this.used=used;
  }
  visible(level){
    for(const item of this.items)item.group.visible=item.exposed=!level||item.track.y<=level.y+.01;
  }
  nearest(x,z){
    let best,d=Infinity;
    for(const item of this.items)if(item.group.visible){
      const p=item.group.position;
      const dist=Math.hypot(p.x-x,p.z-z);
      if(dist<d){best=item;d=dist}
    }
    return best;
  }
  promote(selected){
    if(!selected)return;
    this.loadDetail(selected);
    const level=this.look.detailed?2:1;
    if(selected.group.userData.quality>=level)return;
    const object=makeTrain(this.look,selected.stock,level);
    object.position.copy(selected.group.position);
    object.userData.entry=selected;
    object.visible=selected.group.visible;
    this.group.add(object);
    freeTrain(selected.group,this.look);
    selected.group=object;
  }
  async loadDetail(selected){
    if(!this.cargarTren||selected.group.userData.addon||this.pending.has(selected.key))return;
    const {key,stock,row}=selected;
    this.pending.add(key);
    try{
      const group=await this.cargarTren({modelo:stock.v.model,producto:row.product,
        fecha:this.date,coches:stock.count,calidad:2,look:this.look});
      if(!group?.isObject3D)return;
      const item=this.items.find(t=>t.key===key);
      if(!item||this.disposed){freeTrain(group,this.look);return}
      group.position.copy(item.group.position);group.visible=item.group.visible;
      group.userData.entry=item;group.userData.addon=true;group.userData.quality=2;
      this.group.add(group);freeTrain(item.group,this.look);
      item.group=group;
      this.look.invalidate();
    }catch{ /* The procedural mesh stays on screen. */ }
    finally{this.pending.delete(key)}
  }
  tick(seconds){
    let active=false;
    for(const item of this.items) {
      // Smooth a small timetable tick, snap a simulation fast-forward. There
      // is no motion while the game is paused and no independent clock drift.
      const p=item.group.position;
      const dz=item.z-p.z;
      if(Math.abs(dz)<.025)continue;
      p.z+=Math.abs(dz)>180?dz:dz*(1-Math.exp(-seconds*2.9));
      active=true;
    }
    return active;
  }
  dispose(){
    this.disposed=true;
    for(const item of this.items)freeTrain(item.group,this.look);
    this.items=[];
    this.used.clear();
  }
}
