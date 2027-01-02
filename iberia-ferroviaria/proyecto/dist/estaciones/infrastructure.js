import * as T from './vendor/three.js';
import {span,centers,footprint,tone,blend} from './geometry.js';
import {seeded,clamp,railOffsets,terminalAprons} from './layout.js';
import {canvasOf,drawnTexture} from './materials.js';
import {deSerie,guardados} from '../complementos/objetos/epoca.js';
import {landingHoles,railGuard,localPoint} from './structure.js';

const dark=0x46525c,black=0x252a30,alu=0xb6b8b8,oak=0xba8455,cream=0xe7e2d5,steel=0x596573;
const signBlue='#112844',signTeal='#10807b';
export function shortName(name){
  return String(name||'Estación').replace(/Madrid[-\s]+Puerta de Atocha.*$/i,'Madrid-Puerta de Atocha')
    .replace(/Madrid[-\s]+Chamartín.*$/i,'Madrid-Chamartín')
    .replace(/(?:[\s-]+)(Clara Campoamor|Almudena Grandes|María Zambrano|Fernando Zóbel)$/i,'');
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

export function sleeperMap(look,rails) {
  const key='Traviesas '+rails.map(v=>Math.round(v*1000)).join(' ');
  return repeatMap(look,key,512,384,(g,w,h)=>{
    const rand=seeded('traviesas');
    g.scale(w/3,h/(4*.623));
    for(let i=0;i<4;i++){
      const z=(i+.5)*.623;
      g.fillStyle='rgba(36,31,26,.77)';g.fillRect(.114,z-.127,2.77,.315);
      g.fillStyle=i%2?'#857e76':'#8c877d';g.fillRect(.158,z-.136,2.68,.258);
      g.fillStyle='#a69d92';g.fillRect(.188,z-.136,2.627,.02);
      for(const offset of rails){
        const x=1.5+offset;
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
  const id=b.furnitureLayer==='rails'?'banco-anden':'banco-vestibulo';
  if(!wood&&count>=3&&b.place?.(id,x,y+.002,z,yaw)){
    b.at(x,y,z,yaw,()=>b.contact(0,0,0,2.829,1.263,.548));
    return;
  }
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
  if(b.place?.('papelera',x,y+.002,z)){b.contact(x,y,z,.849,.849,.5);return}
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
    b.sign(0,1.287,-.064,1.004,1.846,caption,Math.PI,{style:'map',bg:'#f3ede3',resolution:264});
    b.box(0,.184,0,1.11,.16,.253,0xaaa9a1,'steel');
  });
}

function track(b,t){
  const z=(t.z0+t.z1)*.5,d=t.z1-t.z0;
  if(d<1)return;
  const rails=railOffsets(t),gauge=rails[1];
  b.at(t.x,t.y,z,0,()=>{
    b.floor(0,-.906,0,3.519,d,0xaaa59e,'ballast');
    if(t.projected){
      // Inactive construction alignments have a surveyed bed, striped end
      // barriers and orange wayfinding instead of an operating track.
      for(const s of [-1,1]){
        b.box(s*gauge,-.809,0,.117,.127,d,0x785043,'steel');
        centers(-d*.5,d*.5,32,p=>{
          b.box(s*1.479,-.447,p,.127,.972,.123,0xd35823,'paint');
          b.box(s*1.479,-.149,p,.141,.182,.139,0xe9e5d7,'paint');
        });
      }
      centers(-d*.5,d*.5,87,p=>{
        for(const s of [-1,1])b.box(s*.979,-.162,p,.077,1.493,.087,0x6a6b60,'steel');
        signBox(b,0,.434,p,2.664,.438,'Vía '+t.n+' en proyecto',0,{bg:'#9d471a',fg:'#ffffff'});
        for(let i=0;i<9;i++)b.box((i-4)*.305,.025,p,.307,.307,.104,i%2?0xb75c2c:0xf2eee3,'paint');
      });
      return;
    }
    b.floor(0,-.837,0,3,d,0xffffff,sleeperMap(b.look,rails));
    const a=-d*.5,c=d*.5;
    for(const x of rails){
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
        for(const x of rails)b.box(x,-.809,p,.402,.043,.19,0x49453f,'rail');
      }
    }
    if(!t.through&&!b.place?.('topera',0,-.68,a+.925,0,{ancho:Math.max(.82,(gauge-.0365)*2)})){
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
    if(t.electrified!==false&&t.type!=='metro'&&!t.historical){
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
function borderingTracks(b,l){
  // Distances between adjacent track centres vary. Join each pair with a
  // ballast shoulder, leaving platform islands and concourses unobstructed.
  const tracks=[...l.tracks].sort((a,b)=>a.x-b.x);
  for(let i=1;i<tracks.length;i++){
    const a=tracks[i-1],c=tracks[i],w=c.x-a.x;
    if(w<3.41||w>10.9||l.platforms.some(p=>p.x>a.x&&p.x<c.x))continue;
    const near=Math.max(a.z0,c.z0),far=Math.min(a.z1,c.z1);
    if(far<=near+.3)continue;
    const x=(a.x+c.x)*.5,z=(near+far)*.5,d=far-near;
    b.floor(x,l.y-.913,z,w-2.835,d,0x989593,'ballast');
    if(w>4.66){
      b.box(x,l.y-.869,z,.353,.128,d,0x73706a,'paint');
      b.box(x,l.y-.796,z,.393,.063,d,0x918c84,'paint');
      if(b.detailed)centers(near,far,3.14,p=>b.box(x,l.y-.762,p,.391,.006,.02,0x494845,'paint'));
    }
  }
}
export function terminalHead(b,l){
  l.aprons=terminalAprons(l);
  if(!b)return;
  for(const {x,z,w,d,axis:t,puerta,angle,acera} of l.aprons){
    // Las aceras del plano las dibuja el suelo de las salas, con los huecos de sus escaleras.
    if(acera)continue;
    if(puerta){b.at(x,0,z,(angle||0)*Math.PI/180,()=>{b.box(0,l.y-.3,0,w,.56,d,0x928e85,'concrete');b.floor(0,l.y-.005,0,w,d,0xdbd6c9,'granite')});continue}
    if(!t){
      b.box(x,l.y-.473,z,w,.918,d,0x928e85,'concrete');
      b.floor(x,l.y-.006,z,w,d,0xdbd6c9,'granite');
      for(const sign of [-1,1]){
        b.floor(x,l.y-.002,z+sign*(d/2-.23),w,.16,0xb7af9f,'paint');
        b.tube([x-w*.5,l.y+.96,z+sign*d/2],[x+w*.5,l.y+.96,z+sign*d/2],.034,alu);
        for(let i=0;i<=Math.ceil(w/1.6);i++)b.column(x+w*(i/Math.ceil(w/1.6)-.5),l.y+.48,z+sign*d/2,.031,.96,alu);
      }
      continue;
    }
    const sides=[x-w*.5,x+w*.5],start=z-d*.5;
    const uv=[[sides[0],-t.z0],[sides[1],-t.z0],[sides[1],-start],[sides[0],-start]];
    const y=l.y;
    b.box(x,y-.483,z,w,.937,d,0x837d73,'paint');
    b.floor(x,y-.004,z,w,d,0xf4f0e7,'granite',uv);
    b.box(x,y-.049,t.z0-.114,w,.106,.236,0xcac6b9,'paint');
    b.floor(x,y+.008,t.z0-.383,w,.117,0xf0b916,'paint');
    b.floor(x,y+.009,t.z0-.484,w,.048,0xf5f2e7,'flat');
    if(w>2.66){
      const width=Math.min(w-.3,3.529);
      for(const s of [-1,1]){
        b.box(t.x+s*width*.483,y+.47,t.z0-.214,.087,.936,.092,0x687278,'steel');
      }
      b.box(t.x,y+.936,t.z0-.214,width,.071,.089,0x778389,'metal');
      b.box(t.x,y+.29,t.z0-.214,width,.062,.074,0x616d77,'steel');
      signBox(b,t.x,y+.606,t.z0-.221,1.066,.429,'Vía '+t.n,Math.PI,{bg:signBlue,fg:'#ffffff'});
    }
  }
}

function platformBoard(b,p,offset,name,index,showName=true,led=false,aparte=false){
  const clear=Math.min(3.21,p.w-.8);
  if(clear<.76)return;
  for(const s of [-1,1]){
    const x=s*(clear*.36);
    b.box(x,1.545,offset,.062,3.09,.076,0x535c65,'steel');
  }
  const lines=p.tracks;
  if(clear>2.385&&index%2===0&&b.hasModel?.('monitor-colgado')){
    const via=lines[index%lines.length];
    if(aparte){
      // La pantalla tapaba el número de vía y el nombre: lleva su propio pórtico, unos metros más allá.
      const z=offset+6.4,x=Math.min(led?1.34:.92,p.w*.5-.36);
      for(const s of [-1,1])b.box(s*x,2.03,z,.084,4.06,.084,0x535c65,'steel');
      b.box(0,4.02,z,x*2+.084,.12,.11,0x535c65,'steel');
      b.contact(0,0,z,x*2.6,.6,.4);
      b.place('monitor-colgado',0,3.96,z,0,{uso:'anden',via});
    }else{
      const span=Math.min(1.625,clear*.604);
      b.box(span*.33,3.818,offset,.092,.424,.129,steel,'metal');
      b.box(span*.33,4.012,offset+1.027,.113,.143,2.151,steel,'metal');
      b.box(0,4.017,offset+2.056,1.391,.136,.131,steel,'metal');
      b.place('monitor-colgado',0,3.949,offset+2.056,0,{uso:'anden',via});
    }
  }
  if(showName)signBox(b,0,2.649,offset,clear,.391,name,0,
    {band:signTeal,bg:signBlue,weight:650,fontSize:.546});
  else signBox(b,0,2.649,offset,clear,.395,'←   Salida      Exit',0,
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

// Ventas    San Mamés. Toma de enero de 2018 de The STB en el inventario.
// Se representa la obra urbana de esa fecha con el servicio histórico cerrado.
function ventas(b,w,d){
  const edge=w*.5,post=0x465057,steel=0x919999,red=0xb46a51;
  b.floor(0,0,0,w,d,red,'concrete');
  b.floor(-edge+.22,.006,0,.44,d,0xf5ebcf,'concrete');
  b.floor(-edge+.54,.008,0,.18,d,0xf1ba47,tactileMap(b.look));
  b.box(-edge+.04,-.11,0,.12,.25,d,0xcacac5,'concrete');
  if(b.detailed)centers(-d/2,d/2,.506,z=>b.floor(0,.003,z,w,.012,0x904635,'paint'));
  // Refugio abierto con zócalo de hormigón y visera de chapa plegada.
  const x=edge-.56,z=-5.4;
  b.box(x,.45,z,.43,.9,6.6,0xb7afa2,'concrete');
  b.box(x,1.88,z,.1,1.96,6.6,steel,'steel');
  b.box(x-.82,2.88,z,2.25,.148,6.68,0x7f8887,'steel');
  for(const s of [-1,1]){
    b.box(x-.34,1.42,z+s*3.23,1.29,2.84,.113,steel,'steel');
    b.box(x-.22,1.67,z+s*1.61,.12,2.33,.115,post,'steel');
  }
  b.box(x-1.92,2.771,z,.093,.356,6.74,0x445055,'steel');
  b.box(x-1.16,2.755,z,.153,.046,4.27,0xffefd0,'light');
  signBox(b,x-1.98,2.77,z,3.8,.29,'Ventas    San Mamés',-Math.PI/2,{bg:'#375865',fg:'#ffffff'},false);
  b.contact(x-.56,0,z,2.36,7.88,.9);
  for(const t of [-d*.39,6.9,d*.44]){
    b.box(edge-.34,2.41,t,.128,4.82,.128,post,'metal');
    b.box(edge-.88,4.77,t,1.22,.13,.185,post,'steel');
    b.box(edge-1.06,4.695,t,.81,.029,.134,0xfff0d7,'light');
  }
}

// Tremañes-Carreño, 16 de junio de 2018. Se conserva libre la entrada
// lateral y se distingue el borde del único lado que da a la vía métrica.
function carreno(b,w,d){
  const edge=w*.5,post=0x5c4941,rails=0x7d423a;
  b.floor(0,0,0,w,d,0xbd8167,'concrete');
  b.box(-edge+.126,-.037,0,.252,.098,d,0xe3b44c,'paint');
  if(b.detailed)centers(-d/2,d/2,.72,z=>b.floor(.146,.004,z,w-.3,.01,0x985e4c,'paint'));
  for(const [a,c] of [[-d/2,-10.65],[-6.35,d/2]]){
    const x=edge-.067;
    for(const y of [.17,.62,1.05])b.box(x,y,(a+c)/2,.054,.054,c-a,rails,'steel');
    span(a,c,2.25,z=>b.box(x,.54,z,.06,1.08,.056,rails,'steel'));
    if(b.detailed)centers(a,c,.18,z=>b.box(x,.6,z,.019,.88,.019,rails,'steel'));
  }
  for(const z of [-20,-3,14,25]){
    const x=edge-.21;
    b.column(x,1.57,z,.047,3.14,post,'steel');
    b.column(x,3.12,z,.094,.12,post,'metal');
    b.ball(x,3.35,z,.437,.437,.437,0xf2f1e2,'light','ball');
  }
  const x=edge-.25;
  for(const z of [4,6.65])b.box(x,1.02,z,.076,2.04,.076,post,'metal');
  signBox(b,x,1.82,5.325,2.94,.39,'Tremañes Carreño',-Math.PI/2,{bg:'#1c4166',fg:'#ffffff'});
}

// Losa de andén con los huecos de las escaleras, mecánicas y ascensores que bajan al paso inferior.
function losaAbierta(b,w,d,huecos){
  const L=-w*.5,R=w*.5,N=-d*.5,F=d*.5,cortes=[...new Set([N,F,...huecos.flatMap(h=>[h.c,h.e])])].sort((a,b)=>a-b);
  const pieza=(a,k,c,e)=>{
    const s=k-a,t=e-c;if(s<.02||t<.02)return;
    const x=(a+k)*.5,z=(c+e)*.5,i=a<L+.01?.112:0,j=k>R-.01?.112:0;
    if(s-i-j>.02)b.box(x+(i-j)/2,-.548,z,s-i-j,.934,t,0x807769,'paint');
    b.box(x,-.088,z,s,.158,t,0xbcb7aa,'paint');
    b.floor(x,0,z,s,t,0xeee9dd,'concrete',[[a,-e],[k,-e],[k,-c],[a,-c]]);
  };
  for(let i=1;i<cortes.length;i++){
    const c=cortes[i-1],e=cortes[i],z=(c+e)*.5;let x=L;
    for(const h of huecos.filter(h=>h.c<z&&h.e>z).sort((a,b)=>a.a-b.a)){if(h.a>x)pieza(x,h.a,c,e);x=Math.max(x,h.b)}
    if(x<R)pieza(x,R,c,e);
  }
  for(const h of huecos)if(!h.lift){
    const x=(h.a+h.b)*.5,z=(h.c+h.e)*.5;
    if(h.b-h.a>h.e-h.c)for(const k of [h.c,h.e])railGuard(b,x,k,h.b-h.a);
    else for(const k of [h.a,h.b])railGuard(b,k,z,h.e-h.c,Math.PI*.5);
  }
}
// Tramos de un borde de andén que dan a una vía: solo ahí van el pavimento de botones y la línea amarilla.
function frenteVia(p,layout,s){
  const d=p.d*.5;if(Math.abs(Math.sin(p.angle||0))>.02)return [[-d,d]];
  const borde=p.x+s*p.w*.5,T=layout.tracks.filter(t=>t.level===p.level&&s*(t.x-borde)>-.4&&s*(t.x-borde)<2.6)
    .map(t=>{const [a,c]=t.entero||[t.z0,t.z1];return [Math.max(-d,a-p.z),Math.min(d,c-p.z)]}).filter(([a,c])=>c-a>.5).sort((a,c)=>a[0]-c[0]),R=[];
  for(const q of T){const u=R.at(-1);if(u&&q[0]<=u[1]+1)u[1]=Math.max(u[1],q[1]);else R.push(q)}
  return R;
}
function platform(b,p,layout,index){
  const w=p.w,d=p.d,name=shortName(layout.name);
  footprint(b,p,()=>{
    const propio=layout.id==='05801'||layout.id==='05203',huecos=propio?[]:landingHoles(layout,p);
    if(!huecos.length){
      b.box(0,-.548,0,w-.225,.934,d,0x807769,'paint');
      b.box(0,-.088,0,w,.158,d,0xbcb7aa,'paint');
      if(layout.id==='05801')return ventas(b,w,d);
      if(layout.id==='05203')return carreno(b,w,d);
      b.floor(0,0,0,w,d,0xeee9dd,'concrete');
    }else losaAbierta(b,w,d,huecos);
    for(const s of [-1,1]){
      if(layout.id==='51051'&&s===Math.sign(p.x))continue;
      const edge=w*.5,available=w>3.1;
      b.box(s*(edge-.083),-.048,0,.16,.103,d,0xe0dacf,'paint');
      // Las franjas del borde se interrumpen donde la escalera llega hasta él.
      const cerca=huecos.filter(h=>s>0?h.b>edge-.95:h.a<-edge+.95);
      for(const [desde,hasta] of frenteVia(p,layout,s)){
      let n=desde;
      for(const h of [...cerca.filter(h=>h.e>desde&&h.c<hasta).sort((p,q)=>p.c-q.c),{c:hasta,e:hasta}]){
        const t=h.c-n,z=(h.c+n)*.5;
        if(t>.05){
          if(available)b.floor(s*(edge-.402),.006,z,.478,t,0xf5f2e9,tactileMap(b.look));
          b.floor(s*(edge-(available?.768:.343)),.009,z,.118,t,0xf7c21c,'paint');
          b.floor(s*(edge-(available?.883:.444)),.01,z,.036,t,0xedece0,'flat');
        }
        n=Math.max(n,h.e);
      }}
      b.box(s*(edge-.131),-.482,0,.099,.441,d,0x453f3b,'paint');
    }
    const a=-d*.5,c=d*.5;
    // Todo lo que pisa el andén, venga de esta planta o de la de abajo, deja libre su sitio y su desembarco.
    const ocupado=layout.features.filter(f=>f.level===p.level||f.to===p.level).map(f=>({f,q:localPoint(p,f.x,f.z)}))
      .filter(({f,q})=>Math.abs(q.x)<w*.5+.4).map(({f,q})=>[q.z,Math.max(f.d,f.w)*.5]);
    if(w>3&&d>7){
      const reserved=ocupado;
      const open=(z,margin=2)=>reserved.every(([q,k])=>Math.abs(q-z)>k+margin);
      const n=Math.max(1,Math.floor(d/48)),led=(guardados(layout)?.todas||deSerie(layout,'anden'))==='led';
      for(let i=0;i<n;i++){
        const q=a+Math.min(d*.16,13.7)+i*(d-8.5)/n;
        let z=q;
        while(!open(z)&&z<q+19)z+=2.8;
        if(!open(z)||z>c-2.8)continue;
        platformBoard(b,p,z,name,i,(i+index)%3!==2,led,z+6.4<c-1.5&&open(z+6.4,1.2));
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
        const choca=v=>ocupado.some(([q,k])=>Math.abs(q-v)<k+1.3);
        if(choca(z)){const q=[3,-3,6,-6,9,-9,12,-12].find(v=>z+v>a+1&&z+v<c-1&&!choca(z+v));if(q==null)return;z+=q}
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
  borderingTracks(batch,level);
  terminalHead(batch,level);
  for(const t of level.tracks)track(batch,t);
  level.platforms.forEach((p,i)=>platform(batch,p,layout,i));
}
