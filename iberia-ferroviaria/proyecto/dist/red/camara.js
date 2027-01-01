import {toX,toY,toLon,toLat,project,unproject,clamp,mix,REGIONS,RAD,KM} from './geo.js';
export const MAP_MARGIN=18;
const lerp=mix;
const degrees=x=>x/RAD;
export const extent=(points)=>{
  let w=Infinity,e=-Infinity,n=Infinity,s=-Infinity;
  for(const [x,y] of points){w=Math.min(w,x);e=Math.max(e,x);n=Math.min(n,y);s=Math.max(s,y)}
  return {w,e,n,s,width:e-w,height:s-n};
};
export function rectangle(name){
  const [x,y,dx,dy]=REGIONS[name].rect;
  return {w:(x-128)*KM,e:(x+dx-128)*KM,n:(y-128)*KM,s:(y+dy-128)*KM,width:dx*KM,height:dy*KM};
}
export function grow(box,ratio){
  const {w,n,e,s,width,height}=box;
  return {w:w-width*ratio,e:e+width*ratio,n:n-height*ratio,s:s+height*ratio,width:width*(1+ratio*2),height:height*(1+ratio*2)};
}
export const inside=(a,b)=>a.w<=b.w&&a.e>=b.e&&a.n<=b.n&&a.s>=b.s;
export class Camera {
  constructor(w,h,region='peninsula'){
    this.w=w;this.h=h;this.region=region;this.scale=1;this.bearing=0;this.pitch=28*RAD;
    this.cx=w/2;this.cy=h/2;this.cxRatio=this.cyRatio=.5;
    this.flat=false;this.exaggeration=1;this.h0=0;
    this.heightAt=()=>0;
    this.panel={left:0,top:69,bottom:95,right:0};
    this.home();
  }
  get minScale(){
    // En vertical la anchura determina la escala. El límite por altura de la
    // lámina continental recortaba Barcelona, la costa de Girona y Baleares.
    return Math.max(.105,Math.min(this.homeScale,Math.max(this.w/4770,this.h/2710)),this.homeScale*.71);
  }
  get maxScale(){return 1750}
  get kmPerPixel(){return this.latitudeScale/this.scale}
  get zoom(){return this.scale/this.homeScale}
  get lonlat(){return unproject([this.x,this.y])}
  setMargins(m){
    this.panel=m;
    this.homeScale=this.fitHome();
  }
  resize(w,h){
    const wasHome=this.zoom<1.09;
    this.w=w;this.h=h;
    this.homeScale=this.fitHome();
    if(wasHome)this.scale=this.homeScale;
    this.cx=w*this.cxRatio;this.cy=h*this.cyRatio;
    this.update();
  }
  fitHome(){
    const a=REGIONS[this.region];
    const compact=this.w<760;
    const national=this.region==='peninsula'&&this.h>this.w*1.1;
    const wide=(this.w-20)*Math.cos(a.center[1]*RAD)/(a.km*(national?1.26:compact?1.13:1.04));
    const tall=(this.h-(compact?135:158))*Math.cos(a.center[1]*RAD)/(this.region==='canarias'?242:826);
    return Math.max(.105,Math.min(wide,tall));
  }
  home(animate=false){
    this.homeScale=this.fitHome();
    const [x,y]=project(REGIONS[this.region].center);
    const portrait=this.h>this.w*1.1;
    // Con una ficha abierta en el teléfono, España se centra en el mapa que queda libre.
    const {top,bottom}=this.panel,free=this.h-top-bottom,covered=this.w<=720&&bottom>this.h*.3&&free>60;
    const target={x,y,scale:this.homeScale,cxRatio:portrait?.471:.5,cyRatio:covered?(top+free/2)/this.h:this.w<760?.465:.49,pitch:28*RAD,bearing:0};
    if(animate)return target;
    this.assign(target);
  }
  // La vista nacional, sin que el jugador la haya movido.
  get resting(){
    const t=this.home(true);
    return Math.abs(this.bearing)<.01&&Math.abs(this.scale/t.scale-1)<.06&&Math.hypot(this.x-t.x,this.y-t.y)*this.scale<12;
  }
  assign(data){
    Object.assign(this,data);
    this.cx=this.w*this.cxRatio;this.cy=this.h*this.cyRatio;
    this.update();
  }
  state(){return {x:this.x,y:this.y,scale:this.scale,bearing:this.bearing,pitch:this.pitch,cxRatio:this.cxRatio,cyRatio:this.cyRatio}}
  update(){
    this.scale=clamp(this.scale,this.minScale,this.maxScale);
    this.pitch=clamp(this.pitch,0,66*RAD);
    this.c=Math.cos(this.bearing);this.s=Math.sin(this.bearing);
    this.ct=Math.cos(this.pitch);this.st=Math.sin(this.pitch);
    this.latitudeScale=Math.cos(toLat(this.y)*RAD);
    // Keep fine local topography proportionate while lifting entire mountain
    // ranges enough to be legible from a country-wide viewpoint.
    const kmScale=this.scale/this.latitudeScale;
    this.factor=this.flat?0:clamp(16/Math.pow(kmScale,.52),1,19)*this.exaggeration/(1000*this.latitudeScale);
    this.h0=this.factor&&kmScale>1.6?this.heightAt(this.x,this.y)*this.factor*clamp((kmScale-1.6)/7,0,1):0;
  }
  xy(x,y,height){
    const z=this.factor?(height===undefined?this.heightAt(x,y):height)*this.factor-this.h0:0;
    const dx=x-this.x,dy=y-this.y;
    return [this.cx+(this.c*dx+this.s*dy)*this.scale,this.cy+((-this.s*dx+this.c*dy)*this.ct-z*this.st)*this.scale];
  }
  screen(p,height){return this.xy(toX(p[0]),toY(p[1]),height)}
  onMap(p,margin=0){
    return p[0]>=-margin&&p[1]>=-margin&&p[0]<this.w+margin&&p[1]<this.h+margin;
  }
  groundAt(px,py,flat=false){
    const a=(px-this.cx)/this.scale,b=(py-this.cy)/this.scale;
    let h=0,x=0,y=0;
    // Iterate because elevation depends on the horizontal position.
    for(let i=0;i<(flat?1:6);i++){
      const v=(b+h*this.st)/this.ct;
      x=this.x+this.c*a-this.s*v;
      y=this.y+this.s*a+this.c*v;
      if(flat||!this.factor)break;
      const next=this.heightAt(x,y)*this.factor-this.h0;
      if(Math.abs(next-h)*this.scale<.4)break;
      h=next;
    }
    return [x,y];
  }
  pick(x,y){return unproject(this.groundAt(x,y))}
  bounds(pad=0){
    let low=2200,high=2200;
    if(this.scale>15&&this.factor*this.st>.0001){
      // La altura que importa es la diferencia con el centro de cámara.
      // Una ventana fija de 4.400 m desperdiciaba el detalle de una estación
      // en terreno llano. Muestrear un collar de puntos de la misma malla.
      const centre=this.h0/this.factor;
      low=high=0;
      for(let j=0;j<=4;j++)for(let i=0;i<=5;i++){
        const [x,y]=this.groundAt((i*.26-.15)*this.w,(j*.35-.2)*this.h,true);
        const delta=this.heightAt(x,y)-centre;
        low=Math.max(low,-delta);high=Math.max(high,delta);
      }
      const margin=clamp(19500/this.scale,55,480);
      low=low*1.35+margin;high=high*1.35+margin;
    }
    const a=pad+this.scale*this.factor*low*this.st,b=pad+this.scale*this.factor*high*this.st;
    return extent([this.groundAt(-pad,-a,true),this.groundAt(this.w+pad,-a,true),
      this.groundAt(this.w+pad,this.h+b,true),this.groundAt(-pad,this.h+b,true)]);
  }
  limit(){
    const b=rectangle(this.region);
    this.x=clamp(this.x,b.w+10,b.e-10);this.y=clamp(this.y,b.n+10,b.s-10);
  }
  move(dx,dy){
    const a=dx/this.scale,b=dy/(this.ct*this.scale);
    this.x-=a*this.c-b*this.s;this.y-=a*this.s+b*this.c;
    this.limit();this.update();
  }
  zoomAt(px,py,mul){
    const before=this.groundAt(px,py);
    this.scale=clamp(this.scale*mul,this.minScale,this.maxScale);
    this.update();
    for(let i=0;i<2;i++){
      const shifted=this.xy(...before);
      this.move(px-shifted[0],py-shifted[1]);
    }
  }
  target(points,opts={}){
    const {left,top,bottom,right}=this.panel;
    const pad=opts.padding??(this.w<760?38:64);
    const width=Math.max(130,this.w-left-right-2*pad),height=Math.max(115,this.h-top-bottom-2*pad);
    const center=[(this.w+left-right)/2,(this.h+top-bottom)/2];
    const p=points.map(project);
    const r=opts.bearing??this.bearing,t=opts.pitch??Math.min(33*RAD,this.pitch),c=Math.cos(r),s=Math.sin(r);
    const box=extent(p.map(([x,y])=>[x*c+y*s,-x*s+y*c]));
    const x=(box.e+box.w)/2,y=(box.n+box.s)/2;
    const maxScale=(opts.maxScale||140)*this.latitudeScale;
    const scale=opts.scale??Math.min(width/Math.max(.15,box.width),height/(Math.max(.15,box.height)*Math.cos(t)),maxScale);
    return {x:x*c-y*s,y:x*s+y*c,scale:clamp(scale,this.minScale,this.maxScale),bearing:r,pitch:t,cxRatio:center[0]/this.w,cyRatio:center[1]/this.h};
  }
  transition(target,progress,from){
    if(progress>=1){this.assign({...from,...target});return}
    if(progress<=0){this.assign(from);return}
    // Vuelo de van Wijk y Nuij. Al ir de un barrio a otra ciudad la cámara
    // sube lo suficiente para orientarse, y desciende ya sobre su destino.
    const u=progress*progress*(3-2*progress);
    const t={},goal=target.scale??from.scale,dx=(target.x??from.x)-from.x,dy=(target.y??from.y)-from.y;
    for(const key of ['pitch','cxRatio','cyRatio'])t[key]=lerp(from[key],target[key]??from[key],u);
    const angle=(target.bearing??from.bearing)-from.bearing;
    t.bearing=from.bearing+Math.atan2(Math.sin(angle),Math.cos(angle))*u;
    const d=Math.hypot(dx,dy),span=Math.min(this.w,this.h);
    const a=span/from.scale,b=span/goal;
    let f=u;
    if(d>Math.min(a,b)*.0001){
      const e=b*b-a*a,k=4*d*d;
      const r0=-Math.asinh((e+k)/(4*a*d)),r1=-Math.asinh((e-k)/(4*b*d));
      const r=lerp(r0,r1,u);
      f=clamp(a*(Math.cosh(r0)*Math.tanh(r)-Math.sinh(r0))/(2*d),0,1);
      t.scale=from.scale*Math.cosh(r)/Math.cosh(r0);
    }else t.scale=Math.exp(lerp(Math.log(from.scale),Math.log(goal),u));
    t.x=from.x+dx*f;t.y=from.y+dy*f;
    this.assign(t);
  }
  compass(){return ((degrees(this.bearing)%360)+360)%360}
}
