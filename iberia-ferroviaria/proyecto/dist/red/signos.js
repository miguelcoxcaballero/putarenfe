import {clamp,coordinates,toLat,toLon,regionFor} from './geo.js';
import {citiesBeyond,disk,line,addPath,geoPath,Collision,railInk} from './carta.js';
import {getGeometry,townNode,shortName} from './catalogo.js';
import {newBrand} from './material.js';
import {COLORS} from './alineacion.js';
import {lineSlice} from './red.js';
import {levanta} from './obra-relieve.js';

const ivory='#fffbe9',black='#112839',amber='#ffbd48',mint='#65dfd0';
const forest='#21372f',sage='#576259';
function rounded(ctx,x,y,w,h,r,fill,stroke,width=1){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
}
function trainPictogram(ctx,x,y,size,color){
  ctx.save();ctx.translate(x-size*.5,y-size*.5);ctx.scale(size/18,size/18);
  rounded(ctx,2,1,14,13,3,color);ctx.globalCompositeOperation='source-over';
  rounded(ctx,4,3.8,10,5,1.3,black);
  disk(ctx,5.5,11.4,1,black);disk(ctx,12.5,11.4,1,black);
  ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.lineCap='round';ctx.beginPath();
  ctx.moveTo(6,14);ctx.lineTo(3,17);ctx.moveTo(12,14);ctx.lineTo(15,17);ctx.stroke();ctx.restore();
}
export function flagLabel(ctx,x,y,text,fg=ivory,bg=black,size=11,side='center'){
  ctx.save();ctx.font='690 '+size+'px Inter, sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
  const w=Math.ceil(ctx.measureText(text).width)+14;
  const cx=side==='end'?x-w/2:side==='start'?x+w/2:x;
  rounded(ctx,cx-w/2,y-size*.86,w,size*1.72,5,bg,'#fde9c655');
  ctx.fillStyle=fg;ctx.fillText(text,cx,y+.4);ctx.restore();
}
function halo(ctx,x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'#ffb94200');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function townLights(ctx,cam,rows,intensity){
  if(!intensity)return;
  ctx.save();ctx.globalAlpha=intensity*.82;ctx.globalCompositeOperation='screen';
  for(const n of rows.slice(0,230)){
    const [x,y]=cam.screen(coordinates(n));
    if(!cam.onMap([x,y],40))continue;
    const r=clamp(Math.pow(n.population/75000,.35)*6*Math.pow(cam.scale,.48),1.1,120);
    halo(ctx,x,y,r*1.54,'#ffb54d93');
    if(r>2){
      let seed=2173721*(n.population||1)|0;
      const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296};
      for(let j=0;j<Math.min(290,r*4.5);j++){
        const a=rand()*6.283,b=r*rand()**1.7;
        ctx.fillStyle=j%3?'#ffc971a9':'#ffebc1c4';
        ctx.fillRect(x+Math.cos(a)*b,y+Math.sin(a)*b*cam.ct,.7+rand(),.61+rand());
      }
    }
  }
  ctx.restore();
}
const noAccent=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const occupied=(boxes,x,y,w,h)=>boxes.items.some(r=>r[0]<x+w&&r[1]<y+h&&x<r[2]&&y<r[3]);
function labelPosition(boxes,c,x,y,w,h,r,prefer='',prominent=false){
  const east=[x+r,y-h/2],west=[x-w-r,y-h/2],north=[x-w*.5,y-h-r],south=[x-w*.5,y+r];
  const directions=prefer==='left'?[west,east,north,south]:prefer==='top'?[north,east,west,south]:
    prefer==='bottom'?[south,east,west,north]:[east,west,north,south];
  directions.push([x+r,y-h-r*.6],[x-w-r,y-h-r*.6],[x+r,y+r*.6],[x-w-r,y+r*.6]);
  if(prominent){
    for(const dy of [-1,1,-1.7,1.7]){
      for(const dx of [-.6,-.25,-.9])directions.push([x+w*dx,y+(r+4)*dy+(dy<0?-h:0)]);
    }
  }
  for(const [a,b] of directions){
    const bleed=x<0||y<0||x>=c.w||y>=c.h?c.bleed||0:0;
    if(a<4-bleed||b<8-bleed||a+w>c.w-4+bleed||b+h>c.h-8+bleed)continue;
    if(boxes.register(a-2.2,b-1.6,w+4.4,h+3.2))return [a,b];
  }
  return null;
}
const eastCoast=new Set(['bcn','don','ali','vlc','gij','cad','alg','mal','san','gij','mur','hue']);
const westCoast=new Set(['vig','aco','fer','pon','scq','bad']);
function cityMarker(ctx,item,night,near){
  const {x,y,n,rank,active,station,actual,highlight,paint}=item;
  const pic=n.plan&&near;
  const r=item.radius;
  if(n.cargo){
    const tone=paint||(n.linked?'#834622':'#726768');
    rounded(ctx,x-r,y-r*.79,r*2,r*1.58,2,tone,ivory,1.35);
    ctx.strokeStyle=ivory;ctx.lineWidth=1.1;
    ctx.beginPath();
    for(let i=-1;i<=1;i++){ctx.moveTo(x+i*r*.43,y-r*.46);ctx.lineTo(x+i*r*.43,y+r*.46)}
    ctx.stroke();return;
  }
  if(pic){
    if(highlight||active)disk(ctx,x,y,r+3,'#ecb138',ivory,1.2);
    rounded(ctx,x-r,y-r,r*2,r*2,5.2,paint||black,ivory,1.75);
    trainPictogram(ctx,x,y+.1,r*1.19,ivory);
  }else if(paint){
    disk(ctx,x,y,r+2.6,'#213340aa');
    disk(ctx,x,y,r+1.6,paint,ivory,1.1);
  }else if(station||actual){
    disk(ctx,x,y,r+1.45,'#0e293252');
    disk(ctx,x,y,r,active?ivory:night?'#bad0c5':ivory,active?'#112935':night?'#0c2840':'#203d44',r>=4?1.9:1);
    if(active&&r>3.9)disk(ctx,x,y,r*.45,active);
  }else if(n.kind==='city'){
    disk(ctx,x,y,r+2,'#0c263657');
    disk(ctx,x,y,r,night?'#c3d6c9':ivory,black,1.6);
    if(rank>=2)disk(ctx,x,y,r*.36,forest);
  }else if(n.kind==='town'){
    disk(ctx,x,y,r,night?'#ffcd72':'#46544f',night?'#b8a481':'#f3edc9',.85);
  }else if(n.kind==='foreign')disk(ctx,x,y,2.4,'#615943a5',ivory,.82);
}
function drawLabel(ctx,item,night,local){
  const {x,y,n,rank,box,active,label,font,pic,highlight,paint}=item;
  if(!box)return;
  const [a,b,w,h]=box;
  ctx.save();ctx.font=font;ctx.textBaseline='middle';ctx.textAlign='left';ctx.lineJoin='round';
  const bigger=highlight||rank===4||pic;
  const bound=pic||highlight||paint&&local;
  if(bound){
    const fg=pic&&active?mint:ivory;
    rounded(ctx,a-1,b-1,w+2,h+2,4.2,night?'#0b2132ed':'#102e38ed','#fff6d583',.85);
    ctx.fillStyle=fg;ctx.fillText(label,a+6,b+h*.5+.35);
    if(pic){
      ctx.font='720 9px Inter';ctx.textAlign='right';ctx.fillStyle='#78efd2';ctx.fillText('3D',a+w-5,b+h*.5+.1);
    }
  }else{
    const muted=n.kind==='foreign'||rank<1;
    const dark=night||local;
    ctx.lineWidth=bigger?3.9:rank>1||local?3.45:2.9;
    ctx.strokeStyle=dark?'rgba(13,36,49,.92)':muted?'#f7f2dbcb':'#fff8dfec';
    ctx.fillStyle=dark?(muted?'#d7e3de':'#fffced'):muted?'#35463e':active?'#142e3c':'#172e31';
    ctx.strokeText(label,a,b+h*.5+.75);
    ctx.fillText(label,a,b+h*.5+.75);
  }
  ctx.restore();
}
export function assignCitySigns(ctx,c,space,cat,data,style,night,quick,hits,view,dark,preview=false){
  const s=data.s||{},focus=data.focus||{},ids=new Set(focus.ids||[]),colors=new Map();
  const pad=preview?0:c.bleed||0;
  for(const service of data.services||[]){
    if(!service.plan?.ok||service.paused)continue;
    for(const stop of service.plan.stops){
      colors.set(stop.id,service.color);
      const n=cat.node(stop.id,s);
      if(n?.city)colors.set(n.city,service.color);
    }
  }
  for(const id of data.extraIds||[])ids.add(id);
  const local=c.scale>6.52&&style.layer!=='schematic';
  const near=c.scale>14.7||style.showStations&&c.scale>5.1;
  const objects=[],extra=Object.values(s.nodes||{});
  const candidates=[];
  const reserved=new Set();
  const west=toLon(view.w),east=toLon(view.e),south=toLat(view.s),north=toLat(view.n);
  const add=n=>{
    if(!n||n.lat<south||n.lat>north||n.lon<west||n.lon>east||reserved.has(n.id))return;
    if(!c.onMap(c.screen(coordinates(n)),pad+24))return;
    if(regionFor(coordinates(n))!==c.region)return;
    const spot=ids.has(n.id),hot=colors.get(n.id);
    const station=n.kind==='station'||n.kind==='new',city=n.kind==='city',town=n.kind==='town';
    const foreign=n.kind==='foreign';
    if(!spot&&!hot&&focus.freight&&!n.cargo&&n.kind!=='new'&&c.scale<3.5)return;
    if(!spot&&!hot){
      if(n.kind==='junction')return;
      if(station&&n.city&&c.scale<2.25&&!style.showStations)return;
      if(station&&!n.city&&c.scale<.86)return;
      if(station&&n.count<42&&c.scale<2.3&&!n.plan)return;
      if(station&&n.count<8&&c.scale<4.2&&!n.plan)return;
      if(city&&near)return;
      if(city&&n.population<130000&&c.scale<.72)return;
      if(city&&n.population<65000&&c.scale<1)return;
    }
    if(!spot&&near&&city)return;
    if(!spot&&station&&n.city&&c.scale<2.15&&!style.showStations)return;
    if(!spot&&town&&c.scale<.92&&n.population<270000)return;
    reserved.add(n.id);
    const rank=station?(near&&n.plan?3:hot?2:1):city?n.population>=4500000?4:n.population>=800000?3:n.population>=350000?2:1:town&&n.population>160000?1:0;
    const priority=(n.cargo?155+n.weight*2:0)+(spot?600:0)+(hot?100:0)+(city?90:station&&near&&n.plan?140:station?27:foreign?14:7)+rank*8+(n.count||0)**.22+Math.log10(1+n.population||1)*1.6;
    candidates.push({n,rank,priority,highlight:spot,active:hot,station,city,town,foreign});
  };
  for(const id of ids)add(cat.node(id,s));
  for(const n of extra)add(n);
  for(const n of cat.terminals)if(focus.freight||colors.has(n.id)||style.cargo)add(n);
  for(const n of cat.sortedCities)add(n);
  if(!preview)for(const n of cat.sortedStations)add(n);
  else if(c.scale>2.25)for(const n of cat.sortedStations)if(n.plan||n.count>190||n.kind==='new')add(n);
  if(!preview&&(style.towns!==false||focus.planning)&&!focus.freight){
    const min=(focus.planning?1:1.55)*(c.scale<1.6?Math.max(23000,Math.round(118000/c.scale**2)):c.scale<14?Math.max(800,Math.round(98000/c.scale**2)):Math.max(0,Math.round(210000/c.scale**2)));
    
    const rows=c.scale<2.9?cat.towns.rows.slice(0,420):cat.towns.area(west,south,east,north,min);
    const primary=new Set(cat.cities.map(q=>q.town));
    for(const row of rows)if(row[3]>=min&&!primary.has(row[5]))add(townNode(row));
  }
  candidates.sort((a,b)=>b.priority-a.priority);
  // Reserve indicator space before laying type so a station is not mistaken
  // for a neighbouring place. Avoid duplicates in crowded interchanges.
  const positions=[],names=new Set();
  const free=new Collision();
  const mobile=c.w<720;
  if(!quick&&night)townLights(ctx,c,candidates.map(t=>t.n),dark);
  if(style.names!==false||focus.planning){
    for(const item of candidates){
      const {n,rank,priority,highlight,active,station,town,city}=item;
      let [x,y]=c.screen(coordinates(n));
      if(city&&c.scale<2.1&&n.primary){
        const center=n.stations.find(a=>colors.has(a.id))||n.stations[0];
        if(center)[x,y]=c.screen(coordinates(center));
      }
      if(!c.onMap([x,y],pad-1))continue;
      const type=n.kind;
      const pic=!!(n.plan&&near);
      const radius=n.cargo?(c.scale>4?8.6:6.4):pic?11.2:station?(active?4.6:n.plan?3.8:3.1):city?(rank>=3?5.3:active?4.6:3.7):town?(n.population>90000?2.9:2.2):2.6;
      const r=radius+(town&&!highlight?(focus.planning?6:11):(c.scale<1.3&&!highlight)?(mobile?3.6:4):1.55);
      if(!free.register(x-r,y-r,r*2,r*2,highlight)){
        if(!pic)continue;
        // A leader separates adjacent entrances without moving the tracks.
        const offsets=[[0,31],[0,-31],[32,0],[-32,0],[24,27],[-24,27],[0,62],[0,-62]];
        const place=offsets.find(([dx,dy])=>free.register(x+dx-r,y+dy-r,r*2,r*2));
        if(!place)continue;
        const tie=new Path2D();tie.moveTo(x,y);tie.lineTo(x+place[0],y+place[1]);
        line(ctx,tie,3,'#fffbe6bd');line(ctx,tie,1.35,black);
        disk(ctx,x,y,2,black,ivory);
        x+=place[0];y+=place[1];
      }
      const duplicate=noAccent(n.name||'');
      if(!highlight&&names.has(duplicate)&&type==='town')continue;
      names.add(duplicate);
      const paint=data.activity?.get?.(n.town)||data.activity?.get?.(n.id);
      Object.assign(item,{x,y,radius,pic,paint});
      objects.push(item);
      space.register(x-radius-1.5,y-radius-1.5,radius*2+3,radius*2+3,true);
      if(objects.length>(preview?24:285))break;
    }
    for(const item of objects){
      const {x,y,n,rank,radius,active,station,city,town,pic,highlight,paint}=item;
      let label=n.cargo&&c.scale<1.6&&!highlight?n.name.split(' · ')[0]:shortName(n.name);
      if(c.scale<2.35&&station&&n.city&&!highlight&&!near)label=cat.name(n.city);
      if(c.scale>9&&n.city&&label.startsWith(cat.name(n.city)+'-'))label=label.slice(cat.name(n.city).length+1);
      if(c.scale>12&&town&&label.length>28&&!highlight)continue;
      if(label.length>34)label=label.slice(0,32).trim()+'…';
      const size=pic?12.4:rank>=4?16.8:rank>=3?14.1:rank>=2?12.8:city?11.9:station?11.4:10.8;
      const k=clamp(c.scale*.12+.98,.91,1.14)*(mobile?.91:1);
      const sz=Math.max(mobile?10:10.7,size*k);
      const font=(rank>=3||pic?730:city||active?670:590)+' '+sz+'px Inter, sans-serif';
      ctx.font=font;
      const bound=pic||highlight||paint&&local;
      const w=Math.ceil(ctx.measureText(label).width)+(bound?(pic?33:12):0),h=sz+(bound?9:2);
      const show=n.cargo||highlight||pic||active||city||station&&c.scale>=3.3||town&&c.scale>1.3||n.population>130000;
      let box=null;
      if(show){
        const trend=westCoast.has(n.id)?'left':eastCoast.has(n.id)?'':rank>=3?'top':'';
        const rect=labelPosition(space,c,x,y,w,h,radius+4,trend,city&&rank>=3);
        if(rect)box=[...rect,w,h];
      }
      Object.assign(item,{label,font,box});
    }
    for(let i=objects.length-1;i>=0;i--){
      const item=objects[i];
      if(!item.box&&!item.highlight&&!item.active&&item.town)continue;
      if(!item.box&&item.active&&item.station&&c.scale<1&&!item.highlight)continue;
      cityMarker(ctx,item,night,near);
      drawLabel(ctx,item,night,local);
      hits.push({type:'place',node:item.n,x:item.x,y:item.y,r:item.radius+6,box:item.box});
    }
    if(c.region==='peninsula'&&c.scale<5&&!quick){
      for(const n of citiesBeyond){
        const [x,y]=c.screen(coordinates(n));
        if(!c.onMap([x,y])||n.population<400000&&c.scale<1.3)continue;
        const font='italic 500 13px Literaria, serif';
        ctx.font=font;const w=Math.ceil(ctx.measureText(n.name).width);
        const box=labelPosition(space,c,x,y,w,14,5);
        if(!box)continue;
        cityMarker(ctx,{x,y,n,radius:2.3},night,false);
        drawLabel(ctx,{x,y,n,label:n.name,font,box:[...box,w,14],rank:0},night,false);
      }
    }
  }
  return objects;
}
export function networkLines(ctx,c,v,data,style,night,quick,hits){
  const focus=data.focus||{},services=data.services||[];
  const civil=new Map();
  const byTone=new Map(),byGauge=new Map(),scale=clamp(Math.pow(c.scale/.68,.21),.8,2.32);
  const emphasis=focus.id||focus.paths?.length||focus.planning;
  if(style.lines!==false){
    for(const service of services){
      if(service.paused||!service.plan?.ok||service.id===focus.id)continue;
      const color=service.color||'#c34333';
      if(!byTone.has(color))byTone.set(color,new Path2D());
      const group=byTone.get(color);
      const track=new Path2D();let show=false;
      for(const seg of service.plan.segments){
        const p=getGeometry(seg.edge);
        if(addPath(track,c,p,v,quick?3.3:1.04)){
          show=true;
          const g=seg.edge.g||'';
          if(!byGauge.has(g))byGauge.set(g,new Path2D());
          addPath(byGauge.get(g),c,p,v,quick?3.3:1.04);
          if(!quick&&c.scale>3.1&&!emphasis){
            const r=data.net?.cat?.proposals?.[seg.edge.id]||
              (seg.edge.custom&&data.s.jobs?.find(j=>j.id===seg.edge.custom)?.route);
            if(r?.structures)civil.set(r,color);
          }
        }
      }
      if(show){
        group.addPath(track);
        hits.push({type:'service',id:service.id,path:track,service});
      }
    }
    const all=new Path2D();
    for(const p of byTone.values())all.addPath(p);
    ctx.save();ctx.globalAlpha=emphasis?.37:.97;
    if(!quick){
      ctx.save();ctx.translate(0,1.25);
      line(ctx,all,6.1*scale,'#0a1e2d38');ctx.restore();
    }
    line(ctx,all,5.39*scale,night?'#1a2e3f':'#fffae5');
    for(const [color,path] of byTone){
      line(ctx,path,3.5*scale,color);
    }
    // El color de la línea va por fuera. El hilo central dice el ancho de la vía que pisa.
    for(const path of byGauge.values())line(ctx,path,2*scale,night?'#0d2230':'#fffaf0');
    for(const [g,path] of byGauge)line(ctx,path,1.15*scale,railInk(g,night));
    for(const [route,color] of civil)if(c.scale<9||!levanta(ctx,c,v,route,{color,size:scale*.8,night}))structures(ctx,c,v,route,scale,false,null,true);
    ctx.restore();
  }
  if(style.jobs!==false){
    for(const job of data.works||[]){
      if(job.done||!job.paths?.length||job.id===focus.id)continue;
      const track=geoPath(c,job.paths,v,quick?3.25:1);
      const size=clamp(scale,.9,1.48);
      ctx.save();ctx.globalAlpha=emphasis?.6:1;
      line(ctx,track,5.9*size,'#f8f2d9');
      line(ctx,track,4*size,'#5b4327');
      line(ctx,track,3*size,'#ffbd50',[6,5],'butt');ctx.restore();
      hits.push({type:'job',id:job.id,path:track,job});
    }
  }
}
function entrance(path,p,q,tunnel,size){
  const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy);
  if(l<.05)return;
  const u=dx/l*size,v=dy/l*size;
  const x=p[0],y=p[1],s=tunnel?1.13:.83,w=tunnel?.64:.42;
  path.moveTo(x-v*s-u*w,y+u*s-v*w);
  path.lineTo(x-v*.68,y+u*.68);
  path.lineTo(x+v*.68,y-u*.68);
  path.lineTo(x+v*s-u*w,y-u*s-v*w);
}
function structures(ctx,c,v,route,scale,quick,hits=null,background=false,soloToque=false){
  const groups=[new Path2D(),new Path2D(),new Path2D()];
  const portals=new Path2D();
  if(!route.cachedStrokes){
    const strokes=route.structures.map((s,i)=>({path:lineSlice(route,s.from,s.to),type:s.type,km:s.length,i}));
    Object.defineProperty(route,'cachedStrokes',{value:strokes,enumerable:false});
  }
  for(const s of route.cachedStrokes){
    const length=s.km*c.scale/c.latitudeScale;
    if(length<(background?5:.38))continue;
    if(!quick&&length>9){
      const shape=new Path2D(),xy=[];
      if(!addPath(shape,c,s.path,v,.8,false,xy))continue;
      groups[s.type].addPath(shape);
      if(hits)hits.push({type:'civil',path:shape,group:true,part:route.structures[s.i],points:s.path});
      if(length>36&&c.scale>2&&xy.length>1){
        const size=background?3.15*scale:4*scale;
        entrance(portals,xy[0],xy[1],s.type===1,size);
        entrance(portals,xy.at(-1),xy.at(-2),s.type===1,size);
      }
    }else addPath(groups[s.type],c,s.path,v,quick?2.4:1.0);
  }
  if(soloToque)return;
  if(background){
    line(ctx,groups[1],3.7*scale,'#0e1b31a6');
    line(ctx,groups[1],1.22*scale,'#e1d1fdde',[3*scale,2.1*scale],'butt');
    line(ctx,groups[2],.93*scale,'#f8f5d3');
  }else for(const i of [1,2]){
    line(ctx,groups[i],5.24*scale,black);
    line(ctx,groups[i],3.7*scale,COLORS[i]);
    if(i===1)line(ctx,groups[i],1.3*scale,'#4c3578',[2.7*scale,3.1*scale]);
  }
  if(!quick){
    line(ctx,portals,3.6,'#fff6de');
    line(ctx,portals,1.9,black);
  }
}
export function focusRoutes(ctx,c,v,data,night,quick,hits){
  const f=data.focus;
  if(!f)return;
  const k=clamp(Math.pow(c.scale,.16),.99,1.56);
  for(const group of [...(f.paths||[])].sort((a,b)=>Number(!!a.main)-Number(!!b.main))){
    const path=geoPath(c,group.paths||[],v,quick?2.6:.8);
    const color=group.color||amber;
    if(group.action)hits.push({type:group.action,id:group.id,path,group});
    if(group.main&&group.civil&&!group.dash&&levanta(ctx,c,v,group.civil,{color,size:k,night,quick})){
      if(hits)structures(ctx,c,v,group.civil,k,quick,hits,false,true);
      continue;
    }
    if(group.main){
      line(ctx,path,8.4*k,'#fcf5dcd9');
      line(ctx,path,6.15*k,black);
      line(ctx,path,4*k,color,group.dash);
      if(group.civil)structures(ctx,c,v,group.civil,k,quick,hits);
    }else if(group.reference){
      // El borde continuo se lee también sobre nieve o relieve en sombra.
      // Al compartir vía prevalece el trazado elegido, dibujado encima.
      const dash=group.dash||[10*k,4*k];
      line(ctx,path,7.2*k,'#fcf5dcd9');
      line(ctx,path,5.6*k,black);
      line(ctx,path,3.8*k,color,dash,'butt');
    }else{
      line(ctx,path,4.6*k,'#112434cf');
      line(ctx,path,2.6*k,color,group.dash||[7*k,3*k]);
    }
  }
}
export function surveyPins(ctx,c,data,hits,space){
  const pins=data.focus?.pins||[],dots=[];
  for(let i=0;i<pins.length;i++){
    const pin=pins[i],p=pin.point||coordinates(pin.node||pin);
    const [x,y]=c.screen(p);
    if(!c.onMap([x,y],22))continue;
    if(data.focus?.compactPins){
      if(dots.some(([a,b])=>(x-a)**2+(y-b)**2<32**2))continue;
      dots.push([x,y]);
    }
    const color=pin.color||amber;
    const label=pin.label??String(i+1);
    if(pin.soft){
      disk(ctx,x,y,6,ivory,black,1.8);
      disk(ctx,x,y,3,color);
    }else{
      ctx.save();ctx.shadowColor='#081c2e69';ctx.shadowBlur=6;ctx.shadowOffsetY=2;
      ctx.beginPath();ctx.moveTo(x,y+1);ctx.lineTo(x-9,y-12);ctx.lineTo(x+9,y-12);ctx.closePath();
      ctx.fillStyle=black;ctx.fill();disk(ctx,x,y-17,12.4,black,ivory,1.6);
      ctx.shadowColor='transparent';disk(ctx,x,y-17,9.3,color);
      ctx.font='760 11px Inter';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=pin.fg||black;ctx.fillText(label,x,y-16.55);ctx.restore();
    }
    const y0=y-(pin.soft?0:14);
    if(pin.name){
      ctx.save();ctx.font='690 11px Inter, sans-serif';
      const w=Math.ceil(ctx.measureText(pin.name).width)+14;
      const r=labelPosition(space,c,x,y0,w,20,pin.soft?11:16,'top');
      if(r)flagLabel(ctx,r[0]+w*.5,r[1]+10,pin.name);
      ctx.restore();
    }
    space?.register(x-14,y0-16,28,34,true);
    if(pin.action)hits.push({type:pin.action,id:pin.id,node:pin.node,x,y:y0,r:16});
  }
}
function trainShape(ctx,p,angle,unit,light,full,night){
  const color=unit.color||'#8a255b',newer=newBrand(unit.date);
  const focus=!!unit.selected;
  const long=unit.cars||3;
  const w=full?clamp(unit.width||9,8,15):focus?11:7;
  const l=full?clamp(unit.length||40,28,170):focus?27:15.5;
  ctx.save();ctx.translate(...p);
  if(focus){
    disk(ctx,0,0,Math.max(19,w*1.65),'#fff8e753',ivory,1.25);
  }
  ctx.rotate(angle);
  if(night&&full||focus){
    const beam=ctx.createLinearGradient(l/2,0,l/2+22,0);
    beam.addColorStop(0,'#ffefadde');beam.addColorStop(1,'#ffed9300');
    ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(l/2-2,0);ctx.lineTo(l/2+25,-10);ctx.lineTo(l/2+25,10);ctx.fill();
  }
  ctx.save();ctx.translate(Math.sin(angle)*2,Math.cos(angle)*2);
  rounded(ctx,-l/2-1,-w/2-.5,l+2,w+1,w/2,'#0e1e2f5c');ctx.restore();
  const main=full&&newer&&!unit.local?(unit.intercity?'#640d4c':'#06294a'):ivory;
  rounded(ctx,-l/2,-w/2,l,w,w*.46,main,black,full?1.5:1.05);
  const inside=h=>ctx.fillRect(-l/2+2,h,l-4,1.15);
  ctx.fillStyle=full&&newer?(unit.intercity?'#fa7640':'#25cfc1'):color;
  if(full){
    inside(-w/2+1);inside(w/2-2);
    const bodies=clamp(Math.floor(l/(w*1.4)),2,long);
    ctx.fillStyle=main===ivory?'#b9bec2':'#48637b';
    for(let i=0;i<bodies;i++){
      const x=-l/2+(i+.5)*l/bodies;
      rounded(ctx,x-l/bodies*.24,-w*.16,l/bodies*.48,w*.32,1,main===ivory?'#aab4b8':'#627585');
      if(i){
        ctx.fillStyle=black;
        ctx.fillRect(-l/2+i*l/bodies-.68,-w/2,1.3,w);
      }
    }
  }else rounded(ctx,-l/2+1.45,-w/2+1.25,l-5,w-2.5,w*.33,color);
  rounded(ctx,l/2-4,-w*.28,2.1,w*.56,.95,main===ivory?black:'#a3f2f5');
  ctx.restore();
  return {x:p[0],y:p[1],r:full?12:9};
}
export function rolling(ctx,c,units,night,quick,places=[],trails=false,fast=false){
  const hits=[];
  if(!units)return hits;
  const ordered=units.slice().sort((a,b)=>Number(!!a.selected)-Number(!!b.selected));
  const grid=new Set();
  const far=c.scale<2;
  for(const unit of ordered){
    const point=unit.position?.point||unit.point;
    if(!point)continue;
    const p=c.screen(point),[x,y]=p;
    if(!c.onMap(p,20))continue;
    const key=Math.floor(x/14)+'_'+Math.floor(y/14);
    if(grid.has(key)&&!unit.selected&&!(trails&&!unit.ref))continue;
    grid.add(key);
    // Con estela, la cabeza la dibuja el propio trazo y no parpadea al cruzarse con otro.
    if(trails&&(unit.ref||fast)&&!unit.selected){hits.push({type:'train',unit,x,y,r:7});continue}
    const next=unit.position?.next||unit.next;
    const q=next&&c.screen(next);
    const angle=q?Math.atan2(q[1]-p[1],q[0]-p[0]):0;
    const full=c.scale>13;
    if(full&&unit.meters)unit.length=clamp(unit.meters*.001/c.kmPerPixel,26,150);
    let dot;
    const mask=far&&!unit.selected&&places.some(r=>{
      if(!r.box||r.rank<2)return false;
      const [a,b,w,h]=r.box;
      return x>a-3&&x<a+w+3&&y>b-3&&y<b+h+3;
    });
    if(mask){ctx.save();ctx.globalAlpha=.32}
    if(far&&unit.ref&&!unit.selected){
      disk(ctx,x,y,2.85,unit.color||'#296896',ivory,1.1);dot={x,y,r:5};
    }else dot=trainShape(ctx,p,angle,unit,false,full,night);
    if(mask)ctx.restore();
    hits.push({type:'train',unit,...dot});
    if(unit.selected||full&&c.scale>32&&!unit.ref&&!quick&&ordered.length<35){
      flagLabel(ctx,x,y-22,unit.label||unit.number);
    }
  }
  return hits;
}
