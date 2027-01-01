// En un vuelo largo los textos de la cámara anterior llegarían a ocupar la
// pantalla entera. Mientras se imprime la carta se dibujan, en su posición
// real y con tamaño de texto constante, las arterias y las estaciones.
import {Collision,line,projected,railInk,lineColor} from './carta.js';
import {getGeometry} from './catalogo.js';
import {assignCitySigns} from './signos.js';
import {clamp} from './geo.js';
const overlap=(b,v)=>b.w<=v.e&&b.e>=v.w&&b.n<=v.s&&b.s>=v.n;
function mainLine(path){
  const vertices=[];
  let old;
  for(let i=0;i<path.length;i++){
    const p=path[i];
    if(old&&i<path.length-1&&(p[0]-old[0])**2+(p[1]-old[1])**2<12)continue;
    vertices.push(p);old=p;
  }
  return vertices;
}
export class Bearings{
  constructor(a){
    this.a=a;this.targets=[];
  }
  update(){
    const edges=this.a.data.net?.edges;
    if(!edges||this.edges===edges)return;
    const routes=[];
    for(const edge of edges){
      if(edge.cargoOnly||edge.gtfs)continue;
      const pts=getGeometry(edge);
      if(pts.length<2)continue;
      const {b,path}=projected(pts);
      routes.push({edge,path,b,simple:mainLine(path)});
    }
    this.routes=routes;this.edges=edges;
  }
  rails(ctx,c,v,style,night){
    const groups=new Map(),technical=['gauge','vmax','power'].includes(style.layer);
    for(const row of this.routes||[]){
      if(!overlap(row.b,v))continue;
      const e=row.edge;
      const color=technical?lineColor(style.layer,e,night):railInk(e.g,night);
      let path=groups.get(color);
      if(!path)groups.set(color,path=new Path2D());
      let first=true,last,inside=false;
      const source=c.scale<3.5?row.simple:row.path;
      const gap=(2.7/c.scale)**2;
      for(let i=0;i<source.length;i++){
        const p=source[i];
        if(last&&i<source.length-1&&(p[0]-last[0])**2+(p[1]-last[1])**2<gap)continue;
        const show=p[0]>=v.w&&p[0]<=v.e&&p[1]>=v.n&&p[1]<=v.s;
        // Un segmento completo puede cruzar la vista sin un vértice dentro.
        if(!inside&&!show&&last&&((last[0]<v.w&&p[0]<v.w)||(last[0]>v.e&&p[0]>v.e)||
          (last[1]<v.n&&p[1]<v.n)||(last[1]>v.s&&p[1]>v.s))){first=true;last=p;continue}
        if(first&&last){path.moveTo(...c.xy(...last));first=false}
        if(first){path.moveTo(...c.xy(...p));first=false}
        else path.lineTo(...c.xy(...p));
        last=p;inside=show;
      }
    }
    const width=clamp(1.42*c.scale**.12,1.1,2.4);
    for(const [color,path] of groups)line(ctx,path,width,color);
  }
  paint(ctx,alpha){
    this.targets.length=0;
    const a=this.a,c=a.cam,night=a.surface.dark>.42;
    if(!alpha||a.top.canvas.style.opacity==='0.000')return;
    const v=c.bounds(16);
    ctx.save();ctx.globalAlpha=alpha;
    a.streets.draw(ctx,c,v,a.style,night,true);
    if(a.style.track!==false){
      a.ink.press.imprint(ctx,c,night,a.wheelMotion);
      this.rails(ctx,c,v,a.style,night);
    }
    a.approach.cut(ctx,c);
    const space=new Collision();
    for(const r of a.events.obstacles?.()||[])space.register(...r,true);
    assignCitySigns(ctx,c,space,a.cat,a.data,a.style,night,true,this.targets,v,a.surface.dark,true);
    ctx.restore();
  }
}
