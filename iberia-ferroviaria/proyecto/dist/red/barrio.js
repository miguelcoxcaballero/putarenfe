// El papel del plano se prolonga hasta el resto del barrio. Compartimos una
// sola imagen entre la maqueta y el visor, nunca una por planta o por fase.
import {file,RAD,toLat,clamp} from './geo.js';
const base='red/atlas/calles/periferia/';
let catalogue;
const pages=()=>catalogue??=fetch(file(base+'index.json'),{priority:'low'})
  .then(r=>{if(!r.ok)throw Error('Callejero no disponible');return r.json()})
  .catch(()=>{catalogue=null;return null});

// Transformación de los ejes locales de la estación (metros y norte
// del edificio) a la misma proyección inclinada que usan los trenes.
export function districtMatrix(c,place){
  const turn=place.bearing*RAD-c.bearing;
  const f=c.scale/(1000*Math.cos(toLat(place.y)*RAD));
  const sin=Math.sin(turn)*f,cos=Math.cos(turn)*f;
  return [-cos,-sin*c.ct,sin,-cos*c.ct,...c.xy(place.x,place.y)];
}
export function masked(image,night,compact){
  const n=compact?Math.min(image.width,860):image.width,page=new OffscreenCanvas(n,n);
  const ctx=page.getContext('2d');
  ctx.drawImage(image,0,0,n,n);
  ctx.globalCompositeOperation='multiply';
  ctx.fillStyle=night?'#2c415b':'#f0efdc';
  ctx.fillRect(0,0,n,n);
  const ramp=ctx.createRadialGradient(n/2,n/2,n*.25,n/2,n/2,n*.499);
  ramp.addColorStop(0,'black');ramp.addColorStop(.52,'rgba(0,0,0,.8)');ramp.addColorStop(1,'transparent');
  ctx.globalCompositeOperation='destination-in';ctx.fillStyle=ramp;ctx.fillRect(0,0,n,n);
  return page.transferToImageBitmap();
}
export class District {
  constructor(change,press,night=()=>false){
    this.change=change;this.press=press;this.night=night;
  }
  // La lámina de las fachadas se decodifica para el modelo sólo una vez.
  // El fundido y el tono del anticipo se calculan fuera del hilo de cámara.
  prepare(row,night){
    if(!this.press?.worker||row.night===night)return;
    row.night=night;
    this.press.mask(row.source,night).then(paper=>{
      if(!paper)return;
      if(row!==this.current||night!==row.night){paper.close();return}
      row.paper?.close();row.paper=paper;row.tone=night;this.change?.();
    });
  }
  draw(ctx,c,night){
    const row=this.current;
    if(!row||!row.image.width||c.region!=='peninsula'||c.scale<42)return;
    const m=districtMatrix(c,row.place),d=row.span;
    const radius=.5*d*Math.hypot(m[0],m[2]);
    if(m[4]+radius<0||m[4]-radius>c.w||m[5]+radius<0||m[5]-radius>c.h)return;
    this.prepare(row,night);
    if(!row.paper||row.tone!==night)return;
    ctx.save();ctx.transform(...m);
    ctx.globalAlpha*=clamp((c.scale-42)/55,0,.95);
    ctx.drawImage(row.paper,-d*.5,-d*.5,d,d);ctx.restore();
    return true;
  }
  cancel(){
    this.loading?.ctrl.abort();this.loading=null;
  }
  release(){
    const row=this.current;
    if(!row)return;
    row.image.close();row.paper?.close();row.source=null;row.paper=null;
    this.current=null;
  }
  dispose(){
    this.cancel();this.release();this.missing=null;this.change=this.press=this.night=null;
  }
  seek(id){
    if(!id||navigator.connection?.saveData)return this.cancel();
    if(this.current?.id===id){this.cancel();return}
    if(this.loading?.id===id)return this.loading;
    this.cancel();
    // observe() se ejecuta por fotograma. Un recurso ausente o la pérdida
    // temporal de red no deben producir una petición por cada movimiento.
    if(this.missing?.id===id&&performance.now()<this.missing.retry)return;
    const ctrl=new AbortController(),ask=this.loading={id,ctrl};
    ask.ready=this.load(ask);
    return ask;
  }
  async load(ask){
    const {id,ctrl:{signal}}=ask;
    try{
      const data=await pages(),place=data?.pages[id];
      if(!place||signal.aborted)return;
      const r=await fetch(file(base+id+'.webp')+'?v='+place.hash,{signal,priority:'low'});
      if(!r.ok||signal.aborted)return;
      const source=await r.blob(),image=await createImageBitmap(source);
      if(signal.aborted){image.close();return}
      this.release();
      this.current={image,id,span:data.span,place,source};
      this.prepare(this.current,this.night());
      this.missing=null;
    }catch{
      // El plano conserva sus propias calles sin esta prolongación.
    }finally{
      if(!signal.aborted&&this.current?.id!==id)this.missing={id,retry:performance.now()+45000};
      if(this.loading===ask)this.loading=null;
    }
  }
  attach(layout,survey){
    const row=this.current;
    if(row?.id!==layout.id||!row?.image.width)return false;
    const {x,y,bearing}=row.place;
    // Si una fase futura se traslada o cambia de eje, no repetir la
    // cuadrícula del antiguo edificio encima de sus calles.
    if(Math.hypot(survey.e-x,survey.s-y)*survey.k>2||Math.abs(survey.heading-bearing*RAD)>.001)return false;
    Object.defineProperty(layout,'district',{value:row,configurable:true});
    return true;
  }
}
