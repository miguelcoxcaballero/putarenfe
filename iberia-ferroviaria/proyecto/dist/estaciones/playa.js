// Playa de vías: la continuación real de cada vía fuera de los andenes, con sus
// curvas, desvíos, escapes, apartaderos, topes, señales y pórticos. El dibujo
// viene de OpenStreetMap (ODbL) ajustado al plano: tools/estaciones/playas.py.

const url=id=>new URL('./playas/'+id+'.json',import.meta.url).href;
// Nunca impide abrir la estación: sin este archivo queda el plano de siempre.
export async function cargarPlaya(id,signal){
  if(!/^[\w-]+$/.test(String(id||'')))return null;
  try{const r=await fetch(url(id),{signal});return r.ok?await r.json():null}
  catch(error){if(signal?.aborted)throw error;return null}
}

// Recorrido desde la punta de una vía hacia fuera. s en metros desde el andén.
class Ruta {
  constructor(datos){
    const n=datos.length/2;this.x=new Float32Array(n);this.z=new Float32Array(n);this.s=new Float32Array(n);this.g=new Float32Array(n);
    for(let i=0;i<n;i++){
      this.x[i]=datos[i*2]/100;this.z[i]=datos[i*2+1]/100;
      if(i)this.s[i]=this.s[i-1]+Math.hypot(this.x[i]-this.x[i-1],this.z[i]-this.z[i-1]);
    }
    const rumbo=i=>Math.atan2(this.x[i+1]-this.x[i],this.z[i+1]-this.z[i]);
    for(let i=0;i<n;i++){
      const a=rumbo(Math.max(0,i-1)),b=rumbo(Math.min(n-2,i));
      this.g[i]=a+Math.atan2(Math.sin(b-a),Math.cos(b-a))/2;
    }
    this.largo=this.s[n-1];this.i=0;
  }
  en(s,r){
    const n=this.s.length;let i=this.i;
    while(i<n-2&&s>this.s[i+1])i++;
    while(i>0&&s<this.s[i])i--;
    this.i=i;
    const L=this.s[i+1]-this.s[i]||1,t=(s-this.s[i])/L,dg=this.g[i+1]-this.g[i],u=Math.max(0,Math.min(1,t));
    r.x=this.x[i]+(this.x[i+1]-this.x[i])*t;r.z=this.z[i]+(this.z[i+1]-this.z[i])*t;
    r.giro=this.g[i]+Math.atan2(Math.sin(dg),Math.cos(dg))*u;
    return r;
  }
}

// Une la playa al plano ya normalizado: recortes y rutas de salida de cada vía.
export function tenderPlaya(tracks,levels,playa){
  if(!playa)return;
  const p0=levels.find(l=>l.id==='P0'),calle=p0?p0.y-1.03:levels[0].y<0?0:levels[0].y-1.03;
  for(const t of tracks){
    const clave=t.level+'|'+t.n,recorte=playa.z?.[clave];
    if(recorte){t.entero=[t.z0,t.z1];[t.z0,t.z1]=recorte}
    if(t.y<calle-.3)continue;
    for(const lado of ['z0','z1']){
      const r=playa.r?.[clave+'|'+lado];
      if(r?.length>=4)t[lado==='z0'?'entrada':'salida']=new Ruta(r);
    }
  }
}
export const antes=t=>t.entrada?.largo||0,despues=t=>t.salida?.largo||0;
// Lugar y rumbo de un punto del tren. z crece a lo largo de la vía, también en la curva.
export function situarEnVia(t,z,r){
  if(z>t.z1&&t.salida)return t.salida.en(z-t.z1,r);
  if(z<t.z0&&t.entrada){t.entrada.en(t.z0-z,r);r.giro+=Math.PI;return r}
  r.x=t.x;r.z=z;r.giro=0;return r;
}
export const enCurva=(t,z,largo)=>!!(t.entrada&&z<t.z0||t.salida&&z+largo>t.z1);

