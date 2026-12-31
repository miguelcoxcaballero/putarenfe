// Tree and scrub profiles drawn locally at the appropriate resolution. The
// lower and upper crown have separate values to keep their form in sunlight.
// Each plant is rooted in the terrain mesh, with a second view near the line.
import * as T from './vendor/three.js';
import {seeded} from './layout.js';

const TAU=Math.PI*2;
function crown(g,r,k){
  const pine=k===1,cypress=k===2,olive=k===3,bush=k===4||k===6,grass=k===5;
  const grey=(v,warm=0)=>'rgb('+Math.round(v+warm)+','+Math.round(v)+','+Math.round(v-warm)+')';
  if(grass){
    for(let i=0;i<147;i++){
      const side=r()-.5,x=128+side*148,h=198*(1-.59*Math.abs(side*2))*(.2+.8*r());
      g.strokeStyle=grey(85+160*r(),9);g.lineWidth=.72+r()*1.38;
      g.beginPath();g.moveTo(x,254);g.quadraticCurveTo(x+side*29,244-h*.53,x+side*71,244-h);g.stroke();
    }
    return;
  }
  const fans=[];
  const twig=(x,y,len,theta,width,depth)=>{
    const nx=x+len*Math.sin(theta),ny=y-len*Math.cos(theta);
    g.strokeStyle=grey(68+r()*37,13);g.lineWidth=width;g.lineCap='round';
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+nx)/2+(r()-.5)*8,(y+ny)/2,nx,ny);g.stroke();
    if(depth>0){
      const q=r()*.33+.27;
      for(const s of [-1,1])twig(nx,ny,len*(.54+r()*.217),
        theta*(olive?.92:.78)+s*q+(r()-.5)*.51,width*.65,depth-1);
    }else fans.push([nx,ny,(.8+.41*r())*(olive?22:bush?24:29)]);
  };
  if(pine||cypress){
    g.fillStyle=grey(82,17);g.beginPath();g.moveTo(122,256);g.lineTo(129,13);g.lineTo(135,256);g.fill();
    for(let i=0;i<71;i++){
      const u=i/71,l=(u*.88+.12)*(cypress?.43:.88),s=i%2?-1:1;
      const x=128+s*l*(r()*.63+.36)*106,y=25+u*(cypress?209:165);
      fans.push([x,y,13+(cypress?.73:1)*u*24]);
      g.strokeStyle='#4b4d40';g.lineWidth=1+u*1.72;g.beginPath();g.moveTo(128,y-16);g.lineTo(x,y);g.stroke();
    }
    if(cypress)for(let i=0;i<43;i++)fans.push([128+46*Math.sin(i)*(1-i/43),230-i*4.77,29-i*.31]);
  }else{
    twig(128,255,bush?62:68,(r()-.5)*.17,olive?18:13,4);
    for(const s of [-1,1]){
      twig(128,bush?234:178,bush?54:51,s*(bush?.96:.92),9,3);
      twig(128,bush?239:192,bush?66:58,s*.57,6,3);
    }
    for(let i=0;i<41;i++){
      const a=TAU*r(),radius=Math.sqrt(r())*89;
      fans.push([128+Math.cos(a)*radius,bush?167+Math.sin(a)*radius*.76:108+Math.sin(a)*radius*.68,
        (olive?15:19)+r()*12]);
    }
  }
  fans.sort((a,b)=>b[1]-a[1]);
  for(const [x,y,size] of fans){
    const value=(245-y)*.34+61+52*r();
    const depth=olive?.71:1;
    g.fillStyle=grey(value*.64);g.beginPath();
    g.ellipse(x,y,size*.93*depth,size*.566*depth,0,0,TAU);g.fill();
    for(let j=0;j<(olive?70:124);j++){
      const a=TAU*r(),q=(.57+r()*.61)*size;
      const px=x+Math.sin(a)*q,py=y+Math.cos(a)*q*.7;
      if(px<4||px>252||py<5||py>252)continue;
      g.fillStyle=grey(Math.min(255,value+(y-py)*1.6+r()*44-9),2);
      const w=.76+r()*(olive?2.16:3.72);
      g.beginPath();g.ellipse(px,py,w,w*(.5+r()*.65),a,0,TAU);g.fill();
    }
  }
}
function foliageTexture(detailed){
  const canvas=document.createElement('canvas'),s=detailed?256:160;
  canvas.width=s*4;canvas.height=s*2;
  const g=canvas.getContext('2d'),r=seeded('ferrocarril flora 8');
  g.scale(s/256,s/256);
  for(let k=0;k<8;k++){
    g.save();g.translate(k%4*256,Math.floor(k/4)*256);
    g.beginPath();g.rect(3,3,250,250);g.clip();
    crown(g,r,k);g.restore();
  }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=detailed?4:1;
  return tex;
}

function cluster(tiles){
  const pos=[],uv=[],color=[],index=[];
  const card=(x,y,z,w,h,ang,k,c)=>{
    const a=pos.length/3,dx=w*.5*Math.cos(ang),dz=w*.5*Math.sin(ang);
    pos.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx,y+h,z+dz,x-dx,y+h,z-dz);
    const ox=k%4*.25,oy=1-Math.floor(k/4)*.5;
    uv.push(ox+.004,oy-.496,ox+.246,oy-.496,ox+.246,oy-.004,ox+.004,oy-.004);
    index.push(a,a+1,a+2,a,a+2,a+3);
    for(let i=0;i<4;i++){
      const scale=i<2?.66:1.41;
      color.push(c.r*scale,c.g*scale,c.b*scale);
    }
  };
  const make=()=>{
    if(!index.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere();
    const m=new T.Mesh(g,tiles);m.name='Vegetación de vía';return m;
  };
  return {card,make};
}

export function verge(look,profile,period,surface,parcel){
  const {terrace,seed,wet,scrub,trees,orchard,season}=profile;
  const r=seeded(seed+'-arboleda');
  const material=new T.MeshBasicMaterial({map:foliageTexture(look.detailed),alphaTest:.382,
    vertexColors:true,side:T.DoubleSide});
  const n=10,blocks=Array.from({length:n},()=>cluster(material));
  const groups=[];
  const put=(x,z,type,h,w,close,tint=1)=>{
    if(z<-.5*period||z>=.5*period)return;
    const block=blocks[Math.min(n-1,Math.floor((z/period+.5)*n))];
    const y=surface(x,z)-h*.029,ang=(r()-.5)*.21;
    const c=new T.Color(type===5?scrub[r()*scrub.length|0]:trees[r()*trees.length|0]);
    c.multiplyScalar((.89+.38*r())*tint*(type===5?1.84:1.29));
    if(season==='otoño'&&type===0&&r()<.32)c.lerp(new T.Color(0xcd773b),.54);
    if(type===1)c.multiplyScalar(.67);
    block.card(x,y,z,w,h,ang,type,c);
    if(close||Math.abs(x)>36)block.card(x,y,z,w*.87,h*(.963+r()*.06),ang+1.48,type,c);
    if(type!==5)parcel.shade(x,z,w,h);
  };
  for(const side of [-1,1]){
    const at=d=>-terrace+side*(terrace+d);
    const count=Math.floor(period*(look.software?.54:1.07));
    for(let i=0;i<count;i++){
      const z=period*(r()-.5),d=5.28+r()**2*8.46;
      const h=.231+r()**2*.72;
      put(at(d),z,5,h,h*1.8,true);
    }
    for(let i=0;i<period/5;i++){
      const h=.75+r()**2*1.69;
      put(at(8.81+r()**2*18.4),period*(r()-.5),r()>.42?4:6,h,h*(1.12+r()),true,.81);
    }
    const rows=Math.floor(period*(wet?.059:.026));
    for(let j=0;j<rows;j++){
      const z=period*(r()-.5),d=16+r()**1.25*173;
      const k=wet?(r()>.65?1:0):r()>.46?3:7,amount=1+(r()*(wet?9:5)|0);
      for(let u=0;u<amount;u++){
        const x=at(d+u*3.13+r()*3);
        const h=(k===3?2.41:4.29)+r()*(wet?9.27:5.44);
        put(x,z+u*(r()-.56)*6.8,k,h,h*(k===1?.59:k===3?1.52:1.11),d<55);
      }
    }
    for(let j=0;j<8;j++){
      const z=(j-4)*period/8+81+r()*31,dist=39+r()*187;
      if(orchard&&r()>.27){
        const h=2.74+r()*.9;
        for(let l=0;l<5;l++)for(let q=0;q<15;q++)
          put(at(dist+l*8.11+q*.4),z+q*7.68+l*.485,3,h+r()*.26,h*1.5,false);
      }else{
        const h=7.8+r()*4.21;
        for(let l=0;l<13;l++)
          put(at(dist+l*4.46),z+l*.794,2,h+r()*1.62,h*.44,false,.83);
      }
    }
    for(let j=0;j<(wet?8:4);j++){
      const z=period*(r()-.5),d=118+r()*146;
      for(let l=0;l<68;l++){
        const x=at(d+l*1.57+r()*24),h=7+r()*8;
        put(x,z+r()*63,r()<.6?1:0,h,h*.91,false);
      }
    }
  }
  for(const block of blocks){const q=block.make();if(q)groups.push(q)}
  const base=new T.Color();
  return {groups,day(daylight,cloud){
    material.color.copy(base).multiplyScalar((.103+daylight*.891)*(1-cloud*.264));
  }};
}
