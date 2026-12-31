// El tablón del día entero. Los trenes cercanos llevan ya su vía y su retraso; el resto sale del horario.
const clave=r=>r.id+'@'+Math.round(r.dep);
export function juntaDia(dia,cerca,minuto,llegadas=false){
  const campo=llegadas?'arrival':'dep',hora=r=>r[campo]+(r.delay||0);
  const vale=r=>Number.isFinite(r[campo])&&(llegadas?!r.first:!r.last&&!r.arrivalOnly);
  const m=new Map(),filas=[];
  for(const r of cerca)if(vale(r))m.set(clave(r),r);
  for(const r of dia){
    if(!vale(r))continue;
    const k=clave(r),q=m.get(k);
    filas.push(q||(r.key?r:{...r,key:'dia:'+k}));m.delete(k);
  }
  // De los cercanos, los de mañana por la mañana solo si ya es tarde.
  const fin=Math.max(1620,minuto+600);
  for(const r of m.values())if(!dia.length||hora(r)<fin)filas.push(r);
  filas.sort((a,b)=>hora(a)-hora(b));
  const i=filas.findIndex(r=>hora(r)>=Math.floor(minuto));
  return {filas,inicio:i<0?filas.length:i};
}
// Filas que caben sin que el panel se salga de la ventana.
export const filasQueCaben=(ancho,alto,min=3,max=11)=>Math.max(min,Math.min(max,Math.floor(alto/(80*ancho/(ancho>640?1280:820)))-1));
