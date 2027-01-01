// León · antigua estación del Norte. Huellas OSM 47131378 y 1446635685,
// alzados aproximados con la vista de calle (2026) y las tomas de la
// Fototeca del Ferrocarril. Las vías pasantes discurren bajo esta plaza.
import {paired} from '../../../estaciones/structure.js';

import {streetLevel} from '../../../estaciones/subsuelo.js';

export const codigos=['15100'];
const hierro=0x9d3e37,oxido=0x642e2d,piedra=0xe6e1d1,revoco=0xbcbba7,
      basamento=0x8c877d,bronce=0x3b4141,cristal=0x506969;
const vano=22.8,mitad=vano/2,alero=10.05,subida=4.75;
const canto=x=>alero+subida*(1-Math.abs(x)/mitad);

function cercha(b,z,extremo){
  const perfil=(x1,y1,x2,y2,w,color=hierro,d=w)=>b.beam([x1,y1,z],[x2,y2,z],w,d,color);
  perfil(-mitad,alero,mitad,alero,.31,hierro,.38);
  for(const s of [-1,1]){
    const x=s*mitad;
    perfil(0,canto(0),x,alero,.25);
    perfil(x,0,x,alero,.29,hierro,.34);
    perfil(x,alero-1.6,x*.85,alero,.156);
    b.box(x,.4,z,.58,.8,.58,basamento,'concrete');
    for(let i=0;i<8;i++){
      const a=i*x/8,c=(i+1)*x/8;
      if(i||s===1)perfil(a,alero,a,canto(a),i?.085:.216);
      perfil(a,alero,c,canto(c),.073,oxido);
      if(extremo)perfil(a,canto(a),c,alero,.066);
      if(extremo&&i<7)perfil(a,canto(a)-.36,c,canto(c)-.36,.055);
    }
  }
}

function marquesina(b,d){
  const f=d/2;
  for(let i=0;i<=10;i++)cercha(b,i*d/10-f,i===0||i===10);
  for(const s of [-1,1]){
    const x=s*mitad;
    const ancho=Math.hypot(mitad,subida);
    b.box(x/2,alero+subida/2+.18,0,ancho+.42,.18,d+.37,0x899393,'metal',0,0,-s*Math.atan2(subida,mitad));
    b.box(x,alero,0,.32,.42,d+.42,hierro,'metal');
    for(let i=1;i<8;i++){
      const a=x*i/8;
      b.box(a,canto(a)-.109,0,.122,.201,d+.11,oxido,'steel');
      if(b.detailed)b.box(a,canto(a)+.32,0,.04,.055,d+.3,0xadb3ae,'metal');
    }
    for(let i=0;i<10;i++){
      const a=i*d/10-f,c=(i+1)*d/10-f;
      b.box(x,alero-.71,(a+c)/2,.197,.167,c-a,oxido,'metal');
      for(let j=0;j<12;j++){
        const y=k=>alero-(k%2?.71:.04);
        b.beam([x,y(j),a+j*d/120],[x,y(j+1),a+(j+1)*d/120],.068,.068,hierro);
      }
    }
  }
  b.box(0,canto(0)+.29,0,.375,.145,d+.39,0x777878,'metal');
}

// El arco es un hueco real en la pared. La carpintería queda retranqueada.
function arco(b,x,abierto){
  const radio=1.018,y=3.06,n=14;
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,c=(i+1)*Math.PI/n;
    const punto=t=>[x+radio*Math.cos(t),y+radio*Math.sin(t),.077];
    const p=punto(a),q=punto(c);
    b.beam(p,q,.205,.317,piedra,'paint');
    b.panel([q,p,[p[0],4.24,0],[q[0],4.24,0]],revoco);
    b.panel([[x,y,-.089],[p[0],p[1],-.089],[q[0],q[1],-.089]],cristal,'glass');
    if(i%2===0)b.beam([x,y,-.065],[p[0],p[1],-.065],.029,.039,bronce);
  }
  for(const s of [-1,1])b.box(x+s*radio,y/2,.076,.202,y,.33,piedra);
  b.box(x,y,.031,radio*2,.104,.265,piedra);
  if(!abierto){
    b.box(x,1.52,-.092,1.89,3.04,.04,bronce);
    b.wall(x,1.64,-.064,1.71,2.50,cristal,'glass');
    b.box(x,1.58,-.021,.067,2.86,.084,piedra);
  }
}

function hastial(b){
  b.box(0,5.975,0,8.52,3.59,.44,revoco);
  b.box(0,2.16,0,3.51,4.32,.428,revoco);
  for(const s of [-1,1]){
    b.box(s*4.014,2.16,0,.515,4.32,.435,revoco);
    b.box(s*4.067,4,.167,.33,8,.433,piedra);
    arco(b,s*2.761,false);
    b.box(s*2.76,6.167,.23,1.37,2.52,.184,piedra);
    b.box(s*2.76,6.167,.332,1.06,2.167,.075,bronce);
    b.wall(s*2.76,6.166,.379,.934,2.025,cristal,'glass');
    b.box(s*2.76,6.599,.395,1.078,.081,.069,piedra);
    b.box(s*2.76,5.045,.332,1.537,.153,.326,piedra);
    b.beam([0,9.33,.142],[s*4.22,7.823,.142],.219,.44,piedra,'paint');
    b.panel([[0,7.71,0],[s*4.25,7.71,0],[0,9.294,0]],revoco);
    b.box(s*4,8.124,0,.35,.876,.452,piedra);
  }
  for(const y of [4.51,7.623,7.903])b.box(0,y,.057,8.88,.18,.84,piedra);
  b.box(0,.35,.079,3.6,.7,.413,basamento);
  b.box(0,6.175,.275,2.184,.716,.145,piedra);
  b.sign(0,6.185,.361,1.961,.531,'LEÓN',0,{fg:'#f0ead4',bg:'#383d3a',fontSize:.76});
  b.box(0,8.639,.234,1.85,1.779,.29,piedra);
  b.tube([0,8.621,.382],[0,8.621,.464],.664,basamento,'metal','wheel');
  b.tube([0,8.621,.469],[0,8.621,.514],.546,0xf5eddc,'paint','wheel');
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.cos(a),y=Math.sin(a);
    b.beam([.419*x,8.621+.419*y,.524],[.503*x,8.621+.503*y,.524],.028,.027,bronce);
  }
  b.beam([0,8.62,.525],[.267,8.842,.525],.052,.06,bronce);
  b.beam([0,8.62,.542],[-.17,9.049,.542],.044,.05,bronce);
}

function pabellon(b,d){
  const f=d/2;
  for(const s of [-1,1]){
    b.at(0,0,s*f,s===1?0:Math.PI,()=>hastial(b));
    b.box(s*2.135,8.469,0,4.725,.21,d+.31,0x766861,'paint',0,0,-s*.335);
    b.at(s*4.22,0,0,s*Math.PI/2,()=>{
      b.box(0,5.91,0,d,3.48,.326,revoco);
      for(const y of [4.5,7.5])b.box(0,y,.098,d,.219,.633,piedra);
      const paso=d/19;
      for(let i=-9;i<=9;i++){
        const x=i*paso;
        const acceso=Math.abs(i)<2;
        if(!acceso){
          b.box(x,2.098,0,paso,4.196,.29,revoco);
          b.box(x,.415,.071,paso,.83,.31,basamento);
          b.box(x,2.63,.163,1.669,2.566,.146,piedra);
          b.box(x,2.62,.253,1.369,2.318,.078,bronce);
          b.wall(x,2.62,.299,1.247,2.207,cristal,'glass');
        }else{
          arco(b,x,true);
          for(const e of [-1,1]){
            const ancho=paso/2-1.065;
            b.box(x+e*(paso/2-ancho/2),2.09,0,ancho,4.18,.27,revoco);
          }
        }
        b.box(x,6.078,.18,1.461,2.094,.12,piedra);
        b.box(x,6.078,.259,1.168,1.835,.074,bronce);
        b.wall(x,6.078,.31,1.047,1.723,cristal,'glass');
        b.box(x+paso/2-.117,3.77,.08,.23,7.54,.383,piedra);
      }
    });
  }
}

function explanada(b,layout,r){
  const paso=layout.halls.find(q=>q.name==='Paso a la galería histórica');
  if(!paso)return;
  // Dejar libre la caja de la escalera hacia el andén pasante.
  const a=-36.83,c=r.x-r.w/2,n=r.z-r.d/2-1.6,f=r.z+r.d/2+1.6;
  const u=paso.z-paso.d/2,v=paso.z+paso.d/2;
  const h=r.y-streetLevel(layout);
  const paño=(x0,x1,z0,z1)=>{
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
    b.box(x,r.y-.5*h-.029,z,w,h,d,0xa9a59a,'concrete');
    b.floor(x,r.y-.009,z,w,d,0xd7d3c8,'granite');
  };
  paño(a,c,n,u);
  paño(a,c,v,f);
  paño(a,paso.x-paso.w/2,u,v);
  // Rampa tendida al sur y peldaños en el testero norte.
  const width=c-a,run=13.8,x=(a+c)*.5;
  b.box(x,r.y-h*.5-.106,f+run/2,width,.209,Math.hypot(run,h),0xb6b1a7,'paint',0,Math.atan(h/run));
  b.panel([[a,r.y-h+.01,f+run],[c,r.y-h+.01,f+run],[c,r.y+.01,f],[a,r.y+.01,f]],
    0xd7d3c8,'granite',[[a,-f-run],[c,-f-run],[c,-f],[a,-f]]);
  for(const lateral of [a+.24,c-.24]){
    b.tube([lateral,r.y+1,f],[lateral,r.y-h+1,f+run],.044,0x82858a);
    for(let i=0;i<=7;i++){
      const y=r.y-i*h/7,z=f+run*i/7;
      b.tube([lateral,y,z],[lateral,y+1,z],.04,0x82858a);
    }
  }
  for(let i=0;i<7;i++){
    const alto=h*(7-i)/7;
    b.box(x,r.y-h+alto/2-.012,n-.17-i*.34,width,alto,.34,0xcbc8bb,'concrete');
  }
}

export function hall(base,cover,layout,rect){
  if(layout.id!=='15100'||rect.level!=='P0')return false;
  if(rect.name==='Galería de la estación histórica'){
    // El itinerario de superficie atraviesa la explanada al aire libre.
    paired(base,cover,rect,()=>{
      for(let i=-4;i<=4;i++)base.floor(0,.013,i*5.1,rect.w,.31,0x8e8d85,'granite');
    });
    return true;
  }
  if(rect.style!=='leon')return false;
  explanada(base,layout,rect);
  paired(base,cover,rect,()=>{
    // Los extremos del pabellón difieren 3,2 m en X. El rectángulo de
    // circulación del plano incluye también las aceras laterales.
    cover.at(0,0,0,-Math.atan2(3.2,rect.d),()=>{
      pabellon(cover,rect.d);
      cover.at(-4.25-mitad,0,0,0,()=>marquesina(cover,rect.d));
    });
  });
  return true;
}
