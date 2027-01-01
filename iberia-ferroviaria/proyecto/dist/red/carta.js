// The railway atlas is typeset in screen space. Geographic ink follows the
// displaced mesh, but the lettering stays horizontal and readable on a phone.
import {project,unproject,toLat,toLon,coordinates,clamp,mix,RAD,regionFor} from './geo.js';
import {extent} from './camara.js';
import {json,decode,getGeometry,townNode,shortName} from './catalogo.js';

export const ink='#102c38';
const cream='#ffffec';
const light='#f9f1d8';
const geo=new WeakMap();
const cartography={
  peninsula:[
    // Text, placement, inclination, height, tracking, style, max/min scale.
    ['Océano Atlántico',-11.28,40.46,-72,21,3.8,'sea',2.2],
    ['Mar Cantábrico',-5.12,44.08,-1.5,17,3.6,'sea',3.65],
    ['Mar Mediterráneo',2.03,38.05,-10,20,3.3,'sea',2.8],
    ['Golfo de Cádiz',-7.06,36.16,-12,14,1.8,'sea',4.2],
    ['Mar de Alborán',-3.68,35.81,1.5,15,2.4,'sea',4.9],
    ['Golfo de León',4.60,42.68,7,17,2.1,'sea',4.4],
    ['Golfo de València',.58,39.13,-28,14,1.2,'sea',6.9,1.5],
    ['Cabo de Gata',-1.62,36.64,-11,13,1.1,'sea',8.4,1.9],
    ['Cabo Fisterra',-9.83,42.85,-23,14,1.2,'sea',8.8,1.75],
    ['Cabo de Peñas',-5.84,43.84,0,13,1.2,'sea',12,2.7],
    ['Estrecho de Gibraltar',-5.53,35.99,0,13,1.12,'sea',15,2.6],
    ['Canal de Menorca',3.57,39.97,-46,13,1.15,'sea',12,2.2],
    ['Islas Baleares',2.88,39.06,-17,13,2.8,'islands',3.2],
    ['Marruecos',-4.58,34.98,-7,15,4,'country',3.8],
    ['Argelia',-.15,35.26,-14,14,4,'country',2.7],
    ['Portugal',-8.3,39.49,-77,14,4,'country',3.1],
    ['Francia',.71,43.86,-6,16,5.5,'country',3.7],
    ['Andorra',1.57,42.56,-8,12,1.95,'country',7,1.67],
    ['Cordillera Cantábrica',-5.17,43.02,.5,11,2.35,'sierra',2.9,1],
    ['Pirineos',.22,42.72,7.3,12,3.95,'sierra',3.32],
    ['Sistema Central',-4.99,40.44,-24,11,2.6,'sierra',3.4,1.1],
    ['Sierra Morena',-4.76,38.29,-3,11,2.3,'sierra',4.8,1.35],
    ['Sierra Nevada',-3.21,37.04,5,11,2.2,'sierra',6,1.2],
    ['Montes de Toledo',-4.44,39.50,5,11,2.1,'sierra',5,1.5],
    ['Sistema Ibérico',-1.81,40.77,42,11,2.9,'sierra',3.5,1.1],
    ['Picos de Europa',-4.92,43.18,7,13,2.5,'sierra',11,2.5],
    ['Sierra de Gredos',-5.1,40.27,-8,13,2.4,'sierra',8,2.4],
    ['Sierra de Guadarrama',-3.94,40.85,-32,12,2.5,'sierra',12,3.1],
    ['Sierra de la Demanda',-3.1,42.21,11,12,1.5,'sierra',8,2.9],
    ['Serra de Tramuntana',2.84,39.78,-29,12,2,'sierra',12,3.9],
    ['Sierra de Cazorla',-2.9,37.94,-47,13,1.8,'sierra',9.4,3.2],
    ['Sierra de Aracena',-6.57,37.89,-7,13,1.5,'sierra',8,3.1],
    ['Duero',-5.39,41.49,11,14,2,'river',7,2.1],
    ['Ebro',-.21,41.31,24,14,2,'river',7,2.1],
    ['Tajo',-5.3,39.80,-6,14,2,'river',7,2.1],
    ['Guadalquivir',-5.22,37.71,22,14,1.2,'river',7,2.7],
    ['Guadiana',-6.22,38.92,1,14,1.2,'river',7,2.7]
  ],
  canarias:[
    ['Océano Atlántico',-15.69,29.24,-3,21,4,'sea',4],
    ['Tenerife',-16.58,28.27,-26,13,2,'sierra',6],
    ['Gran Canaria',-15.59,27.99,-4,12,1,'sierra',6],
    ['Fuerteventura',-14.01,28.35,-44,12,1,'sierra',6],
    ['Lanzarote',-13.62,29.02,-43,12,1,'sierra',6],
    ['La Palma',-17.85,28.72,-58,11,1,'sierra',6],
    ['La Gomera',-17.28,28.01,0,12,2,'islands',6],
    ['El Hierro',-18.01,27.84,0,12,2,'islands',6],
    ['La Graciosa',-13.53,29.32,0,11,1,'islands',10,2.7]
  ]
};
export const citiesBeyond=[
  ['Lisboa',-9.139,38.722,2850000],['Porto',-8.61,41.15,1280000],['Coimbra',-8.43,40.21,355000],
  ['Évora',-7.91,38.57,57000],['Braga',-8.43,41.55,190000],['Faro',-7.93,37.02,68000],
  ['Pau',-.37,43.29,241000],['Bordeaux',-.58,44.84,973000],['Toulouse',1.44,43.60,1100000],
  ['Montpellier',3.87,43.61,465000],['Perpignan',2.89,42.69,217000],['Bayonne',-1.47,43.49,252000],
  ['Tánger',-5.82,35.77,1200000],['Orán',-.64,35.69,750000]
].map(([name,lon,lat,population])=>({name,lon,lat,population,kind:'foreign'}));
const isWater=t=>t==='sea'||t==='islands';
export class Collision{
  constructor(){this.items=[]}
  register(x,y,w,h,always=false){
    if(!always&&this.items.some(r=>r[0]<x+w&&r[1]<y+h&&x<r[2]&&y<r[3]))return false;
    this.items.push([x,y,x+w,y+h]);return true;
  }
}
function note(ctx,c,mark,space,dim){
  let [text,lon,lat,angle,size,tracking,style,max,min=0]=mark;
  if(c.scale<min||c.scale>max)return;
  const water=isWater(style);
  const turned=Math.abs(Math.sin(c.bearing))>.24;
  if(turned&&c.scale>5.5)return;
  const [x,y]=c.screen([lon,lat],water?0:undefined);
  if(!c.onMap([x,y]))return;
  const angle0=angle*RAD-c.bearing;
  let a=Math.atan2(Math.sin(angle0)*c.ct,Math.cos(angle0));
  if(a>Math.PI/2)a-=Math.PI;
  if(a< -Math.PI/2)a+=Math.PI;
  const k=clamp(Math.pow(c.scale/.66,.25),.68,1.23);
  const country=style==='country',ridge=style==='sierra';
  size*=k;tracking*=k;
  if(size<8.5)return;
  ctx.save();
  if(country||ridge||style==='islands')text=text.toLocaleUpperCase('es');
  ctx.font=(country?'560 ':ridge?'italic 570 ':'italic 410 ')+size+'px Literaria, serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  if('letterSpacing' in ctx)ctx.letterSpacing=tracking+'px';
  const w=ctx.measureText(text).width,h=size;
  const bw=Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a)),bh=Math.abs(h*Math.cos(a))+Math.abs(w*Math.sin(a));
  if(!space.register(x-bw/2,y-bh/2,bw,bh)){
    ctx.restore();return;
  }
  ctx.translate(x,y);ctx.rotate(a);
  ctx.lineWidth=ridge?2:1.55;ctx.lineJoin='round';
  ctx.globalAlpha=clamp((max-c.scale)*3,0,1)*clamp((c.scale-min)*4,.16,1);
  ctx.fillStyle=water?'rgba(234,250,244,.71)':dim?'rgba(232,237,230,.58)':style==='river'?'#216779':country?'rgba(38,53,43,.78)':'rgba(42,53,47,.70)';
  ctx.strokeStyle=water||dim?'rgba(16,50,59,.31)':'rgba(243,239,214,.46)';
  ctx.strokeText(text,0,0);ctx.fillText(text,0,0);
  ctx.restore();
}
export function line(ctx,path,width,color,dash=null,cap='round'){
  if(!path)return;
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap=cap;ctx.lineJoin='round';
  if(dash)ctx.setLineDash(dash);ctx.stroke(path);if(dash)ctx.setLineDash([]);
}
export function disk(ctx,x,y,r,color,outline=null,border=1){
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
  if(color){ctx.fillStyle=color;ctx.fill()}
  if(outline){ctx.strokeStyle=outline;ctx.lineWidth=border;ctx.stroke()}
}
export function projected(pts){
  if(geo.has(pts))return geo.get(pts);
  const path=pts.map(project),b=extent(path);
  const info={path,b};
  geo.set(pts,info);
  return info;
}
function visible(b,v){
  return b.e>=v.w&&b.w<=v.e&&b.n<=v.s&&b.s>=v.n;
}
export function addPath(path,c,pts,bounds,min=1,sea=false,pixels=null){
  if(!pts?.length)return false;
  const {path:points,b}=projected(pts);
  if(!visible(b,bounds))return false;
  if((b.width+b.height)*c.scale<min*.3)return false;
  let prev=null,first=true;
  const p2=(min/c.scale)**2;
  for(let i=0;i<points.length;i++){
    const p=points[i];
    if(prev&&i!==points.length-1&&(prev[0]-p[0])**2+(prev[1]-p[1])**2<p2)continue;
    let [x,y]=c.xy(p[0],p[1],sea?0:undefined);
    if(first){path.moveTo(x,y);first=false}else path.lineTo(x,y);
    pixels?.push([x,y]);prev=p;
  }
  return !first;
}
export function geoPath(c,group,bounds,min=1,sea=false){
  const path=new Path2D();
  for(const pts of group||[])addPath(path,c,pts,bounds,min,sea);
  return path;
}
function graticule(ctx,c,view,night=false){
  const dx=c.scale<.5?4:c.scale<1.6?2:c.scale<4?1:c.scale<12?.5:.2;
  if(c.scale>23)return;
  const w=toLon(view.w),e=toLon(view.e),n=toLat(view.n),s=toLat(view.s);
  const path=new Path2D(),crosses=new Path2D();
  for(let lon=Math.ceil(w/dx)*dx;lon<e;lon+=dx){
    path.moveTo(...c.screen([lon,s],0));path.lineTo(...c.screen([lon,n],0));
    for(let lat=Math.ceil(s/dx)*dx;lat<n;lat+=dx){
      const [x,y]=c.screen([lon,lat],0);
      if(!c.onMap([x,y]))continue;
      crosses.moveTo(x-3*c.c,y+3*c.s*c.ct);crosses.lineTo(x+3*c.c,y-3*c.s*c.ct);
      crosses.moveTo(x-3*c.s,y-3*c.c*c.ct);crosses.lineTo(x+3*c.s,y+3*c.c*c.ct);
    }
  }
  for(let lat=Math.ceil(s/dx)*dx;lat<n;lat+=dx){
    path.moveTo(...c.screen([w,lat],0));path.lineTo(...c.screen([e,lat],0));
  }
  line(ctx,path,.68,night?'rgba(207,227,233,.062)':'rgba(250,248,224,.093)');
  line(ctx,crosses,.9,'rgba(250,248,224,.23)');
}
// Height contours use the actual active elevation patch. Their spacing is
// tied to the scale; major curves are thicker and labelled.
function contours(ctx,c,night){
  const step=c.scale<1.7?250:c.scale<5?100:c.scale<20?50:c.scale<80?20:10;
  const dx=Math.max(4,Math.min(c.w,c.h)/145);
  const count=Math.ceil(c.w/dx)+2,rows=Math.ceil(c.h/dx)+2;
  const z=new Float32Array(count*rows);
  for(let i=0;i<z.length;i++){
    const p=c.groundAt((i%count)*dx,Math.floor(i/count)*dx);
    z[i]=c.heightAt(p[0],p[1]);
  }
  const lines=[new Path2D(),new Path2D()];
  for(let j=0;j<rows-1;j++)for(let i=0;i<count-1;i++){
    const k=j*count+i,a=z[k],b=z[k+1],d=z[k+count],f=z[k+count+1];
    const max=Math.max(a,b,d,f),min=Math.min(a,b,d,f);
    for(let n=(Math.floor(min/step)+1)*step;n<=max;n+=step){
      const coords=[],path=lines[Number(n%(step*5)===0)];
      if((a<n)!==(b<n))coords.push([i+(n-a)/(b-a),j]);
      if((b<n)!==(f<n))coords.push([i+1,j+(n-b)/(f-b)]);
      if((d<n)!==(f<n))coords.push([i+(n-d)/(f-d),j+1]);
      if((a<n)!==(d<n))coords.push([i,j+(n-a)/(d-a)]);
      for(let t=0;t<coords.length-1;t+=2){
        path.moveTo(coords[t][0]*dx,coords[t][1]*dx);
        path.lineTo(coords[t+1][0]*dx,coords[t+1][1]*dx);
      }
    }
  }
  line(ctx,lines[0],.72,night?'#f7d8a347':'#815b355e');
  line(ctx,lines[1],1.22,night?'#f7d8a38b':'#6a422789');
  return step;
}
// Un mismo código en todo el juego: internacional azul, ibérico rojo, mixto verde.
export const gaugeInk={std:'#1464d2',ib:'#d21f2e',met:'#b07708',mixto:'#12954a'};
const gaugeGlow={std:'#62a6ff',ib:'#ff6f72',met:'#eebb55',mixto:'#52d687'};
export const railInk=(g,night=false)=>(night?gaugeGlow:gaugeInk)[g]||(night?'#a9b6bb':'#65666b');
// Máscara de vias.bin: 1 ibérico, 2 internacional, 4 métrico. La suma es una vía mixta.
const maskGauge=m=>m===1?'ib':m===2?'std':m===4?'met':m===3||m===5?'mixto':'';
export const voltageInk={'25kv':'#126197','3kv':'#d18b10',no:'#514953',other:'#0a8675'};
export function lineColor(layer,edge,night=false){
  if(layer==='gauge')return railInk(edge.g,night);
  if(layer==='power')return voltageInk[edge.e]||'#65666b';
  if(layer==='vmax')return edge.v>=250?'#952852':edge.v>=160?'#c16b12':'#126a78';
  return night?'#85abbc':'#2f4241';
}
function railOverlay(ctx,c,paths,night,close,ink){
  const track=clamp(c.scale*.006,2.6,10.6);
  line(ctx,paths,track+1.6,night?'#142d3eaf':'#e7dfc59c');
  if(close){
    line(ctx,paths,track+1.7,night?'#b8c5c6':'#64584b',[.83,2.5],'butt');
    line(ctx,paths,track,ink);
    line(ctx,paths,track-1.7,night?'#364655':'#b3aca0');
  }else line(ctx,paths,track-.5,ink);
}
export class Cartographer{
  constructor(catalogue){
    this.cat=catalogue;this.rails=null;this.coast={};this.borders={};
  }
  async load(){
    const borders=json('red/atlas/fronteras.json').then(data=>this.borders=data);
    const depth=json('red/atlas/costas.bin').then(rows=>{
      for(const [z,code] of rows)(this.coast[z]??=[]).push(decode(code));
    });
    await Promise.allSettled([borders,depth]);
  }
  async railDetails(){
    if(!this.railTask){
      this.railTask=json('red/atlas/vias.bin').then(async raw=>{
        const cells=new Map();
        let start=performance.now(),i=0;
        for(const [g,e,v,type,geom] of raw){
          // La vista de cabina reutiliza estos tramos. No monopolizar el
          // hilo al abrirla por primera vez mientras el jugador navega.
          if((++i&127)===0&&performance.now()-start>(typeof document==='undefined'?18:3)){
            await (globalThis.scheduler?.yield?.()||new Promise(res=>setTimeout(res,0)));
            if(this.disposed)return;
            start=performance.now();
          }
          const pts=decode(geom),xy=projected(pts),{w,n,s,e:right}=xy.b;
          const rail={g,e,v,type,pts};
          for(let i=Math.floor(w/64);i<=Math.floor(right/64);i++)for(let j=Math.floor(n/64);j<=Math.floor(s/64);j++){
            const id=i*10000+j;
            if(!cells.has(id))cells.set(id,[]);
            cells.get(id).push(rail);
          }
        }
        this.rails=cells;
      }).catch(()=>{this.railTask=null});
    }
    await this.railTask;
  }
  background(ctx,c,v,style,night,quick){
    const base=style.layer!=='aerial';
    if(base&&style.grid!==false&&!quick)graticule(ctx,c,v,night);
    if(base&&c.scale<6.2&&!quick){
      ctx.save();
      ctx.globalAlpha=clamp((6.2-c.scale)/3.3,0,1);
      const isobaths=[];
      for(const [z,lines] of Object.entries(this.coast))if(+z>0)isobaths.push(...lines);
      const depth=geoPath(c,isobaths,v,1.9,true);
      line(ctx,depth,.67,night?'rgba(164,201,217,.12)':'rgba(204,231,211,.17)');
      const shore=geoPath(c,this.coast[0],v,.9,true);
      line(ctx,shore,2.5,'rgba(5,65,84,.34)');
      line(ctx,shore,.85,night?'#a1bec474':'#ffefba9e');
      ctx.restore();
    }
    if(base&&style.borders!==false&&c.scale<22){
      const countries=geoPath(c,this.borders.country,v,1.3);
      if(c.scale<8&&c.scale>.83&&!quick){
        const prov=geoPath(c,this.borders.province,v,1.2);
        line(ctx,prov,.85,night?'#e1e2c636':'#f9f1dd78',[3,3]);
      }
      line(ctx,countries,2.4,night?'rgba(7,29,44,.53)':'rgba(252,237,210,.48)');
      line(ctx,countries,1.23,night?'#e5e9d1aa':'#5f5642a3',[5,3]);
    }
    if(base&&!quick&&c.scale<7.7){
      const river=geoPath(c,this.borders.river,v,1.25);
      line(ctx,river,clamp(c.scale*.19+.45,.82,1.7),night?'#63a9bd7a':'#29839e9e');
    }
    if(style.layer==='altitude'&&!quick)this.equidistance=contours(ctx,c,night);
  }
  placeNames(ctx,c,space,night){
    for(const entry of cartography[c.region]||[])note(ctx,c,entry,space,night);
  }
  detailed(ctx,c,v,style,night,quick){
    if(!this.rails||c.scale<3.6||style.track===false)return;
    const main=new Map(),tunnels=new Map(),bridges=new Map(),done=new Set();
    for(let i=Math.floor(v.w/64);i<=Math.floor(v.e/64);i++)for(let j=Math.floor(v.n/64);j<=Math.floor(v.s/64);j++){
      const rows=this.rails.get(i*10000+j);
      if(!rows)continue;
      for(const rail of rows){
        if(done.has(rail))continue;
        done.add(rail);
        const set=rail.type===1?tunnels:rail.type===2?bridges:main,g=maskGauge(rail.g);
        let path=set.get(g);
        if(!path)set.set(g,path=new Path2D());
        addPath(path,c,rail.pts,v,quick?3.5:.96);
      }
    }
    ctx.save();ctx.globalAlpha=clamp((c.scale-3.6)/12,.04,.94);
    if(c.scale>78)for(const [g,path] of main)railOverlay(ctx,c,path,night,c.scale>265,railInk(g,night));
    else{
      for(const path of main.values())line(ctx,path,2.65,night?'#061b27a2':'#ede7d4be');
      for(const [g,path] of main)line(ctx,path,1.3,railInk(g,night));
    }
    // El ancho manda también bajo tierra y sobre los puentes: trazo cortado en túnel, borde negro en viaducto.
    for(const path of tunnels.values())line(ctx,path,2.9,night?'#061b27b0':'#fff8e5a8');
    for(const [g,path] of tunnels)line(ctx,path,1.5,railInk(g,night),[3.4,2.2],'butt');
    for(const path of bridges.values())line(ctx,path,4.4,'#13283a');
    for(const path of bridges.values())line(ctx,path,3,'#f6ecd0');
    for(const [g,path] of bridges)line(ctx,path,1.5,railInk(g,night));
    ctx.restore();
  }
  railways(ctx,c,v,net,style,night,quick){
    if(!net||style.track===false)return;
    const technical=['gauge','power','vmax'].includes(style.layer);
    this.detailed(ctx,c,v,style,night,quick);
    const groups=new Map();
    const entire=new Path2D();
    for(const edge of net.edges){
      if(edge.cargoOnly)continue;
      if(edge.gtfs&&edge.k!==1&&!technical)continue;
      if(edge.gtfs&&c.scale<.92&&edge.g!=='met')continue;
      if(edge.gtfs&&c.scale>12&&this.rails&&!technical)continue;
      if(edge.gtfs&&c.scale<1.6&&quick)continue;
      if(edge.gtfs&&edge.gap>1.3)continue;
      const pts=getGeometry(edge);
      if(!visible(projected(pts).b,v))continue;
      const type=(edge.custom?'custom':technical?lineColor(style.layer,edge,night):edge.gtfs?'feeder':edge.v>=200?'trunk':'branch')+(technical&&!edge.custom?'':'|'+(edge.g||''));
      if(!groups.has(type))groups.set(type,new Path2D());
      addPath(groups.get(type),c,pts,v,quick?4:1.15);
    }
    for(const [k,path] of groups)if(!k.startsWith('feeder'))entire.addPath(path);
    const each=(kind,fn)=>{for(const [k,path] of groups){const [type,g]=k.split('|');if(type===kind)fn(path,railInk(g,night))}};
    ctx.save();
    const k=clamp(Math.pow(c.scale/.66,.15),.77,2.1);
    ctx.globalAlpha*=technical?.94:clamp(1.02-c.scale/65,.28,.91);
    if(technical){
      line(ctx,entire,4.55*k,night?'#192635':'#fffce7c9');
      for(const [color,path] of groups)if(!color.startsWith('custom'))line(ctx,path,2.52*k,color);
    }else{
      each('feeder',path=>line(ctx,path,2.1*k,night?'#223c47':'#f6eed393'));
      each('feeder',(path,ink)=>line(ctx,path,1*k,ink+'b4'));
      line(ctx,entire,2.98*k,night?'#1a3244a6':'#fff6dcc9');
      each('branch',(path,ink)=>line(ctx,path,1.2*k,ink+'d9'));
      each('trunk',(path,ink)=>line(ctx,path,1.9*k,ink));
      if(c.scale>=1.55)each('trunk',path=>line(ctx,path,.7*k,night?'#1d3440':'#fff8e3',[2*k,3*k],'butt'));
    }
    ctx.globalAlpha=1;
    // Tus líneas se distinguen por el cerco dorado. El color del centro es el ancho.
    each('custom',path=>line(ctx,path,5*k,night?'#f7d08b':'#e2a52c'));
    each('custom',(path,ink)=>line(ctx,path,2.5*k,ink));
    ctx.restore();
  }
}
