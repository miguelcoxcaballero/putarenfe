import {file,RAD,distance,clamp,sampleEvery} from './geo.js';
export const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const cellKey=(a,b)=>a*10000+b;
export class Towns {
  constructor(rows){
    this.rows=rows;
    this.cells=new Map();this.lookup=new Map();
    for(let i=0;i<rows.length;i++){
      const row=rows[i],k=cellKey(Math.floor(row[1]*10),Math.floor(row[2]*10));
      if(!this.cells.has(k))this.cells.set(k,[]);
      this.cells.get(k).push(i);
      if(!this.lookup.has(row[5]))this.lookup.set(row[5],i);
    }
  }
  static async get(){
    const r=await fetch(file('red/atlas/nucleos.bin'));
    if(!r.ok)throw Error('No se pudo leer el nomenclátor del IGN.');
    const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    return new Towns(data);
  }
  byCode(id){return this.rows[this.lookup.get(id)]}
  find(needle,limit=15){
    const words=fold(needle).split(' ');
    this.names??=this.rows.map(r=>fold(r[0]));
    const hits=[];
    for(let i=0;i<this.rows.length;i++){
      const a=this.names[i];
      if(!words.every(w=>a.includes(w)))continue;
      hits.push({i,t:a===words.join(' ')?0:a.startsWith(words[0])?1:2});
    }
    return hits.sort((a,b)=>a.t-b.t||a.i-b.i).slice(0,limit).map(x=>this.rows[x.i]);
  }
  area(w,s,e,n,min=0){
    const list=[];
    for(let x=Math.floor(w*10);x<=Math.floor(e*10);x++)
      for(let y=Math.floor(s*10);y<=Math.floor(n*10);y++){
        const ids=this.cells.get(cellKey(x,y));
        if(!ids)continue;
        for(const i of ids){
          const [,a,b,pop]=this.rows[i];
          if(pop<min)break;
          if(a>=w&&a<=e&&b>=s&&b<=n)list.push(this.rows[i]);
        }
      }
    return list;
  }
  near(p,r=8,min=0){
    const [lon,lat]=p,a=r/(111.2*Math.cos(lat*RAD)),b=r/111.2;
    return this.area(lon-a,lat-b,lon+a,lat+b,min).map(row=>({row,d:distance(p,[row[1],row[2]])})).filter(x=>x.d<=r).sort((a,b)=>a.d-b.d);
  }
  // Aggregate surrounding nuclei once at the nearest point of the path.
  // Residents already in the two terminal areas are accounted for separately.
  catchment(pts){
    const path=sampleEvery(pts,1,1,2000),hits=new Map();
    const terminal=Math.min(9,path.km*.145),radius=clamp(path.km*.075,1,5);
    for(let i=1;i<path.pts.length-1;i++){
      const at=i*path.step;
      if(Math.min(at,path.km-at)<terminal)continue;
      for(const {row,d} of this.near(path.pts[i],radius)){
        if(row[3]<=0||d>Math.min(at,path.km-at)*.49)continue;
        if(distance([row[1],row[2]],pts[0])<terminal||distance([row[1],row[2]],pts.at(-1))<terminal)continue;
        if(hits.has(row)&&hits.get(row).distance<=d)continue;
        hits.set(row,{id:row[5],name:row[0],population:row[3],distance:d,km:at});
      }
    }
    const items=[...hits.values()].sort((a,b)=>b.population/(b.distance+1)-a.population/(a.distance+1));
    return {residents:items.reduce((s,t)=>s+t.population,0),places:items.length,radius,
      stops:items.slice(0,18).map(i=>({...i,km:Math.round(i.km*100)/100,distance:Math.round(i.distance*100)/100}))};
  }
  // Highest potential intermediate centres, spread along the proposed corridor.
  // Use up to three soft anchors, not a detour through every town centre.
  anchors(a,b){
    const km=distance(a,b),r=Math.min(38,km*.23),scale=111.195*Math.cos((a[1]+b[1])*.5*RAD);
    if(km<1.6)return [];
    const dx=(b[0]-a[0])*scale,dy=(b[1]-a[1])*111.195,denom=dx*dx+dy*dy;
    const rows=this.area(Math.min(a[0],b[0])-r/scale,Math.min(a[1],b[1])-r/111,Math.max(a[0],b[0])+r/scale,Math.max(a[1],b[1])+r/111,km>140?1500:50);
    const list=[];
    for(const row of rows){
      const x=(row[1]-a[0])*scale,y=(row[2]-a[1])*111.195;
      const t=(dx*x+dy*y)/denom,d=(dx*y-dy*x)/Math.sqrt(denom);
      if(t<.14||t>.86||Math.abs(d)>r||Math.abs(d)>Math.min(t,1-t)*km*.62)continue;
      const score=Math.sqrt(row[3])*Math.pow(Math.sin(Math.PI*t),.6)/(1+1.6*(d/r)**2);
      list.push({t,d:d*1000,pop:row[3],name:row[0],score});
    }
    const chosen=[];
    for(const candidate of list.sort((a,b)=>b.score-a.score)){
      if(chosen.every(a=>Math.abs(a.t-candidate.t)>.25))chosen.push(candidate);
      if(chosen.length>=clamp(Math.round(km/75),1,3))break;
    }
    return chosen;
  }
}
