// Geometría, aparatos y navegación con las mallas reales. No se crea un
// dispositivo gráfico. Prueba reproducible con node estaciones-ui-test.mjs --packs.
import assert from 'node:assert/strict';

export async function inspectPack(id){
  const [
    {resolveStation,simulateTraffic},{Look},{extensions},{loadBuilding},{equipment},
    {stationModel},{destroyTree},{Navigation},{Rig},{PerspectiveCamera,Raycaster,Box3,Vector3},{worldPoint}
  ]=await Promise.all(['layout','materials','extensions','estacion3d','equipment','architecture',
    'geometry','navigation','controls','vendor/three','structure'].map(f=>import('/estaciones/'+f+'.js')));
  const errors=[],warnings=[],crossings=[];
  const data={station:id,minute:590,date:'2027-01-03',extensions:{trenes:false,imagen:false},
    onExtensionIssue:(name,e)=>errors.push([name,String(e)]),
    departures:[{id:'uno',number:'06',product:'AVE',destination:'Destino',dep:598,delay:0,model:'s103'}]};
  const {layout}=await resolveStation(data);
  const traffic=simulateTraffic(layout,data);
  const look=new Look({software:true,detailed:false,textures:false});
  const extra=await extensions(data,layout);
  let model,rig,floors=0,links=0;
  try{
    extra.building=await loadBuilding(layout,look,data,extra);
    if(!extra.building)throw Error('No se cargó la estación '+id+JSON.stringify(errors));
    extra.props=await equipment(layout,look,data,traffic,extra);
    model=await stationModel(layout,look,data,traffic,extra);
    await Promise.allSettled([...look.pending]);
    rig=new Rig(document.createElement('canvas'),new PerspectiveCamera(43,1.71,.075,7600),layout.bounds);
    const nav=new Navigation(layout,model,rig);
    const {paths}=nav;
    for(const level of layout.levels){
      if(!paths.has(level))continue;
      floors++;
      const start=paths.start(level);
      if(!start||!paths.surface(level,start.x,start.z)){
        errors.push(['planta sin acceso',level.id]);continue;
      }
      for(const link of paths.links(level)){
        if(!paths.approach(link,start)&&paths.landing(link,start))errors.push(['salto fuera del acceso',level.id,link.dest,link.feature.fid]);
        const approach=paths.approachPoint(link),target=approach&&paths.landing(link,approach),dest=layout.byId.get(link.dest);links++;
        const rev=paths.links(dest).find(conn=>conn.feature===link.feature);
        if(!rev||!target||!paths.surface(dest,target.x,target.z)){
          errors.push(['enlace',level.id,link.dest,link.feature.fid]);continue;
        }
        const d=Math.hypot(rev.x-target.x,rev.z-target.z);
        if(d>5.72)warnings.push(['desembarco',link.feature.fid,link.dest,Math.round(d*10)/10]);
      }
    }
    for(const [f,belt] of model.inclines||[]){
      const dest=layout.byId.get(f.to),upper=f.y>dest.y?layout.byId.get(f.level):dest;
      const plane=paths.available.get(upper.id).deck;
      let bad=0,miss=0,worst=0;
      for(let i=0;i<belt.lanes;i++){
        const x=(i-(belt.lanes-1)*.5)*belt.pitch;
        let prev;
        for(let j=0;j<=60;j++){
          const q=belt.sample(j*belt.length/60);
          const p=worldPoint(f,x,q.z);
          if(!Number.isFinite(q.y)||prev&&Math.abs(q.y-prev.y)>.54)bad++;
          const headroom=upper.y-q.y;
          if(plane&&headroom>.3&&headroom<2.1&&plane.supports(p.x,p.z)){
            miss++;worst=Math.max(worst,headroom);
          }
          prev=q;
        }
      }
      if(bad)errors.push(['perfil',f.fid,f.name,bad]);
      if(miss)crossings.push([f.fid,f.name,miss,Math.round(worst*100)/100]);
    }
    const walkways=extra.building.walkways||[];
    const riders=model.crowd.people.filter(p=>p.cinta);
    if(walkways.length&&!riders.length)errors.push(['sin viajeros en los pasillos']);
    if(model.crowd.conducta){
      model.crowd.conducta.trenes();
      const e={};
      for(const p of model.crowd.people){
        const n=p.cinta?67:5;
        for(let i=0;i<n;i++){
          if(!model.crowd.conducta.estado(p,i*p.g.T/n,e))continue;
          if(![e.x,e.y,e.z,e.f0,e.f1,e.yaw].every(Number.isFinite)){
            errors.push(['viajero',p.i,p.level.id,i]);break;
          }
          if(p.cinta&&!paths.surface(p.level,e.x,e.z)){
            warnings.push(['viajero sin pavimento',p.level.id,Math.round(e.x),Math.round(e.z)]);break;
          }
        }
      }
    }else errors.push(['no se cargaron las figuras articuladas']);
    for(const belt of walkways){
      const {x,y,z,level,sin,cos,speed,half}=belt,pl=layout.byId.get(level);
      if(!pl||!Number.isFinite(speed)||!(half>1)){
        errors.push(['pasillo sin planta o velocidad',level,x,z]);continue;
      }
      const pos={x,y:y+1.697,z},p=paths.ride(pl,pos,1);
      if(speed&&(!p||Math.hypot(p.x-x-sin*speed,p.z-z-cos*speed)>.001))
        errors.push(['sentido del pasillo',level,x,z]);
      let blocked=0;
      for(let d=-half-.8;d<half+.81;d+=.2)
        if(!paths.surface(pl,x+sin*d,z+cos*d))blocked++;
      if(blocked)warnings.push(['acceso a pasillo',x,z,blocked]);
    }
    const views=extra.building.views;
    // Test a small cone, not only the optical axis. Piers right in front
    // of the camera and signs flush against its side used to slip through.
    // The box rejection keeps this inexpensive even on dense tracks.
    const rays=[[0,0],[-.42,-.34],[.42,.34],[-.42,.34],[.42,-.34]].map(([x,y])=>
      ({x,y,ray:new Raycaster()}));
    const box=new Box3(),v=new Vector3(),depth=1.6;
    const inspectEye=view=>{
      model.tick(0,6,rig.camera);
      model.group.updateMatrixWorld(true);
      const camera=rig.camera;
      if(camera.near>=depth)return;
      for(const r of rays){
        r.ray.near=camera.near;r.ray.far=r.nearest=depth;r.part='';
        r.ray.setFromCamera(r,camera);
      }
      model.group.traverseVisible(o=>{
        if(!o.isMesh||o.material?.transparent||!o.layers.test(camera.layers))return;
        if(o.isInstancedMesh&&o.count===0)return;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        if(o.isInstancedMesh){
          o.computeBoundingBox();box.copy(o.boundingBox);
        }else box.copy(o.geometry.boundingBox);
        box.applyMatrix4(o.matrixWorld);
        const distance=box.distanceToPoint(camera.position);
        if(distance>depth)return;
        const inside=box.containsPoint(camera.position);
        for(const r of rays){
          if(distance>r.nearest||!inside&&(!r.ray.ray.intersectBox(box,v)||
            v.distanceTo(camera.position)>r.nearest))continue;
          const hit=r.ray.intersectObject(o,false)[0];
          if(hit&&hit.distance<r.nearest){r.nearest=hit.distance;r.part=o.name||o.material?.name}
        }
      });
      const {nearest,part}=rays[0];
      const obscured=rays.filter(r=>r.nearest<depth).length;
      if(obscured>=4||nearest<.75)
        (obscured>=4?errors:warnings).push(['obstáculo de cámara',view,Math.round(nearest*100),part,obscured]);
    };
    for(const [name,detail] of [
      ...['home','facade','cut','exterior','hall','platforms','train','walk','security'].map(s=>[s,{}]),
      ...layout.levels.map(l=>[l.id,{}]),...views.map(v=>['view',{id:v.id}])
    ]){
      if(!nav.focus(name,detail,true)||!Object.values(rig.pose).every(Number.isFinite))
        errors.push(['cámara',name,detail.id]);
      else if(['view','train','walk','hall','platforms','security'].includes(name))inspectEye(detail.id||name);
    }
    model.tick(0,6,rig.camera);
    let triangles=0;
    model.group.traverse(o=>{
      if(!o.geometry)return;
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
      const n=o.geometry.index?.count||o.geometry.attributes.position.count;
      triangles+=Math.round((o.isInstancedMesh?o.count:1)*n/3);
      if(!Number.isFinite(o.geometry.boundingSphere?.radius))errors.push(['geometría',o.name]);
    });
    const details=model.levels.map(r=>[r.level.id,r.deck?.triangles||0,r.deck?.walls||0]);
    return {id,floors,links,views:views.length,triangles,parts:extra.building.partCount,
      objects:extra.props.count+extra.building.count,measurements:extra.building.measurements.length,
      riders:riders.length,people:model.crowd.people.length,
      escalators:model.inclines?.size,walkways:walkways.length,details,errors,warnings,crossings};
  }finally{
    rig?.dispose();model?.dispose();if(model)destroyTree(model.group);look.dispose();
  }
}

export async function testPacks(browser,url,filter=[]){
  const catalogue=await (await fetch(url+'complementos/estaciones3d/modelos/indice.json')).json();
  const ids=Object.keys(catalogue.estaciones).filter(id=>!filter.length||filter.includes(id));
  assert(ids.length,'Faltan modelos de prueba');
  const fails=[];
  for(const id of ids){
    const page=await browser.newPage({viewport:{width:1276,height:732}});
    page.on('pageerror',e=>fails.push([id,e.message.slice(0,240)]));
    page.on('console',m=>{if(m.type()==='error')fails.push([id,m.text().slice(0,240)])});
    page.on('response',r=>{if(r.status()>=400)fails.push([id,r.status(),r.url()])});
    try{
      await page.goto(url);
      const result=await page.evaluate(inspectPack,id);
      console.log(JSON.stringify(result));
      for(const error of result.errors)fails.push([id,...error]);
    }finally{await page.close()}
  }
  assert.deepEqual(fails,[]);
}
