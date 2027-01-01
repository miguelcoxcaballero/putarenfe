import {posicionPlano} from './curva.js';
import * as T from './vendor/three.js';
import {Batch} from './geometry.js';
import {construirTaller} from './taller.js';

// Los materiales y los mapas pertenecen al visor que los abre. Los lienzos se
// generan en local y no requieren texturas externas ni una captura de pantalla.
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function surface(kind){
  const c=document.createElement('canvas'),r=random(228);
  const N=c.width=c.height=kind==='paving'?512:256;
  const g=c.getContext('2d');
  const paint=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const grad=(x,y,u,v,stops)=>{
    const l=g.createLinearGradient(x,y,u,v);
    for(const [a,b] of stops)l.addColorStop(a,b);
    return l;
  };
  if(kind==='bloom'||kind==='shade'||kind==='shadow'||kind==='lamp'){
    const a=kind==='shadow'?g.createLinearGradient(0,0,N,0):
      g.createRadialGradient(N/2,N/2,0,N/2,N/2,N/2);
    a.addColorStop(0,'#ffffff');a.addColorStop(.38,kind==='lamp'?'#ffffff4d':'#ffffff8a');
    a.addColorStop(.73,'#ffffff1d');a.addColorStop(1,'#ffffff00');
    paint(0,0,N,N,a);
  }else if(kind==='day'){
    // Patio a contraluz tras el portón: arboleda, tapia del depósito,
    // postes, balasto y salida de los carriles sobre traviesas.
    const path=(x,y,u,v,w,color)=>{
      g.lineWidth=w;g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    };
    const leaf=(x,y,d,c)=>{
      g.fillStyle=c;g.beginPath();g.arc(x,y,d,0,Math.PI*2);g.fill();
    };
    paint(0,0,N,N,grad(0,0,0,195,[[0,'#c7e1fb'],[.59,'#eff7ff'],[1,'#fffae8']]));
    for(let i=0;i<32;i++){
      const x=r()*N,y=101+r()*59;
      for(let j=0;j<20;j++)leaf(x+32*r(),y+34*r(),3+r()*8,'#c1c18a');
    }
    for(const [x,y,size] of [[11,135,44],[83,122,63],[185,134,48],[226,146,56],[137,153,25]]){
      path(x-1,188,x+3,y,4,'#736856');
      for(let j=0;j<33;j++){
        const a=r()*Math.PI*2,d=Math.sqrt(r())*size;
        const u=x+Math.sin(a)*d,v=y+Math.cos(a)*d*.65;
        path(x+2,159,u,v,.71,'#766853');
        leaf(u,v+6,10,'#898b5b');
        for(let k=0;k<95;k++){
          const f=r()*Math.PI*2,q=Math.sqrt(r())*15;
          const h=q*Math.cos(f);
          const shade=h>0?['#6d7955','#999c63','#c3be62']:['#bcb765','#d7c979','#e3d18a'];
          leaf(u+q*Math.sin(f),v+h*.85,.45+r()*1.97,shade[Math.floor(r()*3)]);
        }
      }
    }
    paint(0,170,N,24,'#dcd5c3');paint(0,170,N,3,'#f6efe0');
    for(let i=0;i<10;i++)paint(i*32,171,2,26,'#aaa293');
    paint(0,191,N,65,grad(0,192,0,256,[[0,'#ebd9b4'],[1,'#9b9285']]));
    for(let i=0;i<1726;i++)paint(r()*N,192+r()*64,1+r()*2,1,r()<.5?'#5e54443a':'#efe2c639');
    for(let i=0;i<40;i++){
      const k=1/(1+i*.192),w=112*k;
      paint(135-k*7-w*.5,190+63*k,w,4*k,'#7c7568');
    }
    for(const s of [-1,1]){
      const x=128+s*35;
      path(135,190,x,256,3,'#65564c');path(135,190,x-1,256,1,'#fff5d5');
    }
    paint(32,59,3,136,'#737570');
    path(34,81,172,80,2,'#645f56');path(35,68,85,81,1.66,'#756b5a');
    path(104,80,126,167,.62,'#75695f');path(104,103,127,175,.75,'#746a5d');
    paint(0,0,N,N,'#fffff425');
  }else if(kind==='roof'){
    for(let i=0;i<N;i+=5){
      paint(i,0,3,N,'#f1ede9');paint(i+3,0,1,N,'#a39c99');paint(i+4,0,1,N,'#dcd5cf');
    }
    paint(0,0,N,N,grad(0,0,0,N,[[0,'#160d0a68'],[.07,'#261e1815'],[.8,'#261e180a'],[1,'#140c0a55']]));
  }else if(kind==='wall'){
    paint(0,0,N,N,grad(0,0,0,N,
      [[0,'#938c88'],[.118,'#e3dfdd'],[.42,'#fff8ed'],[.74,'#e5e0dc'],[1,'#7f7974']]));
    for(const i of [0,N/2,N]){
      paint(i,0,1,N,'#685d545b');
      for(const q of [-1,1])paint(i,0,q*19,N,grad(i,0,i+q*19,0,[[0,'#46363565'],[1,'#674c3500']]));
    }
    for(const y of [65,84,108,205])paint(0,y,N,1,'#4c45452d');
    for(let i=0;i<86;i++)paint(r()*N,240,r()*3,15-r()*35,'#59464011');
  }else if(kind==='window'){
    paint(0,0,N,N,grad(0,0,0,N,[[0,'#bdc9dc'],[.11,'#ebf3ff'],[.74,'#ffffff'],[1,'#c0c6d6']]));
  }else if(kind==='pit'){
    paint(0,0,N,N,grad(0,0,0,N,[[0,'#4f4739'],[.23,'#d1b988'],[.33,'#f4e3c2'],[.94,'#665640'],[1,'#302b26']]));
    for(let i=0;i<152;i++)paint(r()*N,0,r()*4,r()*N,'#33261c15');
    for(let i=0;i<N;i+=64)paint(i,0,1,N,'#19110c59');
  }else if(kind==='safety'){
    paint(0,0,N,N,'#fffffc');
    for(let i=0;i<1730;i++)paint(r()*N,r()*N,1+r()*5,1+r()*2,r()>.6?'#61584f':'#a3988e');
  }else if(kind==='paving'){
    // Cemento bruñido con poros, rayones, marcas de ruedas y juntas de retracción.
    paint(0,0,N,N,'#e6e5e4');
    for(let i=0;i<2050;i++){
      const x=r()*N,y=r()*N;
      g.beginPath();g.ellipse(x,y,1+r()*23,1+r()*9,r()*2,0,6.29);
      g.fillStyle=r()<.5?'#231d1c09':'#ffffff21';g.fill();
    }
    for(let i=0;i<1520;i++)paint(r()*N,r()*N,.3+r()*1.27,r()*12,'#42362b22');
    for(let i=0;i<11;i++){
      const x=r()*N;
      for(let j=0;j<6;j++)paint(x+r()*12,r()*N,1+r()*3,45+r()*72,'#1616100e');
    }
    for(let k=0;k<N;k+=N/2){
      paint(0,k,N,1.35,'#7f7975');paint(0,k+1.35,N,1,'#fffdf9');
      paint(k,0,1.35,N,'#847d76');paint(k+1.35,0,1,N,'#fffdf9');
    }
  }
  if(!['bloom','shade','shadow','day','lamp'].includes(kind)){
    const img=g.getImageData(0,0,N,N),a=img.data;
    const k=kind==='paving'||kind==='pit'?42:kind==='safety'?33:11;
    for(let i=0;i<a.length;i+=4){
      const t=k*(r()+r()-1);
      a[i]+=t;a[i+1]+=t;a[i+2]+=t;
    }
    g.putImageData(img,0,0);
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  if(!['bloom','shade','shadow','day','lamp'].includes(kind)){
    const [w,h]={paving:[6.5,6.5],pit:[3,1.65],roof:[3.5,6],window:[6,2.12],
      wall:[6,6.575],safety:[.125,3]}[kind];
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(1/w,1/h);
  }
  return map;
}

// Relieve periódico de poca amplitud. El brillo se rompe en los poros sin
// distorsionar el reflejo al desplazarse por el pasillo de revisión.
function relief(){
  const n=256,r=random(81),data=new Uint8Array(4*n*n);
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    data[k]=128+Math.round(52*(r()-.5)+18*Math.cos(x*Math.PI/16));
    data[k+1]=128+Math.round(48*(r()-.5)+12*Math.sin(y*Math.PI/4)+9*Math.cos((y+x)*Math.PI/8));
    data[k+2]=data[k+3]=255;
  }
  const t=new T.DataTexture(data,n,n,T.RGBAFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1/3,1/3);t.anisotropy=4;
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}

// Planos de reflexión del paño lateral y de las dos aguas. No se captura otro
// fotograma de la escena. El rayo reflejado en cada fragmento se cruza con
// esos planos, así la imagen de cerchas y ventanas viaja sobre la chapa al
// girar y sigue siendo utilizable sin iluminación global.
function reflector(roof){
  const c=document.createElement('canvas'),N=c.width=512;
  c.height=256;
  const g=c.getContext('2d');
  const paint=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const glow=(x,y,r,col)=>{
    const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,col);a.addColorStop(1,'#ffb66500');
    paint(x-r,y-r,2*r,2*r,a);
  };
  if(roof){
    paint(0,0,N,256,'#52483f');
    for(let i=0;i<512;i+=8)paint(i,0,2,256,'#37302c');
    for(const s of [-1,1]){
      const x=256+s*63;
      paint(x-18,0,36,256,'#a8cdff');paint(x-1,0,2,256,'#1c344b');
      for(let j=0;j<10;j++)paint(x-19,j*25.6,38,2,'#192e42');
      for(const i of [1,5,7])paint(256+s*i*28,0,3,256,'#272728');
      for(const q of [-1,1]){
        g.beginPath();g.moveTo(x-q*52,0);g.lineTo(x+q*52,128);
        g.strokeStyle='#18252e';g.lineWidth=1.35;g.stroke();
      }
      for(const y of [64,192])for(const x of [256+s*21,256+s*157]){
        glow(x,y,19,'#ffcd81');
        paint(x-6,y-4,12,8,'#fff9e0');
      }
    }
    for(const y of [0,128])paint(0,y,N,6,'#162b40');
  }else{
    paint(0,0,N,256,'#5d5754');paint(0,15,N,53,'#bfdbfc');
    for(let i=0;i<32;i++)paint(i*16,15,2,53,'#293440');
    for(const y of [14,39,68,76,82,123,128,134])paint(0,y,N,3,'#22272c');
    paint(0,193,N,63,'#302825');
    for(let i=0;i<4;i++){
      const x=i*128;
      paint(x,0,9,256,'#0e293f');paint(x+11,205,20,36,'#102b44');
      glow(x+64,149,25,'#ffc471');paint(x+50,148,30,3,'#fff8dd');
    }
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}

function sunBand(){
  const S=T.TSL,p=posicionPlano();
  const phase=p.z.sub(p.y.mul(.176)).sub(p.x.mul(.543)).sub(17.44);
  const slit=S.smoothstep(.32,1.51,phase.abs()).oneMinus().mul(S.smoothstep(.018,.19,phase.add(.223).abs()));
  const beams=slit.mul(.94).add(S.smoothstep(.6,3.8,phase.abs()).oneMinus().mul(.19));
  const mask=S.smoothstep(-.4,.32,p.y).mul(S.smoothstep(3.1,4.6,p.y).oneMinus());
  return S.vec3(.68,.375,.148).mul(mask).mul(beams);
}
function reflection(roof,wall,finish){
  const S=T.TSL,p=posicionPlano(),view=S.cameraPosition.sub(p).normalize();
  const floor=finish==='floor',glass=finish==='glass';
  const n=floor?S.normalWorld:S.normalWorldGeometry;
  const ray=S.reflect(view.negate(),n);
  const ceiling=S.float(9.92).sub(p.y).div(ray.y.max(.01));
  const side=S.float(9.18).sub(p.x.mul(ray.x.sign())).div(ray.x.abs().max(.01));
  const a=p.add(ray.mul(ceiling)),b=p.add(ray.mul(side));
  const bias=glass?.68:floor?2.45:3.47;
  const rt=S.texture(roof,S.vec2(a.x.div(18.36).add(.5),a.z.div(12))).bias(bias).rgb;
  const wt=S.texture(wall,S.vec2(b.z.div(24),b.y.div(9.42).clamp(.05,.98))).bias(bias).rgb;
  const image=S.mix(wt,rt,S.smoothstep(-.06,.06,side.sub(ceiling)));
  const fresnel=n.dot(view).abs().oneMinus().clamp(0,1).pow(4);
  if(floor){
    const glare=(center,k)=>{
      const d=ray.x.mul(p.x.sign()).add(center).mul(k);
      return d.mul(d).negate().exp();
    };
    const glow=S.vec3(.62,.752,.97).mul(glare(.047,17))
      .add(S.vec3(.94,.472,.134).mul(glare(.146,54).add(glare(.187,78).mul(.38))));
    const sheen=S.smoothstep(1.7,2.4,p.x.abs()).mul(fresnel.mul(.88).add(.121));
    return image.mul(.38).add(glow.mul(ray.y.mul(-2.87).exp())).mul(sheen).add(sunBand());
  }
  const sheen=glass?fresnel.mul(.245).add(.235):fresnel.mul(.245).add(.031);
  const highlights=(glass?image.mul(image).mul(1.34):image).mul(sheen);
  const light=glass?sunBand().mul(.296):sunBand().mul(S.materialColor.rgb);
  return highlights.add(light);
}

// La composición crea lotes al acercarse a otro coche. Sólo vestimos los que
// entran por primera vez y devolvemos sus materiales originales al salir al
// trayecto o cruzar al interior. Las texturas de librea nunca se modifican.
function paintTrain(optics,lighting){
  const coated=new Map(),initial=new Map();
  let active,lastSize;
  function show(train,on){
    if(!train?.userData.addon)return;
    const size=train.children.length;
    if(active===on&&lastSize===size)return;
    active=on;lastSize=size;
    for(const o of train.children){
      const base=initial.get(o.material)||o.material;
      if(!base||!['Tren carroceria','Tren vidrio'].includes(base.name))continue;
      if(!on){o.material=base;continue}
      // En la 253 la luna es casi vertical. La fuente del portón se
      // reflejaba dos veces, tapando hasta las escobillas. Conservamos
      // el reflejo de la nave calculado desde la posición de la cámara.
      if(base.name==='Tren vidrio'&&train.userData.model==='s253'&&!coated.has(base)){
        const paint=new T.MeshBasicNodeMaterial({name:base.name,transparent:true,
          opacity:.981,depthWrite:base.depthWrite,side:base.side});
        paint.colorNode=T.TSL.vec3(.007,.013,.024).add(reflection(...optics,'glass').mul(lighting.mul(.41)));
        coated.set(base,paint);initial.set(paint,base);
      }
      if(!coated.has(base)){
        const glass=base.name==='Tren vidrio';
        const paint=base.isMeshPhysicalMaterial?new T.MeshPhysicalNodeMaterial():new T.MeshStandardNodeMaterial();
        paint.copy(base);
        paint.emissiveNode=reflection(...optics,glass?'glass':'paint').mul(lighting);
        if(!glass){
          const S=T.TSL;
          const shade=S.smoothstep(.35,1.9,posicionPlano().y);
          let color=S.materialColor;
          if(train.userData.model==='etr1000'&&base.map){
            // Igual que capot() en la fototeca, fundir la costura del atlas
            // entre frente y costado sólo en el retorno inferior del ETR.
            const p=S.positionGeometry,z=posicionPlano().z;
            const tip=z.min(S.float(train.userData.length).sub(z));
            const uv=S.vec2(S.float(3840).sub(p.x.mul(128)).div(4096),
              S.float(4.30).sub(p.y.max(.31)).mul(128/3584));
            const blend=S.float(.86).sub(tip).div(.6).clamp(0,1).mul(S.float(.73).sub(p.y).div(.12).clamp(0,1));
            color=S.mix(color,S.texture(base.map,uv),blend);
            paint.emissiveNode=paint.emissiveNode.mul(.68);
          }
          paint.colorNode=color.mul(shade.mul(.736).add(.522));
        }
        if(glass){
          paint.color.setHex(0x090f17);paint.opacity=.978;paint.roughness=.207;paint.envMapIntensity=.092;
        }else if(train.userData.model==='etr1000'){
          paint.color.multiplyScalar(1.027);paint.roughness=.594;
          paint.clearcoat=.128;paint.clearcoatRoughness=.311;
          paint.specularIntensity=.287;paint.envMapIntensity=.447;
        }else{
          paint.roughness=.481;paint.clearcoatRoughness=.239;
        }
        coated.set(base,paint);initial.set(paint,base);
      }
      o.material=coated.get(base);
    }
  }
  function release(train){
    show(train,false);
    for(const m of coated.values())m.dispose();
    coated.clear();initial.clear();active=lastSize=undefined;
  }
  return {show,release};
}

function finishes(look,optics,lighting){
  const basic={vertexColors:true,side:T.DoubleSide},face={...basic,toneMapped:false};
  const get=kind=>{
    const key='Taller · '+kind;
    if(look.materials.has(key))return look.materials.get(key);
    let m;
    switch(kind){
      case 'neon':
        m=new T.MeshBasicMaterial({...face,color:new T.Color().setScalar(1.42)});break;
      case 'window':case 'day':
        m=new T.MeshBasicMaterial({...face,map:surface(kind),fog:kind!=='day'});break;
      case 'lamp':
        m=new T.MeshBasicMaterial({...face,map:surface(kind),depthWrite:false,transparent:true,
          blending:T.AdditiveBlending,side:T.FrontSide});break;
      case 'shade':case 'shadow':case 'bloom':
        m=new T.MeshBasicMaterial({...face,map:surface(kind),transparent:true,depthWrite:false,
          polygonOffset:true,polygonOffsetFactor:-.4,polygonOffsetUnits:-1,
          opacity:kind==='bloom'?.38:kind==='shade'?.84:.74,
          ...(kind==='bloom'&&{blending:T.AdditiveBlending})});
        m.userData.order=1;break;
      case 'paving':
        m=new T.MeshStandardNodeMaterial({...basic,map:surface(kind),roughness:.36,metalness:.095,
          normalMap:relief(),normalScale:new T.Vector2(.286,.232)});
        m.color.multiplyScalar(.314);
        m.emissiveNode=reflection(...optics,'floor').mul(lighting);break;
      case 'wall':case 'pit':case 'safety':case 'roof':
        m=new T.MeshStandardNodeMaterial({...basic,map:surface(kind),roughness:kind==='safety'?.38:.77,
          metalness:kind==='roof'?.15:.04});
        if(kind==='wall'){
          const S=T.TSL,p=posicionPlano();
          const d=p.z.add(p.y.mul(1.48)).sub(26.146);
          const edge=S.smoothstep(3.82,5.1,p.y).mul(S.smoothstep(6,6.58,p.y).oneMinus());
          const shaft=S.smoothstep(.24,1.46,d.abs()).oneMinus().mul(S.smoothstep(.04,.31,d.add(.316).abs()));
          const soft=shaft.add(S.smoothstep(.75,2.1,d.abs()).oneMinus().mul(.12));
          m.emissiveNode=S.vec3(.047,.042,.038).add(S.vec3(1.54,.808,.274).mul(edge).mul(soft));
        }
        if(kind==='roof')m.emissive.setHex(0x342d2a);
        break;
      default:
        m=new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='steel'?.383:.563,
          metalness:kind==='steel'?.38:.086});
    }
    m.name=key;m.userData.noCast=true;
    look.materials.set(key,m);return m;
  };
  return {detailed:look.detailed,mat:get,geo:shape=>look.geo(shape)};
}

// Cada lote conserva un solo dibujo. Al cruzar un pórtico se actualiza sólo
// el prefijo de instancias que aún cabe ver a través de la nave. Los carriles,
// los cerramientos y las tuberías continuas conservan siempre su longitud.
function visibleBays(roots,layout){
  const batches=[];
  for(const root of roots)root.traverse(m=>{
    if(!m.isInstancedMesh||m.count<66)return;
    const matrix=m.instanceMatrix.array.slice(),color=m.instanceColor.array.slice();
    const far=new Float32Array(m.count);
    for(let i=0,k=0;i<far.length;i++,k+=16){
      const size=Math.hypot(...matrix.subarray(k,k+12));
      far[i]=size>20?Infinity:size<.19?39:size<.6?61:97;
    }
    batches.push({m,matrix,color,far});
  });
  let last;
  return camera=>{
    const p=camera.position,station=Math.round(p.z/layout.bay);
    const range=Math.max(Math.abs(p.x),p.y,layout.z0-p.z,p.z-layout.z1);
    const tier=range>72?2:range>32?1:0,key=station*3+tier;
    if(key===last)return;
    last=key;
    const z=station*layout.bay;
    for(const {m,matrix,color,far} of batches){
      const out=m.instanceMatrix.array,tints=m.instanceColor.array;
      let count=0;
      for(let i=0;i<far.length;i++){
        if(tier===2?far[i]<97:tier===1?far[i]<61:Math.abs(matrix[i*16+14]-z)>far[i])continue;
        out.set(matrix.subarray(i*16,i*16+16),16*count);
        tints.set(color.subarray(i*3,i*3+3),3*count);
        count++;
      }
      m.count=count;m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  };
}

// Corte longitudinal visto desde el exterior. Se mantienen los arranques de
// cercha y el ala inferior del pilar del lado opuesto al observador.
function sectionFrames(look,sections,shed,{edge,z0,z1,bay}){
  for(const s of [-1,1]){
    const b=new Batch(look,'Sección de pórticos');
    for(let z=z0;z<z1+.1;z+=bay){
      const x=s*edge;
      b.beam([x,8.514,z],[s*7.126,8.871,z],.081,.21,0x235b84,'enamel');
      b.beam([x,8.638,z],[s*7.126,8.995,z],.196,.071,0x143756,'enamel');
      b.beam([x-s*.31,7.844,z],[s*7.151,8.929,z],.141,.163,0x164974,'enamel');
    }
    const group=b.finish();
    sections[s>0?'rightFrame':'leftFrame']=group;shed.add(group);
  }
}

function slab(b,{edge,z0,z1},train){
  const length=z1-z0,z=(z0+z1)/2;
  // Sombra del bastidor sobre los dos carriles, también en equipos sin
  // mapas de sombras. Se desvanece en los extremos bajo los carenados.
  const strip=(lo,hi,l,h)=>b.floor(0,.004,(lo+hi)/2,3.246,hi-lo,0x170f0b,
    'shadow',[[h,0],[h,1],[l,1],[l,0]]);
  strip(-.16,1.49,1,.21);
  strip(1.49,train-1.49,.21,.21);
  strip(train-1.49,train+.16,.21,1);
  for(const s of [-1,1]){
    b.box(s*(edge-.107),-.867,z,.214,1.66,length,0x98928a,'enamel');
    b.box(s*edge,-.226,z,.064,.369,length,0x42545d,'enamel');
    b.box(s*edge,-.055,z,.087,.038,length,0xc3b8a5,'steel');
    b.box(s*edge,-1.521,z,.071,.286,length,0x454951,'enamel');
    const uv=s>0?[[0,0],[1,0],[1,1],[0,1]]:[[1,0],[0,0],[0,1],[1,1]];
    b.floor(s*(edge+1.68),-1.719,z,3.54,length,0x2d251e,'shadow',uv);
    for(const t of [z0,z1]){
      const x=s*(edge+1.625)/2,w=edge-1.625;
      b.box(x,-.865,t,w,1.66,.08,0x948f88,'enamel');
      b.box(x,-.218,t,w,.364,.099,0x495960,'enamel');
      b.box(x,-1.524,t,w,.287,.104,0x43484d,'enamel');
    }
  }
}

// Cada puesto tiene el carro a la izquierda del pilar. En el primer pilar
// eso lo dejaría al otro lado de la puerta, fuera del corte de la maqueta.
class SideBatch extends Batch{
  wall(x,y,z,w,h,color,material,...args){
    if(material==='wall')this.start=z-w/2;
    super.wall(x,y,z,w,h,color,material,...args);
  }
  put(shape,m,color,material){
    if(m.elements[14]<this.start-.001)return;
    super.put(shape,m,color,material);
  }
  panel(points,color,material,uv){
    if(points.every(p=>p[2]<this.start))return;
    super.panel(points,color,material,uv);
  }
}

// El halo se apoya en los centros de las bombillas del modelo. Así no se
// añaden faros a coches que carecen de ellos ni se pinta sobre la textura.
function lamps(look){
  const mesh=new T.InstancedMesh(look.geo('plane'),look.mat('lamp'),12);
  mesh.name='Ópticas de testera';mesh.frustumCulled=false;mesh.renderOrder=6;
  mesh.visible=false;
  const cache=new WeakMap(),matrix=new T.Matrix4(),local=new T.Matrix4();
  const point=new T.Vector3(),scale=new T.Vector3(),color=new T.Color(),eye=new T.Vector3();
  function bulbs(geo){
    if(cache.has(geo))return cache.get(geo);
    const centers=[],positions=geo.attributes.position;
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i);
      const q=centers.find(e=>e.p.distanceToSquared(point)<.017);
      if(q)q.p.lerp(point,1/++q.n);
      else centers.push({p:point.clone(),n:1});
    }
    cache.set(geo,centers);return centers;
  }
  function show(train,camera,enabled){
    mesh.visible=false;
    if(!enabled||!camera||!train?.userData.addon)return;
    const end=train.userData.length,back=camera.position.z>end;
    if(!back&&camera.position.z>0||camera.position.z<-37||camera.position.z>end+37)return;
    const name=back?'Tren piloto':'Tren faro';
    let count=0;
    for(const o of train.children){
      if(!o.visible||o.material?.name!==name||!o.isInstancedMesh||!o.material.emissiveIntensity)continue;
      for(let j=0;j<o.count;j++){
        o.getMatrixAt(j,local);
        for(const q of bulbs(o.geometry)){
          if(q.n<5||count>=12)continue;
          point.copy(q.p).applyMatrix4(local);
          eye.subVectors(camera.position,point);
          if(eye.lengthSq()>1300)continue;
          eye.normalize();
          const face=Math.max(0,back?eye.z:-eye.z);
          if(face<.36)continue;
          point.addScaledVector(eye,.044);
          scale.setScalar(back?.284:.366);
          matrix.compose(point,camera.quaternion,scale);
          mesh.setMatrixAt(count,matrix);
          mesh.setColorAt(count++,color.setHex(back?0xff2010:0xffc36c).multiplyScalar(face*.98));
        }
      }
    }
    if(!count)return;
    mesh.visible=true;mesh.count=count;
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  return {mesh,show};
}

// La losa apoya sobre un ciclorama continuo. Este sombreado sólo queda a
// la vista al sacar la cámara de la nave o levantar la cubierta.
function ground(look){
  const S=T.TSL,p=posicionPlano(),origin=S.uniform(0),d=S.uniform(10);
  const x=p.x.sub(1.27).abs().sub(9.23),z=p.z.sub(origin).abs().sub(d);
  const shadow=x.max(z).max(0).mul(-.35).exp().mul(.48);
  const falloff=S.smoothstep(0,1.22,p.x.abs().add(p.z.sub(origin).abs().mul(.65)).div(d.add(48)));
  const c=S.mix(S.vec3(.796,.773,.731),S.vec3(.554,.586,.608),falloff);
  const m=new T.MeshBasicNodeMaterial({fog:false,toneMapped:false});
  m.colorNode=c.mul(shadow.oneMinus());m.userData.noCast=true;
  m.name='Taller · ciclorama';look.materials.set(m.name,m);
  return layout=>{origin.value=(layout.z0+layout.z1)/2;d.value=(layout.z1-layout.z0)/2;return m};
}

export function taller(look){
  const backdrop=new T.Group(),shed=new T.Group();
  backdrop.name='Foso de inspección';shed.name='Nave de mantenimiento';
  const optics=[reflector(true),reflector(false)],lighting=T.TSL.uniform(1);
  const surfaceLook=finishes(look,optics,lighting),finish=paintTrain(optics,lighting),floor=ground(look);
  let length=0,gauge=0,layout,cull,lights,sections={};
  function resize(m,g){
    if(g===gauge&&Math.abs(length-m)<1.5)return;
    const stock=new Set(look.geometry.values());
    for(const root of [backdrop,shed]){
      root.traverse(o=>{
        if(o.isInstancedMesh)o.dispose();
        if(o.geometry&&!stock.has(o.geometry))o.geometry.dispose();
      });
      root.clear();
    }
    length=m;gauge=g;
    const batches={},base=new Batch(surfaceLook,'Banco de trabajo');
    layout=construirTaller(base,length,gauge,false,k=>{
      const Type=k==='left'||k==='right'?SideBatch:Batch;
      return batches[k]=new Type(surfaceLook,k);
    });
    slab(base,layout,length);
    backdrop.add(base.finish());
    sections={};
    for(const [k,b] of Object.entries(batches))shed.add(sections[k]=b.finish());
    sectionFrames(surfaceLook,sections,shed,layout);
    lights=lamps(surfaceLook);shed.add(lights.mesh);
    // Suelo de continuidad para las vistas abiertas y para la cámara exterior.
    const extra=new Batch(look,'Fondo de exposición');
    const r=Math.max(380,length*1.72),z=length*.5,cyclorama=floor(layout);
    extra.floor(0,-1.732,z,r*2,r*2,0xffffff,cyclorama);
    for(let i=0;i<48;i++){
      const p=a=>[r*Math.cos(a*Math.PI/24),z+r*Math.sin(a*Math.PI/24)];
      const [x0,z0]=p(i),[x1,z1]=p(i+1);
      extra.panel([[x0,-2,z0],[x1,-2,z1],[x1,r*1.5,z1],[x0,r*1.5,z0]],0xffffff,cyclorama);
    }
    backdrop.add(extra.finish());
    cull=visibleBays([backdrop,shed],layout);
  }
  function eye(camera){
    if(!camera)return;
    cull(camera);
    const {x,y,z}=camera.position;
    const side=layout.edge-1.42,front=layout.z0+1.54,back=layout.z1-1.54;
    sections.right.visible=x<side;
    sections.left.visible=x>-side;
    sections.front.visible=z>front;
    sections.back.visible=z<back;
    // Dejar paso antes de alcanzar el gancho sobre la vía.
    const headroom=Math.min(5.72,4.96+Math.max(0,Math.abs(x)-1.4)*.31);
    sections.roof.visible=Math.abs(x)<side&&z>front&&z<back&&y<headroom;
    sections.rightFrame.visible=sections.right.visible&&!sections.roof.visible;
    sections.leftFrame.visible=sections.left.visible&&!sections.roof.visible;
    // En composición larga, el siguiente pórtico cierra el fondo a ras de
    // vía. Si se mira a lo largo de los carriles, la visual tarda más en
    // cruzar el eje y el portón retrocede hasta el extremo de la nave.
    const along=58*Math.abs(camera.matrixWorld.elements[8])-Math.abs(x);
    const inset=sections.roof.visible?
      Math.min(1,(headroom-y)*.65,(side-Math.abs(x))*.67,Math.max(0,along*.33)):0;
    sections.back.position.z=Math.min(0,Math.max(z,17)+58-layout.z1)*inset;
    sections.front.position.z=Math.max(0,Math.min(z,length-17)-58-layout.z0)*inset;
  }
  function light(scene){
    if(!scene?.fog)return;
    const inside=shed.visible&&sections.left.visible&&sections.right.visible&&sections.roof.visible;
    scene.fog.color.setHex(inside?0x515e72:0xe3e0da);
    if(!inside)return;
    scene.fog.near=Math.max(15,scene.fog.near*.6);
    scene.fog.far=Math.max(169,scene.fog.far);
  }
  return {backdrop,shed,resize,eye,light,
    show(train,camera,outside){
      const p=camera?.position;
      const inside=p&&Math.abs(p.x)<1.511&&p.y<4.3&&p.z>=0&&p.z<=length;
      lighting.value=shed.visible&&!outside?1:0;
      const enabled=!outside&&!inside;
      finish.show(train,enabled&&(shed.visible||train?.userData.model==='etr1000'));
      lights.show(train,camera,enabled&&shed.visible);
    },
    release:finish.release,
    dispose(train){finish.release(train);for(const t of optics)t.dispose()}
  };
}
