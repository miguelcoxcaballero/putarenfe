import * as T from './vendor/three.js';
import {stockFor,makeTrain} from './train.js';
import {Batch} from './geometry.js';
import {animationTrack,berthAt,servesPassengers,trackGauge,trackWidths,canStand} from './layout.js';
import {approach,dwellTime,clearanceAt} from './replay.js';
import {antes,despues,situarEnVia,enCurva} from './playa.js';

const productFor={av:'AVE',cer:'Cercanías',ld:'Alvia',md:'Media Distancia'};
const reserve={av:['s103','s112','s106avlo','s104','s100'],cer:['r465','s446','s440'],md:['s449','r599','r592'],ld:['s130','s120']};
const introduction={s100:1992,s103:2007,s112:2010,s106avlo:2024,s104:2004,
  s446:1989,r465:2004,s440:1974,s449:2009,r599:2009,r592:1981,s130:2007,s120:2006,
  s2400:1983,s2700:2009,s3600:2000};
function occupancyFor(item){
  if(item.parked)return 0;
  const {row,minutes,stay}=item;
  const initial=row.arrivalOccupancy??(row.first?0:row.occupancy);
  const final=row.last||row.arrivalOnly?0:row.occupancy;
  if(!Number.isFinite(initial)||!Number.isFinite(final))return undefined;
  const elapsed=(stay-minutes)*60,boarding=stay*60;
  // Sample the dwell in a few steps, so occupied seats change while the
  // doors are open rather than on every frame of a moving train.
  const duration=row.last||row.arrivalOnly?Math.min(boarding-3,118):Math.max(4,boarding-14);
  const mix=Math.min(1,Math.max(0,Math.floor((elapsed-4)/Math.max(1,duration)*8)/8));
  return Math.min(1,Math.max(0,initial+(final-initial)*mix));
}
// Un tren que nace en la estación despierta unos minutos antes de salir; el que
// termina baja el pantógrafo tras vaciarse y lo sube otra vez para retirarse.
// Las puertas esperan un instante tras la parada y cierran con margen antes de salir.
const doorway=(since,left)=>Math.max(0,Math.min(1,(since-1.8)/2.8,(left-6.5)/2.8));
function wantsPower(item){
  if(item.parked||item.track.electrified===false)return false;
  const {row,stay,minutes}=item,elapsed=stay-minutes;
  if(stay<4||minutes<Math.min(3.5,stay*.5)||elapsed<0)return true;
  return !(row.first||(row.last||row.arrivalOnly)&&elapsed>1.6);
}
function minutesTo(row,minute){
  return clearanceAt(row,minute)-minute;
}


// An attribution in the UI distinguishes simulated platform use from a
// published departure. Never add invented trains to the real timetable.
export function stageTrains(layout,traffic,minute,date,limit=9,priority=null){
  const seen=new Set(),staged=[];
  const place=(reference,row,parked=false)=>{
    if(!reference||seen.has(reference)||staged.length>=limit)return;
    const track=animationTrack(layout,reference);
    const available=track.z1-track.z0;
    const gauge=trackGauge(track,row),widths=trackWidths(track);
    const spec={...row,gauge};
    if(!row.model&&gauge===1000)spec.model=track.electrified===false?'s2700':'s3600';
    const stock=stockFor(spec,date,available-8);
    if(stock.length>available+8)return;
    const t=minutesTo(row,minute);
    const berth=berthAt(layout,track,stock.length);
    const stay=dwellTime(row,track);
    // Near the stopping point speed tends continuously to zero. The front
    // of a terminating service runs towards the buffer, then reverses.
    const offset=parked?0:approach(row,minute,stay,track);
    const z=berth+offset;
    const inScene=z<=track.z1+despues(track)&&z+stock.length>=track.z0-antes(track);
    if(!inScene&&row.key!==priority)return;
    const offsetX=widths.length>1?(gauge-Math.max(...widths))/2000:0;
    staged.push({row,track,stock,parked,berth,z,inScene,x:track.x+offsetX,y:track.y-.68,
      level:track.level,minutes:t,offset,stay,key:track.n+'|'+stock.key+'|'+row.key});
    seen.add(reference);
  };
  const sorted=traffic.filter(r=>r.track)
    .map(r=>[r,minutesTo(r,minute)])
    // Primero los que entran o salen: el tren anunciado tiene que verse siempre.
    .sort((a,b)=>{const moving=([r,t])=>t<.15||t>dwellTime(r)-.1&&t<dwellTime(r)+1.5?0:1;return moving(a)-moving(b)||a[1]-b[1]});
  const selected=priority&&traffic.find(r=>r.key===priority);
  if(selected)place(selected.track,selected);
  for(const [row,t] of sorted){
    if(t< -2.3||t>dwellTime(row)+2.3)continue;
    place(row.track,row);
  }
  // With a sparse game timetable leave a few idle consists stabled as scale
  // references. They have no destination, time, real service ID or action.
  const available=layout.tracks.filter(t=>servesPassengers(t)&&layout.platforms.some(p=>
    p.level===t.level&&p.tracks.includes(t.n)));
  const target=Math.min(limit,Math.ceil(available.length*.34));
  const year=date instanceof Date?date.getFullYear():Number(String(date||'').slice(0,4))||2026;
  if(staged.length<target){
    const choices=available.slice();
    for(let i=0;i<target;i++){
      const index=Math.min(choices.length-1,Math.floor((i+.5)*choices.length/target));
      const track=choices[index];
      if(!track||seen.has(track))continue;
      const type=track.type||'md';
      // Una vía vacía de Cercanías mantiene su tipo de material. El
      // ancho variable por sí solo no convierte un Alvia en un tren local.
      const options=trackGauge(track)===1000?['s3600','s2700','s2400']:reserve[type]||reserve.md;
      const compatible=model=>canStand(track,{model})&&year>=introduction[model]&&(model!=='s440'||year<2022);
      let choicesFor=options.filter(compatible);
      if(!choicesFor.length&&type!=='cer'&&type!=='av')choicesFor=reserve.ld.filter(compatible);
      if(!choicesFor.length)continue;
      const model=choicesFor[i%choicesFor.length];
      const product=model==='s106avlo'?'Avmi':model==='s104'?'Avant':
        type==='cer'&&['bcn','gir','lle','tar'].includes(layout.city)?'Retardies':productFor[type]||'Regional';
      place(track,{parked:true,key:'depósito-'+track.n,product,type,model,dep:minute,delay:0,track,
        platform:track.n,destination:'Sin servicio',number:''},true);
      if(staged.length>=target)break;
    }
  }
  return staged;
}

// La maqueta de espera es una pieza rígida: no puede doblarse por los desvíos, así
// que solo se enseña junto al andén. El tren de verdad llega enseguida.
function aLaVista(item){
  const d=item.group.userData;
  return d.addon||d.ligero||item.z<=item.track.z1&&item.z+item.stock.length>=item.track.z0;
}
// Forma del tren sobre su vía, en las coordenadas del propio grupo.
function trazadoDe(item,largo){
  const t=item.track,p=item.group.position,x0=p.x,z0=p.z;
  if(!enCurva(t,z0,largo)){
    if(!item.doblado)return undefined;
    item.doblado=false;return null;
  }
  item.doblado=true;
  const desvio=x0-t.x,r={};
  return z=>{situarEnVia(t,z0+z,r);return {x:r.x+desvio*Math.cos(r.giro)-x0,y:0,z:r.z-desvio*Math.sin(r.giro)-z0,giro:r.giro}};
}

// Only the instanced buffers and merged skin belong to an individual train.
// Unit geometry, PBR finishes and atlases belong to the station's shared Look.
function freeTrain(group,look) {
  if(group.userData.addon||group.userData.ligero){
    if(group.userData.grounding)freeTrain(group.userData.grounding,look);
    group.removeFromParent();
    group.userData.dispose?.();
    return;
  }
  const shared=new Set(look.geometry.values());
  group.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    if(o.geometry&&!shared.has(o.geometry))o.geometry.dispose();
  });
  group.removeFromParent();
  group.clear();
}

// A broad, soft contact band keeps the bogies grounded below canopies and
// in the battery-saving mode, where the direct sun shadow is unavailable.
function trainShadow(look,item,length){
  const b=new Batch(look,'Contacto del material rodante');
  const count=Math.max(1,item.stock.count||Math.round(length/21)),pitch=length/count;
  for(let i=0;i<count;i++){
    const z=(i+.5)*pitch;
    b.contact(0,.026,z,4.27,pitch*1.72,.8);
    for(const s of [-1,1])b.contact(0,.018,z+pitch*.348*s,3.54,5.04,.59);
  }
  return b.finish();
}

export class Fleet {
  constructor(layout,look,extra={}){
    this.cargarTren=extra.cargarTren;this.disposed=false;this.pending=new Set();
    this.issue=extra.issue;this.unavailable=new Set();
    this.layout=layout;this.look=look;this.items=[];this.used=new Set();
    this.group=new T.Group();this.group.name='Material rodante';
    this.capacity=look.detailed?9:6;
    this.gestionaPuertas=true;
    this.lastProbe=new T.Vector3(1e6,1e6,1e6);
  }
  update(traffic,options){
    this.date=options.date;
    this.minute=options.minute;
    this.precipitation=Boolean(options.rain||options.snow);
    this.replayKey=options.replayKey||null;
    this.visiting=!!options.visiting;
    const next=stageTrains(this.layout,traffic,options.minute,options.date,this.capacity,this.replayKey);
    const existing=new Map(this.items.map(item=>[item.key,item]));
    for(let i=0;i<next.length;i++){
      let entry=next[i];
      const old=existing.get(entry.key);
      if(old){
        // Preserve the selected instance used by the inspector and camera.
        next[i]=entry=Object.assign(old,entry);
        existing.delete(entry.key);
      }else{
        entry.group=makeTrain(this.look,entry.stock,this.look.detailed?1:0);
        this.group.add(entry.group);
        this.lastProbe.x=1e6;
      }
      if(!old||this.replayKey||options.visiting)entry.group.position.set(entry.x,entry.y,entry.z);
      entry.group.userData.entry=entry;
      this.showEntry(entry);
    }
    for(const item of existing.values()){
      item.inScene=false;
      freeTrain(item.group,this.look);
    }
    this.items=next;
    const used=new Set(this.items.map(item=>'Esmalte '+item.stock.v.key));
    for(const key of this.used)if(!used.has(key)){
      const mat=this.look.materials.get(key);
      mat?.map?.dispose();mat?.dispose();this.look.materials.delete(key);
    }
    this.used=used;
  }
  // Las visitas actualizan la oferta cada cinco segundos de juego, también
  // entre dos refrescos del minuto. Un tren nuevo hereda el corte de planta
  // y la ocultación de los andenes subterráneos desde su primer fotograma.
  showEntry(item){
    item.exposed=(!this.cut||item.track.y<=this.cut.y+.01)&&!this.hiddenLevels?.has(item.track.level);
    item.group.visible=item.exposed&&item.inScene&&aLaVista(item);
  }
  visible(level,hidden){
    this.cut=level;this.hiddenLevels=hidden;
    for(const item of this.items)this.showEntry(item);
  }
  seek(minute){
    this.minute=minute;
    for(const item of this.items){
      if(item.parked)continue;
      item.minutes=minutesTo(item.row,minute);
      item.offset=approach(item.row,minute,item.stay,item.track);
      item.z=item.berth+item.offset;
      item.group.position.z=item.z;
      item.inScene=item.z<=item.track.z1+despues(item.track)&&item.z+item.stock.length>=item.track.z0-antes(item.track);
      item.group.visible=item.exposed!==false&&item.inScene&&aLaVista(item);
    }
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
    if(!selected||selected.group.userData.addon)return;
    if(this.cargarTren){
      const request=this.loadDetail(selected);
      if(this.look.pending.length<48)this.look.pending.push(request);
    }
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
  reduce(entry){
    if(!entry.group.userData.addon)return;
    // Al alejarse queda el mismo tren en su versión ligera, sin interior.
    if(this.cargarTren&&!this.unavailable.has(entry.stock.v.model)){this.loadDetail(entry,true);return}
    const body=makeTrain(this.look,entry.stock,this.look.detailed?1:0);
    body.position.copy(entry.group.position);
    body.userData.entry=entry;body.visible=entry.group.visible;
    this.group.add(body);freeTrain(entry.group,this.look);
    entry.group=body;
    for(const k of ['puertasReales','cotaPuertas','aperture','side','passengerLoad','previousZ'])delete entry[k];
    this.look.invalidate();
  }
  // ligero: el tren de la flota sin el nivel cercano ni su interior. Es lo que se ve de lejos.
  async loadDetail(selected,ligero=false){
    if(!this.cargarTren||selected.noFit||(ligero?selected.group.userData.ligero:selected.group.userData.addon)||this.pending.has(selected.key)||
      this.unavailable.has(selected.stock.v.model))return;
    const {key,stock,row}=selected;
    this.pending.add(key);
    try{
      const group=await this.cargarTren({modelo:stock.v.model,producto:row.product,
        ocupacion:occupancyFor(selected),
        tension:row.tension??row.track?.tension??row.track?.voltage,
        destino:row.destination,linea:String(row.linea||row.line?.name||row.line?.id||
          (typeof row.line==='string'?row.line:'')||row.local&&/^([CR][A-Z]?\d+)\b/.exec(row.product)?.[1]||''),
        fecha:this.date,coches:stock.count,ancho:stock.v.gauge,calidad:ligero?0:this.look.detailed&&!this.look.software?2:1,look:this.look});
      if(!group?.isObject3D){this.unavailable.add(stock.v.model);return}
      group.userData.addon=!ligero;group.userData.ligero=ligero;
      const item=this.items.find(t=>t.key===key);
      if(!item||this.disposed){freeTrain(group,this.look);return}
      // El modelo exacto puede ser más largo que la aproximación. Si no
      // cabe, conserva el de reserva solo en esta vía. Sin esta marca se
      // volvería a pedir el mismo tren en cada fotograma y bloquearía al resto.
      if(group.userData.length>item.track.z1-item.track.z0+8){
        item.noFit=true;freeTrain(group,this.look);return;
      }
      group.position.copy(item.group.position);group.visible=item.group.visible;
      group.userData.entry=item;group.userData.quality=2;
      for(const k of ['puertasReales','cotaPuertas','aperture','side','passengerLoad','previousZ'])delete item[k];
      const shade=trainShadow(this.look,item,group.userData.length||stock.length);
      group.userData.grounding=shade;group.add(shade);
      const platform=this.layout.platforms.find(p=>p.level===item.track.level&&p.tracks.includes(item.track.n));
      item.side=platform?(platform.x>item.track.x?'derecho':'izquierdo'):null;
      group.userData.pantografo?.(item.panto??(wantsPower(item)?1:0));
      if(item.parked)group.userData.luces?.({cabeza:0,cola:.35,interior:.23,cabina:0});
      this.group.add(group);freeTrain(item.group,this.look);
      item.group=group;
      this.look.invalidate();
    }catch(error){this.unavailable.add(stock.v.model);this.issue?.('trenes',error)}
    finally{this.pending.delete(key);this.lastProbe.x=1e6}
  }
  tryNearby(camera){
    if(!this.cargarTren||!camera||this.pending.size)return;
    const eye=camera.position;
    if(eye.distanceToSquared(this.lastProbe)<1.44)return;
    this.lastProbe.copy(eye);
    const max=this.look.software?1:this.look.detailed?3:2;
    const detailed=[];
    let nearest,dist=this.look.software?22:47;
    for(const entry of this.items){
      const p=entry.group.position;
      const d=Math.hypot(p.x-eye.x,p.y-eye.y,Math.max(0,p.z-eye.z,eye.z-p.z-entry.stock.length));
      if(entry.group.userData.addon){
        const keep=entry.key===this.focusKey||entry.row.key===this.replayKey;
        detailed.push({entry,d:keep?-Infinity:entry.group.visible?d:Infinity});
        continue;
      }
      if(!entry.group.visible||entry.noFit||this.unavailable.has(entry.stock.v.model))continue;
      if(d<dist){dist=d;nearest=entry}
    }
    // Keep the inspected consist resident. While walking, a small distance
    // hysteresis prevents repeated swaps between two sides of an island.
    detailed.sort((a,b)=>a.d-b.d);
    while(detailed.length>max)this.reduce(detailed.pop().entry);
    if(nearest&&detailed.length===max&&dist+2.24<detailed.at(-1).d)this.reduce(detailed.pop().entry);
    if(nearest&&detailed.length<max)this.loadDetail(nearest);
    if(this.pending.size)return;
    // Los demás, también los que aún no han entrado, llevan la versión ligera.
    let far,score=Infinity;
    for(const entry of this.items){
      const data=entry.group.userData,p=entry.group.position;
      if(data.addon||data.ligero||entry.noFit||this.unavailable.has(entry.stock.v.model))continue;
      const d=Math.hypot(p.x-eye.x,p.y-eye.y,Math.max(0,p.z-eye.z,eye.z-p.z-entry.stock.length))+(entry.group.visible?0:1e4);
      if(d<score){score=d;far=entry}
    }
    if(far)this.loadDetail(far,true);
  }
  tick(seconds,camera,animate=true){
    this.tryNearby(camera);
    let active=false;
    for(const item of this.items) {
      // Smooth a small timetable tick, snap a simulation fast-forward. There
      // is no motion while the game is paused and no independent clock drift.
      const p=item.group.position;
      const dz=item.z-p.z;
      if(Math.abs(dz)>=.025){
        p.z+=Math.abs(dz)>180||!animate?dz:dz*(1-Math.exp(-seconds*2.9));
        active=true;
      }
      const data=item.group.userData;
      const power=wantsPower(item)?1:0;
      if(item.panto===undefined||!animate)item.panto=power;
      if(item.panto!==power){
        item.panto=power>item.panto?Math.min(1,item.panto+seconds/6):Math.max(0,item.panto-seconds/2.2);
        data.pantografo?.(item.panto);active=true;
      }
      const halted=Math.abs(item.offset)<.02&&!item.parked,left=item.minutes*60,since=item.stay*60-left;
      item.doors=halted?doorway(since,left):0;
      if(!data.addon&&!data.ligero)continue;
      const occupancy=occupancyFor(item);
      if(data.addon&&occupancy!==item.passengerLoad){
        data.ocupacion?.(occupancy??0);item.passengerLoad=occupancy;
      }
      const travel=p.z-(item.previousZ??p.z);
      item.previousZ=p.z;
      const distancia=Math.abs(travel)<34?travel:0;
      const velocidad=Math.max(-74,Math.min(74,distancia/Math.max(.001,seconds)));
      const stopped=Math.abs(dz)<.03&&Math.abs(item.offset)<.02&&!item.parked&&item.side;
      const secondsLeft=item.minutes*60,elapsed=item.stay*60-secondsLeft;
      const f=stopped?doorway(elapsed,secondsLeft):0;
      if(f!==item.aperture&&item.side){data.puertas?.(item.side,f);item.aperture=f}
      if(item.group.visible){
        const largo=data.length||item.stock.length,trazado=distancia||item.formado!==item.group?trazadoDe(item,largo):undefined;
        item.formado=item.group;
        if(data.grounding)data.grounding.visible=!item.doblado;
        data.tick?.(animate?seconds:0,{velocidad,distancia,fecha:this.date,minuto:this.minute,trazado,
          camara:camera,lluvia:this.precipitation&&!item.parked});
      }
    }
    return active;
  }
  // Lo que el oído necesita saber de cada tren.
  sounds(running=true){
    const e=1/240;
    return this.items.filter(i=>i.inScene).map(i=>{
      const at=m=>i.parked?0:Math.abs(approach(i.row,m,i.stay,i.track)),m=this.minute;
      const v0=Math.abs(at(m)-at(m-e))/(e*60),v1=Math.abs(at(m+e)-at(m))/(e*60),v=running?(v0+v1)/2:0;
      return {clave:i.key,modelo:i.stock.v.model,x:i.group.position.x,y:i.group.position.y,z:i.group.position.z,largo:i.stock.length,
        v:v*3.6,s:Math.abs(at(m)),a:running?(v1-v0)/(e*60):0,puertas:i.doors||0,conPuertas:!i.parked,panto:i.panto??1,falta:i.parked?1e6:i.minutes*60,llega:i.parked?-1e6:(i.minutes-i.stay)*60,
        electrico:i.track.electrified!==false,kv:i.stock.v.gauge===1435?25:3};
    });
  }
  dispose(){
    this.disposed=true;
    for(const item of this.items)freeTrain(item.group,this.look);
    this.items=[];
    this.used.clear();
  }
}
