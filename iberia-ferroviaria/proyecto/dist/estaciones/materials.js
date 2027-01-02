import {ajusta} from '../complementos/memoria.js';
import * as T from './vendor/three.js';
import {shapeGeometry} from './geometry.js';
import {clamp,clock,upcoming} from './layout.js';

const textureBase=new URL('./textures/',import.meta.url);
const surfaces={
  brick:['red_brick_03',1.15,.87,.28,1.52],
  ballast:['gravel_stones',2,.95,.66,1.7],
  granite:['granite_tile_03',1.45,.34,.16,1.75],
  concrete:['concrete_tiles_02',3.3,.77,.24,1.56],
  corrugated:['corrugated_iron_02',3.1,.53,.42,1.9],
  slates:['roof_slates_02',2.45,.54,.35,1.29],
  clay:['clay_roof_tiles_02',2.55,.72,.54,1.41],
  turf:['grass_ground',4.24,.91,.36,1.85],
};
const white=0xffffff;
export function canvasOf(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}
export function drawnTexture(canvas,anisotropy=4) {
  const t=new T.CanvasTexture(canvas);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=anisotropy;
  return t;
}
function contactMap(){
  const c=canvasOf(96,96),ctx=c.getContext('2d');
  const g=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [p,a] of [[0,.98],[.35,.8],[.65,.29],[.85,.06],[1,0]])g.addColorStop(p,'rgba(40,34,32,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  return drawnTexture(c);
}
function configure(material,name,flags={}) {
  material.name=name;
  material.userData={...material.userData,...flags};
  return material;
}
// Hand-drawn waviness, subtle tint and highlights of a historic glass screen.
// The HDR environment still supplies the view-dependent reflection.
function patternedGlass(){
  const c=canvasOf(512,512),g=c.getContext('2d');
  const tint=g.createLinearGradient(0,0,0,512);
  for(const [value,color] of [[0,'#e4f0ffde'],[.17,'#ccdfebdf'],[.48,'#acc4d7d4'],
    [.79,'#9bacc4ed'],[1,'#7898aedd']])tint.addColorStop(value,color);
  g.fillStyle=tint;g.fillRect(0,0,512,512);
  for(let i=0;i<32;i++){
    const x=i*16;
    g.fillStyle='rgba(6,29,53,'+(.033+.032*Math.sin(i*9.137))+')';
    g.fillRect(x+.6,0,15,512);
    g.fillStyle='rgba(227,240,253,.336)';g.fillRect(x,0,.91,512);
    g.fillStyle='rgba(27,46,54,.44)';g.fillRect(x+14.7,0,1.22,512);
  }
  const l=g.createLinearGradient(0,0,512,73);
  for(const [p,a] of [[0,0],[.47,.05],[.57,.013],[.639,.16],[.725,.044],[.764,.142],[.823,.048],[1,.015]])
    l.addColorStop(p,'rgba(255,255,255,'+a+')');
  g.fillStyle=l;g.fillRect(0,0,512,512);
  return drawnTexture(c);
}

// The station's signs are written at their final aspect ratio, then packed into
// one or two textures. This keeps legible, correctly spelled Spanish typography
// even on signs that are repeated along hundreds of metres of platform.
class Signs {
  constructor(look) {
    this.look=look; this.size=2048; this.alto=1024; this.pages=[]; this.hojas=[]; this.hoja=null; this.cache=new Map(); this.dynamic=[];
  }
  page(){
    // Casi ninguna estación llena media hoja: van de 2048 por 1024 y se añaden las que hagan falta.
    const c=canvasOf(this.size,this.alto);
    const ctx=c.getContext('2d',{alpha:false});
    ctx.fillStyle='#19273b';ctx.fillRect(0,0,this.size,this.alto);
    const tex=drawnTexture(c,8);
    const material=configure(new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,toneMapped:false}),
     'Rótulos '+this.pages.length,{noCast:true});
    const p={c,ctx,tex,material,x:2,y:2,h:0};
    this.pages.push(p);
    return p;
  }
  // Letras sueltas sobre el muro: la hoja solo guarda su silueta y el color va en los vértices.
  recorte(w,h,text,opt){
    const ratio=clamp(w/h,.25,24),key='recorte'+JSON.stringify([text,+ratio.toFixed(2),opt.fontSize,opt.weight]);
    if(this.cache.has(key))return this.cache.get(key);
    const pad=6,S=1024,H=Math.min(128,Math.floor((S-2*pad)/ratio)),W=Math.round(H*ratio);
    let p=this.hoja;
    if(p&&p.x+W+2*pad>S){p.y+=p.h;p.x=0;p.h=0}
    if(!p||p.y+H+2*pad>S){
      const c=canvasOf(S,S),ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#000000';ctx.fillRect(0,0,S,S);
      const tex=drawnTexture(c,8);tex.colorSpace='';
      p=this.hoja={c,ctx,tex,x:0,y:0,h:0,material:configure(new T.MeshBasicMaterial({alphaMap:tex,vertexColors:true,side:T.DoubleSide,toneMapped:false,transparent:true,depthWrite:false,alphaTest:.04}),'Letras '+this.hojas.length,{noCast:true,order:5})};
      this.hojas.push(p);
    }
    const x=p.x+pad,y=p.y+pad,g=p.ctx;p.x+=W+2*pad;p.h=Math.max(p.h,H+2*pad);
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,W,H);g.clip();this.draw(g,W,H,String(text),{...opt,bg:'#000000',fg:'#ffffff'},0);g.restore();p.tex.needsUpdate=true;
    const u=x/S,v=1-y/S,uu=(x+W)/S,vv=1-(y+H)/S,item={material:p.material,uv:[[u,vv],[uu,vv],[uu,v],[u,v]]};
    this.cache.set(key,item);return item;
  }
  add(w,h,text,opt={}){
    if(opt.recorte)return this.recorte(w,h,text,opt);
    const ratio=clamp(w/h,.25,24);
    const key=JSON.stringify([text,+ratio.toFixed(2),opt]);
    if(this.cache.has(key))return this.cache.get(key);
    let height=opt.resolution || (opt.style==='board'?224:opt.style==='clock'?192:64);
    let width=Math.round(height*ratio);
    if(width>960){height=Math.round(height*960/width);width=960}
    const pad=4;const dw=width+2*pad,dh=height+2*pad;
    // Un reloj cambia cada segundo: va en su propio lienzo, que se sube sin coste.
    if(opt.style==='clock'){
      const c=canvasOf(dw,dh),ctx=c.getContext('2d',{alpha:false}),tex=drawnTexture(c,8);
      const p={c,ctx,tex,material:configure(new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,toneMapped:false}),'Reloj '+this.dynamic.length,{noCast:true}),x:dw,y:dh,h:0,reloj:true};
      const entry={p,x:pad,y:pad,width,height,pad,opt,text:''},u=pad/dw,v=pad/dh;
      this.pages.unshift(p);this.dynamic.push(entry);this.write(entry,String(text));
      const result={material:p.material,uv:[[u,v],[1-u,v],[1-u,1-v],[u,1-v]]};
      this.cache.set(key,result);return result;
    }
    let p=this.pages.filter(q=>!q.reloj).at(-1)||this.page();
    if(p.x+dw>=this.size){p.y+=p.h;p.x=2;p.h=0}
    if(p.y+dh>=this.alto)p=this.page();
    const x=p.x+pad,y=p.y+pad;
    p.x+=dw;p.h=Math.max(p.h,dh);
    const g=p.ctx;
    g.save();g.translate(x,y);
    g.beginPath();g.rect(-pad,-pad,dw,dh);g.clip();
    this.draw(g,width,height,String(text),opt,pad);
    g.restore();
    p.tex.needsUpdate=true;
    const u=(x+.6)/this.size,v=1-(y+.6)/this.alto;
    const uu=(x+width-.6)/this.size,vv=1-(y+height-.6)/this.alto;
    const result={material:p.material,uv:[[u,vv],[uu,vv],[uu,v],[u,v]]};
    if(opt.style==='board')this.dynamic.push({p,x,y,width,height,pad,opt,text});
    this.cache.set(key,result);
    return result;
  }
  refresh(minute,rows) {
    for(const entry of this.dynamic){
      if(entry.opt.style!=='clock')this.write(entry,boardContent(rows,minute));
    }
    this.tick(minute);
  }
  write(entry,body){
    const {p,x,y,width,height,opt,pad}=entry;
    if(body===entry.text)return false;
    entry.text=body;
    const g=p.ctx;
    g.save();g.translate(x,y);
    g.beginPath();g.rect(-pad,-pad,width+pad*2,height+pad*2);g.clip();
    this.draw(g,width,height,body,opt,pad);
    g.restore();
    p.tex.needsUpdate=true;
    return true;
  }
  tick(minute){
    let moved=false;const body=(Math.floor(minute*60+1e-6)/60).toFixed(4);
    for(const entry of this.dynamic)if(entry.opt.style==='clock')moved=this.write(entry,body)||moved;
    return moved;
  }
  draw(ctx,w,h,body,opt,pad){
    const {style='text',bg='#122a49',fg='#ffffff',band,weight=750}=opt;
    ctx.fillStyle=bg;ctx.fillRect(-pad,-pad,w+pad*2,h+pad*2);
    ctx.textAlign='center';ctx.textBaseline='middle';
    if(style==='clock'){
      ctx.translate(w/2,h/2);
      const R=Math.min(w,h)*.47;
      ctx.fillStyle='#faf9f0';ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#141b20';
      for(let i=0;i<60;i++){
        ctx.fillRect(-R*(i%5?.011:.022),-R*.91,R*(i%5?.022:.044),R*(i%5?.06:.17));
        ctx.rotate(Math.PI/30);
      }
      const m=+body||0;
      const arm=(angle,len,width,c)=>{ctx.save();ctx.rotate(angle);ctx.fillStyle=c;ctx.fillRect(-R*width/2,-R*len,R*width,R*(len+.12));ctx.restore()};
      const whole=Math.floor(m);
      arm(whole*Math.PI/360,.51,.07,'#202329');arm(whole*Math.PI/30,.8,.053,'#202329');
      arm((m-whole)*Math.PI*2,.78,.024,'#d12431');ctx.beginPath();ctx.arc(0,0,R*.045,0,Math.PI*2);ctx.fill();
      return;
    }
    if(style==='board'){
      const lines=body.split('\n'),time=lines.shift();
      const lh=h/Math.max(4,lines.length+1.35);
      ctx.fillStyle='#08626e';ctx.fillRect(0,0,w,lh*1.12);
      ctx.textAlign='left';ctx.fillStyle='#f8fcf8';
      ctx.font='700 '+lh*.62+'px "IF Station Inter",Arial,sans-serif';
      ctx.fillText('Salidas   Departures',w*.024,lh*.57,w*.56);
      ctx.font='600 '+lh*.53+'px "IF Station Inter",Arial,sans-serif';
      ctx.fillText(time,w*.698,lh*.57,w*.132);
      ctx.fillText('Vía',w*.892,lh*.57,w*.088);
      if(!lines.length){
        ctx.fillStyle='#1f2c3b';ctx.fillRect(0,lh*1.17,w,lh*2.15);
        ctx.fillStyle='#f0f3f4';ctx.fillText('Sin salidas anunciadas',w*.043,lh*1.97,w*.92);
        ctx.font='450 '+lh*.407+'px "IF Station Inter",Arial,sans-serif';
        ctx.fillStyle='#bacbd6';ctx.fillText('No departures announced',w*.043,lh*2.68,w*.92);
      }
      lines.forEach((s,i)=>{
        const j=(i+1.17)*lh;
        const [hora,destino,via,delay]=s.split('\t');
        if(i%2===0){ctx.fillStyle='#1f2c3b';ctx.fillRect(0,j,w,lh)}
        ctx.font='bold '+lh*.578+'px monospace';
        ctx.fillStyle='#eabf5c';ctx.fillText(hora,w*.026,j+lh*.54,w*.144);
        ctx.fillStyle='#e4edf7';
        ctx.font='600 '+lh*.543+'px "IF Station Inter",Arial,sans-serif';
        ctx.fillText(destino,w*.201,j+lh*.54,w*(delay?.538:.639));
        if(delay){
          ctx.fillStyle='#ff9975';ctx.fillText(delay,w*.753,j+lh*.54,w*.102);
        }
        ctx.fillStyle='#f7f8e9';ctx.textAlign='center';
        ctx.font='780 '+lh*.628+'px "IF Station Inter",Arial,sans-serif';
        ctx.fillText(via,w*.929,j+lh*.54,w*.099);ctx.textAlign='left';
      });
      return;
    }
    if(style==='stripe'){
      const colors=body.split('|');
      colors.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(0,i*h/colors.length,w,h/colors.length+1)});
      return;
    }
    if(style==='logo'){
      ctx.font='italic 650 '+h*.72+'px Trebuchet MS, Arial, sans-serif';
      ctx.fillStyle=fg;ctx.fillText(body,w/2,h*.54,w*.94);
      return;
    }
    if(style==='map'){
      ctx.fillStyle='#157578';ctx.fillRect(0,0,w,h*.11);
      ctx.fillStyle='#ffffff';ctx.font='700 '+h*.065+'px Arial';ctx.fillText(body,w*.5,h*.055,w*.92);
      ctx.lineWidth=h*.018;
      for(let i=0;i<5;i++){
        ctx.strokeStyle=['#bd4b6d','#407bb6','#38a488','#ed9652','#404262'][i];
        ctx.beginPath();
        for(let j=0;j<7;j++){
          const x=w*(.07+j*.14),y=h*(.25+i*.12+Math.sin(j*.93+i)*.15);
          if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          ctx.moveTo(x+h*.022,y);ctx.arc(x,y,h*.022,0,Math.PI*2);ctx.moveTo(x,y);
        }
        ctx.stroke();
      }
      return;
    }
    if(band){ctx.fillStyle=band;ctx.fillRect(-pad,h*.9,w+pad*2,h*.1+pad)}
    ctx.fillStyle=fg;
    const family='Manrope, Inter, Arial, sans-serif';
    const size=h*(opt.fontSize||(.7-(band?.045:0)));
    ctx.font=weight+' '+size+'px '+family;
    ctx.fillText(body,w*.5,h*(band?.47:.53),w*(opt.margin||.93));
  }
  dispose(){
    for(const p of [...this.pages,...this.hojas]){p.material.dispose();p.tex.dispose();p.c.width=1;p.c.height=1}
    this.pages=[];this.hojas=[];this.hoja=null;this.dynamic=[];this.cache.clear();
  }
}

export function boardContent(rows=[],minute=0) {
  const relevant=upcoming(rows,minute,6);
  return [clock(minute),...relevant.map(r=>[clock(r.dep),r.destination,r.platform||'–',
    r.delay>0?'+'+Math.round(r.delay):''].map(s=>String(s).replace(/\s+/g,' ')).join('\t'))].join('\n');
}

// El sol ya lo pone la luz direccional con su sombra. Si además va en la fotografía de ambiente, se refleja
// en el suelo de un vestíbulo atravesando el techo. Se recorta, y la mitad de abajo se deja neutra: es la
// que ilumina los techos.
function templa({data,width:W,height:H},tope=3.2){
  if(!(data instanceof Uint16Array)||data.length!==W*H*4)return;
  const f=new Float32Array(1),n=new Uint32Array(f.buffer);
  const sube=h=>{const e=h>>10&31,m=h&1023;return e?2**(e-15)*(1+m/1024):m*2**-24};
  const baja=v=>{if(v<6.2e-5)return Math.round(v*2**24);f[0]=Math.min(v,65000);return (n[0]>>>13)-114688};
  for(let y=0,i=0;y<H;y++){
    const k=Math.min(1,Math.max(0,(y/H-.47)/.1));
    for(let x=0;x<W;x++,i+=4){
      let r=sube(data[i]),g=sube(data[i+1]),b=sube(data[i+2]);const l=.25*r+.62*g+.13*b,q=l>tope?(tope+Math.log1p(l-tope)*.25)/l:1;
      r*=q;g*=q;b*=q;
      if(k){const c=Math.min(l,1.4)*1.12+.22;r+=(c-r)*k*.8;g+=(c*.985-g)*k*.8;b+=(c*.95-b)*k*.8}
      data[i]=baja(r);data[i+1]=baja(g);data[i+2]=baja(b);
    }
  }
}
export class Look {
  constructor({detailed=true,night=false,invalidate=()=>{},textures=true,software=false}={}){
    this.detailed=detailed;this.night=night;
    this.invalidate=invalidate;
    this.textures=textures;this.software=software;
    this.materials=new Map();
    this.geometry=new Map();
    this.signs=new Signs(this);
    this.pending=[];this.disposed=false;
  }
  geo(shape){
    if(!this.geometry.has(shape))this.geometry.set(shape,shapeGeometry(shape));
    return this.geometry.get(shape);
  }
  sign(...args){return this.signs.add(...args)}
  mat(name){
    if(name?.isMaterial)return name;
    if(this.software){
      if(['paint','leaf','cloth','floor'].includes(name))name='paint';
      if(['steel','rail','metal','aluminium'].includes(name))name='steel';
    }
    if(this.materials.has(name))return this.materials.get(name);
    let m,flags={};
    const normal={color:white,vertexColors:true},double={...normal,side:T.DoubleSide};
    const pbr=(roughness,metalness=0,extra={})=>{
      if(this.software&&!['window','train','glass','skylight','steel','screen'].includes(name))
        return new T.MeshLambertMaterial({...double,...extra});
      return new T.MeshStandardMaterial({...double,roughness,metalness,...extra});
    };
    switch(name){
      case 'steel': m=pbr(.39,this.software?.26:.55);break;
      case 'metal': m=pbr(.26,.64);break;
      case 'rail': m=pbr(.41,.69);break;
      case 'aluminium':m=pbr(.27,.44);break;
      case 'train':m=pbr(.23,.18);break;
      case 'glass':
        m=pbr(.12,.22,{transparent:true,opacity:.31,depthWrite:false,envMapIntensity:1.55});
        m.forceSinglePass=true;flags.order=4;break;
      case 'skylight':
        m=pbr(.23,.13,{transparent:true,opacity:.54,depthWrite:false,envMapIntensity:1.28});
        m.forceSinglePass=true;flags.order=3;break;
      case 'screen':
        m=pbr(.21,.17,{map:patternedGlass(),transparent:true,opacity:.965,depthWrite:false,envMapIntensity:2.08});
        m.forceSinglePass=true;flags.order=4;break;
      case 'cutConcrete':case 'cutBed':{
        // La caja de obra queda fuera de las sondas de luz del edificio.
        // Conserva algo de luz de rebote incluso con la losa retirada.
        const wall=name==='cutConcrete';
        const [asset,size,roughness,strength,boost]=surfaces[wall?'concrete':'ballast'];
        m=pbr(roughness,.03,{emissive:wall?0x343b40:0x25292b});
        if(this.textures)this.loadMaps(m,asset,size,strength,boost);
        flags.noCast=true;
        break;
      }
      case 'window':m=pbr(.145,.26,{envMapIntensity:1.32});break;
      case 'floor':m=pbr(.34,.06);break;
      case 'leaf':m=pbr(.79,.025);break;
      case 'cloth':m=pbr(.87,.025);break;
      case 'flat':case 'light':
        m=new T.MeshBasicMaterial({...double,toneMapped:false});
        flags.noCast=true;break;
      case 'ao':case 'aoLight':{
        this.contact ||= contactMap();
        m=new T.MeshBasicMaterial({map:this.contact,transparent:true,opacity:name==='ao'?.74:.53,
          depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
        flags={order:1,noCast:true};
        break;
      }
      case 'shadow':
        m=new T.MeshBasicMaterial({...double,transparent:true,opacity:.18,depthWrite:false,toneMapped:false});
        flags={order:1,noCast:true};break;
      default:
        if(surfaces[name]){
          const [asset,size,roughness,strength,boost]=surfaces[name];
          m=pbr(roughness,name==='corrugated'?.23:.03);
          if(this.textures)this.loadMaps(m,asset,size,strength,boost);
        }else m=pbr(.68,.035);
    }
    configure(m,name,flags);
    this.materials.set(name,m);
    return m;
  }
  loadMaps(m,asset,size,strength,boost) {
    const loader=new T.TextureLoader();
    const load=async (suffix,field) => {
      const url=new URL(asset+'_'+suffix+'_1k.jpg',textureBase);
      try{
        const t=ajusta(await loader.loadAsync(url.href));
        if(this.disposed){t.dispose();return}
        t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1/size,1/size);
        t.anisotropy=8;
        if(field==='map'){
          t.colorSpace=T.SRGBColorSpace;
          m.color.multiplyScalar(boost);
          // La teja escaneada es casi naranja: se lleva al barro curtido de una cubierta real.
          if(asset.startsWith('clay'))m.color.multiply(new T.Color().setRGB(.72,.86,1.02));
        }else m.normalScale.setScalar(strength);
        m[field]=t;m.needsUpdate=true;
        this.invalidate();
      }catch{ /* Solid PBR finish remains usable if an optional scan is unavailable. */ }
    };
    this.pending.push(load('diff','map'));
    if(this.detailed)this.pending.push(load('nor_gl','normalMap'));
  }
  async environment(scene){
    if(!this.textures)return;
    const url=new URL(this.night?'dresden_station_night_1k.hdr':'hamburg_hbf_1k.hdr',textureBase);
    try{
      const env=await new T.HDRLoader().loadAsync(url.href);
      if(this.disposed){env.dispose();return}
      env.mapping=T.EquirectangularReflectionMapping;
      templa(env.image);
      this.env=scene.environment=env;
      scene.environmentIntensity=this.night?.4:.32;
      this.invalidate();
    }catch{ /* Directional and hemispheric lights work without the reflection probe. */ }
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.acabados?.dispose?.();
    this.signs.dispose();
    this.vegetation?.clear();
    for(const g of this.geometry.values())g.dispose();
    for(const m of this.materials.values()){
      m.map?.dispose();m.normalMap?.dispose();m.dispose();
    }
    this.env?.dispose();
    this.materials.clear();this.geometry.clear();
  }
}
