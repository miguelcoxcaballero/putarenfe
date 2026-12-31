// A continuous demonstration landscape. It is never sold as the surveyed
// track alignment. Climate, altitude and date guide the palette and relief.
// Orthogonal strips are narrow near the safety fence and widen at the ridge.
import * as T from './vendor/three.js';
import {clamp,seeded} from './layout.js';
import {verge} from './roadside.js';

const period=1620,TAU=Math.PI*2;
const {sin,cos,abs,min,max}=Math;
const cycles=z=>z*TAU/period;
const ramp=t=>{const x=clamp(t,0,1);return x*x*(3-2*x)};
const colors={
  sierra:{
    name:'Sierras del interior',trees:[0x63814d,0x637854,0x749357,0x556b44],
    scrub:[0xccb567,0x8c954a,0x9a8b4b],crops:[0xaeae67,0x9ba962,0x839856,0xbbaf76,0x86904f,0x798550]
  },
  north:{
    name:'Campiña atlántica',trees:[0x799654,0x61a055,0x608953,0x829e4a],
    scrub:[0xb6b651,0x81963b,0xaaa23e],crops:[0x9bb557,0x8dae65,0x759d4d,0xadc56e,0x819f4a,0x86a455]
  },
  inland:{
    name:'Meseta cerealista',trees:[0x8c9452,0x8da05a,0x6a8255,0xa4a757],
    scrub:[0xe2be69,0xb6a460,0xd7b26b],crops:[0xd6ac60,0xe2b963,0xb8a253,0xbaa171,0xaaa053,0xd8bc75]
  },
  mediterranean:{
    name:'Huerta mediterránea',trees:[0x839445,0x788c43,0x708d4a,0x9baa52],
    scrub:[0xd9bb55,0xb3aa62,0x97a342],crops:[0xbda667,0xb7af54,0x90ad63,0xe1b365,0xbd904c,0x7f9e48]
  },
  olive:{
    name:'Olivares y secano',trees:[0x829461,0x929e70,0x7c895e,0x869553],
    scrub:[0xd7af52,0xc0ad61,0xbcb057],crops:[0xca9f62,0xcda161,0xb5975a,0x9f984a,0xb79165,0xcea462]
  }
};

export function countryside(settings){
  const lat=+settings.lat||40.46,lon=Number.isFinite(+settings.lon)?+settings.lon:-3.24;
  const height=Number.isFinite(+settings.altitude)?Math.max(0,+settings.altitude):595;
  const month=Number(String(settings.date).slice(5,7))||6;
  const season=month<3||month===12?'invierno':month<6?'primavera':month<9?'verano':'otoño';
  const hints=[settings.origin,settings.destination].join(' ').toLowerCase();
  const fallback=!Number.isFinite(+settings.lat);
  const wet=lat>42.73||(lat>41.8&&lon<-7)||fallback&&/oviedo|coruña|gijón|santander|bilbao|vigo/.test(hints);
  const coast=height<310&&lon>-1.9||fallback&&/valència|murcia|alicante|vinaròs/.test(hints);
  const high=height>843||lat>42.62&&height>465;
  const south=lat<38.48||fallback&&/sevilla|granada|málaga|jaén/.test(hints);
  const key=high?'sierra':wet?'north':coast?'mediterranean':south?'olive':'inland';
  const seed='paisaje-'+key+'-'+lat.toFixed(2)+'-'+lon.toFixed(2);
  return {...colors[key],wet,high,season,orchard:coast||south,key,seed,height,
    snow:!!settings.snow&&height>450,marker:16+Math.floor(seeded(seed+' PK')()*348)};
}
function elevation(terrace,scale,phase){
  return (x,z)=>{
    const d=abs(x+terrace)-terrace;
    const t=cycles(z),side=x>0?1:-1;
    const quiet=smoothShoulder(d);
    const hills=.57*sin(t*3+phase+d*.009)+.36*cos(t*5-d*.007)+.137*sin(t*7+d*.046);
    const far=.82*sin(t+d*.006+side)+.43*sin(t*2+d*.004+phase)+.12*cos(t*11+d*.016);
    return quiet+ramp((d-8)/31)*(.43*sin(t*17+x*.103)+.34*sin(t*8+x*.136)+1.16*hills)+
      ramp((d-48)/369)*(4.1+(11.1+scale*.67)*hills)+
      ramp((d-159)/780)*scale*(1.12+.526*far+.19*hills);
  };
}
function smoothShoulder(d){
  return -.56-ramp((d-4.9)/2.94)*1.017-.215*ramp((d-8.6)/2.61);
}
function surfaceMesh(profile,ground,surface,range,divisions){
  const {terrace,crops,season,snow,wet,high}=profile;
  const palette=crops.map(c=>new T.Color(c));
  const greens=new T.Color(0x89ae58),frost=new T.Color(0xe4e9ec);
  const front=new T.Color(),field=new T.Color(),side=new T.Color();
  const positions=[],indices=[],colors=[],uv=[];
  const dist=[0,5.02,6.12,7.77,9.3,11.3,14,18,22,27,34,41,49,58,68,79,91,105,
    121,139,159,181,205,231,259,291,326,364,405,451,502,558,620,689,766,856,962,1080,1218,1371,1550];
  const row=dist.length;
  for(const s of [-1,1]){
    let start=positions.length/3;
    for(let i=0;i<=divisions;i++){
      const z=range[0]+(range[1]-range[0])*i/divisions,t=cycles(z),j=i+start/row;
      for(let k=0;k<row;k++){
        const d=dist[k],x=-terrace+s*(terrace+d),y=surface(x,z);
        const dir=abs(x)*.01837+.174*sin(t*2+abs(x)*.007)+.063*sin(t*3);
        const across=(t+Math.PI)*9/TAU+.234*cos(x*.0217)+s*18;
        const gx=Math.floor(dir),gz=Math.floor(across);
        const cell=(gz*19+gx*11+23*s+500)%palette.length;
        field.copy(palette[cell]);
        if(season==='primavera'||season==='invierno'&&!wet)field.lerp(greens,season==='primavera'?.59:.31);
        if(k<6)field.lerp(side.set(0xb9ae8f),max(.04,.77-k*.141));
        if(high||wet)field.multiplyScalar(.9+.12*sin(x*.016+t));
        const hedgerow=dir%1<.041&&d>21||across-Math.floor(across)<.022&&d>140;
        const scale=.937+.077*sin(t*47+x*.141)+.082*cos(t*18+x*.481)-.31*Number(hedgerow);
        front.copy(field).multiplyScalar(scale);
        if(snow)front.lerp(frost,.83+.069*sin(x+t*40));
        colors.push(front.r,front.g,front.b);
        positions.push(x,y,z);uv.push(x,z);
        if(i&&k){
          const q=j*row+k,b=q-row-1;
          if(s>0)indices.push(b,b+row,q,b,q,b+1);
          else indices.push(b,q,b+row,b,b+1,q);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,ground);
  mesh.receiveShadow=true;mesh.name='Relieve junto a la línea';return mesh;
}

function massifs(profile){
  const g=new T.Group();
  const palettes=[];
  const r=seeded(profile.seed+'-sierra');
  for(let k=0;k<3;k++){
    const count=540,radius=1300-k*174,rows=10;
    const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false});
    const p=[],col=[],ix=[],a0=r()*5;
    for(let i=0;i<=count;i++){
      const a=i/count*TAU;
      const rough=cos(a*3+a0)*.35+sin(a*7+a0)*.291+sin(a*21+k)*.111+
        cos(a*47)*.067+cos(a*87+a0)*.041+sin(a*155)*.011+sin(a*241-a0)*.008;
      const h=max(22,(1+rough)*(profile.high?205:profile.wet?139:93)*(1-k*.26));
      const shade=.91+.047*sin(a*22)+.081*cos(a*57+.34)+.079*sin(a*29+a0);
      for(let j=0;j<rows;j++){
        const t=j/(rows-1),y=t*(h+12)-12;
        const face=cos(a*39+2.7*t)+.64*sin(a*66-4*t)+.41*sin(a*138+5*t);
        const distance=radius-(1-t)*(89+face*16);
        p.push(Math.cos(a)*distance,y,Math.sin(a)*distance);
        const tone=(.94+.107*shade+(.072+.039*k)*face*t)*(1-.139*k);
        const c=new T.Color(profile.wet?0x7f9497:0x929eab).multiplyScalar(tone);
        c.lerp(new T.Color(0xc5c7be),.46*(1-t));
        if(profile.snow&&y>178)c.lerp(new T.Color(0xe1e6e9),ramp((y-178)/48)*.82);
        col.push(c.r,c.g,c.b);
        if(i&&j){
          const v=i*rows+j,b=v-rows-1;
          ix.push(b,b+rows,v,b,v,b+1);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(ix);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    const rock=new T.Mesh(geo,material);
    g.add(rock);palettes.push(material);
  }
  return {group:g,day(d,cloud){
    for(const material of palettes)material.color.setScalar((.048+.95*d)*(1-cloud*.38));
  }};
}

// Draw parcel borders and canopy occlusion once in terrain coordinates, not
// as a screen-space filter. Texture density stays constant as the train moves.
function fieldSheet(profile,detailed){
  const width=708,canvas=document.createElement('canvas'),s=detailed?1.52:1;
  canvas.width=Math.round(1024*s);canvas.height=Math.round(2048*s);
  const g=canvas.getContext('2d',{alpha:false}),r=seeded(profile.seed+'-parcelas');
  g.fillStyle='#f9f9f9';g.fillRect(0,0,canvas.width,canvas.height);
  g.setTransform(canvas.width/width,0,0,canvas.height/period,canvas.width/2,canvas.height/2);
  for(const sign of [-1,1]){
    g.save();
    g.translate(-profile.terrace,0);g.scale(sign,1);g.translate(profile.terrace,0);
    for(let edge=11;edge<width*.5;){
      const w=14+r()**1.34*72;
      for(let z=-period*.5-50;z<period*.5;){
        const d=23+r()*118,t=r();
        g.save();
        g.beginPath();g.rect(edge,z,w,d);g.clip();
        g.fillStyle=t>.65?'rgba(181,151,131,.59)':t>.34?'rgba(108,150,87,.44)':'rgba(242,218,180,.28)';
        g.fillRect(edge,z,w,d);
        g.beginPath();
        for(let l=-w;l<d+w;l+=1.38+r()*.88){
          const a=t>.56?.734:-.385;
          g.moveTo(edge,z+l);g.lineTo(edge+w,z+l+w*a);
        }
        g.strokeStyle='rgba(62,60,34,.21)';g.lineWidth=.597;g.stroke();
        g.strokeStyle='rgba(72,90,54,.43)';g.lineWidth=.94;
        g.strokeRect(edge,z,w,d);
        g.restore();z+=d;
      }
      edge+=w;
    }
    // Narrow maintenance trail and wheel marks immediately outside the fence.
    for(const delta of [-.67,.67]){
      g.beginPath();
      for(let i=0;i<401;i++){
        const x=12.3+delta+sin(i*TAU/40)*.623+cos(i*TAU/50)*.926,z=period*(i/400-.5);
        if(i)g.lineTo(x,z);else g.moveTo(x,z);
      }
      g.strokeStyle='#c9bfb7';g.lineWidth=.535;g.stroke();
    }
    g.fillStyle='rgba(72,59,46,.31)';g.fillRect(5,-period*.5,1.05,period);
    g.restore();
  }
  const shadow=document.createElement('canvas');shadow.width=shadow.height=64;
  const q=shadow.getContext('2d'),gradient=q.createRadialGradient(32,32,1,32,32,31);
  gradient.addColorStop(0,'rgba(22,27,23,.81)');
  gradient.addColorStop(.54,'rgba(22,27,23,.57)');gradient.addColorStop(1,'rgba(33,34,32,0)');
  q.fillStyle=gradient;q.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);map.flipY=false;map.anisotropy=detailed?8:2;
  return {map,width,shade(x,z,w,h){
    if(Math.abs(x)>width*.5-15)return;
    g.save();g.translate(x,z);g.rotate(-.43);
    g.drawImage(shadow,-w*.5,-w*.58,w+h*.814,w*1.16);
    g.drawImage(shadow,-w*.32,-w*.32,w*.64,w*.64);g.restore();
  }};
}
function turf(look,parcel){
  const material=new T.MeshStandardNodeMaterial({roughness:.966,vertexColors:true,side:T.DoubleSide});
  const S=T.TSL,coord=S.uv(),weight=S.uniform(0);
  const map=new T.TextureLoader().load(new URL('./textures/grass_ground_diff_1k.jpg',import.meta.url).href,
    t=>{if(look.disposed)t.dispose();else{weight.value=1;look.invalidate()}});
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=look.detailed?8:3;
  const albedo=S.texture(map,coord.mul(S.vec2(.184,293/period))).rgb;
  const detail=albedo.mul(S.vec3(2.16,2.52,3.54)).clamp(.321,1.64);
  const large=S.texture(map,coord.mul(S.vec2(.016,29/period))).r.mul(1.38).add(.321);
  const a=coord.mul(S.vec2(1/parcel.width,1/period)).add(.5);
  const mask=S.texture(parcel.map,a).rgb;
  const ground=S.mix(S.vec3(1),detail.mul(large),weight);
  material.colorNode=ground.mul(mask).mul(.964);
  material.addEventListener('dispose',()=>{map.dispose();parcel.map.dispose()});
  return material;
}

export function landscape(look,profile){
  const {terrace}=profile;
  const scale=profile.high?126:profile.wet?78:profile.orchard?44:23;
  const phase=seeded(profile.seed+'-topografia')()*TAU;
  const parcel=fieldSheet(profile,look.detailed),ground=turf(look,parcel);
  const relief=elevation(terrace,scale,phase);
  const flora=verge(look,profile,period,relief,parcel);
  const ranges=10,blocks=[];
  for(let k=0;k<ranges;k++){
    const a=period*(k/ranges-.5);
    const land=surfaceMesh(profile,ground,relief,[a,a+period/ranges],look.detailed?34:20);
    blocks.push(land);
  }
  const horizon=massifs(profile);
  const group=new T.Group(),tiles=[];
  group.name=profile.name;
  for(let j=-1;j<=1;j++){
    const tile=new T.Group();
    for(const m of [...blocks,...flora.groups]){
      const q=j===0?m:m.clone();
      q.matrixAutoUpdate=false;tile.add(q);
    }
    group.add(tile);tiles.push(tile);
  }
  group.add(horizon.group);
  return {
    group,tiles,
    move(distance,camera){
      const eye=camera.position;
      const disp=distance-Math.round((distance-eye.z)/period)*period;
      for(let j=0;j<3;j++){
        const tile=tiles[j],z=disp+(j-1)*period;
        tile.position.z=z;
        tile.visible=Math.abs(z-eye.z)<period*.5+1310;
      }
      horizon.group.position.set(eye.x,0,eye.z);
    },
    day(sun,cloud){horizon.day(sun,cloud);flora.day(sun,cloud)}
  };
}
