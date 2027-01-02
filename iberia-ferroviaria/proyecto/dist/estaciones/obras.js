// Obras reales de las estaciones, en un máximo de tres fases: antes, durante y después.
// El plano guardado corresponde a una de ellas; las otras lo modifican antes de levantar el modelo.
export const FASES=['antes','durante','despues'];
export const NOMBRE_FASE={antes:'Antes de la obra',durante:'Durante la obra',despues:'Obra terminada'};
const fichas={61200:'murcia',11511:'donostia',56312:'almeria',11600:'irun',31412:'coruna',22100:'ourense',10600:'valladolid','06006':'lorca','03216':'sorolla',60000:'atocha',17000:'chamartin',20309:'lugo',11208:'vitoria',sagrera:'sagrera'};
const cargadas=new Map();

export const tieneObra=id=>!!fichas[id];
export const conObra=Object.keys(fichas);
export async function cargarObra(id){
  const f=fichas[id];if(!f)return null;
  if(!cargadas.has(f))cargadas.set(f,import(`./obras/${f}.js`).then(m=>m.default));
  return cargadas.get(f);
}
// Última fase que ya ha empezado en la fecha de la partida.
export function faseDe(obra,fecha,elegida){
  if(FASES.includes(elegida)&&obra.fases[elegida])return elegida;
  const dia=String(fecha||'').slice(0,10);let r=null;
  for(const k of FASES){const f=obra.fases[k];if(f&&(!r||!f.desde||dia>=f.desde))r=k}
  return r;
}
export function planoDeFase(raw,obra,fase){
  const f=obra.fases[fase],p=structuredClone(raw);
  f.plano?.(p);p.fase=fase;
  if(f.piezas)p.piezas=[...(p.piezas||[]),...f.piezas];
  return p;
}
export const archivoPlaya=(obra,id,fase)=>obra.fases[fase].playa===undefined?String(id):obra.fases[fase].playa;

// Abreviaturas para escribir planos.
export const via=(n,x,z0,z1,level,type,gauge,mas)=>({n:String(n),x,z0,z1,level,type,gauge,through:false,...mas});
export const anden=(tracks,x,z,w,d,level='P0',mas)=>({tracks:tracks.map(String),x,z,w,d,level,...mas});
export const sala=(name,x,z,w,d,h,style='modern',level='P0',mas)=>({name,x,z,w,d,h,style,level,...mas});
export const techo=(x,z,w,d,h,style='canopy',level='P0')=>({x,z,w,d,h,style,level});
export const cosa=(kind,name,x,z,w,d,level='P0',mas)=>({kind,name,x,z,w,d,level,...mas});
export const pieza=(tipo,x,z,w,d,mas)=>({tipo,x,z,w,d,...mas});
export function quitar(p,q){
  if(q.vias){
    const v=new Set(q.vias.map(String));p.tracks=p.tracks.filter(t=>!v.has(String(t.n)));
    p.platforms=p.platforms.map(a=>({...a,tracks:a.tracks.filter(n=>!v.has(String(n)))})).filter(a=>a.tracks.length);
  }
  if(q.salas)p.halls=p.halls.filter(h=>!q.salas.some(r=>r.test(h.name)));
  if(q.cosas)p.features=p.features.filter(f=>!q.cosas.some(r=>r.test(f.name||f.kind)));
  if(q.techos)p.roofs=p.roofs.filter(q.techos);
  if(q.cuartos)p.rooms=(p.rooms||[]).filter(q.cuartos);
  if(q.niveles)p.levels=p.levels.filter(l=>!q.niveles.includes(l.id));
}
