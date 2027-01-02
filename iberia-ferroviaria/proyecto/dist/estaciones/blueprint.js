// Orthographic fallback and inspection mode. Shares station coordinates,
// simulated platform assignments and date-dependent stock with the 3D view.
import {clamp,rad,deg,seeded,boundingBox,featureLabels,servesPassengers,railOffsets,trackInk,propios} from './layout.js';
import {stageTrains} from './fleet.js';
import {approach} from './replay.js';
import {paint,vehicleFor} from './liveries.js';
import {stockFor,containers} from './train.js';
import {roomAt} from './rooms.js';
import {Eje} from './eje.js';
import {pluma} from './pluma.js';
import {situarEnVia,antes,despues} from './playa.js';
import {puertasDe} from './puertas.js';
import {fachadaPropia} from './fachadas.js';
import {gradasDe} from './gradas.js';

const dark='#173443',navy='#14303c',green='#117969',teal='#66d3bd',stone='#cecabb',
      sand='#f0eee4',yellow='#d6a253';
const fills={check:'#eb896f',gate:'#bf7361',garden:'#94b991',cafe:'#cbb38f',retail:'#ceb998',
 lift:'#497d8a',escalator:'#60859a',stairs:'#839496',ticket:'#a66686',entry:'#198276',info:'#248679',
 metro:'#b24952',taxi:'#967643',wc:'#7e8d9c'};
const priority=['check','gate','entry','info','ticket','metro','lift','garden','escalator','stairs','wc','retail','cafe','taxi'];
const point=e=>({x:e.clientX,y:e.clientY});
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)*.5+5&&Math.abs(a.y-b.y)<(a.h+b.h)*.5+4;
function contains(r,x,z,margin=0){
  const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a);
  const u=c*(x-r.x)-s*(z-r.z),v=s*(x-r.x)+c*(z-r.z);
  return Math.abs(u)<=r.w*.5+margin&&Math.abs(v)<=r.d*.5+margin;
}
function rect(g,x,y,w,h,r,fill,line,width=1) {
  g.beginPath();g.roundRect(x-w*.5,y-h*.5,w,h,Math.max(0,r));
  if(fill){g.fillStyle=fill;g.fill()}
  if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
}
function poly(g,pts,col,w=0){
  if(!pts?.length)return;
  g.beginPath();g.moveTo(...pts[0]);
  for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
  if(w>0){g.strokeStyle=col;g.lineWidth=w;g.stroke()}
  else{g.closePath();g.fillStyle=col;g.fill()}
}
function drawOn(g,r,fn){
  g.save();g.translate(r.x,r.z);g.rotate(-rad(r.angle));fn(r.w,r.d);g.restore();
}
function text(g,x,y,label,size,col,weight=650,max=Infinity){
  g.font=weight+' '+size+'px Manrope, Inter, Arial, sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;
  if(Number.isFinite(max))g.fillText(String(label),x,y,max);
  else g.fillText(String(label),x,y);
}
// La playa real: desvíos, escapes y apartaderos hasta donde se ven, con el color de su ancho.
function playa(g,layout,level,s){
  for(const v of layout.playa?.v||[]){
    if(v.l!==level.id)continue;
    const via={gauges:v.g,gauge:Math.max(...v.g)},n=v.p.length/2,pts=[];
    for(let i=0;i<n;i++)pts.push([v.p[i*2]/10,v.p[i*2+1]/10]);
    poly(g,pts,'#cac5b4',s>1.1?3.2:2.4);
    const cerca=s>2.1;
    for(const o of cerca?railOffsets(via):[0]){
      const q=pts.map(([x,z],i)=>{
        if(!o)return [x,z];
        const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;
        return [x+o*dz/L,z-o*dx/L];
      });
      poly(g,q,trackInk(via),cerca?Math.max(.14,1.5/s):Math.max(.5,1.7/s));
    }
  }
}
function background(g,layout,level,scale,show,p0=g){
  const {roads=[],parks=[],blocks=[],rails=[],water=[]}=layout.urban;
  g.save();g.lineCap='round';g.lineJoin='round';
  g.globalAlpha=show?.8:.32;
  for(const p of parks)poly(g,p.points||p,'#c7d7bb');
  for(const p of water)poly(g,p.points||p,'#bbd4d7');
  for(const o of roads){
    const w=({motorway:12,trunk:10,primary:9,secondary:8,tertiary:6})[o.type]||4.16;
    poly(g,o.points||o,'#faf9f2',w);
  }
  for(const p of blocks)poly(g,p.points||p,'#d7d2c5');
  if(!layout.playa)for(const p of rails)poly(g,p.points||p,'#c3baae',.86);
  g.globalAlpha=1;g=p0;
  for(const l of layout.levels){
    if(l===level)continue;
    g.setLineDash([4/scale,3/scale]);
    for(const r of l.halls)drawOn(g,r,(w,d)=>rect(g,0,0,w,d,.18,null,'#b2b1a6',1/scale));
  }
  g.setLineDash([]);
  for(const r of level.roofs)drawOn(g,r,(w,d)=>rect(g,0,0,w,d,.131,'#e1dece','#a39f93',.8/scale));
  g.restore();
}
function hall(g,r,s){
  drawOn(g,r,(w,d)=>{
    g.shadowColor='#746e5944';g.shadowBlur=6;g.shadowOffsetY=3;
    rect(g,0,0,w,d,.424,'#faf9f3',navy,Math.max(.24,1.51/s));
    g.shadowColor='transparent';
    if(w>8&&d>8){
      rect(g,0,0,w-2.8,d-2.8,.12,null,'#dbd6c9',Math.max(.17,.61/s));
      const grid=Math.max(9,Math.ceil(13.45/s));
      for(let x=-w*.5+4;x<w*.5-2;x+=grid)for(let y=-d*.5+4;y<d*.5-2;y+=grid){
        rect(g,x,y,.515,.515,.071,'#ccc9bb');
      }
    }
  });
}
// Las puertas de un edificio al andén: el muro se interrumpe y se marca el paso.
function puertas(g,layout,l,s){
  l.puertas??=propios.has(String(layout.id))?[]:puertasDe(layout,l,fachadaPropia);
  for(const p of l.puertas){
    g.save();g.translate(p.x,p.z);g.rotate(-p.giro);
    rect(g,0,0,p.w,Math.max(.7,3.4/s),0,'#faf9f3');
    for(const k of [-1,1])rect(g,k*p.w*.5,0,Math.max(.22,1.6/s),Math.max(.9,4.4/s),0,navy);
    g.restore();
  }
}
// La escalinata y la rampa de cada entrada, con las mismas medidas que en el modelo.
function escalinatas(g,layout,l,s){
  l.gradas??=propios.has(String(layout.id))?[]:gradasDe(layout,l);
  const borde='#b1ab9c',fino=Math.max(.08,.7/s);
  for(const e of l.gradas){
    const n=Math.max(1,Math.ceil(e.alto/.168)-1),a=e.avance||0,fin=1.75+n*.34;
    g.save();g.translate(e.x,e.z);g.rotate(-e.giro);
    if(e.rampa){
      const x0=e.rampa*e.w*.5,x1=x0+e.rampa*e.L,z=a+.965;
      rect(g,(x0+x1)*.5,z,e.L,1.45,0,'#ece7d9',borde,fino);
      if(s>3)poly(g,[[x0+e.rampa*.6,z],[x1-e.rampa*.6,z]],borde,fino);
    }
    rect(g,0,(a+fin)*.5,e.w,a+fin,0,'#f2eee2',borde,fino);
    if(s>2)for(let i=0;i<=n;i++)poly(g,[[-e.w*.5,a+1.75+i*.34],[e.w*.5,a+1.75+i*.34]],borde,fino);
    g.restore();
  }
}
function infrastructure(g,l,s){
  for(const t of l.tracks){
    const z=(t.z0+t.z1)*.5,d=t.z1-t.z0;
    rect(g,t.x,z,3.54,d,0,t.projected?'#f0d7b4':'#cac5b4');
    if(t.projected){
      g.save();g.setLineDash([6/s,4/s]);
      for(const x of railOffsets(t))poly(g,[[t.x+x,t.z0],[t.x+x,t.z1]],trackInk(t),Math.max(.16,1.35/s));
      g.restore();
      continue;
    }
    if(s>3){
      const step=Math.max(.68,3.8/s);
      for(let a=t.z0;a<t.z1;a+=step)rect(g,t.x,a,2.52,.221,0,'#a9a290');
    }
    for(const x of railOffsets(t))rect(g,t.x+x,z,Math.max(.14,1.5/s),d,0,trackInk(t));
    if(!t.through&&!t.entrada)rect(g,t.x,t.z0,2.813,.603,.121,'#954936');
  }
  for(const p of l.platforms)drawOn(g,p,(w,d)=>{
    rect(g,0,0,w,d,.213,'#fcfbf6','#8c938b',Math.max(.118,.851/s));
    for(const side of [-1,1])rect(g,side*(w*.5-.426),0,Math.max(.166,.819/s),d-.361,0,yellow);
    if(w>4.5&&s>2){
      for(let z=-d*.5+16;z<d*.5-4;z+=44){
        rect(g,0,z,1.011,3.11,.116,'#aeb9b5');
        rect(g,0,z+2.271,1.011,.441,.16,'#aeb9b5');
      }
    }
  });
}
function publicRooms(g,level,scale,selected){
  for(const r of [...level.rooms].reverse()){
    const corridor=r.kind==='hall'||r.kind==='corridor';
    const ink=fills[r.kind]||'#e4dbbd';
    const tint=selected===r?'#ffc9a9':corridor?'#f7f5eb':ink+'ad';
    poly(g,r.points,tint);
    poly(g,r.points,selected===r?'#e9613d':corridor?'#988f75':'#7a6950',
      Math.max(.064,(selected===r?2.54:.988)/scale));
  }
}
function service(g,f,s) {
  const bg=fills[f.kind]||'#607981';
  drawOn(g,f,(w,d)=>{
    rect(g,0,0,w,d,Math.min(.33,.2*Math.min(w,d)),bg,'#173645',Math.max(.063,.68/s));
    if(f.kind==='garden'){
      const rand=seeded('garden'+f.fid);
      for(let i=0;i<Math.max(3,Math.floor(w*d/33));i++){
        const x=(rand()-.5)*w*.847,y=(rand()-.5)*d*.899;
        const r=.334+rand()*1.614;
        g.fillStyle=rand()>.5?'#62895f':'#69996a';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
      }
      rect(g,0,0,Math.min(3,w*.21),d,0,'#ece8d4');
    }else if(['escalator','stairs'].includes(f.kind)){
      const n=clamp(Math.round(d/.51),4,21);
      for(let i=1;i<n;i++)rect(g,0,d*(i/n-.5),w*.833,.079,0,'#f3f5f1');
      rect(g,0,0,.187,d*.96,0,'#264553');
    }else if(['check','gate'].includes(f.kind)){
      const n=clamp(Math.round(w/(f.kind==='check'?2.74:1.021)),1,22);
      for(let i=0;i<n;i++)rect(g,w*((i+.5)/n-.5),0,w*.38/n,d*.729,.089,'#f9efdf');
    }else if(f.kind==='lift'){
      rect(g,0,0,w*.66,d*.66,.081,null,'#f2eee8',Math.max(.107,.87/s));
    }
  });
}
function vehicle(g,item,s) {
  const {v,count,length}=item.stock,w=v.width;
  let largo=item.z;const sitio={};
  const col=v.modern?v.enamel:v.band;
  for(let i=0;i<count;i++){
    const end=i===0||i===count-1&&!v.single;
    const d=end?v.head:v.car;
    // Cada coche se apoya en su tramo de vía, también por los desvíos.
    situarEnVia(item.track,largo+d*.5,sitio);
    g.save();g.translate(sitio.x+(item.x-item.track.x),sitio.z);g.rotate(-sitio.giro);g.translate(-item.x,-d*.5);const z=0;
    rect(g,item.x,z+d*.5,w,d-.144,end?w*.422:.181,col,'#263843',Math.max(.079,.661/s));
    rect(g,item.x,z+d*.5,w*.552,d*.78,.129,v.modern?'#61707a':'#d0d0c7');
    if(s>2.8){
      for(let j=0;j<2;j++)rect(g,item.x,z+d*(j?.68:.32),w*.474,2.418,.062,'#566069');
      if(end)rect(g,item.x,z+(i?d-1.719:1.719),w*.719,1.128,.261,'#0e2939');
    }
    g.restore();largo+=d+.32;
  }
}
function elevation(g,stock){
  const {v,count,length}=stock;
  const h=v.height;
  g.save();
  rect(g,length*.5,.144,length+60,.13,0,'#697c7c');
  for(let x=-20;x<length+20;x+=.633)rect(g,x,.258,.25,.146,0,'#888473');
  let z=0;
  for(let i=0;i<count;i++){
    const tail=i===count-1&&!v.single,end=i===0||tail,d=end?v.head:v.car;
    const H=!end&&v.power&&!v.double?h-.31:h;
    const cab=end?v.cab:0;
    g.save();g.translate(z,0);
    if(tail){g.translate(d,0);g.scale(-1,1)}
    for(const x of [end?Math.max(2.28,cab*.82):2.32,d-2.32]){
      rect(g,x,-.481,2.827,.417,.093,'#34414a');
      for(const delta of [-.868,.868]){
        g.beginPath();g.arc(x+delta,-.42,.414,0,Math.PI*2);g.fillStyle='#28353e';g.fill();
        g.beginPath();g.arc(x+delta,-.42,.211,0,Math.PI*2);g.fillStyle='#48515a';g.fill();
      }
    }
    if(v.freight&&i){
      rect(g,d*.5,-1.043,d,.332,.021,'#6e3f36');
      let a=(d-18.288)*.5;
      for(const {colour,units} of containers(i)){
        const width=units*6.096;
        rect(g,a+width*.5,-2.51,width-.04,2.59,.052,'#'+colour.toString(16).padStart(6,'0'),'#414545',.037);
        for(let x=a+.29;x<a+width-.1;x+=.31)rect(g,x,-2.51,.068,2.31,.024,'#15222d42');
        a+=width;
      }
      g.restore();z+=d+.32;continue;
    }
    g.save();g.beginPath();g.moveTo(d,-.422);g.lineTo(d,-H);g.lineTo(cab,-H);
    if(end){
      g.bezierCurveTo(cab*.56,-H,cab*.38,-2.36,cab*.15,-1.73);
      g.bezierCurveTo(0,-1.326,0,-1.133,0,-.896);g.lineTo(cab*.07,-.467);
    }else g.lineTo(0,-.437);
    g.closePath();g.clip();g.translate(0,-H);paint(g,v,end,-1,d,H-.417);g.restore();
    if(end){
      g.fillStyle='#173040';g.beginPath();g.moveTo(cab*.337,-2.142);
      g.lineTo(cab*.646,-3.512);g.lineTo(cab*.961,-3.454);
      g.lineTo(cab*.978,-2.265);g.lineTo(cab*.722,-2.193);g.fill();
    }
    if(!v.power||!end){
      const a=cab+2.348,p=d-2.371,n=Math.max(1,Math.round((p-a)/1.919));
      for(let j=0;j<n;j++)rect(g,a+(p-a)*(j+.5)/n,-H*.569,
        (p-a)*.798/n,.791,.089,'#182c39','#0b1c28',.042);
      for(const x of [cab+1.079,d-1.073]){
        rect(g,x,-1.889,1.004,2.252,.059,v.door,'#27353e',.047);
        rect(g,x,-2.287,.688,.744,.142,'#182b39');
      }
    }
    g.restore();z+=d+.32;
  }
  g.restore();
}

export function makeDiagram(canvas,layout,settings,rows,handlers={}) {
  const g=canvas.getContext('2d',{alpha:false});
  const stop=new AbortController(),signal=stop.signal;
  const studio=layout.tier==='studio',eje=!studio&&layout.pliegue?new Eje(layout.pliegue):null,papel=pluma(g,eje),_q={};
  let level=layout.byId.get(layout.main.level)||layout.levels[0],active=false;
  let s=1,cx=0,cz=0,angle=0,width=0,height=0,ratio=1,raf=0,labels=[],fitted=0;
  let stock,staged=[],pointer=null,selected=null,shot=studio?'side':'exterior',framed=null;
  const pointers=new Map();
  const status=()=>({level,mode:'plan',shot,room:studio?'Alzado lateral':selected?.name||level.name,roof:false,walk:false});
  const real=(x,z)=>eje?{x:eje.va(x,z,_q).x,z:_q.z}:{x,z};
  // Caja que ocupa de verdad un trozo del plano.
  function caja(r){
    if(!eje)return r;
    const a=rad(r.angle||0),c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),w=(r.w*c+r.d*s)/2,d=(r.w*s+r.d*c)/2,n=Math.max(1,Math.ceil(d/8));
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
    for(let i=0;i<=n;i++)for(const k of [-1,1]){const p=real(r.x+k*w,r.z-d+2*d*i/n);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)}
    return {...r,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,angle:0};
  }
  function location(x,z){
    if(eje){eje.va(x,z,_q);x=_q.x;z=_q.z}
    const u=(x-cx)*s,v=(z-cz)*s;
    return {x:width*.5+u*Math.cos(angle)-v*Math.sin(angle),y:height*.5+v*Math.cos(angle)+u*Math.sin(angle)};
  }
  function world(x,y){
    x=(x-width*.5)/s;y=(y-height*.5)/s;
    return {x:cx+x*Math.cos(angle)+y*Math.sin(angle),z:cz+y*Math.cos(angle)-x*Math.sin(angle)};
  }
  // Punto del plano recto bajo el ratón: ahí es donde están guardadas las piezas.
  const plano=(x,y)=>{const p=world(x,y);return eje?{x:eje.vuelve(p.x,p.z,_q).x,z:_q.z}:p};
  function invalidate(){if(!raf&&active)raf=requestAnimationFrame(draw)}
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    const density=Math.min(2,window.devicePixelRatio||1);
    if(width===w&&height===h&&ratio===density)return;
    width=w;height=h;ratio=density;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    if(framed)focus(...framed);
    invalidate();
  }
  function label(x,z,body,options={},data){
    const point=location(x,z);
    if(point.x<3||point.y<57||point.x>width-3||point.y>height-66)return false;
    const fs=options.size||11.5;
    g.font='680 '+fs+'px Manrope, Inter, Arial, sans-serif';
    const w=Math.min(options.maxWidth||201,g.measureText(body).width+14);
    const h=fs+10;
    const box={x:point.x,y:point.y,w,h,data};
    if(labels.some(q=>overlap(q,box)))return false;
    if(options.box!==false){
      g.shadowColor='#1c353225';g.shadowBlur=6;
      rect(g,box.x,box.y,w,h,options.round||5.2,options.bg||'#faf9f2',options.edge||'#9ea9a2',.762);
      g.shadowColor='transparent';
    }
    text(g,box.x,box.y+.5,body,fs,options.fg||navy,options.weight||690,w-8);
    labels.push(box);return true;
  }
  function draw(){
    raf=0;if(!active||!width||!height)return;
    g.setTransform(ratio,0,0,ratio,0,0);g.fillStyle=studio?'#e7e7e1':'#eae6d9';
    g.fillRect(0,0,width,height);
    g.save();g.translate(width*.5,height*.5);g.rotate(angle);g.scale(s,s);g.translate(-cx,-cz);
    if(studio){
      elevation(g,stock);
    }else{
      background(g,layout,level,s,s>=1,papel);
      const effective=Math.max(.21,s);
      playa(papel,layout,level,effective);
      for(const a of level.aceras||[])drawOn(papel,a,(w,d)=>rect(papel,0,0,w,d,.2,'#e6e1d3','#b9b3a3',Math.max(.1,.8/effective)));
      escalinatas(papel,layout,level,effective);
      for(const h of level.halls)hall(papel,h,effective);
      puertas(papel,layout,level,effective);
      publicRooms(papel,level,effective,selected);
      infrastructure(papel,level,effective);
      for(const f of level.features)service(papel,f.anchor?{...f,...f.anchor}:f,effective);
      for(const item of staged)if(item.level===level.id&&item.inScene)vehicle(papel,item,effective);
      if(selected?.w&&!selected.points)drawOn(papel,selected,(w,d)=>rect(g,0,0,w+1.71,d+1.71,.51,null,'#ff6947',3/s));
    }
    g.restore();
    labels=[];
    if(!studio){
      if(selected?.points){
        label(selected.anchor.x,selected.anchor.z,selected.name,{bg:'#173443',fg:'#ffffff',size:13},
          {room:selected,kind:'room'});
      }
      const tracks=[...level.tracks].filter(t=>t.projected||servesPassengers(t)).sort((a,b)=>a.x-b.x);
      for(const t of tracks){
        const pad=Math.min(4,(t.z1-t.z0)*.26);
        const centro=eje?eje.vuelve(cx,cz,_q).z:cz,near=clamp(centro*.586+t.z0*.414,centro-116/s,centro+116/s);
        const z=clamp(near,t.z0+pad,t.z1-pad);
        const body=(s>3.6?(t.projected?'Proyecto ':'Vía '):'')+t.n;
        const style={bg:t.projected?'#a56430':dark,fg:'#f7f6ec',edge:null,size:10.4};
        for(const lane of [0,1,-1,2,-2,3,-3]){
          const anchor=z+lane*(s>3.6?55:33)/s;
          if(anchor<t.z0+pad||anchor>t.z1-pad)continue;
          if(label(t.x,anchor,body,style,{track:t,kind:'track'}))break;
        }
      }
      const fs=[...level.features].sort((a,b)=>priority.indexOf(a.kind)-priority.indexOf(b.kind));
      const written=new Set();
      for(const f of fs){
        if(s<1.53&&f!==selected&&['wc','retail','lift','stairs','escalator','gate','taxi'].includes(f.kind))continue;
        const title=s>3.1||selected===f?f.name:featureLabels[f.kind]||f.name;
        if(s<4.2&&f!==selected&&written.has(title))continue;
        if(label(f.anchor?.x??f.x,f.anchor?.z??f.z,title,{fg:f.kind==='check'?'#9b321f':green,size:f===selected?13:11.2},
           {feature:f,kind:'feature'}))written.add(title);
      }
      for(const r of level.rooms){
        if(r===selected||r.area*s*s<820||r.w*s<31)continue;
        label(r.anchor.x,r.anchor.z,r.name,{bg:'#fffdf8',edge:'#8b968b',fg:dark,size:11.2},
          {room:r,kind:'room'});
      }
      for(const r of level.halls){
        if(s<.963&&r.w*r.d<1700)continue;
        label(r.x,r.z,r.name,{bg:'#fffdf8',edge:'#83958a',fg:dark,size:12.4,weight:730},{room:r,kind:'hall'});
      }
    }
    const maxLength=Math.min(122,width*.22),max=maxLength/s,base=Math.pow(10,Math.floor(Math.log10(max)));
    const n=[5,2,1].find(k=>base*k<=max)*base;
    if(n>0&&height>371&&width>610){
      const x=layout.levels.length>1?72:26,y=height-118,px=n*s; // A la derecha del selector de planta.
      rect(g,x+px*.5,y,px,2,.48,navy);
      for(const j of [0,.5,1])rect(g,x+px*j,y-2,1.44,6,.45,navy);
      text(g,x+px*.5,y-14,String(+n.toPrecision(3)).replace('.',',')+' m',11.4,navy,690);
    }
    handlers.frame?.({pose:{x:cx,z:cz,range:height/s},heading:-deg(angle),status:status(),
      project:(x,y,z)=>{const p=location(x,z);return {x:p.x/width,y:p.y/height,distance:0}}});
  }
  function fit(r){
    const rect=caja(r);
    const landscape=width>height*.99;
    const sideways=landscape&&rect.d>rect.w*1.287;
    angle=sideways?-Math.PI*.5:0;
    const w=sideways?rect.d:rect.w,d=sideways?rect.w:rect.d;
    s=clamp(Math.min((width-90)/Math.max(w,16),(height-174)/Math.max(d,14))*.94,.107,28);
    fitted=s;cx=rect.x;cz=rect.z;
  }
  function focus(name,detail={}){
    if(!active)return;
    selected=null;framed=[name,detail];
    shot=layout.byId.has(name)||name==='home'?(studio?'side':'exterior'):name;
    if(studio){
      const len=stock.length,v=stock.v;
      angle=0;
      const whole=/whole|exterior|overview/.test(name);
      const extent=whole?len*1.09:v.head*1.337;
      cx=whole?len*.5:name==='rear'?len-v.head*.544:v.head*.539;
      cz=-v.height*.484;s=clamp(Math.min(width/extent,(height-170)/(v.height*1.76)),.223,188);
    }else if(layout.byId.has(name)){
      level=layout.byId.get(name);fit(level.bounds);
    }else{
      let rect=detail.feature||detail.room;
      if(name==='security')rect=layout.checkpoint;
      if(name==='hall')rect=layout.hall;
      if(name==='track'&&detail.track){
        const t=detail.track;
        rect={x:t.x,z:(t.z0+t.z1)*.5,w:3.64,d:t.z1-t.z0,level:t.level,name:'Vía '+t.n};
        selected=rect;level=layout.byId.get(t.level)||level;
        fit({...rect,w:35,d:rect.d*1.17});handlers.change?.(status());invalidate();return true;
      }
      if(name==='platforms'&&layout.platforms.length){
        const id=layout.platform?.level||layout.platforms[0].level;
        rect={...boundingBox(layout.byId.get(id).platforms),level:id};
        level=layout.byId.get(id);fit(rect);handlers.change?.(status());invalidate();return true;
      }
      if(name==='train'){
        const t=detail.train?.track||layout.tracks.find(r=>r.n===String(detail.track))||
          staged[0]?.track||layout.tracks.find(servesPassengers);
        if(t&&detail.replay){
          level=layout.byId.get(t.level)||level;
          selected=null;
          fit({x:t.x,z:(t.z0+t.z1)*.5,w:42,d:t.z1-t.z0+15});
          handlers.change?.(status());invalidate();return true;
        }
        if(t)rect={x:t.x,z:t.through?(t.z1+t.z0)*.5:t.z0+26,w:28,d:68,level:t.level};
      }
      if(rect){
        level=layout.byId.get(rect.level)||level;selected=rect;
        fit({...rect,w:Math.max(rect.w*1.82,32),d:Math.max(rect.d*1.786,24)});
      }else fit(level.bounds);
    }
    handlers.change?.(status());invalidate();return true;
  }
  function zoom(ratio,at={x:width*.5,y:height*.5}){
    if(!studio&&ratio<1&&s*ratio<fitted*.94&&settings.entrada?.leavePlan?.(pointers))return;
    framed=null;
    const before=world(at.x,at.y);s=clamp(s*ratio,.071,studio?280:85.7);
    const after=world(at.x,at.y);
    cx+=before.x-after.x;cz+=before.z-after.z;invalidate();
  }
  function pan(dx,dy){
    framed=null;
    const a=world(width*.5-dx,height*.5-dy);cx=a.x;cz=a.z;invalidate();
  }
  function command(name,arg){
    framed=null;
    switch(name){
      case 'zoom-in':zoom(1.337);break;
      case 'zoom-out':zoom(.748);break;
      case 'rotate-left':angle-=Math.PI*.5;break;
      case 'rotate-right':angle+=Math.PI*.5;break;
      case 'north':angle=rad(180-layout.bearing);break;
      default:return false;
    }
    invalidate();return true;
  }
  function key(code,down){
    if(!active||!down)return false;
    if(['ArrowRight','KeyD'].includes(code))pan(-35,0);
    else if(['ArrowLeft','KeyA'].includes(code))pan(35,0);
    else if(['ArrowUp','KeyW'].includes(code))pan(0,35);
    else if(['ArrowDown','KeyS'].includes(code))pan(0,-35);
    else return false;
    return true;
  }
  function pick(p){
    if(studio)return;
    framed=null;
    const hit=labels.find(l=>Math.abs(p.x-l.x)<l.w*.5+2&&Math.abs(p.y-l.y)<l.h*.5+2);
    const q=plano(p.x,p.y),r=clamp(3/s,.2,2);
    const feature=level.features.find(f=>contains(f.anchor?{...f,...f.anchor}:f,q.x,q.z,r));
    const train=staged.find(i=>i.inScene&&i.level===level.id&&Math.abs(q.x-i.x)<1.675+r&&q.z>i.z&&q.z<i.z+i.stock.length);
    const room=roomAt(level,q.x,q.z)||level.halls.find(h=>contains(h,q.x,q.z));
    const detail=hit?.data||(feature?{feature,kind:'feature'}:train?{train,kind:'train'}:room?{room,kind:'hall'}:null);
    selected=detail?.feature||detail?.room||null;
    handlers.pick?.(detail);invalidate();
  }
  const pos=e=>{
    const rect=canvas.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  };
  const bind=(event,listener)=>canvas.addEventListener(event,listener,{signal,passive:false});
  bind('pointerdown',e=>{
    if(!active)return;e.preventDefault();canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId,pos(e));pointer=pointers.size===1?pos(e):null;
    canvas.focus({preventScroll:true});
  });
  bind('pointermove',e=>{
    const a=pointers.get(e.pointerId);
    if(!a)return;
    const b=pos(e);pointers.set(e.pointerId,b);
    if(pointer&&length(pointer,b)>4)pointer=null;
    if(pointers.size>1){
      const q=[...pointers.entries()].find(([k])=>k!==e.pointerId)[1];
      zoom(clamp(length(b,q)/Math.max(1,length(a,q)),.683,1.374),q);
    }else pan(b.x-a.x,b.y-a.y);
    handlers.hide?.();
  });
  bind('pointerup',e=>{
    pointers.delete(e.pointerId);if(pointer&&length(pointer,pos(e))<5)pick(pos(e));pointer=null;
  });
  bind('pointercancel',e=>{pointers.delete(e.pointerId);pointer=null});
  bind('dblclick',e=>zoom(1.74,pos(e)));
  bind('wheel',e=>{if(active){e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-310,310)*.00167),pos(e))}});
  function update(options,traffic){
    settings=options;rows=traffic;
    if(studio)stock=stockFor(options,options.date,Infinity);
    else staged=stageTrains(layout,traffic,options.minute,options.date,9,options.replayKey);
    invalidate();
  }
  function seek(minute){
    if(studio)return;
    if(settings.visiting&&!settings.replayKey&&Math.floor(settings.minute*12)!==Math.floor(minute*12))
      update({...settings,minute},rows);
    for(const entry of staged){
      entry.z=entry.berth+approach(entry.row,minute,entry.stay);
      entry.inScene=entry.z<=entry.track.z1+despues(entry.track)&&entry.z+entry.stock.length>=entry.track.z0-antes(entry.track);
    }
    if(active)invalidate();
  }
  function visibility(on){active=on;pointers.clear();if(active)resize()}
  const observer=new ResizeObserver(()=>{if(active)resize()});observer.observe(canvas);
  update(settings,rows);
  return {visibility,focus,update,seek,command,key,get status(){return status()},
    dispose(){active=false;stop.abort();observer.disconnect();cancelAnimationFrame(raf);canvas.width=canvas.height=1}};
}
