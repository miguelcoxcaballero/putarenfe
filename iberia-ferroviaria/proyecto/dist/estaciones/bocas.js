// Accesos de los planos sin edificio a cota de calle. Las coordenadas de
// cada boca proceden del plano. El mobiliario se interpreta por acceso.
export function tipoBoca(layout,p){
  const k=layout.id,via=p.entry;
  const galeria=k==='78804'&&/Vilanova/.test(via);
  const macizo=k==='78805';
  const mecanica=k==='71802'&&/montaña|Pau Claris/.test(via)
    ||k==='78805'&&/Universitat|Passeig/.test(via)
    ||k==='78804'&&/Nàpols|Flor/.test(via)||k==='78806'&&/Martí/.test(via);
  return {galeria,macizo,ballena:k==='18101'&&/Sol/.test(via),caja:k==='18001',mecanica,rodalies:layout.city==='bcn',
    metro:k==='18101'||k==='18002'||k==='78805'||k==='78806'||k==='78804'||k==='79009'||k==='71802'&&/mar/.test(via)};
}
const metal=0x465152,alum=0x9ca7a9;
function barandilla(b,x,d,macizo){
  if(macizo){
    b.box(x,.554,0,.265,1.1,d,0xc3b39e,'concrete');
    b.box(x,1.117,0,.31,.079,d+.05,0xb7aa96,'concrete');
    for(let i=1;i<d;i+=1.02)b.box(x,.56,d/2-i,.27,1.02,.014,0x817566);
  }else{
    b.box(x,.638,0,.05,.97,d,0xb6d5dc,'glass');
    b.box(x,1.12,0,.078,.073,d,metal,'steel');
    const count=Math.ceil(d/1.53);
    for(let j=0;j<=count;j++)b.box(x,.65,-d/2+j*d/count,.056,1.053,.066,metal,'steel');
  }
  b.contact(x,.01,0,.72,d*1.25,.78);
}
function escalera(b,w,d,drop){
  const front=d/2-1.2,back=-d/2,x=w/2-.91;
  // La escalera fija y la mecánica comparten el desnivel y el desembarco.
  // Los peldaños dentados se superponen a la rampa común.
  const n=Math.ceil(drop/.17),step=(front-back)/n;
  for(let i=0;i<n;i++){
    const z=back+step*(i+.5),y=-drop*(1-i/n)+.016;
    b.box(x,y,z,1.16,.025,step,0x555f60,'steel');
    b.box(x,y+.018,z-step*.43,1.16,.016,.027,0xe6be52);
    for(const s of [-1,1])b.box(x+s*.557,y+.018,z,.023,.016,step,0xe5bd43);
  }
  for(const s of [-1,1]){
    const a=x+s*.634;
    b.beam([a,.4-drop,back],[a,.4,front],.114,.947,0xa2c8ce,'glass');
    b.beam([a,.08-drop,back],[a,.08,front],.16,.425,alum,'steel');
    b.tube([a,.954-drop,back],[a,.954,front],.055,0x1d2527);
    b.tube([a,.954,front],[a,.954,front+.375],.055,0x1d2527);
    b.box(a,.486,front+.124,.128,.86,.54,0x9ac4c3,'glass');
    b.box(a,.132,front+.26,.212,.274,.83,alum,'steel');
    for(let j=0;j<9;j++){
      const point=i=>[a,.619+.335*Math.cos(Math.PI*i/9),front+.375+.335*Math.sin(Math.PI*i/9)];
      b.tube(point(j),point(j+1),.054,0x1d2527);
    }
  }
  b.box(x,.032,front+.354,1.133,.06,.667,alum,'steel');
  for(let j=-5;j<=5;j++)b.box(x+j*.093,.064,front+.354,.009,.007,.603,0x676e70);
}
function pabellon(b,w,d){
  const r=w*.5+.35;
  b.box(0,3.54,0,2*r+.56,.29,d+.78,0x313236,'steel');
  for(const s of [-1,1]){
    b.box(s*r,1.73,0,.059,3.48,d+.22,0x93aeb0,'glass');
    b.box(s*(r-.26),3.37,0,.137,.085,d-.23,0xfff0cc,'light');
    for(let i=0;i<=Math.ceil(d/.58);i++){
      const z=-d/2+i*d/Math.ceil(d/.58);
      b.box(s*(r+.09),1.956,z,.34,3.91,.121,i%2?0xa13d39:0x863539,'paint');
    }
    b.box(s*r,1.74,d/2,.204,3.48,.24,0x463537,'steel');
  }
}
// Sol. Cúpula acristalada de dos lomos sobre la escalera, con la boca al frente.
function ballena(b,w,d){
  const L=d+13,N=14,M=10,pecho=.9;
  // Perfil: la joroba grande junto a la boca y una pequeña en la cola.
  const medio=u=>u<.66?4.5-.9*(u/.66)**2:3.6*Math.sqrt(Math.max(0,1-((u-.66)/.34)**2))*.94+.2;
  const alto=u=>u<.66?5.7*Math.cos(u*1.25)+.25:3.5*Math.sqrt(Math.max(0,1-((u-.72)/.3)**2))+.3;
  const P=(i,j)=>{const u=i/N,a=Math.PI*j/M;return [medio(u)*Math.cos(a),pecho+(alto(u)-pecho)*Math.sin(a)**.86,d/2-.5-u*L];};
  for(let i=0;i<N;i++){
    for(let j=0;j<M;j++){
      const a=P(i,j),c=P(i+1,j),e=P(i+1,j+1),f=P(i,j+1);
      b.panel([a,c,e,f],j>1&&j<M-2?0x3f6f92:0x9fb9bd,'glass');
      b.beam(a,f,.1,.1,0x8b8a80,'steel');b.beam(a,c,.07,.07,0x8b8a80,'steel');
    }
    // Zócalo de granito que sigue el contorno.
    for(const j of [0,M]){const a=P(i,j),c=P(i+1,j);b.beam([a[0],.45,a[2]],[c[0],.45,c[2]],.5,.9,0x77706a,'concrete');}
  }
  const z=d/2-.5;
  for(let j=0;j<M;j++)b.beam(P(0,j),P(0,j+1),.34,.34,0x7b776c,'steel');
  b.box(0,3.05,z,2*medio(0)-.4,.85,.5,0x6d685f,'metal');
  b.sign(0,3.05,z+.27,2.2,.56,'SOL',0,{bg:'#6d685f',fg:'#e9e4d8',fontSize:.8,weight:700});
  b.sign(-3.1,3.05,z+.27,.6,.56,'M',0,{bg:'#c32935',fg:'#ffffff',fontSize:.8});
  b.sign(3.1,3.05,z+.27,.6,.56,'C',0,{bg:'#bd2446',fg:'#ffffff',fontSize:.8});
  for(const s of [-1,1]){b.box(s*3.72,1.5,z,1.2,3,.42,0x756f65,'metal');b.box(s*(w/2+.09),1.5,z,.16,3,.3,0x8f8b80,'steel');}
}
// Recoletos. Caja de vidrio verdoso con cubierta oscura y el nombre al costado.
function cajaVidrio(b,w,d,nombre){
  const r=w/2+.42,H=3;
  b.box(0,H+.3,0,2*r+.5,.62,d+.7,0x3a3f41,'metal');b.box(0,H-.03,0,2*r,.06,d,0xe8e9e4,'paint');
  for(let i=-1;i<=1;i++)b.box(0,H-.08,i*d*.3,.2,.05,d*.22,0xfff3da,'light');
  for(const s of [-1,1]){
    b.box(s*r,.24,0,.4,.48,d+.3,0xc9c2b2,'concrete');b.box(s*r,H/2+.2,0,.05,H-.4,d,0x6f9088,'glass');
    for(let i=0;i<=4;i++)b.box(s*r,H/2,-d/2+i*d/4,.1,H,.1,0x3a3f41,'steel');
    b.sign(s*(r+.05),1.6,0,d*.62,.9,nombre.toUpperCase(),s*Math.PI/2,{bg:'#54706a',fg:'#eef2ee',fontSize:.8,weight:600});
  }
  b.box(0,H/2,-d/2-.05,2*r,H,.06,0x6f9088,'glass');
  b.sign(0,H+.3,d/2+.37,2*r-.5,.46,nombre,0,{bg:'#9a9fa0',fg:'#ffffff',fontSize:.74});
}
function poste(b,w,d,style){
  const x=(style.metro?1:-1)*(w/2+.63),z=d/2-.24;
  b.column(x,1.99,z,.077,3.98,alum);
  b.column(x,.22,z,.112,.44,metal);
  b.column(x,.04,z,.2,.08,metal);
  b.contact(x,0,z,1.03,.86);
  const plate=(y,label,color)=>{
    b.box(x,y,z,.754,.734,.18,0x353c3e,'steel');
    for(const s of [-1,1])b.sign(x,y,z+s*.096,.724,.709,label,s===1?0:Math.PI,
      {bg:color,fg:'#ffffff',fontSize:label.length>2?.5:.86,resolution:96});
  };
  plate(3.622,style.metro?'M':'admin',style.metro?'#c32935':'#005952');
  plate(2.875,style.rodalies?'R':'C',style.rodalies?'#e26f1c':'#bd2446');
}
export function detallesBoca(b,p,layout,style){
  const {w,d,drop}=p;
  for(const s of [-1,1])barandilla(b,s*(w/2+.065),d,style.macizo);
  if(style.mecanica)escalera(b,w,d,drop);
  if(style.galeria)pabellon(b,w,d);
  const corto=layout.name.replace(/^(Barcelona|Madrid)[- ]/,'');
  if(style.ballena){ballena(b,w,d);return;}
  if(style.caja)cajaVidrio(b,w,d,corto);
  poste(b,w,d,style);
  const z=-d/2;
  b.box(0,1.12,z,w,.075,.075,metal,'steel');
  b.box(0,.52,z,w,1.04,.08,style.macizo?0xc2b39e:0xb6d5dc,style.macizo?'concrete':'glass');
  const label=corto;
  const x=style.galeria?d/2+.33:z+.145,y=style.galeria?3.16:.738;
  b.box(0,y,x,w,.706,.1,0x172327);
  b.sign(0,y,x+.056,w-.063,.645,label,0,{bg:'#18282f',fg:'#ffffff',fontSize:.635,resolution:96});
  b.box(0,y-.358,x+.028,w-.067,.035,.057,0xffedcf,'light');
  // Sumidero en la coronación y franja táctil previa a la primera huella.
  const length=style.mecanica?w-1.79:w-.22;
  const mid=(length-w)/2+.11;
  b.box(0,.014,d/2-.084,w,.025,.13,metal,'steel');
  for(let i=.05;i<w;i+=.095)b.box(i-w/2,.028,d/2-.084,.019,.009,.128,alum,'steel');
  for(let i=.06;i<length;i+=.095)for(const j of [-1,0,1]){
    b.column(mid+i-length/2,.016,d/2-.97+.083*j,.022,.012,0xf5c758,'paint');
  }
}

// Plaza de Cataluña, lado de Passeig de Gràcia. El hueco se calcula en
// surfacePlan sobre el mismo eje que la puerta del vestíbulo subterráneo.
export function ascensorCalle(b,p){
  const {w,d,drop}=p;
  const alto=4.18,f=d/2,l=w/2,chapa=0x766f61,cristal=0x96afa6;
  b.floor(0,-drop,0,w,d,0x697070,'steel');
  b.box(0,alto+.062,0,w+.18,.135,d+.19,metal,'steel');
  b.box(0,alto-.05,0,w+.075,.082,d+.08,alum,'aluminium');
  for(const s of [-1,1]){
    b.box(s*l,-drop/2-.06,0,.15,drop,d,0xb7b2a1,'concrete');
    b.box(s*(l-.21),(alto-drop)/2,-.18,.081,alto+drop,.09,metal,'steel');
    b.tube([s*.47,-drop,0],[s*.47,alto-.16,0],.024,metal);
    b.at(s*l,0,0,s*Math.PI/2,()=>{
      b.wall(0,alto/2,0,d,alto,cristal,'glass');
      for(const x of [-f,0,f])b.box(x,alto/2,0,.077,alto,.091,chapa,'metal');
      for(const y of [.22,2.77,3.98])b.box(0,y,0,d,.093,.092,chapa,'metal');
      for(const [j,g,c] of [[-1,'M','#bc2430'],[1,'R','#de7627']])
        b.sign(j*.519,3.373,.062,.987,1.005,g,0,{bg:c,fg:'#ffffff',fontSize:.87});
    });
  }
  b.box(0,(alto-drop)/2,-f,w,alto+drop,.094,chapa,'metal');
  b.box(0,-drop/2,f,w,drop,.12,0xaaa696,'concrete');
  b.box(0,3.284,f,w,1.78,.105,chapa,'metal');
  for(const side of [-1,1]){
    b.box(side*w*.387,1.213,f,w*.226,2.426,.124,chapa,'metal');
    b.box(side*w*.134,1.176,f,w*.257,2.352,.08,0xb8b8b2,'aluminium');
    b.box(side*w*.134,1.433,f+.05,w*.196,1.066,.027,0x526561,'metal');
    b.box(side*w*.134,1.433,f+.068,w*.169,1.011,.019,cristal,'glass');
  }
  b.box(0,2.64,f+.06,w,.463,.084,0x242729,'metal');
  b.sign(0,2.588,f+.112,w-.099,.278,'Plaça de Catalunya',0,{bg:'#ece6d8',fg:'#202525',fontSize:.737});
  b.sign(-.67,2.793,f+.112,.761,.113,'L1    R1  R3  R4',0,{bg:'#292a27',fg:'#ffdb9e',weight:700});
  b.box(-w*.372,1.155,f+.08,.173,.407,.07,0x433f37,'steel');
  b.tube([-w*.372,1.143,f+.1],[-w*.372,1.143,f+.134],.04,0xc3dfb7,'light');
  b.floor(0,.01,f+.51,1.51,.49,0xdec792,'concrete');
  if(b.detailed)for(let i=-8;i<=8;i++)for(let j=-2;j<=2;j++)
    b.column(i*.081,.017,f+.51+j*.079,.023,.014,0xd7b569,'paint');
}
