// Las partes de un modelo parcial se eligen por planta, nunca para todo el
// edificio por el hecho de que una sola planta contenga esa parte.
export const PARTES=['base','cover','rails','services'];
export const nombres={base:'Suelo y estructura',cover:'Fachadas y cubiertas',
  rails:'Vías y andenes',services:'Servicios'};

export function capasDe(cab,ficha,niveles){
  const regla=ficha?.sustituye??cab.sustituye??{};
  const nivelesPorId=new Map(niveles.map(n=>[String(n.id),new Set()]));
  for(const m of cab.mallas||[]){
    if(m.movil!=null&&m.movil>=0)continue;
    nivelesPorId.get(String(m.nivel))?.add(m.parte||'base');
  }
  for(const [id,presentes] of nivelesPorId){
    for(const p of PARTES){
      const modo=regla[id]?.[p]??regla[p];
      const habilitada=Array.isArray(modo)?modo.map(String).includes(id):modo;
      if(habilitada===false)presentes.delete(p);
      if(habilitada===true)presentes.add(p);
    }
  }
  return nivelesPorId;
}

// Los paneles y rótulos propios del edificio pueden ir en la cabecera de
// la malla, o en «extra» cuando proceden de una versión anterior del taller.
export function letreroDe(m){
  const leer=v=>{
    if(typeof v!=='string')return v;
    try{return JSON.parse(v)}catch{return v}
  };
  const extra=leer(m.extra);
  const pantalla=leer(m.pantalla??extra?.pantalla);
  const rotulo=leer(m.rotulo??extra?.rotulo);
  if(!pantalla&&!rotulo&&m.material!=='pantalla')return null;
  return {caja:m.caja,pantalla:typeof pantalla==='string'?{uso:pantalla}:pantalla,
    rotulo:typeof rotulo==='string'?{texto:rotulo}:rotulo};
}
