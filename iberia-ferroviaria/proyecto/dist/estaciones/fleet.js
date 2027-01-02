import * as T from './vendor/three.js';
import {stockFor,makeTrain} from './train.js';
import {Batch} from './geometry.js';
import {animationTrack,berthAt,trackGauge,trackWidths} from './layout.js';
import {approach,dwellTime,clearanceAt} from './replay.js';
import {antes,despues,situarEnVia,enCurva} from './playa.js';

// Las puertas abren al llegar y otra vez antes de salir. Entre medias, si la espera es
// larga, el tren queda cerrado y a media luz, como los que pasan la noche en la estación.
const abreTras=11,abreAntes=22;
function ventana(item){
  const since=(item.stay-item.minutes)*60,left=item.minutes*60;
  if(item.stay<=abreTras+abreAntes+3)return {since,left};
  return since<abreTras*60+5?{since,left:abreTras*60-since+4}:{since:since-(item.stay-abreAntes)*60,left};
}
export const dormido=item=>item.stay>abreTras+abreAntes+3&&item.stay-item.minutes>abreTras+.3&&item.minutes>abreAntes+.3;
function occupancyFor(item){
  const {row,minutes,stay}=item;
  const sale=item.sale||row,llega=item.llega||row,fin=sale.last||sale.arrivalOnly;
  const initial=llega.arrivalOccupancy??(llega.first?0:llega.occupancy);
  const final=fin?0:sale.occupancy;
  if(!Number.isFinite(initial)||!Number.isFinite(final))return undefined;
  const elapsed=(stay-minutes)*60,boarding=stay*60;
  // Sample the dwell in a few steps, so occupied seats change while the
  // doors are open rather than on every frame of a moving train.
  const paso=(t,duration)=>Math.min(1,Math.max(0,Math.floor((t-4)/Math.max(1,duration)*8)/8));
  // Un tren que da la vuelta se vacía del todo antes de volver a llenarse.
  if(stay>12)return elapsed<abreTras*60?Math.max(0,initial*(1-paso(elapsed,118))):Math.min(1,final*paso(elapsed-Math.max(abreTras,stay-abreAntes)*60,Math.min(stay-abreTras,abreAntes)*60-40));
  const duration=fin?Math.min(boarding-3,118):Math.max(4,boarding-14);
  return Math.min(1,Math.max(0,initial+(final-initial)*paso(elapsed,duration)));
}
// Un tren que nace en la estación despierta unos minutos antes de salir; el que
// termina baja el pantógrafo tras vaciarse y lo sube otra vez para retirarse.
// Las puertas esperan un instante tras la parada y cierran con margen antes de salir.
const doorway=(since,left)=>Math.max(0,Math.min(1,(since-1.8)/2.8,(left-6.5)/2.8));
function wantsPower(item){
  if(item.track.electrified===false)return false;
  const {row,stay,minutes}=item,elapsed=stay-minutes;
  if(stay<4||minutes<Math.min(3.5,stay*.5)||elapsed<0)return true;
  if(row.estancia)return elapsed<1.6||stay<12;
  return !(row.first||(row.last||row.arrivalOnly)&&elapsed>1.6);
}
function minutesTo(row,minute){
  return clearanceAt(row,minute)-minute;
}


// An attribution in the UI distinguishes simulated platform use from a
// published departure. Never add invented trains to the real timetable.
export function stageTrains(layout,traffic,minute,date,limit=9,priority=null){
  const seen=new Set(),staged=[];
  const porTren=new Map();
  for(const q of traffic)if(q.tren){const p=porTren.get(q.tren)||{};p[q.last||q.arrivalOnly?'llega':'sale']=q;porTren.set(q.tren,p)}
  const place=(reference,row)=>{
    if(!reference||seen.has(reference)||staged.length>=limit)return;
    const track=animationTrack(layout,reference);
    const available=track.z1-track.z0;
    const gauge=trackGauge(track,row),widths=trackWidths(track);
    const spec={...row,gauge};
    if(!row.model&&gauge===1000)spec.model=track.electrified===false?'s2700':'s3600';
    const stock=stockFor(spec,date,available-8);
    if(stock.length>available+8)return;
    const t=minutesTo(row,minute),pareja=row.tren&&porTren.get(row.tren);
    const berth=berthAt(layout,track,stock.length);
    const stay=dwellTime(row,track);
    // Near the stopping point speed tends continuously to zero. The front
    // of a terminating service runs towards the buffer, then reverses.
    const offset=approach(row,minute,stay,track);
    const z=berth+offset;
    const inScene=z<=track.z1+despues(track)&&z+stock.length>=track.z0-antes(track);
    if(!inScene&&row.key!==priority)return;
    const offsetX=widths.length>1?(gauge-Math.max(...widths))/2000:0;
    staged.push({row,llega:pareja?.llega,sale:pareja?.sale,track,stock,berth,z,inScene,x:track.x+offsetX,y:track.y-.68,
      level:track.level,minutes:t,offset,stay,key:track.n+'|'+(row.tren||stock.key+'|'+row.key)});
    seen.add(reference);
  };
  // Del tren que da la vuelta se enseña el servicio que hace en cada momento: el que
  // trae mientras llega y se vacía, y el que le toca después.
  const toca=r=>{
    const p=r.tren&&porTren.get(r.tren);if(!p?.llega||!p.sale)return true;
    return r===(minute<r.estancia.llega+Math.min(3,(r.estancia.sale-r.estancia.llega)*.4)?p.llega:p.sale);
  };
  const sorted=traffic.filter(r=>r.track&&toca(r))
    .map(r=>[r,minutesTo(r,minute)])
    // Primero los que entran o salen: el tren anunciado tiene que verse siempre.
    .sort((a,b)=>{const moving=([r,t])=>t<.15||t>dwellTime(r)-.1&&t<dwellTime(r)+1.5?0:t<=dwellTime(r)?1:2;return moving(a)-moving(b)||a[1]-b[1]});
  const selected=priority&&traffic.find(r=>r.key===priority);
  if(selected)place(selected.track,selected);
  for(const [row,t] of sorted){
    if(t< -2.3||t>dwellTime(row)+2.3)continue;
    place(row.track,row);
  }
  // Un tren de paso solo existe mientras cruza.
  for(const row of traffic.pasos||[])if(Math.abs(row.at-minute)<2.2&&!seen.has(row.track))place(row.track,row);
  return staged;
}

// La maqueta de espera es una pieza rígida: no puede doblarse por los desvíos, así
// que solo se enseña junto al andén. El tren de verdad llega enseguida.
function aLaVista(item){
  const d=item.group.userData;
  return d.addon||d.ligero||item.z<=item.track.z1&&item.z+item.stock.length>=item.track.z0;
}
// Forma del tren sobre su vía, en las coordenadas del propio grupo.
function trazadoDe(item,largo,curva){
  const t=item.track,p=item.group.position,x0=p.x,z0=p.z;
  if(curva){
    // Estación en curva: cada coche se apoya en la vía de verdad.
    item.doblado=true;const r={},q={},desvio=x0-t.x;
    return z=>{situarEnVia(t,z0+z,r);curva.va(r.x+desvio*Math.cos(r.giro),r.z-desvio*Math.sin(r.giro),q);return {x:q.x-x0,y:0,z:q.z-z0,giro:r.giro+q.giro}};
  }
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
    this.capacity=look.detailed?20:look.software?9:12;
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
        const nuevo=entry,{stock,row}=entry;
        this.cargarTren?.puertas?.({modelo:stock.v.model,producto:row.product,fecha:this.date,coches:stock.count})
          .then(p=>{if(p&&p.largo<=nuevo.track.z1-nuevo.track.z0+8)nuevo.puertasFicha=p});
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
      item.stay=dwellTime(item.row,item.track);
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
    this.releva(selected,object);
  }
  // Cambia el cuerpo de un tren sin que deje de verse: el de antes se queda hasta que el nuevo está listo.
  releva(item,object,alEntrar){
    const entra=()=>{
      item.relevo=null;
      if(this.disposed||!this.items.includes(item)){freeTrain(object,this.look);return false}
      const antes=item.group;
      alEntrar?.();
      object.position.copy(antes.position);object.visible=antes.visible;item.group=object;
      freeTrain(antes,this.look);this.look.invalidate();return true;
    };
    if(item.relevo){freeTrain(item.relevo,this.look)}
    item.relevo=object;object.visible=false;this.group.add(object);
    const r=this.look.revelado;
    if(!r||r.muerto||!item.group.visible)return entra();
    return r.prontos(object).then(()=>item.relevo===object?entra():false);
  }
  reduce(entry){
    if(!entry.group.userData.addon)return;
    // Al alejarse queda el mismo tren en su versión ligera, sin interior.
    if(this.cargarTren&&!this.unavailable.has(entry.stock.v.model)){this.loadDetail(entry,true);return}
    const body=makeTrain(this.look,entry.stock,this.look.detailed?1:0);
    body.position.copy(entry.group.position);
    body.userData.entry=entry;
    this.releva(entry,body,()=>{for(const k of ['puertasReales','cotaPuertas','aperture','side','passengerLoad','previousZ'])delete entry[k]});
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
      group.userData.addon=!ligero;group.userData.ligero=ligero;group.userData.curva=false;
      const item=this.items.find(t=>t.key===key);
      if(!item||this.disposed){freeTrain(group,this.look);return}
      // El modelo exacto puede ser más largo que la aproximación. Si no
      // cabe, conserva el de reserva solo en esta vía. Sin esta marca se
      // volvería a pedir el mismo tren en cada fotograma y bloquearía al resto.
      if(group.userData.length>item.track.z1-item.track.z0+8){
        item.noFit=true;freeTrain(group,this.look);return;
      }
      group.position.copy(item.group.position);
      group.userData.entry=item;group.userData.quality=2;
      const shade=trainShadow(this.look,item,group.userData.length||stock.length);
      group.userData.grounding=shade;group.add(shade);
      await this.releva(item,group,()=>{
        for(const k of ['puertasReales','cotaPuertas','aperture','side','passengerLoad','previousZ'])delete item[k];
        const platform=this.layout.platforms.find(p=>p.level===item.track.level&&p.tracks.includes(item.track.n));
        item.side=platform?(platform.x>item.track.x?'derecho':'izquierdo'):null;
        group.userData.pantografo?.(item.panto??(wantsPower(item)?1:0));
        item.sueno=undefined;
      });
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
  // `camera` es la del plano; `lente`, la que pinta, que en una estación en curva no es la misma.
  tick(seconds,camera,animate=true,lente=camera){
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
      const halted=Math.abs(item.offset)<.02,{since,left}=ventana(item);
      item.doors=halted?doorway(since,left):0;
      const sueno=halted&&dormido(item);
      if(sueno!==!!item.sueno&&data.luces){data.luces(sueno?{cabeza:0,cola:.35,interior:.2,cabina:0}:{cabeza:1,cola:1,interior:1,cabina:0});item.sueno=sueno}
      if(!data.addon&&!data.ligero)continue;
      const occupancy=occupancyFor(item);
      if(data.addon&&occupancy!==item.passengerLoad){
        data.ocupacion?.(occupancy??0);item.passengerLoad=occupancy;
      }
      const travel=p.z-(item.previousZ??p.z);
      item.previousZ=p.z;
      const distancia=Math.abs(travel)<34?travel:0;
      const velocidad=Math.max(-74,Math.min(74,distancia/Math.max(.001,seconds)));
      const stopped=Math.abs(dz)<.03&&Math.abs(item.offset)<.02&&item.side;
      const f=stopped?item.doors:0;
      if(f!==item.aperture&&item.side){data.puertas?.(item.side,f);item.aperture=f}
      if(item.group.visible){
        const largo=data.length||item.stock.length,trazado=distancia||item.formado!==item.group?trazadoDe(item,largo,this.curva):undefined;
        item.formado=item.group;
        if(data.grounding)data.grounding.visible=!item.doblado;
        data.tick?.(animate?seconds:0,{velocidad,distancia,fecha:this.date,minuto:this.minute,trazado,
          camara:lente,lluvia:this.precipitation});
      }
    }
    return active;
  }
  // Lo que el oído necesita saber de cada tren.
  sounds(running=true){
    const e=1/240;
    return this.items.filter(i=>i.inScene).map(i=>{
      const at=m=>Math.abs(approach(i.row,m,i.stay,i.track)),m=this.minute;
      const v0=Math.abs(at(m)-at(m-e))/(e*60),v1=Math.abs(at(m+e)-at(m))/(e*60),v=running?(v0+v1)/2:0;
      return {clave:i.key,modelo:i.stock.v.model,x:i.group.position.x,y:i.group.position.y,z:i.group.position.z,largo:i.stock.length,
        v:v*3.6,s:Math.abs(at(m)),a:running?(v1-v0)/(e*60):0,puertas:i.doors||0,conPuertas:true,panto:i.panto??1,falta:i.minutes*60,llega:(i.minutes-i.stay)*60,
        electrico:i.track.electrified!==false,kv:i.stock.v.gauge===1435?25:3};
    });
  }
  dispose(){
    this.disposed=true;
    for(const item of this.items){freeTrain(item.group,this.look);if(item.relevo)freeTrain(item.relevo,this.look)}
    this.items=[];
    this.used.clear();
  }
}
