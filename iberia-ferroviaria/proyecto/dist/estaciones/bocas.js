// Accesos de los planos sin edificio a cota de calle. Las coordenadas de
// cada boca proceden del plano. El mobiliario se interpreta por acceso.
export function tipoBoca(layout,p){
  const k=layout.id,via=p.entry;
  const galeria=k==='78804'&&/Vilanova/.test(via);
  const macizo=k==='78805';
  const mecanica=k==='71802'&&/montaña|Pau Claris/.test(via)
    ||k==='78805'&&/Universitat|Passeig/.test(via)
    ||k==='78804'&&/Nàpols|Flor/.test(via)||k==='78806'&&/Martí/.test(via);
  return {galeria,macizo,mecanica,rodalies:layout.city==='bcn',
    metro:k==='78805'||k==='78806'||k==='78804'||k==='79009'||k==='71802'&&/mar/.test(via)};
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
function poste(b,w,d,style){
  const x=(style.metro?1:-1)*(w/2+.63),z=d/2-.24;
  b.column(x,1.99,z,.077,3.98,alum);
  b.column(x,.22,z,.112,.44,metal);
  b.column(x,.04,z,.2,.08,metal);
  b.contact(x,0,z,1.03,.86);
  const plate=(y,label,color)=>{
    b.box(x,y,z,.754,.734,.18,0x353c3e,'steel');
    for(const s of [-1,1])b.sign(x,y,z+s*.096,.724,.709,label,s===1?0:Math.PI,
      {bg:color,fg:'#ffffff',fontSize:.86,resolution:96});
  };
  plate(3.622,style.metro?'M':'adif',style.metro?'#c32935':'#005952');
  plate(2.875,style.rodalies?'R':'C',style.rodalies?'#e26f1c':'#bd2446');
}
export function detallesBoca(b,p,layout,style){
  const {w,d,drop}=p;
  for(const s of [-1,1])barandilla(b,s*(w/2+.065),d,style.macizo);
  if(style.mecanica)escalera(b,w,d,drop);
  if(style.galeria)pabellon(b,w,d);
  poste(b,w,d,style);
  const z=-d/2;
  b.box(0,1.12,z,w,.075,.075,metal,'steel');
  b.box(0,.52,z,w,1.04,.08,style.macizo?0xc2b39e:0xb6d5dc,style.macizo?'concrete':'glass');
  const label=layout.name.replace(/^Barcelona[- ]/,'');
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
