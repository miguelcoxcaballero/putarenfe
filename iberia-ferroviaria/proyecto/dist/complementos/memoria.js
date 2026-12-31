// Memoria justa. Una tableta cierra la página sin avisar cuando se pasa de memoria,
// así que aquí se decide cuánto puede pesar cada cosa y se recuerda si ya pasó.
//
//   justa()      tableta, teléfono o equipo con poca memoria
//   prudente()   el navegador se cerró hace poco con una vista 3D abierta
//   suelta(t)    libera la copia de una imagen en cuanto la gráfica tiene la suya
const LLAVE='iberia-vista-abierta',CAIDA='iberia-caida',DIAS=14*864e5;
const lee=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const pon=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
export const justa=()=>!!globalThis.matchMedia?.('(pointer:coarse)').matches||navigator.deviceMemory<=4;
let aviso=false,abierta=false,cauta=null;
// Se mira una sola vez, al arrancar: si la vista anterior no llegó a cerrarse, la página se cayó.
export function arranca(){
  const v=lee(LLAVE);pon(LLAVE,null);
  if(v&&Date.now()-v<864e5){pon(CAIDA,Date.now());aviso=true}
  cauta=Date.now()-(lee(CAIDA)||0)<DIAS;
}
export const prudente=()=>cauta??(cauta=Date.now()-(lee(CAIDA)||0)<DIAS);
export const huboCaida=()=>{const a=aviso;aviso=false;return a};
export function vista(si){abierta=si;pon(LLAVE,si?Date.now():null)}
if(globalThis.document){
  // En segundo plano el sistema puede cerrar la pestaña sin que sea un fallo.
  document.addEventListener('visibilitychange',()=>{if(abierta)pon(LLAVE,document.hidden?null:Date.now())});
  globalThis.addEventListener('pagehide',()=>{if(abierta)pon(LLAVE,null)});
}
export function suelta(t){
  t.onUpdate=()=>{t.onUpdate=null;const i=t.image;if(i?.close)i.close();else if(i?.getContext)i.width=i.height=1};
  return t;
}
