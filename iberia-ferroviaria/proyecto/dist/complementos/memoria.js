// Memoria justa. Una tableta cierra la página sin avisar cuando se pasa de memoria,
// así que aquí se decide cuánto puede pesar cada cosa y se recuerda si ya pasó.
//
//   justa()      tableta, teléfono o equipo con poca memoria
//   prudente()   el navegador se cerró hace poco con una vista 3D abierta
//   suelta(t)    libera la copia de una imagen en cuanto la gráfica tiene la suya
//   aprieto()    cuánto hay que recortar: 0 holgada, 1 justa, 2 apurada, 3 mínima
//   aprieta()    la gráfica se ha quedado sin sitio: un escalón más, y se recuerda unos días
//   presupuesto()  megas de gráfica que puede pedir una vista 3D
//   ajusta(t)    reduce una textura recién llegada al lado máximo permitido
const LLAVE='iberia-vista-abierta',CAIDA='iberia-caida-2',APRIETO='iberia-aprieto-2',DIAS=14*864e5;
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
let extra=null;
const sube=()=>extra??(extra=(v=>v&&Date.now()-v.t<3*864e5?Math.min(3,v.n|0):0)(lee(APRIETO)));
export const aprieto=()=>Math.min(3,(justa()?1:0)+(prudente()?1:0)+sube());
export function aprieta(recuerda=true){
  if(aprieto()>=3)return false;
  extra=sube()+1;if(recuerda)pon(APRIETO,{n:extra,t:Date.now()});
  return true;
}
export const ladoMax=()=>[4096,2048,1024,512][aprieto()];
// La gente va difuminada y se ve pequeña: en una tableta su lámina no pasa de 1024.
export const ladoGente=()=>justa()?Math.min(1024,ladoMax()):ladoMax();
export const presupuesto=()=>[1400,520,300,170][aprieto()];
export function ajusta(t,tope=ladoMax()){
  const i=t.image,w=i?.naturalWidth||i?.width||0,h=i?.naturalHeight||i?.height||0,k=tope/Math.max(w,h);
  if(!(k<1)||!globalThis.document)return t;
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(i,0,0,c.width,c.height);
  i.close?.();t.image=c;t.needsUpdate=true;
  return suelta(t);
}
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
