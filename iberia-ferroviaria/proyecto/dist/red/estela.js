// Estela de los trenes cuando el tiempo corre: cada tren deja el camino que ha
// recorrido mientras el obturador estaba abierto, como en una foto de larga exposición.
import {toX,toY,clamp} from './geo.js';
const shutter=n=>n<12?0:clamp(64+n*.3,70,136);       // milisegundos de exposición
const PASSES=[[0,.62],[.3,.82],[.62,1]];      // desde dónde y con qué grosor
export class Trails{
  constructor(){this.map=new Map();this.window=0}
  push(units,rate,now){
    this.window=shutter(rate);
    if(!this.window){this.map.clear();return}
    for(const u of units){
      const p=u.position?.point||u.point;if(!p)continue;
      let q=this.map.get(u.id);
      if(!q)this.map.set(u.id,q={points:[]});
      q.color=u.color||'#296896';q.own=!u.ref;
      const x=toX(p[0]),y=toY(p[1]),l=q.points.at(-1);
      // Un salto mayor que lo que puede recorrer un tren es otra expedición.
      if(l&&Math.hypot(x-l[0],y-l[1])>Math.max(30,rate*(now-l[2])*.0125))q.points.length=0;
      if(!l||now>l[2])q.points.push([x,y,now]);
    }
  }
  draw(ctx,c,now,night){
    if(!this.window)return;
    const groups=new Map(),k=c.scale>13?1.7:c.scale>2?1.25:1;
    for(const [id,q] of this.map){
      const p=q.points;let cut=0;
      while(cut<p.length&&now-p[cut][2]>this.window)cut++;
      if(cut)p.splice(0,cut);
      if(!p.length){this.map.delete(id);continue}
      const key=q.color+(q.own?'*':'');
      let g=groups.get(key);
      if(!g)groups.set(key,g={color:q.color,own:q.own,paths:PASSES.map(()=>new Path2D())});
      const s=p.map(a=>c.xy(a[0],a[1]));
      if(!s.some(a=>c.onMap(a,30)))continue;
      PASSES.forEach(([from],i)=>{
        if(s.length<2){if(i===2){g.paths[i].moveTo(...s[0]);g.paths[i].lineTo(s[0][0]+.01,s[0][1])}return}
        const first=Math.min(s.length-2,Math.floor(from*(s.length-1))),path=g.paths[i];
        path.moveTo(...s[first]);
        for(let j=first+1;j<s.length;j++)path.lineTo(...s[j]);
      });
    }
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    for(const g of groups.values())PASSES.forEach(([,size],i)=>{
      // Los trenes propios llevan caja clara para despegarse de su línea, que es del mismo color.
      const w=(g.own?7.6:4.6)*k*size,a=[.34,.45,1][i];
      if(i===2&&g.own){ctx.globalAlpha=.8;ctx.strokeStyle='#0c2230';ctx.lineWidth=w+2;ctx.stroke(g.paths[i])}
      ctx.globalAlpha=a*(g.own?.95:.7);ctx.strokeStyle=night?'#ffe9b0':'#fffbea';ctx.lineWidth=w;ctx.stroke(g.paths[i]);
      ctx.globalAlpha=a;ctx.strokeStyle=g.color;ctx.lineWidth=w*.52;ctx.stroke(g.paths[i]);
    });
    ctx.restore();
  }
}
