import {streetLevel,trench} from './subsuelo.js';
// Use the very same passenger plans and digitised structures as the
// station visit. A passing train needs just its platform and surroundings.
// Load a single station at a time; incompatible, obsolete or short tracks
// retain the schematic stop and the link to a full visit where available.
import * as T from './vendor/three.js';
import {resolveStation,servesPassengers,trackWidths,rad} from './layout.js';
import {Batch,destroyTree} from './geometry.js';
import {Look} from './materials.js';
import {loadBuilding} from './estacion3d.js';
import {journeyStation} from './architecture.js';
import {selectiveDrawing} from './visibility.js';
import {passingMap} from './urban.js';
import {bench,bin,shortName,signBox} from './infrastructure.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const parts=['base','cover','rails','services'];

export function stopPosition(layout,stop,axis,profile){
  if(!stop.flat||layout.historical||layout.projected||profile.freight)return null;
  const first=stop.s<.1,last=stop.s>axis.end-.1;
  const g=axis.section(Math.min(axis.end-.001,stop.s)).ancho||profile.gauge;
  const {length}=profile;
  const direction=axis.point(stop.s).heading;
  const preferred=Math.cos(rad(layout.bearing||0)-direction)>0?-1:1;
  const tracks=layout.tracks.filter(t=>servesPassengers(t)&&
    (t.through||first||last)&&t.z1-t.z0>length+4&&trackWidths(t).includes(g));
  const choices=[];
  for(const t of tracks){
    const sign=t.through?preferred:first?-1:1;
    const widths=trackWidths(t);
    const x=t.x+(widths.length>1?(g-Math.max(...widths))/2000:0);
    const spare=t.z1-t.z0-length;
    const margin=t.through?spare*.5:Math.min(11,spare*.37);
    const z=t.z0+margin+(sign<0?length:0);
    const edge0=stop.s-sign*(t.z0-z),edge1=stop.s-sign*(t.z1-z);
    const entry=Math.min(edge0,edge1),exit=Math.max(edge0,edge1);
    if(entry<stop.flat.from-88&&!first||exit>stop.flat.to+88&&!last)continue;
    const platforms=layout.platforms.filter(p=>p.level===t.level&&p.tracks.includes(String(t.n)));
    if(!platforms.length)continue;
    const overlap=p=>Math.max(0,Math.min(p.z+p.d/2,z+(sign>0?length:0))-
      Math.max(p.z-p.d/2,z-(sign<0?length:0)));
    const score=p=>Math.min(1,overlap(p)/length)*8+(sign*(p.x-x)>0?2:0)-
      .003*Math.abs(x-layout.bounds.x)+(preferred===sign?.1:0);
    const p=platforms.sort((a,b)=>score(b)-score(a))[0];
    if(overlap(p)<length*.61)continue;
    const span=layout.bounds;
    const radius=clamp(Math.abs(span.x-x)+span.w*.5+14,21,172);
    const extents=[-1,1].map(s=>stop.s-sign*(span.z+s*span.d*.5-z));
    choices.push({stop,track:t,platform:p,x,y:t.y-.68,z,sign,level:t.level,
      from:Math.min(...extents,entry)-8,to:Math.max(...extents,exit)+8,
      entry:first?-Infinity:entry,exit:last?Infinity:exit,
      side:sign*(p.x-x)>0?'derecho':'izquierdo',radius,score:score(p)});
  }
  return choices.sort((a,b)=>b.score-a.score)[0]||null;
}

function forecourt(b,layout,site){
  const {x,z,w,d}=layout.bounds;
  const y=site.y-.59;
  // A low apron under all surveyed geometry. Pre-cut, it can also support
  // a station with underground tracks without masking the train itself.
  const a=site.x-site.radius-38,c=site.x+site.radius+38;
  const south=z+d*.5+12,north=z-d*.5-12;
  for(let i=0;i<8;i++){
    const x0=a+(c-a)*i/8,x1=a+(c-a)*(i+1)/8;
    b.floor((x0+x1)*.5,y,z,x1-x0,d+24,0x97918a,'concrete');
  }
  if(site.y<streetLevel(layout)-1&&!trench(layout.byId.get(site.level)))return;
  for(const s of [-1,1]){
    const edge=x+s*(w*.5+2);
    b.box(edge,y+.149,z,.32,.298,south-north,0x988f84,'concrete');
    b.floor(edge+s*3.921,y+.021,z,7.618,south-north,0x676968,'paint');
    b.floor(edge+s*.411,y+.036,z,.106,south-north,0xdedbc8,'paint');
  }
  if(!site.track.through){
    // Platform buffers, halls and gardens on a terminus extend beyond the
    // nose. Keep the terminating rail-bed under the platform approaches.
    b.floor(x,y-.009,z,w+4,d+21,0x908679,'ballast');
  }
}

// Convert the train's door reveals into the station's metre coordinates.
// The same service can face either way in a through station. Side and
// longitudinal distance both change sign, not just the visible carriages.
function boarding(site,axis,settings){
  const {stop,track,platform,sign,z,y}=site;
  const row={first:stop.s<.1,last:stop.s>axis.end-.1,occupancy:settings.occupancy,
    arrivalOccupancy:settings.occupancy};
  const item={key:stop.id+'-'+track.n,row,track,z,offset:0,stay:0,minutes:0,
    side:platform.x>track.x?'derecho':'izquierdo'};
  const fleet={items:[],visiting:true,boardingPlatform:platform};
  function update(clock,train,aperture){
    if(clock.stop!==stop||!train?.userData.addon||!train.userData.posicionesPuertas){
      fleet.items.length=0;item.stay=0;return;
    }
    if(item.group!==train){
      const doors=train.userData.posicionesPuertas(site.side);
      item.puertasReales=doors.map(p=>p.z*sign);
      item.cotaPuertas=new Map(doors.map(p=>[p.z*sign,y+p.y]));
      item.group=train;
    }
    item.aperture=aperture;
    item.minutes=clock.dwell/60;
    // At destination the controller stops playback. Show the first
    // disembarking passengers at their threshold in that last frame.
    if(row.last){item.stay=1;item.minutes=.882}
    else item.stay=Math.max(item.stay,item.minutes);
    fleet.items[0]=item;
  }
  return {fleet,update};
}

// The measured railway axis and the station model coincide on the straight
// central section. Keep a swept clearance in the relief layer on curved
// approaches too. This also handles a route built by the player through a
// block that still exists in the source street map.
function envelope(site,axis,bounds){
  const samples=[],base=axis.point(site.stop.s);
  const sin=Math.sin(base.heading),cos=Math.cos(base.heading);
  for(let d=-960;d<=960;d+=12){
    const q=axis.point(site.stop.s+d),de=q.e-base.e,dn=q.n-base.n;
    samples.push([site.x+site.sign*(de*cos-dn*sin),site.z-site.sign*(de*sin+dn*cos)]);
  }
  return (x,z,points)=>{
    if(Math.abs(x-bounds.x)>bounds.w*.5+184||Math.abs(z-bounds.z)>bounds.d*.5+184)return true;
    let r2=1;
    for(const p of points)r2=Math.max(r2,(p.x-x)**2+(p.y-z)**2);
    const buffer=(Math.sqrt(r2)+13)**2;
    for(const [a,b] of samples)if((x-a)**2+(z-b)**2<buffer)return true;
    return false;
  };
}

// Keep the real placement of signs, benches and buffers even though a
// passing train does not load their full independent animation controllers.
function platformFittings(b,layout,site,objects){
  const seats=[],name=shortName(layout.name);
  for(const q of objects){
    const {x,y,z,id,giro}=q;
    if(Math.abs(x-site.x)>39||Math.abs(z-site.z)>425)continue;
    if(id==='banco-anden'){
      bench(b,x,y,z,giro,4,0x535f64);
      seats.push(q);
    }else if(id==='papelera')bin(b,x,y,z);
    else if(id==='monitor-colgado'){
      const via=q.datos?.via;
      const label=via?'Vía '+via+'    ·    '+name:name;
      signBox(b,x,y-.424,z,2.214,.53,label,giro,{bg:'#173952',fg:'#ffffff',band:'#71cba9',weight:700},true);
    }else if(id==='topera'){
      b.at(x,y,z,giro,()=>{
        for(const s of [-1,1]){
          const a=s*.718;
          b.box(a,.511,-.21,.19,1.08,.237,0x634f46,'steel');
          b.beam([a,.037,-.932],[a,.96,-.236],.17,.191,0x675651,'steel');
          b.box(a,.937,.18,.33,.32,.239,0x383c3d,'steel');
        }
        b.box(0,.944,-.074,2.38,.389,.24,0xb33629,'paint');
        for(let i=-1;i<=1;i++)b.box(i*.853,.944,.048,.399,.358,.028,0xe0dcd2,'paint');
      });
    }
  }
  return seats;
}

async function prepare(stop,axis,profile,master,settings,signal){
  const {layout}=await resolveStation({station:stop.plan},signal);
  const site=stopPosition(layout,stop,axis,profile);
  if(!site||signal.aborted)return null;
  const look=new Look({software:true,detailed:false,textures:false,night:master.night,
    invalidate:()=>{if(!signal.aborted)master.invalidate()}});
  // The workshop sensor volume is expressed in station coordinates. This
  // matrix follows the station, which moves past the train in this viewer.
  look.railLocal=T.TSL.uniform(new T.Matrix4());
  const options={date:settings.date,minute:settings.minute};
  let building,model,crowd;
  const cleanup=()=>{
    model?.group.removeFromParent();
    crowd?.dispose();
    building?.dispose();
    if(model)destroyTree(model.group);
    look.dispose();
  };
  try{
    const flags=settings.extensions||{};
    const objects=[];
    const extra={issue:settings.onExtensionIssue,travellingLevel:site.level,objetos:{recoger(o,places){
      if(String(o.nivel)!==site.level)return;
      for(const p of places)objects.push({...p,id:o.id,datos:o.datos});
    }}};
    if(flags.estaciones3d!==false){
      const pack=await import('../complementos/estaciones3d/index.js');
      extra.cargarEstacion3d=args=>pack.cargarEstacion3d({...args,nivel:0});
      building=await loadBuilding(layout,look,options,extra,signal);
      extra.building=building;
    }
    if(signal.aborted){cleanup();return null}
    if(!building&&flags.estaciones!==false){
      const special=await import('../complementos/estaciones/index.js');
      extra.specialHall=special.specialHall;extra.specialRoof=special.specialRoof;
    }
    if(signal.aborted){cleanup();return null}
    model=journeyStation(layout,look,options,extra);
    const apron=new Batch(look,'Explanada de '+layout.name);
    forecourt(apron,layout,site);
    const benches=platformFittings(apron,layout,site,objects);
    model.group.add(apron.finish());
    const level=layout.byId.get(site.level);
    const under=level.y<streetLevel(layout)-.3&&!trench(level);
    const datum=under?streetLevel(layout):site.y-.568;
    const streets=passingMap(layout,datum);
    if(streets){
      model.group.add(streets);
      const bounds=layout.bounds;
      site.urbanRadius=Math.min(337,bounds.w*.5+161-Math.abs(bounds.x-site.x));
      if(flags.ciudad!==false){
        import('../complementos/ciudad/index.js').then(({crearCiudad})=>{
          if(!signal.aborted)return crearCiudad({layout,look,y:datum,signal,excluir:envelope(site,axis,bounds)});
        }).then(city=>{
          if(!city)return;
          if(signal.aborted){destroyTree(city);return}
          model.city=city;model.group.add(city);master.invalidate();
        }).catch(e=>{if(!signal.aborted)extra.issue?.('entorno-trayecto',e)});
      }
    }
    const cull=selectiveDrawing(model,{software:true});
    const camera=new T.PerspectiveCamera();
    const origin=new T.Vector3(-site.x,-site.y,-site.z);
    const centre=new T.Vector3();
    const loading=boarding(site,axis,settings);
    if(flags.personas!==false){
      import('../complementos/personas/index.js').then(({Crowd})=>{
        if(signal.aborted)return;
        crowd=new Crowd(layout,look,{fleet:loading.fleet,options,benches,sombras:false});
        crowd.maxDistance=master.software?63:132;
        crowd.level=level;model.group.add(crowd.group);
      }).catch(e=>{if(!signal.aborted)extra.issue?.('viajeros-trayecto',e)});
    }
    // The local atlas already contains shade from the station roof. Avoid
    // refreshing several million triangles in every moving shadow cascade.
    for(const row of model.levels)for(const key of parts)
      row[key].traverse(q=>{if(q.isMesh)q.castShadow=false});
    function move(clock,eye,train,aperture){
      const s=clock.s;
      const q=axis.local(s-stop.s);
      const group=model.group;
      group.rotation.y=q.giro+(site.sign<0?Math.PI:0);
      centre.set(q.x,q.y,q.z);
      group.position.copy(origin).applyQuaternion(group.quaternion).add(centre);
      group.updateMatrixWorld(true);
      const world=look.railLocal.value.copy(group.matrixWorld).invert();
      camera.matrixWorld.multiplyMatrices(world,eye.matrixWorld);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      camera.position.setFromMatrixPosition(camera.matrixWorld);
      camera.projectionMatrix.copy(eye.projectionMatrix);
      camera.coordinateSystem=eye.coordinateSystem;
      const range=clamp(Math.min(Math.abs(s-site.entry),Math.abs(s-site.exit)),12,322);
      cull(camera,master.software?431:714,Math.max(18,range*.62),master.software&&range>32);
      if(crowd){
        const n=crowd.maxDistance+profile.length;
        crowd.group.visible=s>=site.entry-n&&s<=site.exit+n;
        if(!crowd.group.visible)return;
        camera.fov=eye.fov;camera.zoom=eye.zoom;
        loading.update(clock,train,aperture);
        options.minute=clock.minute;
        crowd.refresh(clock.absolute*60,camera.position,!clock.playing,camera);
      }
    }
    return {...site,under,layout,model,root:model.group,move,dispose:cleanup,
      day(amount,data){building?.daylight(amount,data)}};
  }catch(error){cleanup();throw error}
}

export function stationJourney(axis,profile,look,settings,group,line){
  const calls=axis.calls.filter(s=>s.flat&&s.plan);
  if(!calls.length)return null;
  let pending=null,chosen=null,active=null,last=-Infinity,closed=false;
  function choose(candidate){
    if(candidate===chosen)return;
    pending?.abort();pending=null;chosen=candidate;
    if(active){line.station(null);active.dispose();active=null}
    if(!candidate)return;
    const controller=pending=new AbortController();
    prepare(candidate,axis,profile,look,settings,controller.signal).then(result=>{
      if(!result)return;
      if(closed||controller.signal.aborted){result.dispose();return}
      active=result;
      group.add(result.root);
      line.station(result);look.invalidate();
    }).catch(error=>{
      if(!closed&&!controller.signal.aborted)settings.onExtensionIssue?.('estacion-trayecto',error);
    });
  }
  return {
    get current(){return active},
    update(s){
      if(Math.abs(s-last)<42)return;
      last=s;
      let candidate=null,best=Infinity;
      for(const stop of calls){
        const distance=Math.abs(stop.s-s);
        const ahead=stop.s>s;
        if(distance>(ahead?1780:profile.length+791))continue;
        const cost=distance-(ahead?74:0);
        if(cost<best){candidate=stop;best=cost}
      }
      choose(candidate);
    },
    dispose(){closed=true;choose(null)}
  };
}
