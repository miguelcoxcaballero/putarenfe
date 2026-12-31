// Recessed lamp units and tinted cab glass are fitted onto the train's loft,
// not planar decals. Emissive cores do not multiply the scene's point lights.
import * as T from './vendor/three.js';
import {canvasOf,drawnTexture} from './materials.js';
import {blend} from './geometry.js';
const dark=0x141d2a,ink=0x192331,metal=0xa7b0b8,white=0xffffff;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
function ramp(g,from,to,stops){
  const c=g.createLinearGradient(...from,...to);
  for(const [k,col] of stops)c.addColorStop(k,col);
  return c;
}
function line(g,vertices,pen,color){
  g.beginPath();g.moveTo(...vertices[0]);
  for(let i=1;i<vertices.length;i++)g.lineTo(...vertices[i]);
  g.lineWidth=pen;g.strokeStyle=color;g.stroke();
}
function gradient(g,color){
  g.fillStyle=color;g.fillRect(0,0,1,1);
}
function glazing(g,kind,night){
  const cab=kind==='cab';
  const base=cab?['#7897ac','#34516a','#112632','#15212b']:
    night?['#cca976','#a5937d','#897969','#48434a']:['#526d7d','#203b49','#182c40','#152230'];
  gradient(g,ramp(g,[0,0],[.09,1],[[0,base[0]],[.235,base[1]],[.668,base[2]],[1,base[3]]]));
  if(!cab){
    // Simplified seat backs seen through the glazing. The brighter overhead
    // coves and upper frame stop the windows reading as a painted black band.
    for(let i=0;i<4;i++){
      const x=i*.302-.028,y=.467+(i%3)*.131;
      g.fillStyle=night?'#454445':'#13232f';
      g.beginPath();g.roundRect(x,y,.228,.611,.056);g.fill();
      g.fillStyle=night?'#9b8a75':'#283a49';
      g.beginPath();g.roundRect(x+.037,y+.003,.156,.122,.021);g.fill();
    }
    gradient(g,ramp(g,[0,0],[1,.176],[[0,'#03050780'],[.129,'#30475433'],[.359,'#a6b0bd44'],[.583,'#384a600b'],[1,'#0e111f81']]));
    line(g,[[-.2,.072],[1.2,.079]],.029,night?'#f8e6bb':'#b0c7d161');
    line(g,[[.096,.111],[.874,.116]],.012,night?'#ffe9c2':'#cfdee655');
    line(g,[[0,.911],[1,.891]],.019,'#111a2699');
  }
  // Diffuse station spans and roof lamps reflected in curved panes. The PBR
  // shader supplies the sharp angular reflection when HDR is enabled.
  g.save();
  for(let i=-1;i<10;i++){
    const x=i*.171+(cab?-.334:-.116);
    const m=cab?-.286:.106;
    line(g,[[x,-.15],[x+m,1.15]],i%4?.013:.044,'#111b2549');
    line(g,[[x+.018,-.15],[x+.018+m,1.15]],.0043,'#d7e3ed69');
    if(i%3===0)line(g,[[x+.042,-.13],[x+.042+m,.67]],.043,'#c7e5ff19');
  }
  if(cab){
    for(let i=0;i<7;i++){
      const y=i*.187;
      g.lineWidth=.014;g.strokeStyle='#12191f56';
      g.beginPath();g.moveTo(-.07,y);
      g.quadraticCurveTo(.47,y+.141,1.084,y-.165);g.stroke();
    }
    const glint=ramp(g,[0,0],[1,.3],[[0,'#c8dcec0a'],[.13,'#c8dcec12'],[.24,'#c8dcec4a'],
      [.27,'#c8dcec16'],[.52,'#d9ebf808'],[.756,'#a4c4e94b'],[.81,'#eff9ff1e'],[1,'#c8dcec09']]);
    gradient(g,glint);
    line(g,[[.41,.148],[.67,.139]],.021,'#e1f3fc79');
    line(g,[[.422,.162],[.624,.156]],.006,'#eaf6ff84');
  }
  g.restore();
  gradient(g,ramp(g,[0,0],[0,1],[[0,'#01102396'],[.083,'#01102300'],[.842,'#01102300'],[1,'#03122271']]));
}

function lenses(g,red){
  gradient(g,ramp(g,[0,0],[.26,1],[[0,'#95a2ae'],[.142,'#485764'],[.423,'#19212c'],
    [.621,'#353a3f'],[.915,'#0c1824'],[1,'#8e9ba8']]));
  function lens(x,y,size,light){
    g.save();g.translate(x,y);g.scale(.182*size,.404*size);
    const rg=g.createRadialGradient(-.066,-.076,.042,0,0,1);
    const cs=light?(red?['#ffe2ce','#ff665c','#d12e19','#692924']:['#fffef8','#fff7cd','#fee194','#daad76']):
      ['#b5c3c4','#576878','#465463','#213141'];
    for(const [p,c] of [[0,cs[0]],[.31,cs[1]],[.511,cs[2]],[.637,cs[3]],[.7,'#566370'],
      [.769,'#d3d9d3'],[.807,'#26303b'],[.94,'#111c24'],[1,'#0b1720']])rg.addColorStop(p,c);
    g.fillStyle=rg;g.beginPath();g.arc(0,0,1,0,2*Math.PI);g.fill();
    g.fillStyle='#fffef1b9';g.beginPath();g.ellipse(-.07,-.298,.327,.137,-.221,0,Math.PI*2);g.fill();
    g.restore();
  }
  lens(.297,.561,1,true);lens(.671,.483,.76,false);
  line(g,[[.064,.134],[.566,.093],[.926,.163]],.044,red?'#fc4e39':'#e9eee8');
  for(let i=0;i<8;i++){
    const c=red?'#ff6656':'#fff6d8';
    g.fillStyle=c;g.fillRect(.127+i*.095,.832,.067,.048);
  }
  line(g,[[.142,.931],[.851,.925]],.018,'#d8dfe547');
}
function texture(look,key,draw,luminous=false){
  if(look.materials.has(key))return look.materials.get(key);
  const w=look.detailed?768:384,h=w*.5;
  const c=canvasOf(w,h),g=c.getContext('2d',{alpha:false});
  g.scale(w,h);draw(g);
  const map=drawnTexture(c,look.detailed?8:4);
  const material=luminous?
    new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,toneMapped:false}):
    new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:.144,
      metalness:.177,envMapIntensity:1.55});
  material.name=key;material.userData.noCast=true;
  look.materials.set(key,material);
  return material;
}

export const carriageGlass=look=>texture(look,'Cristal lateral · '+Number(look.night),
  g=>glazing(g,'side',look.night));

function windshield(b,point,side,cab,front,back,low,detail){
  // Parametric glazing stretched along the brow of the cab. The corners
  // retreat near the pillars, producing a continuous arched lower sill.
  const pano=texture(b.look,'Parabrisas',g=>glazing(g,'cab',false));
  const short=cab<4;
  const surface=(x,y,pad=0,exp=.036)=>{
    const u=x*(1+pad*.071),arc=1-Math.sqrt(Math.max(0,1-u*u));
    const a=front+.036*arc-pad*.017;
    const c=back-.043*arc+pad*.017;
    const broad=(16-low)*(short?.845:.658);
    const width=broad*(.868+.181*Math.sin(y*Math.PI)+.097*y)+pad*.36;
    const z=cab*mix(a,c,y);
    return point(z,16-u*width,side,exp);
  };
  const n=detail?13:7,m=detail?16:9;
  b.grid(n,m,(u,v)=>surface(u,v,1,.028),ink,'window');
  b.grid(n,m,(u,v)=>surface(u,v),
    (u,v)=>blend(0xc0cfda,0xe6eaf0,Math.sin(v*Math.PI*.92)),pano);
  if(!detail)return;
  // The arms follow the glass, including on the long S-112 windshield.
  const path=(fn,count,rad,col)=>{
    let a=fn(0);
    for(let i=1;i<=count;i++){
      const p=fn(i/count);
      b.tube(a,p,rad,col,'steel');a=p;
    }
  };
  path(t=>surface(.939,t,.93,.056),10,.0095,0x939ba6);
  path(t=>surface(.747-.579*t,.007+.563*t,.02,.062),6,.015,0x1b2532);
  path(t=>surface(.666-.46*t,.012+.554*t,.02,.065),6,.008,0x344653);
  path(t=>surface(.047+.539*t,.741-.47*t,.02,.067),7,.0145,0x101923);
  b.ball(...surface(.734,.066,.01,.067),.069,.058,.068,dark,'metal');
  const end=surface(.162,.569,.02,.071);
  b.ball(...end,.027,.04,.05,metal,'steel');
}

function headlamp(b,point,side,cab,first,last,rear,detail){
  const mat=texture(b.look,rear?'Pilotos traseros':'Faros de proyección',g=>lenses(g,rear),true);
  const pos=(u,v,pad=0,exp=.051)=>{
    const p=(u-.5)*2;
    const taper=1-.271*p*p;
    const z=first-pad*.012+(last-first+pad*.023)*u;
    const base=10.734-1.602*u;
    const width=(.965+pad*.3)*taper;
    return point(z*cab,base+(v-.5)*width*2,side,exp);
  };
  const n=detail?11:6;
  b.grid(n,4,(u,v)=>pos(u,v,1,.029),0x29323e,'metal');
  b.grid(n,5,(u,v)=>pos(u,v),white,mat);
  if(detail){
    let prev=pos(0,.945,.76,.053);
    for(let i=1;i<=9;i++){
      const q=pos(i/9,.945,.76,.053);
      b.tube(prev,q,.006,0xc0c1bf,'metal');prev=q;
    }
    b.ball(...pos(.296,.46,0,.065),.086,.072,.089,rear?0xff4431:0xfff5cc,'light','ball');
  }
}
function sideGlass(b,pt,s,a,front,detail){
  const flat=a<3.41;
  const start=Math.min(front+.089,flat?.42:.662);
  const probe=(u,v,pad=0,exp=.027)=>{
    const z=mix(start-.018*pad,.946+.014*pad,u);
    const bottom=7.107+.968*(1-u)**3-.161*u-.227*pad;
    const top=9.364+1.327*(1-u)**2+.309*pad;
    const t=clamp(.05+.95*u);
    const q=mix(bottom,top,v);
    return pt(z*a,mix(top-.469,q,Math.min(1,t*3.94)),s,exp);
  };
  const n=detail?13:7;
  b.grid(n,4,(u,v)=>probe(u,v,1,.022),ink,'window');
  b.grid(n,5,(u,v)=>probe(u,v),0xc9d2d7,carriageGlass(b.look));
  if(detail){
    const post=u=>{
      let p=probe(u,0,0,.052);
      for(let j=1;j<=6;j++){
        const q=probe(u,j/6,0,.052);b.tube(p,q,.021,ink);p=q;
      }
    };
    post(.64);
    if(a>8.6)post(.812);
  }
}

export function driverCab(b,v,pt,rear,detail,shape){
  const [front,back,low,o1,o2]=shape;
  for(const s of [-1,1]){
    windshield(b,pt,s,v.cab,front,back,low,detail);
    sideGlass(b,pt,s,v.cab,front,detail);
    headlamp(b,pt,s,v.cab,o1,o2,rear,detail);
    if(detail){
      const k=pt(.858*v.cab,7.23,s,.01);
      b.ball(...k,.116,.087,.249,0x4f5356,'metal');
      b.tube(pt(v.cab*.76,6.51,s,.017),pt(v.cab*.952,6.41,s,.017),.014,0x6a7077,'metal');
    }
  }
}

export function fairing(b,v,pt){
  const a=v.cab,short=a<4;
  if(short)return;
  // Vertical centre joint and the fine split around the retracting nose cover.
  for(const s of [-1,1]){
    const count=b.detailed?26:15;
    let last;
    for(let i=0;i<=count;i++){
      const t=i/count,k=.065+.018*Math.sin(Math.PI*t)+.011*t;
      const p=pt(a*k,t*16,s,.011);
      if(last)b.tube(last,p,.0069,0x333944,'paint');
      last=p;
    }
  }
  for(const [k,limit] of [[0,.065],[16,.076]]){
    let last=pt(0,k,1,.012);
    for(let i=1;i<12;i++){
      const q=pt(a*limit*i/11,k,1,.012);
      b.tube(last,q,.0064,0x343b43,'paint');last=q;
    }
  }
}
