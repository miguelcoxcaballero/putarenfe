import {footprint,span,centers,blend} from './geometry.js';
import {clamp,seeded} from './layout.js';
import {bench,bin,poster,signBox,shortName} from './infrastructure.js';
import {tropicalGarden,gardenPond} from './garden.js';
import {boardContent} from './materials.js';
import {contains,worldPoint} from './structure.js';

const pi=Math.PI;
const black=0x141d2a,blue=0x113454,steel=0x616d77,alu=0xbfc4c6,silver=0xd6d9d6,
      pearl=0xe6e1d6,stone=0xb0a798,glass=0x81b3c1,navy=0x1b2b41,
      oak=0xb68451,lightOak=0xd6af75,ruby=0x8d194e,lime=0x68fdbd,light=0xffefcb,
      teal=0x10776d;
const sign={bg:'#133251',fg:'#ffffff',band:'#17a2a3',weight:650};
const whiteSign={bg:'#f7f5ea',fg:'#0e3448',weight:720};
const purpleSign={bg:'#77214d',fg:'#ffffff',weight:680};
const ticketSign={bg:'#206b70',fg:'#ffffff',weight:650};
const stopSign={bg:'#152c4b',fg:'#fff9f0',band:'#eab446',weight:710};
const signs={entry:'Acceso  ·  Entrance',wc:'Aseos  ·  Toilets',check:'Control de equipajes  ·  Security',
   ticket:'Venta de billetes  ·  Tickets',info:'Información  ·  Information',
   lift:'Ascensor  ·  Lift',stairs:'Escaleras',gate:'Control de acceso',metro:'Metro'};
function archSign(b,w,y,z,text,col=blue,opt=sign){
  const half=w*.5;
  for(const s of [-1,1]){
    b.box(s*half,y*.5,z,.138,y,.17,col,'steel');
    b.box(s*half,.127,z,.28,.249,.325,alu,'metal');
  }
  b.box(0,y+.231,z,w+.23,.49,.282,col,'paint');
  signBox(b,0,y+.252,z-.097,w+.141,.472,text,0,opt);
  b.box(0,y-.027,z,w-.271,.032,.157,0xfff4d8,'light');
}

function stanchion(b,x,z,h=.972){
  b.column(x,h*.5,z,.031,h,steel,'metal','tube');
  b.column(x,.031,z,.171,.061,steel,'rail');
  b.column(x,h-.047,z,.045,.147,black,'paint','tube');
}
function queue(b,x,a,c){
  if(c<a+.5)return;
  if(b.hasModel?.('poste-cinta')){
    const n=Math.max(1,Math.ceil((c-a)/2.12)),tramo=(c-a)/n;
    for(let i=0;i<=n;i++)b.place('poste-cinta',x,.014,a+tramo*i,0,{tramo:i===n?0:tramo});
    return;
  }
  span(a,c,2.417,z=>stanchion(b,x,z));
  b.box(x,.895,(a+c)*.5,.018,.064,c-a,0x542949,'cloth');
}

function suitcase(b,x,y,z,color,size=1){
  const w=size*.362,h=size*.288,d=size*.589;
  b.box(x,y+h*.5,z,w,h,d,color,'cloth');
  b.box(x,y+h*.516,z,w+.023,.037,d+.02,0x363840,'paint');
  for(const side of [-1,1]){
    b.box(x+side*w*.287,y+h*.505,z,.039,h+.018,d+.057,0x555966,'cloth');
    b.ball(x+side*w*.379,y+.098,z+d*.52,.067,.071,.06,black,'steel');
  }
  b.box(x,y+h+.021,z,.156,.051,.035,black,'paint');
}

// Scenic public-facing screening area only. These interchangeable props are
// deliberately generic and do not encode procedures or real equipment layouts.
function baggageHall(b,r,portal=true){
  const {w,d}=r;
  const fitted=b.hasModel?.('escaner-equipajes')&&(!portal||b.hasModel?.('arco-detector'));
  const n=clamp(Math.floor(w/(fitted?2.978:2.611)),1,b.detailed?9:6);
  const a=-d*.5,c=d*.5;
  const width=Math.min(w-.191,n*3.295),space=width/n;
  const apron=Math.min(c-.4,1.399);
  archSign(b,width,2.745,a+.599,signs.check,navy,stopSign);
  b.floor(0,.009,0,width,d-.168,0xa9a498,'floor');
  b.floor(0,.013,a+.379,width-.21,.126,0xe2ba46,'paint');
  for(let i=0;i<n;i++){
    const x=-width*.5+space*(i+.5);
    const scanner=x+space*(fitted?.141:.209),arch=x-space*(fitted?.293:.239);
    const z=.113;
    const tint=i%2?0xa9b8bc:0xbfc6c9;
    b.contact(scanner,.015,0,2.741,4.729,.93);
    if(fitted){
      b.place('escaner-equipajes',scanner,.014,z,pi);
      if(portal){
        b.place('arco-detector',arch,.014,z,pi);
        b.contact(arch,.014,z,1.71,1.51,.49);
        b.sign(arch,2.191,z-.295,.33,.109,String(i+1).padStart(2,'0'),pi,
          {bg:'#16283c',fg:'#9cf2da',weight:750});
      }
      if(i<n-1){
        const f=x+space*.5;
        b.wall(f,.776,.117,d*.715,1.426,glass,'glass',pi*.5);
        b.box(f,1.506,.117,.037,.056,d*.711,alu,'metal');
      }
      queue(b,x-space*.5,a+.72,-.591);
      b.floorLabel(arch,.019,a+1.123,.632,.568,'↑',{bg:'#335c63',fg:'#f0f3e7',fontSize:.86});
      continue;
    }
    // Closed housing, conveyor rollers, and a few carry-ons.
    b.box(scanner,.581,z,1.023,1.159,1.571,0x69757c,'steel');
    b.box(scanner,1.044,z,1.182,1.306,1.483,tint,'aluminium');
    b.box(scanner,1.714,z,1.069,.107,1.351,silver,'paint');
    b.box(scanner,.657,0,.957,.216,Math.min(d-.461,4.416),steel,'metal');
    b.box(scanner,.794,0,.819,.066,Math.min(d-.483,4.321),black,'paint');
    for(const s of [-1,1]){
      const zz=z+s*.762;
      b.box(scanner,1.112,zz,.832,.642,.077,0x1b2129,'paint');
      b.box(scanner,1.461,zz+s*.034,.881,.067,.134,teal,'steel');
      b.box(scanner+.486,1.473,zz+s*.036,.081,.083,.045,lime,'light');
      const p=Math.min(1.891,d*.409)*s;
      b.box(scanner,.31,p,.769,.631,.092,alu,'metal');
      if(b.detailed){
        for(let k=0;k<8;k++)b.box(scanner-.356+k*.101,1.126,zz+s*.048,.077,.589,.025,0x2a3036,'cloth');
        for(let j=0;j<7;j++){
          const q=s*(.911+j*.143);
          if(Math.abs(q)>d*.43)break;
          b.tube([scanner-.383,.844,q],[scanner+.383,.844,q],.041,alu,'metal');
        }
      }
    }
    suitcase(b,scanner,.88,-1.401,i%3===0?0x436a8b:i%3===1?0x6a3641:0x68774e,.91);
    if(i%2)suitcase(b,scanner,.884,1.399,0x74452d,.817);
    // Walk-through portal, glazed side dividers and one wayfinding number.
    if(portal)for(const s of [-1,1]){
      const dx=arch+s*.481;
      b.box(dx,1.165,z,.151,2.33,.589,0x576574,'paint');
      b.box(dx,1.147,z-.311,.115,2.192,.065,0x9caab4,'aluminium');
      b.box(dx,2.002,z-.353,.072,.237,.036,0x8ee4d7,'light');
      b.box(dx,.136,z,.23,.27,.711,0x434d5b,'steel');
    }
    if(portal){
      b.box(arch,2.286,z,1.119,.21,.631,0x586579,'paint');
      b.sign(arch,2.294,z-.329,.409,.183,String(i+1).padStart(2,'0'),pi,
        {bg:'#16283c',fg:'#85e2ca',weight:750});
      b.box(arch,2.165,z,.801,.043,.115,light,'light');
    }
    if(i<n-1){
      const f=x+space*.5;
      b.wall(f,.776,.117,d*.715,1.426,glass,'glass',pi*.5);
      b.box(f,1.506,.117,.037,.056,d*.711,alu,'metal');
    }
    if(i<3||b.detailed)queue(b,x-space*.5,a+.72,-.591);
    b.floorLabel(arch,.019,a+1.123,.632,.568,'↑',{bg:'#335c63',fg:'#f0f3e7',fontSize:.86});
  }
  signBox(b,0,2.692,apron,Math.min(width*.587,4.61),.393,'↑   Sala de embarque',0,sign);
}

function turnstiles(b,r){
  const width=Math.max(1.231,r.w),count=clamp(Math.floor(width/1.003),1,18);
  const gap=width/count;
  if(b.hasModel?.('torno-paso')){
    const n=clamp(Math.floor(width/.92),1,36);
    for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*.92;
      b.place('torno-paso',x,.004,0,pi);
      b.contact(x,.009,0,1.32,2.194,.47);
    }
  }else for(let j=0;j<=count;j++){
    const x=(j-count*.5)*gap;
    b.contact(x,.009,0,.577,2.341,.49);
    b.box(x,.511,0,.229,1.004,1.443,alu,'aluminium');
    b.box(x,1.036,0,.249,.112,1.46,0x263342,'metal');
    b.box(x,.151,0,.25,.301,1.54,0x445360,'steel');
    for(const s of [-1,1]){
      b.box(x,.996,s*.671,.244,.139,.21,0x1d3241,'paint',0,-s*.302);
      b.box(x,1.095,s*.608,.151,.041,.199,lime,'light');
      b.box(x,.785,s*.739,.171,.158,.037,black,'paint');
      b.box(x,.795,s*.768,.094,.035,.021,lime,'light');
    }
    if(j<count){
      b.wall(x+gap*.5,.809,0,gap-.257,.556,0x6aaebc,'glass');
      b.box(x+gap*.5,.662,-.026,gap-.266,.071,.039,0xb6ccc5,'paint');
    }
  }
  const q=Math.min(width+.213,5.25);
  archSign(b,q,2.572,.043,r.name||signs.gate,blue,sign);
  if(width>8){
    for(const s of [-1,1])signBox(b,s*width*.34,2.783,0,1.766,.393,'Acceso  ↑',0,ticketSign);
  }
}

function escalator(b,r,layout){
  const level=layout.byId.get(r.to);
  const height=(level?.y??(r.y+3.513))-r.y;
  if(Math.abs(height)<.21)return;
  const mech=r.kind==='escalator';
  const w=r.w,d=r.d;
  const n=mech?clamp(Math.round(w/1.843),1,4):1;
  const width=w/n;
  const asset=r.ramp?'rampa-mecanica':'escalera-mecanica';
  const profile=b.inclines?.get(r);
  if(mech&&b.hasModel?.(asset)&&profile){
    const {lanes,pitch,width:laneWidth}=profile;
    for(let i=0;i<lanes;i++){
      const x=(i-(lanes-1)*.5)*pitch;
      b.place(asset,x,Math.min(0,height),0,height>0?pi:0,
        {alto:Math.abs(height),largo:d,ancho:laneWidth,sube:i%2===0});
      b.contact(x,Math.min(0,height)+.003,height>0?-d*.321:d*.321,pitch*1.61,d*.516,.59);
    }
    return;
  }
  const run=Math.min(.966*d,Math.max(d-2.161,d*.713));
  const pad=(d-run)*.5;
  const count=clamp(Math.round(Math.abs(height)/.167),4,96);
  const rise=height/count,tread=run/count,theta=Math.atan2(height,run);
  const k=Math.hypot(run,height);
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*width;
    const mid=height*.5;
    const walkway=width-(mech?.338:.172);
    const mat=mech?0x687179:0xc2b7a3;
    b.box(x,mid-.252,0,width-.068,.484,k+.271,mat,mech?'aluminium':'paint',0,-theta);
    if(mech&&(r.ramp||run>Math.abs(height)*2.621)){
      b.box(x,mid+.046,0,walkway,.096,k+.012,0x525a5c,'steel',0,-theta);
      const n=b.detailed?Math.max(1,Math.floor(run/.411)):8;
      for(let j=0;j<n;j++){
        const u=(j+.5)/n;
        b.box(x,height*u+.098,(u-.5)*run,walkway-.043,.026,.017,0xaaa79a,'aluminium',0,-theta);
      }
    }else{
      for(let j=0;j<count;j++){
        const y=rise*(j+1)-Math.abs(rise)*.5,z=-run*.5+tread*(j+.5);
        b.box(x,y,z,walkway,Math.abs(rise)+.034,tread+.021,mech?0x585f67:stone,mech?'steel':'paint');
        if(b.detailed||j%3===0)b.box(x,y+Math.abs(rise)*.5+.017,z-tread*.421,walkway,.029,.041,
          mech?0xeabc4b:0xe9e5d7,'paint');
      }
    }
    for(const s of [-1,1]){
      const z=s*(run+pad)*.5,y=s<0?0:height;
      b.box(x,y+.017,z,walkway,.087,pad,mech?0xb7bdba:0xa99f8b,'steel');
      b.box(x,y+.069,z+s*(pad*.384),walkway,.013,.121,0xd5b940,'paint');
    }
    for(const s of [-1,1]){
      const p=x+s*(width*.5-.088);
      const material=mech?black:alu;
      b.beam([p,.162,-run*.5],[p,height+.162,run*.5],.126,.196,alu);
      b.beam([p,1.101,-run*.5],[p,height+1.101,run*.5],.094,.109,material);
      if(mech){
        b.panel([[p,.146,-run*.5],[p,height+.146,run*.5],[p,height+1.061,run*.5],[p,1.061,-run*.5]],
          0x9cbebd,'glass');
        b.beam([p,.301,-run*.5],[p,height+.301,run*.5],.055,.052,0xf2e5af,'light');
      }
      const col=mech?alu:steel;
      const posts=mech?3:Math.max(3,Math.floor(run/1.197));
      for(let l=0;l<=posts;l++){
        const u=l/posts;
        b.box(p,height*u+.559,run*(u-.5),.067,1.148,.067,col,'metal');
      }
      for(const k of [-1,1]){
        const z=k*(run*.5+pad*.445),y=k<0?0:height;
        b.box(p,y+.631,z,.155,.944,pad*.949,alu,'aluminium');
        b.box(p,y+1.095,z,.159,.098,pad+.035,material,'paint');
        if(mech){
          b.box(p,y+.732,z+k*pad*.474,.124,.108,.066,lime,'light');
          b.ball(p,y+1.079,z+k*pad*.45,.156,.178,.263,black,'paint');
        }
      }
    }
  }
  if(level){
    const text='↑  '+level.id+'   '+level.name;
    const width=Math.min(4.161,Math.max(w,2.541));
    signBox(b,0,2.652,-d*.5-.286,width,.385,text,pi,sign);
    for(const s of [-1,1])b.box(s*w*.48,1.277,-d*.5-.286,.067,2.579,.075,steel,'metal');
  }
  if(height>0)b.contact(0,0,-run*.367,w*1.314,Math.min(d,8.7),.67);
}

function elevator(b,r,layout){
  const delta=(layout.byId.get(r.to)?.y??r.y)-r.y;
  if(Math.abs(delta)>1.3&&b.place?.('ascensor',0,Math.min(0,delta),0,r.liftExit===1?0:pi,{
    alto:Math.abs(delta),ancho:Math.max(1.41,r.w-.16),fondo:Math.max(1.41,r.d-.16)
  })){
    b.contact(0,.004,0,r.w*1.412,r.d*1.412,.72);return;
  }
  const y=(layout.byId.get(r.to)?.y??r.y+3.587)-r.y;
  const lo=Math.min(0,y),hi=Math.max(0,y);
  const h=hi-lo+2.931,w=r.w,d=r.d;
  for(const sx of [-1,1]){
    const x=sx*(w*.5-.089);
    b.wall(x,lo+h*.5,0,d,h,0x81aab1,'glass',sx*pi*.5);
    for(const sz of [-1,1])b.box(x,lo+h*.5,sz*(d*.5-.096),.191,h,.19,steel,'metal');
    b.box(sx*w*.435,lo+h*.5,0,.127,h,.182,alu,'steel');
  }
  span(lo+.41,hi+2.73,2.512,y=>{
    for(const s of [-1,1]){
      b.box(s*(w*.5-.056),y,0,.081,.146,d,alu,'aluminium');
      b.box(0,y,s*(d*.5-.069),w,.147,.106,alu,'aluminium');
    }
  });
  for(const s of [-1,1]){
    const z=s*(d*.5-.04),yaw=s>0?0:pi;
    b.wall(0,lo+h*.5,s*(d*.5-.124),w,h,0x99b0b9,'glass');
    for(const y of [lo,hi]){
      b.box(0,y+1.207,z,Math.min(w-.026,1.93),2.419,.156,0x485365,'steel');
      for(const side of [-1,1])b.box(side*.333,y+1.128,z+s*.082,.647,2.262,.043,silver,'aluminium');
      b.box(.803,y+1.187,z+s*.093,.139,.501,.073,black,'paint');
      b.box(.803,y+1.297,z+s*.143,.088,.083,.034,lime,'light');
      b.sign(0,y+2.612,z+s*.019,Math.min(1.924,w),.318,'Ascensor  ↕',yaw,sign);
    }
  }
  b.box(0,hi+2.917,0,w+.163,.242,d+.162,alu,'aluminium');
}

function fareMachine(b,x,z,yaw=0,rodalies=false){
  const id=rodalies&&b.hasModel?.('expendedora-rodalies')?'expendedora-rodalies':'expendedora-tenfe';
  if(b.place?.(id,x,.006,z,yaw)){
    b.contact(x,.009,z,1.43,1.29,.62);return;
  }
  b.at(x,0,z,yaw,()=>{
    b.box(0,.904,0,.738,1.807,.617,0x655866,'steel');
    b.box(0,.949,.314,.708,1.716,.136,0x8a2453,'paint');
    b.box(0,.341,.401,.664,.386,.088,0x4a424b,'steel');
    b.box(0,1.254,.408,.583,.484,.086,black,'paint');
    b.box(0,1.261,.463,.507,.348,.039,0x81b5be,'light');
    b.sign(0,1.639,.398,.607,.178,'ten fe',0,{style:'logo',bg:'#7e2354',fg:'#faf4f5'});
    b.box(-.086,.86,.406,.362,.069,.153,alu,'metal');
    b.box(.199,.861,.435,.169,.134,.109,0x303743,'paint');
    b.box(0,.438,.461,.469,.071,.046,black,'paint');
    b.box(0,.082,.018,.829,.172,.729,0x514b51,'steel');
    b.contact(0,.009,.139,1.122,1.149,.57);
  });
}

function ticketOffice(b,w,d,r,info=false){
  if(info&&w>=2.06&&b.hasModel?.('mostrador-info')){
    b.place('mostrador-info',0,.006,0,pi);
    b.contact(0,.009,0,2.5,1.26,.59);
    archSign(b,Math.min(w,3.54),2.68,.291,signs.info,teal,ticketSign);
    return;
  }
  if(w<2.8||d<1.88||/automática|máquina/i.test(r.name)){
    const n=clamp(Math.round(w/1.01),1,16);
    for(let i=0;i<n;i++)fareMachine(b,(i-(n-1)*.5)*.949,0,pi,/rodalies/i.test(r.name));
    return;
  }
  const color=info?teal:ruby;
  const booth=Math.min(3.14,d*.779),z=d*.5-booth*.5;
  const count=clamp(Math.floor(w/2.201),1,b.detailed?11:7);
  const span=w/count;
  b.at(0,0,z,0,()=>{
    const back=booth*.5;
    b.box(0,1.516,back,w,3.027,.179,0xcec7b9,'paint');
    b.wall(0,1.711,back-.11,w-.242,1.99,color,'paint',pi);
    b.sign(0,1.869,back-.118,Math.min(3.782,w-.359),.808,info?'i':'ten fe',pi,
      {bg:info?'#17736b':'#862554',fg:'#fffef7',style:info?'text':'logo',fontSize:.926});
    b.box(0,.483,-back+.313,w,.953,.642,info?0x258184:0xbfa484,'paint');
    b.box(0,.131,-back+.241,w,.255,.591,steel,'aluminium');
    b.box(0,.991,-back+.293,w+.145,.116,.856,pearl,'floor');
    b.box(0,2.957,0,w+.279,.187,booth+.411,0xc0bcae,'paint');
    for(let j=0;j<count;j++){
      const x=-w*.5+(j+.5)*span;
      b.box(x-span*.5,1.931,-back+.264,.083,1.869,.082,alu,'steel');
      b.wall(x,1.971,-back+.189,span-.119,1.432,glass,'glass');
      b.box(x+.236,1.267,-back+.627,.467,.368,.082,black,'paint',0,-.124);
      b.box(x+.236,1.066,-back+.61,.343,.066,.242,steel,'metal');
      b.sign(x,2.512,-back+.151,.422,.279,String(j+1).padStart(2,'0'),pi,sign);
      b.box(x,2.815,0,span*.7,.044,.177,light,'light');
    }
    signBox(b,0,2.932,-back-.279,Math.min(w+.061,8.618),.486,info?signs.info:signs.ticket,0,info?ticketSign:purpleSign);
    b.contact(0,.009,-back,w*1.235,1.425,.56);
  });
  if(!info&&w>6&&d>3.1){
    const n=Math.min(3,Math.floor(w/4));
    for(let i=0;i<n;i++)fareMachine(b,w*.5-.521-i*.902,-d*.5+.284,pi);
  }
}

function shop(b,w,d,r,index,rand){
  const cafe=/café|cafeter|bar|restauración/i.test(r.name)||r.kind==='cafe';
  const wc=r.kind==='wc',club=/club|sala|vip/i.test(r.name)||r.kind==='lounge';
  const names=cafe?['Café Exprés','Café de estación','Pan y café']:
    club?['Sala Club']:wc?['Aseos     WC']:['Prensa y libros','Mercado','Viajes','Equipaje'];
  const scheme=cafe?['#713c2c','#a14e2e','#29544d']:club?['#74274d']:wc?['#164258']:
    ['#214562','#32503d','#74294d','#96472e'];
  const n=wc||club?1:clamp(Math.round(w/9.814),1,8);
  const width=w/n,depth=Math.min(d,cafe?6.461:6.16),z=d*.5-depth*.5;
  const h=3.186;
  b.at(0,0,z,0,()=>{
    b.box(0,h*.5,depth*.5,w,h,.157,0xcebda4,'paint');
    b.box(0,h+.016,0,w+.232,.221,depth+.167,0xc6c0b4,'paint');
    b.floor(0,.014,0,w,depth,0xa39178,'floor');
    for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*width;
      const k=(index+j)%names.length;
      const color=scheme[k%scheme.length];
      b.at(x,0,0,0,()=>{
        b.box(0,2.81,-depth*.5,width,.618,.363,color,'paint');
        b.sign(0,2.826,-depth*.5-.191,width*.901,.512,names[k],pi,
          {bg:color,fg:'#fff4d8',fontSize:.636,weight:670});
        for(const s of [-1,1]){
          b.box(s*width*.5,1.591,0,.162,h,depth,0xaf9e87,'paint');
          b.box(s*(width*.5-.141),1.376,-depth*.5,.302,2.739,.404,color,'paint');
        }
        if(wc){
          b.box(0,1.364,-depth*.5+.215,width-.161,2.722,.257,pearl,'paint');
          for(const s of [-1,1]){
            b.box(s*width*.231,1.131,-depth*.5,1.016,2.271,.198,0x555d5d,'paint');
            b.sign(s*width*.231,1.674,-depth*.5-.102,.466,.458,s===1?'M':'H',pi,sign);
          }
          return;
        }
        b.box(0,2.471,-depth*.5,width,.097,.23,0xffedcc,'light');
        const panelWidth=(width-.871)*.324;
        for(const s of [-1,1]){
          const ax=s*(width*.5-.296-panelWidth*.5);
          b.wall(ax,1.298,-depth*.5,panelWidth,2.373,glass,'glass');
          b.box(ax,.121,-depth*.5,panelWidth,.23,.117,alu,'aluminium');
          b.box(s*(width*.5-.296-panelWidth),1.255,-depth*.5,.093,2.488,.113,steel,'metal');
        }
        b.box(0,.51,-depth*.174,width*.718,.982,1.021,cafe?oak:0x777d7d,'paint');
        b.box(0,1.029,-depth*.174,width*.743,.12,1.14,lightOak,'floor');
        b.box(0,.825,-depth*.174-.53,width*.699,.079,.053,light,'light');
        b.box(width*.173,1.268,-depth*.194,.598,.352,.176,black,'paint');
        if(club)bench(b,0,0,depth*.208,0,Math.min(6,Math.floor(width/1.066)),0x744555);
        else if(b.detailed){
          for(let l=0;l<3;l++){
            const y=.831+l*.619;
            b.box(0,y,depth*.5-.461,width-.433,.157,.789,oak,'floor');
            if(width>2.2)centers(-width*.412,width*.412,.447,(q,step)=>{
              const c=rand()>.5?0x9b5938:rand()>.5?0x82967c:0xc6bda8;
              b.box(q,y+.232,depth*.5-.539,step*.744,.316+.154*rand(),.346,c,'paint');
            });
          }
          b.box(0,2.803,0,width*.737,.052,.143,light,'light');
        }
      });
    }
  });
  if(cafe&&d-depth>2.829){
    centers(-w*.5+.69,w*.5-.69,2.918,(x)=>{
      const z=-d*.5+1.568;
      b.column(x,.759,z,.593,.086,oak,'floor');
      b.column(x,.371,z,.066,.744,steel,'metal');
      b.column(x,.043,z,.304,.075,steel,'metal');
      for(const s of [-1,1])bench(b,x+s*.908,0,z,-s*pi*.5,1,0x659387);
    });
  }
}

function entry(b,w,d,r,layout){
  const underground=r.kind==='metro';
  const width=Math.min(Math.max(w,2.31),12.54);
  const n=clamp(Math.round(width/2.836),1,5);
  for(let i=0;i<n;i++){
    const gap=width/n,x=(i-(n-1)*.5)*gap;
    for(const s of [-1,1]){
      const p=x+s*gap*.352;
      b.wall(p,1.306,0,gap*.268,2.613,glass,'glass');
      b.box(p,1.166,0,gap*.282,.101,.054,0xf4eee2,'paint');
      b.box(x+s*gap*.488,1.399,0,.113,2.798,.197,steel,'aluminium');
      b.box(x+s*gap*.251,1.32,0,.064,2.621,.101,alu,'metal');
    }
  }
  b.box(0,2.724,0,width+.268,.289,.389,0x879293,'aluminium');
  b.box(0,3.032,0,width+.679,.123,Math.min(d+1.35,3.49),0x6f8587,'aluminium');
  const label=underground?r.name:shortName(layout.name);
  signBox(b,0,3.355,0,Math.min(Math.max(3.69,width*.911),11.23),.544,label,0,
    underground?{bg:'#be243a',fg:'#ffffff',fontSize:.66}:sign);
  b.floor(0,.015,0,width,Math.min(2.187,d),0x464d4e,'floor');
}
function taxi(b,w,d,r){
  const width=Math.max(2.431,w),bus=r.kind==='bus';
  b.floor(0,.023,0,width,d,0x777c7d,'paint');
  const label=bus?'BUS':'TAXI';
  const asset=({bcn:'taxi-barcelona',mad:'taxi-madrid',sev:'taxi-sevilla',vlc:'taxi-valencia',bil:'taxi-bilbao'})[b.cityCode];
  centers(-width*.5,width*.5,bus?7.53:5.48,(x,step,i,n)=>{
    b.floorLabel(x,.036,0,Math.min(step*.73,4.54),Math.min(d*.423,1.28),label,
      {bg:'#62696c',fg:'#fae29c',fontSize:.661});
    b.floor(x-step*.498,.035,0,.14,d,0xefe484,'paint');
    if(!bus&&asset&&step>4.83&&d>=2.122&&(n===1||i%4!==1)){
      const z=d>4.4?-d*.5+1.54:0;
      b.place?.(asset,x,.049,z+(i%2?.052:-.033),-pi*.5+(i%3-1)*.025);
    }
  });
  b.column(0,1.33,d*.5-.315,.066,2.651,steel);
  signBox(b,0,2.498,d*.5-.315,1.232,.451,bus?'Autobús':'Taxi',0,sign);
}

function liveBoard(b,room,layout,rows,minute) {
  const high=Math.min(room.h-.221,5.689),h=clamp(high*.38,.987,2.147),w=h*2.636;
  const x=0,z=-room.d*.254;
  const p=worldPoint(room,x,z);
  if(layout.features.some(f=>f.level===room.level&&contains(f,p.x,p.z,2.7)))return;
  footprint(b,room,()=>{
    if(b.hasModel?.('teleindicador')&&b.hasModel('reloj-doble')&&room.h>=4.94){
      const h=Math.min(5.33,room.h-.24),w=5.662;
      for(const s of [-1,1])b.box(s*w*.5,h*.5,z,.126,h,.174,steel,'metal');
      b.box(0,h+.062,z,w+.14,.129,.233,steel,'metal');
      b.place('teleindicador',-.619,h,z,pi,{uso:'salidas'});
      b.place('reloj-doble',1.769,h,z,pi);
      return;
    }
    for(const s of [-1,1])b.box(s*w*.409,high*.5,z,.129,high,.177,steel,'metal');
    b.box(0,high-h*.5,z,w+.181,h+.211,.367,black,'metal');
    const text=boardContent(rows,minute);
    for(const s of [-1,1]){
      const a=s<0?pi:0;
      b.sign(0,high-h*.5,z+s*.191,w,h,text,a,{style:'board',bg:'#121c2c',resolution:307});
      b.sign(w*.5+.787,high-.817,z+s*.191,1.173,1.173,String(Math.floor(minute)),a,
        {style:'clock',bg:'#2a3544'});
    }
    b.box(w*.5+.742,high-.817,z,1.384,1.35,.369,navy,'metal');
  });
}

export function fittings(b,layout,level,rows,minute,extra={},baked=false) {
  const random=seeded(layout.id+level.id);
  // The ten surveyed buildings can include their own furnishings. Complete
  // the public services left to the viewer, without rebuilding a whole hall.
  const manual=extra.props?.manualByLevel?.get(level.id)??extra.props?.manual,code=String(layout.id);
  const skip={gate:'torno-paso',check:'escaner-equipajes',ticket:'expendedora-tenfe',info:'mostrador-info',
    escalator:'escalera-mecanica',lift:'ascensor'};
  for(const f of level.features){
    if(extra.travelling&&baked&&(extra.travellingLevel!==level.id||
        !['escalator','stairs','lift','gate'].includes(f.kind)))continue;
    const automatic=code==='60000'&&(['garden','gate','lift','check','taxi'].includes(f.kind)||f.ramp);
    if(!automatic&&manual?.has(f.ramp?'rampa-mecanica':skip[f.kind]))continue;
    if(baked){
      if(!automatic&&!['stairs','escalator','lift','check','ticket','gate'].includes(f.kind)&&
        !(code==='60000'&&f.kind==='info'))continue;
      if(code==='71801'&&['stairs','lift'].includes(f.kind))continue;
    }
    if(f.kind==='garden'){
      if(extra.jardinTropical)gardenPond(b.look,f);
      if(!extra.jardinTropical?.(b,f))tropicalGarden(b,f);
      if(b.look.software)for(const name of ['jardin-hoja','jardin-hoja-recorte']){
        b.look.materials.get(name)?.color.setScalar(1.52);
      }
      continue;
    }
    const lateral=['retail','cafe','lounge','ticket','wc','info','entry','metro','taxi','bus'].includes(f.kind)&&f.d>f.w*1.377;
    const w=lateral?f.d:f.w,d=lateral?f.w:f.d;
    footprint(b,f,()=>b.at(0,0,0,lateral?(f.x<layout.bounds.x?-1:1)*pi*.5:0,()=>{
      switch(f.kind){
        case 'gate':turnstiles(b,f);break;
        case 'check':baggageHall(b,f,code!=='03216');break;
        case 'lift':elevator(b,f,layout);break;
        case 'stairs':case 'escalator':escalator(b,f,layout);break;
        case 'entry':case 'metro':entry(b,w,d,f,layout);break;
        case 'ticket':case 'info':{
          if(baked&&f.kind==='ticket'){
            const n=clamp(Math.floor(w/1.07),1,5);
            for(let i=0;i<n;i++)fareMachine(b,(i-(n-1)*.5)*1.02,0,pi,/rodalies/i.test(f.name));
          }else ticketOffice(b,w,d,f,f.kind==='info');
          break;
        }
        case 'retail':case 'cafe':case 'lounge':case 'wc':shop(b,w,d,f,f.fid,random);break;
        case 'taxi':case 'bus':taxi(b,w,d,f);break;
        default:signBox(b,0,1.493,0,Math.min(w,4.318),.474,f.name,0,sign);
      }
    }));
  }
  if(baked)return;
  const rooms=level.halls.filter(r=>r.style!=='sants-hotel'&&r.style!=='atocha-historic'&&
    r.w>=14&&r.d>=10).sort((a,b)=>b.w*b.d-a.w*a.d);
  for(const [index,r] of rooms.entries()){
    if(!index&&r.h>4.17)liveBoard(b,r,layout,rows,minute);
    const n=Math.min(6,Math.floor(r.w/17));
    const d=Math.min(4,Math.floor(r.d/16));
    if(!n||!d)continue;
    footprint(b,r,()=>{
      for(let i=0;i<n;i++)for(let j=0;j<d;j++){
        const x=r.w*((i+.5)/n-.5),z=r.d*((j+.5)/d-.5);
        const point=worldPoint(r,x,z);
        if(level.features.some(q=>contains(q,point.x,point.z,3.71)))continue;
        if(!index&&Math.abs(z+r.d*.254)<5&&Math.abs(x)<6.31)continue;
        const yaw=i%2?pi:0;
        bench(b,x,0,z,yaw,5,0x485d69);
        if(r.w>38)bench(b,x,0,z+(i%2?.791:-.791),yaw+pi,5,0x49606b);
        if(i%2)bin(b,x+2.171,0,z);
        if(b.detailed&&j===0)poster(b,x-2.379,0,z,yaw);
      }
    });
  }
}
