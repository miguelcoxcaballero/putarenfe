// Edificios singulares para el visor de estaciones (estaciones/architecture.js).
//   specialHall(base,cover,layout,rect,minute) y specialRoof(…) devuelven true si han
//   generado geometría y false si debe actuar la reserva del visor.
import {registro} from './registro.js';

const genericos=new Set(['modern','classic','canopy','slab','arch','historic',undefined,null,'']);
const porCodigo=new Map(),porCiudad=new Map(),avisados=new Set();
for(const [clave,m] of Object.entries(registro)){
  for(const c of m.codigos||[])porCodigo.set(String(c),clave);
  for(const c of m.ciudades||[])porCiudad.set(String(c),clave);
}
// Estilo del rectángulo; si es genérico, el de la estación; si también lo es, por código o ciudad.
export function estiloDe(layout,rect){
  if(!genericos.has(rect?.style)&&registro[rect.style])return rect.style;
  if(!genericos.has(rect?.style))return null;
  if(!genericos.has(layout.style)&&registro[layout.style])return layout.style;
  for(const c of [layout.id,...(layout.codes||[])])if(porCodigo.has(String(c)))return porCodigo.get(String(c));
  return genericos.has(layout.style)&&porCiudad.get(layout.city)||null;
}
const cuenta=b=>{let n=0;for(const s of b.surfaces.values())n+=(s.triangulos??s.indices?.length)||0;for(const i of b.instances.values())n+=i.data.length;return n};
// Estado del Batch antes de llamar al módulo, para deshacer lo que haya dejado a medias si falla.
const foto=b=>({b,t:b.transform,s:new Map([...b.surfaces].map(([m,s])=>[m,marcar(s)])),i:new Map([...b.instances].map(([k,v])=>[k,v.data.length]))});
const listas=['p','n','u','c','i'],planas=['position','uv','color','indices'];
function marcar(s){
  const plano=s.plano!==undefined?s.plano:s,r={s,plano};
  for(const k of listas)if(Array.isArray(s[k]))r[k]=s[k].length;
  if(plano)for(const k of planas)if(Array.isArray(plano[k]))r['_'+k]=plano[k].length;
  return r;
}
function deshacer({b,t,s,i}){
  b.transform=t;
  for(const [m,x] of [...b.surfaces]){
    const r=s.get(m);if(!r){b.surfaces.delete(m);continue}
    for(const k of listas)if(Array.isArray(x[k]))x[k].length=x===r.s?r[k]??0:0;
    const plano=x.plano!==undefined?x.plano:x;
    if(plano)for(const k of planas)if(Array.isArray(plano[k]))plano[k].length=plano===r.plano?r['_'+k]??0:0;
  }
  for(const [k,v] of [...b.instances])i.has(k)?v.data.length=i.get(k):b.instances.delete(k);
}
function dibujar(parte,base,cover,layout,rect,minute){
  const clave=estiloDe(layout,rect),fn=clave&&registro[clave][parte];
  if(typeof fn!=='function')return false;
  const antes=[foto(base),foto(cover)],n=cuenta(base)+cuenta(cover);
  try{
    const r=fn(base,cover,layout,rect,minute);
    if(r===true)return true;
    if(r===false||cuenta(base)+cuenta(cover)===n)return false;
    return true;
  }catch(error){
    antes.forEach(deshacer);
    const k=clave+parte;
    if(!avisados.has(k)){avisados.add(k);console.warn('Edificio «'+clave+'» ('+parte+'): '+(error?.stack||error))}
    return false;
  }
}
export function specialHall(base,cover,layout,rect,minute){return dibujar('hall',base,cover,layout,rect,minute)}
export function specialRoof(base,cover,layout,rect,minute){return dibujar('roof',base,cover,layout,rect,minute)}
// Cámaras propias de un edificio, solo para el banco de trabajo.
export function vistasDe(layout){
  const claves=new Set([...layout.halls,...layout.roofs].map(r=>estiloDe(layout,r)).filter(Boolean));
  return Object.assign({},...[...claves].map(k=>registro[k].vistas?.(layout)||{}));
}
export const estilos=Object.keys(registro);
