import * as T from './vendor/three.js';
import {span,centers,footprint,tone,blend} from './geometry.js';
import {seeded,clamp} from './layout.js';
import {canvasOf,drawnTexture} from './materials.js';

const dark=0x46525c,black=0x252a30,alu=0xb6b8b8,oak=0xba8455,cream=0xe7e2d5;
const signBlue='#112844',signTeal='#10807b';
export function shortName(name){
  return String(name||'Estación').replace(/Madrid[-\s]+Puerta de Atocha.*$/i,'Madrid · Puerta de Atocha')
    .replace(/Madrid[-\s]+Chamartín.*$/i,'Madrid · Chamartín')
    .replace(/(?:[\s-]+)(Clara Campoamor|Almudena Grandes|María Zambrano|Fernando Zóbel)$/i,'')
    .replace(/-/g,' · ');
}

function repeatMap(look,key,w,h,draw,stepX,stepZ,alpha=false,rough=.75){
  if(look.materials.has(key))return look.materials.get(key);
  const c=canvasOf(w,h),g=c.getContext('2d',{alpha});
  draw(g,w,h);const t=drawnTexture(c,look.detailed?8:4);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1/stepX,1/stepZ);
  const material=new T.MeshStandardMaterial({map:t,vertexColors:true,roughness:rough,
    side:T.DoubleSide,alphaTest:alpha?.45:0});
  material.name=key;material.userData.noCast=true;
  look.materials.set(key,material);
  return material;
}

function sleeperMap(look) {
  return repeatMap(look,'Traviesas bibloque',512,384,(g,w,h)=>{
    const rand=seeded('traviesas');
    g.scale(w/3,h/(4*.623));
    for(let i=0;i<4;i++){
      const z=(i+.5)*.623;
      g.fillStyle='rgba(36,31,26,.77)';g.fillRect(.114,z-.127,2.77,.315);
      g.fillStyle=i%2?'#857e76':'#8c877d';g.fillRect(.158,z-.136,2.68,.258);
      g.fillStyle='#a69d92';g.fillRect(.188,z-.136,2.627,.02);
      for(const s of [-1,1]){
        const x=1.5+s*.735;
        g.fillStyle='#46423b';g.fillRect(x-.233,z-.133,.445,.257);
        g.fillStyle='#756f64';g.fillRect(x-.197,z-.119,.391,.215);
        for(const t of [-1,1]){
          g.fillStyle='#393837';g.fillRect(x+t*.128-.04,z-.07,.075,.14);
          g.fillStyle='#a88e72';g.fillRect(x+t*.125-.016,z-.068,.027,.12);
        }
      }
      for(let j=0;j<320;j++){
        g.fillStyle=rand()>.5?'rgba(246,242,235,.16)':'rgba(46,45,43,.16)';
        g.fillRect(.159+rand()*2.58,z-.129+rand()*.221,.006+rand()*.021,.003+rand()*.011);
      }
    }
  },3,2.492,true);
}

function tactileMap(look) {
  return repeatMap(look,'Pavimento podotáctil',192,384,(g,w,h)=>{
    g.fillStyle='#e7e1d3';g.fillRect(0,0,w,h);
    g.strokeStyle='#b8af9e';g.lineWidth=2;g.strokeRect(0,0,w,h/2);g.strokeRect(0,h/2,w,h/2);
    for(let i=0;i<8;i++)for(let j=0;j<16;j++){
      const x=(i+.5)*w/8,y=(j+.5)*h/16;
      for(const [dy,col] of [[2.3,'#9b968d'],[0,'#e7e4dc'],[-1.3,'#fffdf7']]){
        g.fillStyle=col;g.beginPath();g.arc(x,y+dy,dy<0?4.7:5.8,0,Math.PI*2);g.fill();
      }
    }
  },.48,.96,false,.69);
}

// Seating, waste bins, poster frames and signboxes are also used in concourses.
export function bench(b,x,y,z,yaw=0,count=4,col=dark,wood=false) {
  b.at(x,y,z,yaw,()=>{
    const width=count*.608;
    b.contact(0,0,0,width*1.35,1.21,.51);
    b.box(0,.348,-.036,width,.073,.136,0x646e76,'metal');
    for(const s of [-1,1]){
      const p=s*width*.336;
      b.box(p,.19,.015,.083,.32,.133,0x9ca3a7,'metal');
      b.box(p,.038,.03,.15,.066,.542,0x777e81,'steel');
    }
    for(let i=0;i<count;i++){
      const xi=(i-(count-1)*.5)*.608,c=wood?oak:(i%4?col:blend(col,0x9aa3ae,.18));
      b.box(xi,.449,0,.563,.087,.467,c,'paint',0,.072);
      b.box(xi,.704,-.247,.565,.407,.071,c,'paint',0,-.214);
      if(b.detailed){
        b.box(xi,.892,-.287,.547,.048,.083,wood?0x8c623f:alu,'aluminium');
        if(!(i%2)){
          b.tube([xi-.28,.446,.113],[xi-.28,.633,.118],.019,alu);
          b.tube([xi-.28,.633,.118],[xi-.28,.672,-.228],.021,alu);
        }
      }
    }
  });
}
export function bin(b,x,y,z) {
  b.column(x,y+.446,z,.207,.89,0x777c7d,'aluminium');
  b.column(x,y+.763,z,.209,.081,0x115e62,'paint');
  b.column(x,y+.9,z,.169,.04,0x191d21,'paint');
  b.contact(x,y,z,.849,.849,.5);
}
export function signBox(b,x,y,z,w,h,text,yaw=0,options={},double=true) {
  b.at(x,y,z,yaw,()=>{
    b.box(0,0,0,w+.041,h+.041,.146,0x29323a,'metal');
    b.sign(0,0,.076,w,h,text,0,options);
    if(double)b.sign(0,0,-.076,w,h,text,Math.PI,options);
  });
}
export function poster(b,x,y,z,yaw=0,caption='Red ferroviaria') {
  b.at(x,y,z,yaw,()=>{
    b.box(0,1.153,0,1.093,2.245,.121,0x5d6167,'metal');
    b.sign(0,1.287,.064,1.004,1.846,caption,0,{style:'map',bg:'#f3ede3',resolution:264});
    b.box(0,.184,0,1.11,.16,.253,0xaaa9a1,'steel');
  });
}

function track(b,t){
  const z=(t.z0+t.z1)*.5,d=t.z1-t.z0;
  if(d<1)return;
  const gauge=t.type==='av'?.7175:/metric|feve/.test(t.type)?.5:.834;
  b.at(t.x,t.y,z,0,()=>{
    b.floor(0,-.906,0,3.519,d,0xaaa59e,'ballast');
    b.floor(0,-.837,0,3,d,0xffffff,sleeperMap(b.look));
    const a=-d*.5,c=d*.5;
    for(const s of [-1,1]){
      const x=s*gauge;
      b.box(x,-.814,0,.151,.031,d,0x604e40,'steel');
      b.box(x,-.756,0,.047,.122,d,0x6a4832,'steel');
      b.box(x,-.702,0,.073,.044,d,0xb8b4ab,'rail');
      b.box(x,-.678,0,.062,.007,d,0xe3e0d9,'metal');
    }
    if(b.detailed){
      // Actual solids at the boarding end, repeated elevation painting in the
      // distance. Both are on the same 623 mm grid.
      const first=t.through?-35:a;
      for(let i=0;i<116;i++){
        const p=first+.3115+.623*i;if(p>c)break;
        b.box(0,-.853,p,2.596,.084,.238,i%5?0x827a6b:0x968876,'paint');
        for(const s of [-1,1])b.box(s*gauge,-.809,p,.402,.043,.19,0x49453f,'rail');
      }
    }
    if(!t.through){
      const p=a+.855;
      for(const s of [-1,1]){
        b.box(s*gauge,-.504,p-.133,.247,.302,1.466,0x51483e,'steel');
        b.beam([s*gauge,-.463,p-.687],[s*gauge,.392,p+.236],.16,.19,0x984933);
        b.box(s*gauge,.006,p+.216,.173,.914,.173,0x853426,'steel');
        b.box(s*gauge,.381,p+.456,.348,.278,.171,0x292a2b,'paint');
      }
      b.box(0,.335,p+.345,2.62,.293,.154,0xab3124,'paint');
      b.box(0,.339,p+.43,.859,.234,.043,0xf5ebca,'paint');
      b.box(0,.058,p+.226,.863,.314,.087,0x534637,'steel');
      for(const s of [-1,1]){
        b.column(s*1.018,.715,p+.32,.049,.731,0x4d4647);
        b.box(s*1.018,1.05,p+.323,.155,.137,.121,0xe83423,'light');
      }
    }
    // Light catenary. Contact wire 5.28 m above the railhead.
    if(t.electrified!==false&&t.type!=='metro'){
      b.box(0,4.6,0,.027,.027,d,0x7d6146,'steel');
      const p0=a+Math.min(3,d*.11),p1=c-Math.min(2,d*.15);
      centers(p0,p1,43,(p,step)=>{
        const w=step*.5;
        let last;
        for(let i=0;i<=6;i++){
          const u=i/3-1,point=[0,5.04+.451*u*u,p+w*u];
          if(last)b.beam(last,point,.029,.026,0x5d5041);
          if(i!==0&&i!==6&&i%2)b.box(0,(point[1]+4.6)*.5,point[2],.013,point[1]-4.6,.013,0x514335,'metal');
          last=point;
        }
      });
    }
  });
}

function platformBoard(b,p,offset,name,index,showName=true){
  const clear=Math.min(3.21,p.w-.8);
  if(clear<.76)return;
  for(const s of [-1,1]){
    const x=s*(clear*.36);
    b.box(x,1.545,offset,.062,3.09,.076,0x535c65,'steel');
  }
  const lines=p.tracks;
  if(showName)signBox(b,0,2.649,offset,clear,.391,name,0,
    {band:signTeal,bg:signBlue,weight:650,fontSize:.546});
  else signBox(b,0,2.649,offset,clear,.395,'←   Salida   ·   Exit',0,
    {bg:signBlue,fg:'#ffdc4c',fontSize:.549});
  for(let i=0;i<Math.min(lines.length,2);i++){
    const x=(lines.length>1?(i?-.5:.5):0)*(clear-.587);
    signBox(b,x,3.268,offset,.773,.731,String(lines[i]),0,
      {bg:'#123656',fg:'#ffffff',fontSize:.76,weight:800});
  }
  if(b.detailed){
    b.box(0,3.695,offset,clear+.122,.066,.274,0x41494f,'steel');
    b.box(0,3.662,offset,clear,.027,.176,0xd5e9f3,'light');
    if(index%2===0)bin(b,-clear*.275,0,offset+.645);
  }
  b.contact(0,0,offset,clear*1.42,.85,.44);
}

function platform(b,p,layout,index){
  const w=p.w,d=p.d,name=shortName(layout.name);
  footprint(b,p,()=>{
    b.box(0,-.548,0,w-.225,.934,d,0x807769,'paint');
    b.box(0,-.088,0,w,.158,d,0xbcb7aa,'paint');
    b.floor(0,0,0,w,d,0xeee9dd,'concrete');
    for(const s of [-1,1]){
      const edge=w*.5,available=w>3.1;
      b.box(s*(edge-.083),-.048,0,.16,.103,d,0xe0dacf,'paint');
      if(available)b.floor(s*(edge-.402),.006,0,.478,d,0xf5f2e9,tactileMap(b.look));
      b.floor(s*(edge-(available?.768:.343)),.009,0,.118,d,0xf7c21c,'paint');
      b.floor(s*(edge-(available?.883:.444)),.01,0,.036,d,0xedece0,'flat');
      b.box(s*(edge-.131),-.482,0,.099,.441,d,0x453f3b,'paint');
    }
    const a=-d*.5,c=d*.5;
    if(w>3&&d>7){
      const reserved=layout.features.filter(f=>f.level===p.level&&Math.abs(f.x-p.x)<w*.5)
        .map(f=>[f.z-p.z,Math.max(f.d,f.w)*.5]);
      const open=(z,margin=2)=>reserved.every(([q,k])=>Math.abs(q-z)>k+margin);
      const n=Math.max(1,Math.floor(d/48));
      for(let i=0;i<n;i++){
        const q=a+Math.min(d*.16,13.7)+i*(d-8.5)/n;
        let z=q;
        while(!open(z)&&z<q+19)z+=2.8;
        if(!open(z)||z>c-2.8)continue;
        platformBoard(b,p,z,name,i,(i+index)%3!==2);
        if(w>=4.5&&z<c-9.5&&open(z+5.734,3)&&(b.detailed||i%2===0)){
          const cnt=clamp(Math.floor((w-2.8)/.57),2,5);
          bench(b,0,0,z+5.734,Math.PI*.5,cnt,0x596c78);
          if(w>6.1&&b.detailed)bench(b,-.746,0,z+5.734,-Math.PI*.5,cnt,0x65727a);
        }
        if(w>4.5&&i%3===0&&z<c-10&&open(z+9.68,1))poster(b,0,0,z+9.68,0);
      }
      // The position markers along the yellow line are wayfinding guides,
      // not a claim about a specific real-world stopping position.
      const patches=Math.ceil(d/64);
      if(w>5)for(let k=0;k<patches;k++){
        const z=lerp(a+4,c-4,(k+.5)/patches);
        for(const s of [-1,1])b.floorLabel(s*(w*.5-1.339),.014,z,.62,1.27,
          String(p.tracks[s>0?0:1]||p.tracks[0]||''),{bg:'#204653',fg:'#f9f8eb',fontSize:.68});
      }
    }
    if(!layout.roofs.length&&layout.style!=='sants'&&w>2.7&&d>20){
      // Freestanding light columns at open-air platforms.
      centers(a+1.5,c-1.5,29,(z)=>{
        const x=w>5?w*.135:0;
        b.column(x,2.916,z,.076,5.83,0x727d84);
        b.box(x,5.84,z,2.28,.116,.216,0x646f73,'metal');
        for(const side of [-1,1])b.box(x+side*.67,5.769,z,.83,.056,.147,0xffefd0,'light');
        b.column(x,.241,z,.149,.48,0xb7b9b8);
      });
    }
  });
}
function lerp(a,b,t){return a+(b-a)*t}
export function platformsAndTracks(batch,layout,level){
  for(const t of level.tracks)track(batch,t);
  level.platforms.forEach((p,i)=>platform(batch,p,layout,i));
}
