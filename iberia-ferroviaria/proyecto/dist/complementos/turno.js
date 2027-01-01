// Turno de trabajo compartido por el mapa y las estaciones. Lo pesado (levantar
// mallas, compilar materiales, subir texturas) se hace a trozos cortos entre dos
// cuadros y cede el paso mientras haya un gesto o un vuelo de cámara en marcha.
const ahora=()=>performance.now();
let hasta=-1e9,tramo=-1e9;
// Alguien está moviendo la vista: que nadie empiece nada largo.
export const toca=(ms=150)=>{const t=ahora()+ms;if(t>hasta)hasta=t};
export const quieto=()=>ahora()>hasta;
// El siguiente cuadro, ya en pantalla. En una pestaña oculta no hay cuadros: sigue igual.
export const cuadro=()=>new Promise(listo=>{
  let hecho=false;
  const sigue=()=>{if(hecho)return;hecho=true;clearTimeout(plazo);setTimeout(listo,0)};
  const plazo=setTimeout(sigue,140);
  if(typeof requestAnimationFrame==='function'&&!globalThis.document?.hidden)requestAnimationFrame(sigue);else setTimeout(sigue,0);
});
// Se llama entre dos trozos. Solo espera si el trozo en curso ya ha gastado su parte del cuadro.
export async function respira(signal){
  if(ahora()-tramo<(quieto()?18:6))return;
  const fin=ahora()+900;
  do await cuadro();while(!quieto()&&ahora()<fin&&!signal?.aborted);
  tramo=ahora();
}
// Recorre un generador a trozos. Devuelve undefined si se cancela a medias.
export async function atrozos(paso,vale=()=>true){
  for(;;){
    await respira();
    if(!vale())return;
    const t=ahora(),tope=quieto()?12:4;
    let r;do r=paso.next();while(!r.done&&ahora()-t<tope);
    if(r.done)return r.value;
  }
}
export const deuna=paso=>{let r;do r=paso.next();while(!r.done);return r.value};
