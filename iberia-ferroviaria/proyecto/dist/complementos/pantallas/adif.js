// Pantallas de información de estación con el aspecto de las reales.
//
// Parte del panel en lienzo del visor de este mismo repositorio (/index.html,
// drawAdifCanvasPanel): logotipo, placas de producto, texto que se desplaza y hora que
// parpadea. Las proporciones, los colores y el reparto de filas siguen el diseño que
// muestra https://pantallas-estaciones.es (Mario Montes, GPL-3.0,
// github.com/mariomnts/pantallas-estaciones). La letra es Host Grotesk (OFL).
//
// No depende de three: lo usan las pantallas 3D y la ficha de la estación.
import {RIVALES} from '../../marcas-rivales.js';
import {drawBadge} from '../../red/galleta.js';

const LOGO=["M42.3,25.5L43.3,23.4L44.7,21.5L46.2,19.8L48.0,18.4L50.0,17.1L52.1,16.1L54.4,15.5L56.7,15.1L59.0,15.0L61.4,15.2L63.6,15.8L65.8,16.6L67.9,17.7L69.8,19.1L71.5,20.7L143.5,98.7L144.9,100.5L146.1,102.4L147.0,104.4L147.6,106.6L148.0,108.8L148.0,111.0L147.8,113.2L147.2,115.4L146.4,117.5L145.3,119.4L144.0,121.2L142.4,122.8L140.6,124.2L138.7,125.4L136.6,126.3L134.4,127.0L113.8,131.6L55.6,17.5L53.9,17.9L34.7,149.5L34.5,149.6L32.3,149.9L30.0,150.0L27.8,149.8L25.5,149.3L23.4,148.5L21.4,147.5L19.6,146.2L17.9,144.7L16.4,143.0L15.2,141.2L14.2,139.2L13.5,137.1L13.1,134.9L13.0,132.7L13.2,130.5L13.6,128.3L41.5,27.7ZM47.0,146.7L48.8,118.9L91.2,109.3L101.5,134.4ZM55.4,21.6L75.1,70.0L51.8,75.3ZM51.4,81.2L77.3,75.3L87.7,100.6L49.5,109.2Z",
"M211.6,105.9c-5.3,0-10-1.6-14.4-4.8c-5.1-3.6-7.7-8.4-7.7-14.5c0-5.3,2.2-9.8,6.5-13.5 c4.3-3.8,9.5-5.7,15.6-5.7c6.2,0,11.4,1.9,15.6,5.7c4.3,3.8,6.5,8.3,6.5,13.5c0,5.3-2.2,9.9-6.5,13.7 C223,104.1,217.7,105.9,211.6,105.9 M253.3,85.6c-0.1-7.3-4.2-13.5-12.5-18.6c-8.2-5.2-18.1-7.8-29.7-7.8c-11.7,0-21.7,2.6-30,7.9 c-8.3,5.2-12.5,11.4-12.5,18.7c0,7.4,4.1,13.7,12.4,19c8.3,5.2,18.2,7.8,29.9,7.8c7.7,0,14.9-1.2,21.5-3.6v2.3h21V85.6z",
"M343.4,32h-14.3c-2.3,0-3.7,1.9-3.7,3.7v26.9c-6.3-2.2-13.2-3.3-20.4-3.3c-11.7,0-21.7,2.6-30,7.9 c-8.2,5.2-12.4,11.4-12.4,18.7c0,7.3,4.2,13.6,12.5,18.9c8.3,5.2,18.3,7.7,30.1,7.7c11.6,0,21.5-2.6,29.6-7.7 c8.2-5.2,12.3-11.4,12.3-18.9V35.7C347.1,34,345.9,32,343.4,32 M320.7,99.9c-4.2,3.7-9.4,5.6-15.4,5.6c-6,0-11.2-1.9-15.5-5.6 c-4.2-3.8-6.4-8.4-6.4-13.7c0-5.3,2.1-9.9,6.4-13.6c4.3-3.8,9.4-5.7,15.4-5.7c6,0,11.2,1.9,15.4,5.7c4.3,3.7,6.5,8.3,6.5,13.6 C327.1,91.5,325,96.1,320.7,99.9z",
"M362 111.2V59.6H380.5V65C386 60.8 393 58.6 401 58.6C412 58.6 420 61.5 425 67.5C432 61.5 441 58.6 451 58.6C470 58.6 483 68 483 85V111.2H462.5V87C462.5 75.5 457 69.5 448 69.5C438.5 69.5 432.8 76 432.8 87V111.2H412.3V87C412.3 75.5 407 69.5 398 69.5C388.5 69.5 382.7 76 382.7 87V111.2Z",
"M497.3 111.2h20.9V63.4c0 -2 -1.6 -3.7 -3.7 -3.7h-13.5c-1.5 0 -3.7 1.2 -3.7 3.7V111.2",
"M507.9 40.2c-3 0 -5.6 0.7 -7.7 2.1c-2.1 1.4 -3.1 3.1 -3.1 5.1c0 2 1 3.7 3.1 5.1c2.1 1.4 4.6 2 7.6 2c3 0 5.5 -0.7 7.6 -2.1c2.1 -1.4 3.1 -3.1 3.1 -5c0 -2 -1 -3.7 -3.1 -5.1C513.3 40.9 510.8 40.2 507.9 40.2",
"M532.5 111.2V59.6H551V65C557.5 60.5 565.5 58.6 574.5 58.6C595.5 58.6 610.5 68 610.5 86V111.2H589.5V87C589.5 75.5 582.5 69.5 572.5 69.5C561.5 69.5 553.5 76 553.5 87V111.2Z"];
export const LETRA='"Panel IF","Host Grotesk","Archivo","Helvetica Neue",Arial,sans-serif';
const ERA='2027-01-01';
const C={
  salidas:{cab:'#bfefd5',cabTexto:'#102341',a:'#102341',b:'#1a3254',vacio:'#102341',texto:'#fff',aviso:'#5fe0af',previa:'#5fe0af'},
  llegadas:{cab:'#102341',cabTexto:'#fff',a:'#bfefd5',b:'#acdac6',vacio:'#bfefd5',texto:'#102341',aviso:'#4358e0',previa:'#045648'}
};
const AZUL='#102341',VERDE='#5fe0af';
const LINEA={C1:'#66a1d2',C2:'#008c4a',C3:'#8e1d67',C4:'#2a256a',C5:'#f0a01e',C6:'#d5313b',C7:'#c7332b',C8:'#7d8287',C9:'#a65e1a',C10:'#8fae1b',
  R1:'#66a1d2',R2:'#009640',R3:'#e63027',R4:'#e8941a',R5:'#00a0a8',R6:'#8a8d8f',R7:'#b06fae',R8:'#8b1a6b',R11:'#0063a7',R12:'#e0b400',R13:'#c93d8c',R14:'#6256a3',R15:'#96836a',R16:'#a5005a',R2N:'#a2bf1a',R2S:'#00673a',RG1:'#0071ce',RT1:'#00a896',RT2:'#c43ab0'};

let fuente;
export function cargaLetra(){
  return fuente||=(async()=>{
    try{
      const f=new FontFace('Panel IF','url('+new URL('../../red/fonts/panel.woff2',import.meta.url)+') format("woff2")',{weight:'300 800'});
      document.fonts.add(await f.load());
    }catch{/* se queda la letra de reserva */}
  })();
}
export const hora=m=>{const t=((Math.floor(m)%1440)+1440)%1440;return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')};
const segundos=m=>String(Math.floor((((m%1)+1)%1)*60+1e-6)).padStart(2,'0');
const pon=(g,peso,px)=>{g.font=`${peso} ${px}px ${LETRA}`};

// Reparto de filas de la pantalla real según la proporción y el tamaño de letra. En
// vertical usa la letra grande; la ficha del juego, una versión compacta.
export function medidas(W,H,{compacta=false}={}){
  const ancho=compacta===true?820:compacta||(H>W?1138:1280),u=W/ancho;
  const n=Math.max(1,Math.round(H/(80*u))-1);
  return {ancho,u,n,alto:H/u/(n+1)};
}

let trazos;
export function logo(g,x,y,alto,color){
  trazos||=LOGO.map(d=>new Path2D(d));
  g.save();g.translate(x,y);g.scale(alto/165,alto/165);g.fillStyle=color;
  for(const p of trazos)g.fill(p,'evenodd');
  g.restore();
}
function caja(g,x,y,w,h,r,color){
  g.fillStyle=color;g.beginPath();
  if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);
  g.fill();
}
// Texto que cabe se escribe quieto. Si no cabe, espera, corre hasta el final y vuelve.
function corre(g,texto,x,y,w,px,t,desfase=0){
  if(!texto||w<=0)return;
  const largo=g.measureText(texto).width;
  if(largo<=w){g.fillText(texto,x,y);return}
  const d=largo-w+20,v=.056,rampa=500,entra=450,pausa=4600,fin=2000,sale=450,vacio=500;
  const s=.5*v*rampa,corto=d<=2*s,mueve=corto?d/(v/2):2*rampa+(d-2*s)/v;
  let q=t==null?entra:(t+desfase)%(entra+pausa+mueve+fin+sale+vacio),alfa=1,dx=0;
  if(q<entra)alfa=q/entra;
  else if((q-=entra)<pausa)dx=0;
  else if((q-=pausa)<mueve){
    if(corto){const p=q/mueve;dx=d*p*p*(3-2*p)}
    else if(q<rampa)dx=.5*(v/rampa)*q*q;
    else if(q<mueve-rampa)dx=s+v*(q-rampa);
    else{const r=mueve-q;dx=d-.5*(v/rampa)*r*r}
  }else if((q-=mueve)<fin)dx=d;
  else if((q-=fin)<sale){dx=d;alfa=1-q/sale}
  else return;
  g.save();g.globalAlpha*=alfa;g.beginPath();g.rect(x,y-px,w,px*1.36);g.clip();g.fillText(texto,x-dx,y);g.restore();
}
// Una línea estrechada, solo si hace falta.
function justo(g,texto,x,y,w){
  const a=g.measureText(texto).width;
  if(a<=w){g.fillText(texto,x,y);return}
  g.save();g.translate(x,y);g.scale(Math.max(.6,w/a),1);g.fillText(texto,0,0);g.restore();
}
const parpadeo=t=>{const c=t%1000;return c<150?1:c<575?1-(c-150)/425*.85:.15+(c-575)/425*.85};

export function lineaDe(r){
  for(const v of [r.line,r.local&&r.product]){
    const m=/^(RG|RT|RL|R|C|E|T|S)-?(\d{1,2})\s?([A-Z]{0,2})$/i.exec(String(v||'').trim());
    if(m){const k=m[1].toUpperCase()+m[2];return {k,texto:(m[1].toUpperCase()==='C'?'C-':m[1].toUpperCase())+m[2]+(m[1].toUpperCase()==='C'?m[3].toLowerCase():m[3].toUpperCase())}}
  }
  return null;
}
// El distintivo de la línea: píldora en cercanías y cuadrado en Retardies, con «Nord» o «Sud» debajo.
// Deja el texto centrado en `y` con altura `h` y devuelve lo que ocupa.
function marca(g,l,x,y,h,px){
  g.textAlign='center';pon(g,800,px);
  if(l.k[0]==='R'){
    const r=/^(R\d+)([NS])$/.exec(l.texto),w=Math.max(h,g.measureText(r?r[1]:l.texto).width+h*.16);
    g.fillStyle=LINEA[r?r[1]+r[2]:l.k]||'#6c7280';g.fillRect(x,y,w,h);g.fillStyle='#fff';
    if(r){pon(g,800,px*.86);g.fillText(r[1],x+w/2,y+h*.56);pon(g,700,px*.52);g.fillText(r[2]==='N'?'Nord':'Sud',x+w/2,y+h*.92)}
    else g.fillText(l.texto,x+w/2,y+h/2+px*.36);
    return w;
  }
  const w=Math.max(h*1.55,g.measureText(l.texto).width+h*.6);
  caja(g,x,y,w,h,h/2,LINEA[l.k]||'#6c7280');
  if(/^C-?4/.test(l.k)||/^C-?4/.test(l.texto)){g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=1.5;g.stroke()} // azul sobre azul
  g.fillStyle='#fff';g.fillText(l.texto,x+w/2,y+h/2+px*.36);return w;
}
// El acceso: una letra grande, o dos líneas menores si es un nombre («Planta / primera»).
function puerta(g,s,x,y,w,grande,chica){
  g.textAlign='center';const p=s.split(' ');
  if(p.length<2){pon(g,500,grande);justoC(g,s,x,y+39,w);return}
  pon(g,500,chica);p.slice(0,2).forEach((q,i)=>justoC(g,q,x,y+chica*(.86+i*1.04),w));
}
// El logotipo de los rivales, de un solo trazo y con el dibujo de sus trenes.
const deRival={};
function rival(g,nombre,x,y,w,h,k){
  const m=RIVALES[nombre],t=deRival[nombre]||=new Path2D(m.linea[0]),q=Math.min((h-13*k)/23,(w-14*k)/m.linea[1]);
  caja(g,x,y,w,h,5*k,m.placa.color);g.save();g.translate(x+(w-m.linea[1]*q)/2,y+h/2);g.scale(q,q);g.fillStyle='#fff';g.fill(t);g.restore();
}
// Placa de la compañía y el producto. Cambia con la identidad de ten fe de 2027.
export function placa(g,x,y,w,h,r,fecha){
  const p=String(r.product||''),k=h/40,nueva=String(fecha||'')>=ERA,l=lineaDe(r),cx=x+w/2;
  const local=!!(r.local||l||/cercan|rodali|retardi/i.test(p));
  g.save();g.textBaseline='alphabetic';g.textAlign='center';
  if(/ouigo|ouioui/i.test(p)){rival(g,'OuiOui',x,y,w,h,k)}
  else if(/iryo|yair/i.test(p)){rival(g,'YaIré',x,y,w,h,k)}
  else if(local&&l&&l.k[0]==='R'){
    caja(g,x,y,w,h,5*k,'#fff');caja(g,x+9*k,y+7*k,26*k,26*k,3*k,'#ef7d00');
    g.fillStyle='#fff';pon(g,800,22*k);g.fillText('R',x+22*k,y+28*k);
    g.fillStyle='#4c4a4c';g.textAlign='left';pon(g,500,20*k);justo(g,'Retardies',x+42*k,y+27*k,w-48*k);
  }else if(nueva&&local){
    caja(g,x,y,w,h,5*k,'#e5303c');caja(g,x+31*k,y+9*k,w-39*k,22*k,11*k,'#fff');
    drawBadge(g,x+7*k,y+10*k,20*k,'#fff');
    g.fillStyle='#e5303c';pon(g,700,17*k);g.textAlign='left';justo(g,'cercanías',x+41*k,y+25.5*k,w-58*k);
  }else if(nueva){
    const alta=/^(ave|avlo|avmi|avant)/i.test(p),color=alta?'#0b1f4f':'#6b1450';
    caja(g,x,y,w,h,5*k,'#f1efeb');drawBadge(g,x+11*k,y+10*k,21*k,color);g.fillStyle=color;
    const t=/^(avlo|avmi)/i.test(p)?'avmi':p.toUpperCase(),ave=t==='AVE';
    g.translate(x+(w+34*k)/2,y+(ave?28.5:26.5)*k);
    pon(g,ave||t==='avmi'?800:600,(ave?24:t==='avmi'?24:17)*k);
    const a=g.measureText(t).width*(ave?1.28:1);g.scale(Math.min(1,(w-46*k)/a)*(ave?1.28:1),1);g.fillText(t,0,0);
  }else{
    caja(g,x,y,w,h,5*k,'#82155b');g.fillStyle='#fff';
    g.textAlign='left';pon(g,700,16*k);g.save();g.translate(x+9*k,y+16*k);g.transform(1,0,-.2,1,0,0);g.fillText('ten fe',0,0);g.restore();
    const t=/^(avlo|avmi)/i.test(p)?'avmi':local?'Cercanías':p,ave=/^AVE$/.test(p);
    pon(g,ave?800:500,(ave?20:16)*k);g.textAlign='right';
    const a=g.measureText(t).width*(ave?1.25:1);g.translate(x+w-8*k,y+34*k);g.scale(Math.min(1,(w-16*k)/a)*(ave?1.25:1),1);g.fillText(t,0,0);
  }
  g.restore();
}

// Filas: {dep, arrival, delay, destination, origin, product, number, platform, line, local, stops}
// `minuto` con decimales; `t` en milisegundos mueve los textos. Sin `t`, todo quieto.
export function tablero(g,W,H,{modo='salidas',filas=[],minuto=0,estacion='',zona='',rotulo=false,fecha='',t=null,compacta=false,cuenta,acceso=null,viaDe=null,desde=0,ahora=0}={}){
  const m=medidas(W,H,{compacta}),{u,ancho:A,n,alto:h}=m,c=compacta&&modo==='llegadas'?{...C.llegadas,aviso:'#2331b4'}:C[modo]||C.salidas,llega=modo==='llegadas',y0=(h-80)/2;
  g.save();g.setTransform(u,0,0,u,0,0);g.textBaseline='alphabetic';
  g.fillStyle=c.vacio;g.fillRect(0,0,A,H/u);
  g.fillStyle=c.cab;g.fillRect(0,0,A,h);
  const Y=y0;
  logo(g,14,Y+17,45,c.cabTexto);
  g.fillStyle=c.cabTexto;g.textAlign='left';pon(g,800,compacta?50:52);
  const titulo=llega?'Llegadas':'Salidas',debajo=compacta&&rotulo&&estacion;if(debajo)pon(g,800,38);g.fillText(titulo,194,Y+(debajo?41:57));
  if(debajo){pon(g,500,24);justo(g,estacion,195,Y+69,270)}
  const xe=194+g.measureText(titulo).width+16;
  // Reloj
  const hh=hora(minuto),ss=':'+segundos(minuto);g.textAlign='right';
  pon(g,500,29);const ws=g.measureText(ss).width,xr=A-16;g.fillText(ss,xr,Y+47);
  pon(g,500,50);const wh=g.measureText(hh).width;g.fillText(hh,xr-ws,Y+47);
  g.textAlign='center';pon(g,700,21);g.fillText('Vía',A-54,Y+75);if(acceso)g.fillText('Acceso',A-155,Y+75);
  if(zona&&!compacta){
    g.textAlign='left';pon(g,700,40);justo(g,zona,xe+6,Y+54,A-16-ws-wh-30-xe);
  }else if(estacion&&!compacta){
    // «Estación de» en fina y el nombre en negra, en dos líneas si no cabe.
    const w=A-16-ws-wh-24-xe,s='Estación de ',px=29;g.textAlign='left';
    pon(g,400,px);const w0=g.measureText(s).width;pon(g,700,px);
    let uno=[],dos=[...String(estacion).split(/\s+/)];
    while(dos.length&&g.measureText([...uno,dos[0]].join(' ')).width+w0<=Math.min(w,430))uno.push(dos.shift());
    if(!uno.length&&dos.length)uno.push(dos.shift());
    const base=dos.length?Y+31:Y+50;
    pon(g,400,px);g.fillText(s,xe,base);pon(g,700,px);justo(g,uno.join(' '),xe+w0,base,w-w0);
    if(dos.length)justo(g,dos.join(' '),xe,base+32,w);
  }
  if(!filas.length&&H/u>h*1.9){
    g.textAlign='left';g.fillStyle=c.texto;pon(g,600,38);
    justo(g,llega?'Sin llegadas anunciadas':'Sin salidas anunciadas',32,h*1.79,A-64);
    if(H/u>h*2.7){
      g.fillStyle=c.previa;pon(g,400,28);
      justo(g,llega?'No arrivals announced':'No departures announced',32,h*2.29,A-64);
    }
  }
  const pw=136,xv=A-54,xa=A-155,hueco=acceso?103:0,xn=compacta?0:A-112-hueco,xp=compacta?A-110-pw-hueco:xn-74-12-pw;
  // `desde` admite decimales: las filas pasan por debajo de la cabecera al desplazarse.
  const d0=Math.floor(desde),resto=desde-d0;
  if(resto){g.beginPath();g.rect(0,h,A,H/u-h);g.clip()}
  for(let v=0;v<n+(resto?1:0);v++){
    const i=d0+v,r=filas[i],y=h*(v+1-resto);
    if(!r)continue;
    g.globalAlpha=1;g.fillStyle=i%2?c.b:c.a;g.fillRect(0,y,A,h+.5);
    if(i<ahora)g.globalAlpha=.45;
    const b=y+y0+39,b2=y+y0+70,at=llega?r.arrival:r.dep,tarde=Math.round(r.delay||0),f=cuenta?cuenta(r):at+tarde-minuto;
    // Las cercanías cuentan los minutos y dan la hora prevista; el resto, la hora del horario y debajo la nueva.
    const l=lineaDe(r),cerca=!!(l||r.local),cuentaAtras=!llega&&cerca&&f<10&&f>-3&&i>=ahora;
    g.save();if(t!=null&&f<(cerca?1:3.01)&&f>-3&&i>=ahora)g.globalAlpha=parpadeo(t);
    g.fillStyle=c.texto;g.textAlign='left';pon(g,500,41);
    if(cuentaAtras){g.textAlign='right';g.fillText(Math.max(0,Math.floor(f))+' min',132,b)}else g.fillText(hora(cerca?at+tarde:at),22,b);
    if(tarde>0&&!cerca){g.fillStyle=c.aviso;pon(g,500,27);g.fillText(hora(at+tarde),22,b2)}
    g.restore();
    let x=156;if(l)x+=marca(g,l,x,y+y0+6,37,27)+9;
    g.fillStyle=c.texto;g.textAlign='left';pon(g,500,41);
    corre(g,String(llega?r.origin||r.origen||'—':r.destination||'—'),x,b,xp-12-x,41,t,i*2711+901);
    pon(g,600,25);corre(g,(r.stops||[]).map(s=>s.n??s).join(' · '),156,b2,xp-12-156,25,t,i*4127);
    placa(g,xp,y+y0+4,pw,40,r,fecha);
    g.fillStyle=c.texto;pon(g,500,24);
    if(compacta){g.textAlign='right';g.fillText(String(r.number||''),xp+pw,b2)}
    else{g.textAlign='right';justo2(g,String(r.number||''),xn,y+y0+33,74)}
    // Por qué puerta del vestíbulo se entra, y la vía: en verde mientras solo se sabe el grupo.
    const p=acceso?.(r);if(p){g.fillStyle=c.texto;puerta(g,p,xa,y+y0,96,41,25)}
    const v1=viaDe?viaDe(r,f):r.platform?{texto:String(r.platform),previa:false}:null;
    if(v1){g.fillStyle=v1.previa?c.previa:c.texto;g.textAlign='center';pon(g,500,v1.previa?27:41);justoC(g,v1.texto,xv,b-(v1.previa?5:0),88)}
  }
  g.restore();
  return m;
}
function justoC(g,s,x,y,w){const a=g.measureText(s).width;g.save();g.translate(x,y);g.scale(Math.min(1,w/a),1);g.fillText(s,0,0);g.restore()}
function justo2(g,s,x,y,w){const a=g.measureText(s).width;g.save();g.translate(x,y);g.scale(Math.min(1,w/a),1);g.fillText(s,0,0);g.restore()}

// Pantalla de vía: número con la barra verde, próximo tren y sus paradas.
export function via(g,W,H,{numero='',tren=null,minuto=0,fecha='',t=null}={}){
  let u=W/960;if(H/u<136)u=H/136;
  const A=W/u,B=H/u,r=tren,xs=A-192;
  g.save();g.setTransform(u,0,0,u,0,0);g.textBaseline='alphabetic';g.fillStyle=AZUL;g.fillRect(0,0,A,B);
  const alto=B<200?B:135;
  g.fillStyle=VERDE;g.fillRect(xs,0,24,alto);if(B>=200)g.fillRect(xs,alto-2,192,2);
  g.fillStyle='#fff';g.textAlign='center';pon(g,500,122);const a=g.measureText(numero||'–').width;
  g.save();g.translate(xs+108,(alto+87)/2);g.scale(Math.min(1,152/a),1);g.fillText(numero||'–',0,0);g.restore();
  if(!r){
    const k=Math.min(1,B/270);logo(g,28,B/2-46*k,72*k,'#fff');
    g.textAlign='left';pon(g,500,76*k);g.fillText(hora(minuto),28+290*k,B/2+18*k);
    g.restore();return;
  }
  const fin=!!r.finEnVia,at=fin?r.arrival:r.dep,tarde=Math.round(r.delay||0),y=(alto-135)/2;
  g.textAlign='left';g.fillStyle='#fff';pon(g,500,62);
  g.save();if(t!=null&&r.falta<=3&&r.falta>-3)g.globalAlpha=parpadeo(t);
  g.fillText(hora(at),14,y+53);const wh=g.measureText(hora(at)).width;
  if(tarde>0){g.fillStyle=VERDE;pon(g,500,34);g.fillText(hora(at+tarde),14+wh+16,y+53)}
  g.restore();
  const xn=xs-14;g.textAlign='right';pon(g,500,31);g.fillStyle='#fff';const num=String(r.number||''),wn=g.measureText(num).width;g.fillText(num,xn,y+40);
  placa(g,xn-Math.max(88,wn)-14-164,y+4,164,49,r,fecha);
  let x=16;const l=lineaDe(r);
  if(l)x+=marca(g,l,x,y+68,56,42)+14;
  g.fillStyle='#fff';g.textAlign='left';pon(g,500,70);
  corre(g,fin?(r.origin||r.origen?'De '+(r.origin||r.origen):'Fin de trayecto'):String(r.destination||''),x,y+120,xs-16-x,70,t);
  if(B>=200){
    const lista=fin?[{n:'Fin de trayecto',t:r.arrival}]:[...(r.stops||[]),...(r.fin!=null?[{n:r.destination,t:r.fin}]:[])];
    const caben=Math.max(1,Math.floor((B-150)/82));
    // Las que no caben se resumen: las primeras y el destino.
    let q=lista.length<=caben?lista:caben<2?lista.slice(-1):[...lista.slice(0,caben-1),lista.at(-1)];
    if(q.length){
      const paso=(B-135)/q.length,Yp=i=>135+paso*(i+.5);
      g.fillStyle='#fff';g.fillRect(160,135,8,Yp(q.length-1)-135);
      q.forEach((s,i)=>{
        const c=Yp(i);g.beginPath();g.arc(164,c,14,0,7);g.fill();
        g.textAlign='left';if(Number.isFinite(s.t)){pon(g,500,39);g.fillText(hora(s.t),20,c+14)}
        pon(g,500,42);corre(g,String(s.n),204,c+15,A-220,42,t,i*1900);
      });
    }
  }
  g.restore();
}
// Pantalla vertical de los vestíbulos nuevos, blanca: arriba Cercanías con los minutos que
// faltan, debajo media y larga distancia con su hora, y al pie el aviso del vestíbulo.
const TINTA='#1c2b4a',VERDEA='#00965e',GRIS='#6d7686';
export function vertical(g,W,H,{cercanias=[],larga=[],minuto=0,fecha='',t=null,aviso=null,cuenta,acceso=null,viaDe=null}={}){
  const xa=850,q0=acceso?92:0,u=W/1000,B=H/u,falta=r=>cuenta?cuenta(r):r.dep+(r.delay||0)-minuto;
  g.save();g.setTransform(u,0,0,u,0,0);g.textBaseline='alphabetic';g.fillStyle='#fbfcfd';g.fillRect(0,0,1000,B);
  const dos=cercanias.length>0,pie=aviso?150:24,h=66,cab=126;
  g.fillStyle=TINTA;g.fillRect(0,0,176,84);g.fillStyle='#fff';g.textAlign='center';pon(g,600,48);g.fillText(hora(minuto),88,59);
  g.fillStyle=TINTA;g.textAlign='left';pon(g,700,50);g.fillText('Salidas',198,60);const a=g.measureText('Salidas').width;
  g.fillStyle=GRIS;pon(g,400,30);g.fillText('Departures',214+a,60);
  logo(g,786,17,48,TINTA);
  g.fillStyle='#d9dee5';g.fillRect(0,84,1000,2);
  const rotulos=(y,l)=>{g.fillStyle=GRIS;pon(g,500,21);for(const [x,s,d] of l){g.textAlign=d||'left';g.fillText(s,x,y)}};
  const util=B-cab-pie-(dos?136:0),n=Math.max(1,Math.floor(util/h)),nc=dos?Math.min(cercanias.length,larga.length?Math.ceil(n*.5):n):0,nl=n-nc;
  let y=cab;
  const fila=(r,i,corto)=>{
    const f=falta(r),b=y+h/2+14,tarde=Math.round(r.delay||0);
    if(i%2){g.fillStyle='#eef1f5';g.fillRect(0,y,1000,h)}
    g.fillStyle=VERDEA;g.fillRect(0,y+1,138,h-2);
    g.save();if(t!=null&&f<=2&&f>-3)g.globalAlpha=parpadeo(t);
    g.fillStyle='#fff';g.textAlign='center';pon(g,700,corto&&f<60?34:38);
    g.fillText(corto&&f<60?(f<1?'Ahora':Math.floor(f)+' min'):hora(r.dep),69,b);g.restore();
    let x=156;const l=lineaDe(r);
    if(l)x+=marca(g,l,x,y+12,h-24,30)+14;
    g.fillStyle=TINTA;g.textAlign='left';pon(g,600,37);corre(g,String(r.destination||'').toUpperCase(),x,b,(corto?890:600)-q0-x,37,t,i*2311);
    if(!corto){
      placa(g,616-q0,y+11,150,h-22,r,fecha);g.fillStyle=TINTA;pon(g,500,27);g.textAlign='right';justo2(g,String(r.number||''),872-q0,b-3,92);
      if(tarde>0){g.fillStyle='#c8102e';pon(g,600,21);g.textAlign='left';g.fillText('Nueva hora '+hora(r.dep+tarde),x,y+h-5)}
    }
    const p=acceso?.(r);if(p){g.fillStyle=TINTA;puerta(g,p,xa,y+(h-52)/2,92,38,23)}
    const v=viaDe?viaDe(r,f):r.platform&&f<(corto?60:40)?{texto:String(r.platform)}:null;if(v){g.fillStyle=v.previa?VERDEA:TINTA;g.textAlign='center';pon(g,v.previa?600:700,v.previa?27:40);justoC(g,v.texto,944,b-(v.previa?4:0),96)}
    y+=h;
  };
  if(dos){
    rotulos(cab-10,[[69,'Min.','center'],[156,'Línea y destino'],...(acceso?[[xa,'Acceso','center']]:[]),[944,'Vía','center']]);
    cercanias.slice(0,nc).forEach((r,i)=>fila(r,i,true));
    y+=18;g.fillStyle=TINTA;g.textAlign='left';pon(g,700,44);g.fillText('Salidas media y larga distancia',24,y+42);
    g.fillStyle=GRIS;pon(g,400,23);g.fillText('Regional and long distance departures',24,y+72);y+=118;
  }
  rotulos(y-10,[[69,'Hora','center'],[156,'Destino'],[691-q0,'Producto','center'],[872-q0,'Tren','right'],...(acceso?[[xa,'Acceso','center']]:[]),[944,'Vía','center']]);
  larga.slice(0,nl).forEach((r,i)=>fila(r,i,false));
  if(!dos&&!larga.length){g.fillStyle=TINTA;g.textAlign='left';pon(g,600,38);g.fillText('Sin salidas anunciadas',156,y+46)}
  if(aviso){
    const p=B-pie+14;g.fillStyle='#e4e9ef';g.fillRect(0,p,1000,pie-14);g.fillStyle=VERDEA;g.fillRect(0,p,72,pie-14);
    g.fillStyle='#fff';g.textAlign='center';pon(g,800,46);g.fillText('i',36,p+82);g.textAlign='left';
    aviso.forEach((s,i)=>{g.fillStyle=i<2?TINTA:GRIS;pon(g,i<2?600:400,i<2?25:22);justo(g,s,92,p+34+i*29,890)});
  }
  g.restore();
}
export function reloj(g,W,H,{minuto=0}={}){
  g.save();g.setTransform(1,0,0,1,0,0);g.fillStyle=AZUL;g.fillRect(0,0,W,H);
  const solo=W/H>2.6,u=solo?Math.min(H/80,W/290):Math.min(W/480,H/270),cx=W/2;
  g.translate(cx,H/2);g.scale(u,u);g.fillStyle='#fff';
  if(!solo)logo(g,-168,-96,90,'#fff');
  const y=solo?25:81,a=hora(minuto),b=':'+segundos(minuto);
  pon(g,500,70);const wa=g.measureText(a).width;pon(g,500,42);const wb=g.measureText(b).width,x=-(wa+wb)/2;
  g.textAlign='left';g.fillText(b,x+wa,y);pon(g,500,70);g.fillText(a,x,y);
  g.restore();
}

// Elemento para el menú: el mismo tablero en HTML. Cada fila lleva su botón encima.
const datos=new Map();let serie=0;
// Cambia los trenes sin rehacer el lienzo, para que los textos no salten.
export function actualizaTablero(caja,opciones,botones){
  const el=caja?.querySelector('tablero-estacion');if(!el?.o)return false;
  const rueda=!!opciones.visibles;if(rueda!==!!el.rueda)return false;
  const arriba=rueda&&el.o.filas[Math.round(el.desde())]?.key;
  el.o=opciones;el.style.setProperty('--filas',opciones.visibles||opciones.filas.length);
  if(rueda)el.style.setProperty('--total',opciones.filas.length);
  const d=el.querySelector(rueda?'.filas':'div'),foco=d.contains(document.activeElement)?document.activeElement.dataset.id:null;
  if(el.botones!==botones){el.botones=botones;d.innerHTML=botones;if(foco)[...d.children].find(b=>b.dataset.id===foco)?.focus({preventScroll:true})}
  if(rueda)el.coloca(arriba);
  return true;
}
export function tableroHTML(opciones,botones=''){
  const id='t'+(++serie);datos.set(id,opciones);
  if(datos.size>12)datos.delete(datos.keys().next().value);
  // Con `visibles` el tablero es una rueda: caben esas filas y el resto del día se desplaza.
  if(opciones.visibles)return `<tablero-estacion data-tablero="${id}" style="--filas:${opciones.visibles};--total:${opciones.filas.length}"><canvas aria-hidden="true"></canvas><div class="rueda" tabindex="-1"><div class="filas">${botones}</div></div></tablero-estacion>`;
  return `<tablero-estacion data-tablero="${id}" style="--filas:${opciones.filas.length}"><canvas aria-hidden="true"></canvas><div>${botones}</div></tablero-estacion>`;
}
if(typeof customElements!=='undefined'&&!customElements.get('tablero-estacion')){
  const quieto=matchMedia('(prefers-reduced-motion:reduce)');
  customElements.define('tablero-estacion',class extends HTMLElement{
    connectedCallback(){
      this.o=datos.get(this.dataset.tablero);if(!this.o)return;
      this.cv=this.querySelector('canvas');this.ultimo=-1e9;
      this.rueda=this.querySelector('.rueda');this.sigue=true;this.y=-1;
      if(this.rueda){
        this.rueda.addEventListener('scroll',()=>{
          const s=Math.abs(this.desde()-this.meta())<.6;if(s===this.sigue)return;
          this.sigue=s;this.dispatchEvent(new CustomEvent('rueda',{bubbles:true,composed:true,detail:{ahora:s}}));
        },{passive:true});
      }
      const paso=t=>{
        if(!this.isConnected)return;this.raf=requestAnimationFrame(paso);
        if(this.rueda&&!this.puesta&&this.rueda.clientHeight){this.puesta=true;this.ahora(false)}
        const y=this.rueda?this.rueda.scrollTop:0,corre=y!==this.y;
        if(document.hidden||!corre&&t-this.ultimo<(quieto.matches?1000:33))return;
        this.y=y;
        this.ultimo=t;this.pinta(quieto.matches?null:performance.now());
      };
      this.raf=requestAnimationFrame(paso);cargaLetra();
    }
    disconnectedCallback(){cancelAnimationFrame(this.raf)}
    // Fila que asoma arriba, con decimales, y la que toca enseñar ahora.
    paso(){return this.rueda.scrollHeight/Math.max(1,this.o.filas.length)}
    desde(){return this.rueda?this.rueda.scrollTop/Math.max(1,this.paso()):0}
    meta(){return Math.max(0,Math.min(this.o.inicio||0,this.o.filas.length-this.o.visibles))}
    ahora(suave=true){
      if(!this.rueda)return;
      const p=this.paso(),y=this.meta()*p,lejos=y-this.rueda.scrollTop,max=this.rueda.clientHeight*1.5;
      // Desde lejos salta casi hasta allí y llega frenando, sin recorrer cientos de filas.
      if(Math.abs(lejos)>max)this.rueda.scrollTop=y-Math.sign(lejos)*max;
      this.rueda.scrollTo({top:y,behavior:suave&&!quieto.matches?'smooth':'instant'});
    }
    // Si se estaba mirando el próximo tren, avanza con él. Si no, no se mueve lo que se lee.
    coloca(clave){
      if(this.sigue){if(Math.abs(this.desde()-this.meta())>.02)this.ahora();return}
      const i=clave?this.o.filas.findIndex(r=>r.key===clave):-1,ahora=Math.round(this.desde());
      if(i>=0&&i!==ahora)this.rueda.scrollTop+=(i-ahora)*this.paso();
    }
    pinta(t){
      const w=this.clientWidth,h=this.clientHeight;if(!w||!h)return;
      const d=Math.min(3,Math.max(1.5,devicePixelRatio||1)),W=Math.round(w*d),H=Math.round(h*d);
      if(this.cv.width!==W||this.cv.height!==H){this.cv.width=W;this.cv.height=H}
      const o=this.o;
      tablero(this.cv.getContext('2d'),W,H,{...o,minuto:o.reloj?o.reloj():o.minuto,t,desde:this.desde(),ahora:o.visibles?o.inicio:0,compacta:!(o.ancha&&w>640)});
    }
  });
}
