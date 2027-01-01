// Dos estaciones que comparten playa de vías se ven en la misma escena, cada una
// en su sitio: Joaquín Sorolla con Nord, y Puerta de Atocha con Atocha Cercanías.
// La que se visita va completa; la vecina llega después, con su edificio, sus
// andenes y trenes parados, sin retrasar la apertura.
import * as T from './vendor/three.js';
import {Look} from './materials.js';
import {loadBuilding} from './estacion3d.js';
import {journeyStation} from './architecture.js';
import {resolveStation,boundingBox} from './layout.js';
import {streetLevel} from './subsuelo.js';
import {Fleet} from './fleet.js';
import {destroyTree} from './geometry.js';
import {PAREJAS} from './parejas.js';

const rad=Math.PI/180;
// Del plano de b al plano de a. Los dos están en metros y orientados con su propio rumbo.
export function encaje(a,b){
  const o=a.origin,q=b.origin,A=a.bearing*rad,B=b.bearing*rad;
  const e=(q.lon-o.lon)*111320*Math.cos(o.lat*rad),n=(q.lat-o.lat)*111050;
  const pasa=(x,z)=>{
    const E=e-x*Math.cos(B)+z*Math.sin(B),N=n+x*Math.sin(B)+z*Math.cos(B);
    return [-E*Math.cos(A)+N*Math.sin(A),E*Math.sin(A)+N*Math.cos(A)];
  };
  const [x,z]=pasa(0,0),[ux,uz]=pasa(1,0);
  return {x,z,giro:Math.atan2(-(uz-z),ux-x),y:streetLevel(a)-streetLevel(b),pasa};
}

export async function traerVecina({layout,model,settings,extra,rig,signal,invalidate,noche}){
  const id=PAREJAS[layout.id];
  if(!id||!layout.origin||signal?.aborted)return null;
  const {layout:otra}=await resolveStation({station:id},signal);
  if(signal?.aborted||!otra.origin)return null;
  const q=encaje(layout,otra),look=new Look({software:true,detailed:false,textures:false,night:noche,invalidate});
  const opciones={date:settings.date,minute:settings.minute};
  const piezas={...extra,objetos:null,props:null,building:null,
    cargarEstacion3d:extra.cargarEstacion3d&&(args=>extra.cargarEstacion3d({...args,nivel:0,objetos:{recoger(){}}}))};
  let building=null,vivo=true,flota=null,grupo=null;
  const limpia=()=>{
    if(!vivo)return;vivo=false;
    grupo?.removeFromParent();flota?.dispose();building?.dispose();
    if(grupo)destroyTree(grupo);look.dispose();
  };
  try{
    building=await loadBuilding(otra,look,opciones,piezas,signal);
    piezas.building=building;
    if(signal?.aborted){limpia();return null}
    const m=journeyStation(otra,look,opciones,piezas);
    grupo=m.group;grupo.name='Estación vecina';
    // Las plantas bajo la calle quedan tapadas por el suelo: no se dibujan.
    const calle=streetLevel(otra);
    for(const l of m.levels)l.container.visible=l.level.y>=calle-.3;
    if(building)building.daylight(1,{});
    grupo.position.set(q.x,q.y,q.z);grupo.rotation.y=q.giro;
    flota=new Fleet(otra,look,{cargarTren:extra.cargarTren,issue:extra.issue});
    flota.capacity=5;flota.update([],opciones);
    flota.visible(null,new Set(otra.levels.filter(l=>l.y<calle-.3).map(l=>l.id)));
    grupo.add(flota.group);
    model.table.add(grupo);
    // La cámara puede pasear hasta la otra estación.
    const esquinas=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
      const [x,z]=q.pasa(otra.bounds.x+i*otra.bounds.w/2,otra.bounds.z+j*otra.bounds.d/2);return {x,z,w:1,d:1};
    });
    const centro=q.pasa(otra.main.x,otra.main.z);
    if(rig){rig.bounds=boundingBox([layout.bounds,...esquinas]);}
    invalidate();
    const inversa=new T.Matrix4(),ojo=new T.Vector3();
    signal?.addEventListener('abort',limpia,{once:true});
    return {id,nombre:otra.name,centro,radio:Math.max(otra.bounds.w,otra.bounds.d)*.5,rumbo:q.giro,
      dia(valor,sol){if(vivo)building?.daylight(valor,sol)},
      tick(dt,camera){
        if(!vivo||!grupo.visible)return false;
        grupo.updateWorldMatrix(true,false);
        ojo.copy(camera.position).applyMatrix4(inversa.copy(grupo.matrixWorld).invert());
        const c=Object.create(camera,{position:{value:ojo}});
        // Un fallo de la vecina nunca interrumpe la visita.
        try{return flota.tick(dt,c,false)}catch(error){extra.issue?.('vecina',error);limpia();return false}
      },dispose:limpia};
  }catch(error){limpia();throw error}
}
