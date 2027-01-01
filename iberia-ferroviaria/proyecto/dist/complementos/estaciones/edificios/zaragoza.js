// Estaciones de Cercanías de Zaragoza. Huellas del plano de juego, alzados
// aproximados según las vistas de calle documentadas en fotos-estaciones.tsv.
// Trabajamos de cara al acceso, con la plaza en +Z y la vía bajo el edificio.
import {paired,glazedSide} from '../../../estaciones/structure.js';

export const codigos=['70807','71100'];
const zinc=0x508883,aluminio=0xc6ceca,tinta=0x485c5e;

// En Goya la onda se prolonga en el alero, también a ambos lados de los
// testeros. Las hojas de vidrio terminan en la cara inferior de cada viga.
function goya(b,ancho,fondo,alto){
  const l=ancho/2,f=fondo/2,paso=ancho/36;
  const cota=x=>alto-.43+.61*Math.cos(Math.PI*x/(paso*6));
  const vuelo=1.44;
  for(let i=-38;i<38;i++){
    const a=paso*i/2,c=a+paso/2,x=(a+c)*.5;
    const h=(cota(a)+cota(c))*.5,pendiente=Math.atan2(cota(c)-cota(a),c-a);
    const largo=Math.hypot(c-a,cota(c)-cota(a))+.013;
    b.box(x,h+.16,0,largo,.32,fondo+vuelo*2,0xd1c2a5,'paint',0,0,pendiente);
    b.box(x,h+.348,0,largo,.07,fondo+vuelo*2+.06,0x829c95,'metal',0,0,pendiente);
    for(const s of [-1,1]){
      b.box(x,h+.164,s*(f+vuelo),largo+.033,.486,.091,zinc,'metal',0,0,pendiente);
      b.box(x,h-.087,s*(f+vuelo),largo+.023,.037,.13,0x335958,'metal',0,0,pendiente);
    }
    if(i%2===0&&Math.abs(i)<=36){
      b.box(a,cota(a)-.11,0,.158,.24,fondo+2.55,0xbca888,'paint');
      if(i%6===0)b.box(a,cota(a)-.247,0,.062,.047,fondo-1.6,0xfff8dd,'light');
    }
    if(b.detailed)b.box(a,cota(a)+.4,0,.031,.048,fondo+2.89,0x64817b,'metal');
  }
  for(const s of [-1,1]){
    b.at(0,0,s*f,s===1?0:Math.PI,()=>{
      for(let i=-18;i<18;i++){
        const a=i*paso,c=a+paso,x=(a+c)/2;
        const macizo=[-16,-15,-14,13,14,15].includes(i),puerta=s===1&&Math.abs(x)<paso*1.6;
        const pie=puerta?3.13:.193,h=(cota(a)+cota(c))*.5;
        if(macizo){
          b.box(x,h*.5,0,paso,h,.295,0xcac1b2,'paint');
          if(b.detailed){
            for(let y=.79;y<h-.1;y+=.79)b.box(x,y,.149,paso,.014,.008,0xa69e90);
            b.box(a,h*.5,.149,.015,h,.01,0x998e81);
          }
        }else{
          b.panel([[a,pie,0],[c,pie,0],[c,cota(c),0],[a,cota(a),0]],0x71928c,'glass');
          if(!puerta){
            b.box(x,.096,0,paso,.193,.18,0x807d72);
            b.box(x,1.17,.019,paso,.06,.085,aluminio,'metal');
            b.box(x,3.094,0,paso,.085,.14,tinta,'steel');
          }
        }
        const bajo=s===1&&Math.abs(a)<paso*1.6?3.13:0;
        b.box(a,(cota(a)+bajo)/2,0,.104,cota(a)-bajo,.199,aluminio,'aluminium');
        if(!macizo&&i%3===0&&bajo===0)b.column(a,cota(a)*.5,-.35,.109,cota(a),0xe5e2d7,'steel');
      }
      b.sign(14.5*paso,3.31,.16,2.1,.69,'adif',0,{bg:'#cac1b2',fg:'#084936',weight:850});
    });
    b.at(s*l,0,0,s*Math.PI/2,()=>glazedSide(b,fondo,cota(l),{spacing:1.75,frame:aluminio,tint:0x71928c,low:.19}));
  }
}

// Miraflores. Zócalo de ladrillo, revestimiento de dos tonos y lucernario
// central. El paso trasero da a la pasarela del plano y debe quedar libre.
function miraflores(b,ancho,fondo,alto){
  const l=ancho/2,f=fondo/2,base=alto*.436;
  const ladrillo=0xc58361,rojo=0x844d50;
  for(const s of [-1,1]){
    b.at(0,0,f*s,s===1?0:Math.PI,()=>{
      const paso=s===1?4.56:9.5,techo=s===1?3.73:4.71;
      for(const side of [-1,1]){
        const x=side*(l+paso)/2,w=l-paso;
        b.box(x,base/2,0,w,base,.369,ladrillo);
        b.box(x,.17,.051,w,.34,.39,0x897463);
        b.box(x,(base+techo)/2,0,w,techo-base,.37,rojo);
        if(b.detailed)for(let y=.49;y<base;y+=.145)b.box(x,y,.187,w,.009,.011,0xac684c);
        b.box(x,base+.051,.19,w,.114,.066,0x743c42,'metal');
      }
      b.box(0,(techo+alto)*.5,0,ancho,alto-techo,.37,rojo);
      if(s>0){
        b.box(0,techo-.025,.747,9.79,.139,1.96,0x525458,'metal');
        b.box(0,techo-.101,1.67,9.26,.032,.099,0xffe6c6,'light');
        for(const lado of [-1,1]){
          const x=lado*(l-2.11);
          b.box(x,4.14,.197,1.65,2.14,.037,0x243234,'metal');
          b.wall(x,4.14,.224,1.53,2.03,0x566868,'glass');
          for(const j of [-1,0,1])b.box(x+j*.727,4.14,.244,.056,2.06,.07,0x493f3c,'metal');
          b.box(x,4.14,.25,1.52,.072,.077,0x493f3c,'metal');
        }
        b.box(4.29,5.23,.368,7.36,.98,.363,0x781d22);
        b.sign(4.29,5.23,.558,7.29,.927,'Miraflores',0,{bg:'#c43034',fg:'#faf4eb',fontSize:.55});
        b.tube([-1.51,5.26,.219],[-1.51,5.26,.46],.525,0xf5eddf,'metal');
        b.sign(-1.51,5.26,.47,.72,.72,'C',0,{bg:'#f5eddf',fg:'#b72c31',fontSize:.86});
      }
      if(b.detailed){
        for(let i=0;i<18;i++){
          const x=-l+ancho*i/18;
          for(let j=0;j<5;j++){
            const t=(alto-base)/5,y=base+(j+.5)*t;
            if(y-t/2<techo&&Math.abs(x+ancho/36)<paso+.74)continue;
            b.box(x+ancho/36,y,.188,ancho/18-.018,t-.016,.011,
              [0x875155,0x824d51,0x7d494d,0x884f51][(i*7+j*j+3*j)%4]);
          }
        }
      }
      b.box(0,alto+.082,0,ancho+.28,.17,.49,0x7c6d6c,'metal');
    });
    b.at(s*l,0,0,s*Math.PI/2,()=>{
      b.box(0,base*.5,0,fondo,base,.287,ladrillo);
      glazedSide(b,fondo,alto-base,{spacing:1.96,frame:tinta,tint:0x789395,from:base,low:.16});
      b.box(0,alto-.33,.054,fondo,.66,.425,rojo,'paint');
    });
  }
  const a=l*.76,altura=2.91;
  for(const s of [-1,1]){
    b.box(s*(l+a)*.5,alto-.1,0,l-a,.24,fondo,0x918787,'metal');
    b.panel([[-s*a,alto,f*s],[s*a,alto,f*s],[0,alto+altura,f*s]],0xc7d2ce,'glass');
    for(let i=0;i<=12;i++){
      const x=a*i/12;
      b.box(s*x,alto+altura*(1-i/12)/2,f*s,.065,altura*(1-i/12),.11,aluminio,'metal');
      if(i)b.box(-s*x,alto+altura*(1-i/12)/2,f*s,.065,altura*(1-i/12),.11,aluminio,'metal');
    }
    b.box(s*a/2,alto+altura/2,0,Math.hypot(a,altura),.124,fondo+.62,0x9caeab,'metal',0,0,-s*Math.atan2(altura,a));
    for(let i=-16;i<=16;i++)b.beam([s*a,alto+.071,i*f/16],[0,alto+altura+.071,i*f/16],.116,.132,aluminio);
  }
}

export function hall(base,cover,layout,rect){
  if(rect.level!=='P0'||rect.name!=='Vestíbulo')return false;
  const draw=layout.id==='70807'?goya:miraflores;
  paired(base,cover,rect,()=>cover.at(0,0,0,Math.PI/2,()=>draw(cover,rect.d,rect.w,rect.h)));
  return true;
}
