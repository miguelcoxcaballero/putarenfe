// Teleindicadores de matriz LED: los que Admin colgó en los andenes antes de las teles.
// Cada punto del texto es un diodo de verdad: la matriz es una textura de un punto por
// diodo y el sombreador dibuja su lente redonda, el brillo y los que están apagados. De
// lejos se funden en la luz media, sin muaré. El texto corre columna a columna.
import * as T from '../../estaciones/vendor/three.js';
import {LETRA,hora,lineaDe,logo} from './adif.js';

// Letra de 5×7, una cifra hexadecimal doble por fila.
const F={
  ' ':'00000000000000','A':'0E11111F111111','B':'1E11111E11111E','C':'0E11101010110E','D':'1E11111111111E','E':'1F10101E10101F','F':'1F10101E101010',
  'G':'0E11101713110F','H':'1111111F111111','I':'0E04040404040E','J':'0702020202120C','K':'11121418141211','L':'1010101010101F','M':'111B1515111111',
  'N':'11191513111111','Ñ':'0E001915131111','O':'0E11111111110E','P':'1E11111E101010','Q':'0E11111115120D','R':'1E11111E141211','S':'0F10100E01011E',
  'T':'1F040404040404','U':'1111111111110E','V':'11111111110A04','W':'1111111515150A','X':'11110A040A1111','Y':'1111110A040404','Z':'1F01020408101F',
  'Ç':'0E1110100E0418','0':'0E11131519110E','1':'040C040404040E','2':'0E11010204081F','3':'1F02040201110E','4':'02060A121F0202','5':'1F101E0101110E',
  '6':'0608101E11110E','7':'1F010204080808','8':'0E11110E11110E','9':'0E11110F01020C',':':'000C0C000C0C00','.':'00000000000C0C',',':'000000000C0408',
  '-':'0000001F000000','/':'00010204081000',"'":'0C040800000000','(':'02040808080402',')':'08040202020408','+':'0004041F040400','!':'04040404000004',
  '>':'08040201020408'
};
const LETRAS=Object.fromEntries(Object.entries(F).map(([k,v])=>[k,[0,1,2,3,4,5,6].map(i=>parseInt(v.slice(i*2,i*2+2),16))]));
// Las filas 1 y 5 se repiten: la letra de estos paneles es alta y estrecha.
const ALTA=[0,1,1,2,3,4,5,5,6];
export const AMBAR=[255,68,2],ROJO=[255,9,4],VERDE=[70,255,40];
const SUELTAS=/[\u0300-\u0302\u0304-\u0326\u0328-\u036f]/g;
export const limpio=s=>String(s??'').toUpperCase().replace(/Ñ/g,'\u0001').replace(/Ç/g,'\u0002').normalize('NFD').replace(SUELTAS,'').replace(/\u0303|\u0327/g,'')
  .replace(/\u0001/g,'Ñ').replace(/\u0002/g,'Ç').replace(/[–—]/g,'-').replace(/[’´`]/g,"'").replace(/[^A-ZÑÇ0-9 :.,\-/'()+!>]/g,' ').replace(/ {2,}/g,' ').trim();
export const anchoDe=s=>Math.max(0,limpio(s).length*6-1);

export class Matriz{
  constructor(cols,filas){
    this.cols=cols;this.filas=filas;this.b=new Uint8Array(cols*filas*4);
    const t=this.textura=new T.DataTexture(this.b,cols,filas,T.RGBAFormat,T.UnsignedByteType);
    t.colorSpace='';t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.flipY=false;
    this.franjas=[];
  }
  // Una franja de diodos: [columna, fila, ancho, alto]. Fuera de ellas se ve la chapa.
  franja(x,y,w,h){
    const f={x,y,w,h};this.franjas.push(f);this.borra(f);return f;
  }
  borra({x,y,w,h}){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const k=(j*this.cols+i)*4;this.b[k]=this.b[k+1]=this.b[k+2]=0;this.b[k+3]=255}
  }
  // Escribe dentro de una franja. `corre`: columnas que ya se ha desplazado el texto.
  escribe(f,texto,color=AMBAR,{lado='izq',corre=0,margen=0}={}){
    const s=limpio(texto),a=s.length*6-1,y=f.y+Math.floor((f.h-9)/2);
    let x=lado==='der'?f.x+f.w-a-margen:lado==='centro'?f.x+Math.max(0,Math.floor((f.w-a)/2)):f.x+margen;
    x-=corre;
    for(let n=0;n<s.length;n++){
      const g=LETRAS[s[n]],x0=x+n*6;
      if(!g||x0>=f.x+f.w||x0+5<=f.x)continue;
      for(let j=0;j<9;j++){
        const fila=g[ALTA[j]];if(!fila)continue;
        for(let i=0;i<5;i++)if(fila&(16>>i)){
          const X=x0+i;if(X<f.x||X>=f.x+f.w)continue;
          const k=((y+j)*this.cols+X)*4;this.b[k]=color[0];this.b[k+1]=color[1];this.b[k+2]=color[2];
        }
      }
    }
  }
  sube(){this.textura.needsUpdate=true}
  dispose(){this.textura.dispose()}
}

// Chapa serigrafiada (un lienzo quieto) con la matriz encima. `zona`: [u0,v0,u1,v1], v hacia abajo.
export function materialLed(chapa,matriz,zona){
  const S=T.TSL;
  if(!S||!T.MeshBasicNodeMaterial)return null;
  const {texture,uv,vec2,vec3,vec4,float,mix,smoothstep,fract,floor,fwidth,max,exp}=S;
  const m=new T.MeshBasicNodeMaterial({toneMapped:false,side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-4});
  m.name='pantalla';m.userData.noCast=true;m.userData.led=true;
  m.colorNode=S.Fn(()=>{
    const q0=uv(),q=vec2(q0.x.sub(zona[0]).div(zona[2]-zona[0]),float(1).sub(q0.y).sub(zona[1]).div(zona[3]-zona[1])).toVar();
    const lado=vec2(matriz.cols,matriz.filas),c=q.mul(lado).toVar();
    const px=max(fwidth(c.x),fwidth(c.y)).toVar();
    const dentro=S.step(0,q.x).mul(S.step(0,q.y)).mul(S.step(q.x,1)).mul(S.step(q.y,1));
    const f=fract(c).sub(.5),r=f.length().toVar();
    const cerca=texture(matriz.textura,floor(c).add(.5).div(lado)).level(0).toVar(),lejos=texture(matriz.textura,q).toVar();
    const suave=px.mul(.55).add(.02),lente=float(1).sub(smoothstep(float(.37).sub(suave),float(.37).add(suave),r)).toVar();
    const enc=smoothstep(.02,.2,max(cerca.r,max(cerca.g,cerca.b))).toVar();
    // Apagado: lente ahumada con un punto de brillo. Encendido: núcleo más claro y halo entre diodos.
    const gris=vec3(.0075,.007,.0068).add(vec3(.03,.0265,.024).mul(lente)).add(vec3(.05).mul(exp(f.sub(vec2(-.1,-.12)).length().mul(-22))));
    const nucleo=exp(r.mul(r).mul(-26)),luz=cerca.rgb.mul(1.16).add(vec3(1,.5,.16).mul(nucleo).mul(.3));
    const halo=cerca.rgb.mul(exp(r.mul(r).mul(-7)).mul(.2));
    const de=mix(gris,luz.mul(lente).add(halo).add(gris.mul(.4)),enc);
    const media=vec3(.018,.0165,.0155).add(lejos.rgb.mul(1.02));
    const k=smoothstep(.38,1.0,px),panel=mix(de,media,k),hay=mix(cerca.a,lejos.a,k).mul(dentro);
    return vec4(mix(texture(chapa,q0).rgb,panel,hay),1);
  })();
  return m;
}

// ---- lo que pone cada panel --------------------------------------------------
const IDIOMAS=[[/^(7[0-9]|04104|04307|04)/,['Tren','Destinació','Via','Sortides','Arribades']],[/^(6[0-9]|03216|03)/,['Tren','Destinació','Via','Eixides','Arribades']],
  [/^(13|11|14[3-9])/,['Trena','Helmuga','Trenbidea','Irteerak','Iritsierak']],[/^(2[0-3]|31)/,['Tren','Destino','Vía','Saídas','Chegadas']]];
const CATALUNYA=new Set(['04104','04307']),VALENCIA=new Set(['03216','65000','60911','65300']);
function propio(id=''){
  if(/^7[0-9]/.test(id)&&!/^708|^70[0-3]/.test(id)||CATALUNYA.has(id))return IDIOMAS[0][1];
  if(VALENCIA.has(id))return IDIOMAS[1][1];
  return null;
}
const pon=(g,peso,px)=>{g.font=`${peso} ${px}px ${LETRA}`};
// «Tren | Tren | TRAIN»: español, lengua propia en negra e inglés en pequeño.
function rotulo(g,x,y,px,es,otra,en){
  g.textBaseline='alphabetic';g.textAlign='left';g.fillStyle='#e9ecec';
  const parte=(s,peso,t)=>{pon(g,peso,t);g.fillText(s,x,y);x+=g.measureText(s).width+px*.2};
  const raya=()=>{g.fillRect(x,y-px*.86,Math.max(1,px*.07),px*1.04);x+=px*.26};
  parte(es,500,px);if(otra){raya();parte(otra,800,px)}raya();parte(en.toUpperCase(),500,px*.6);
}
const CHAPA='#1b1e21';
export const PANEL={cols:120,filas:54,ancho:1.6,alto:.574};
// Frontal del teleindicador de vía. `vuelto`: la cara de atrás, con la vía a la izquierda.
export function panelVia({via='',id='',vuelto=false}={}){
  const W=1024,H=367,cv=Object.assign(document.createElement('canvas'),{width:W,height:H}),g=cv.getContext('2d',{alpha:false});
  const u=W/PANEL.ancho,paso=1.24/120*u,x0=(vuelto?.31:.05)*u,y0=(H-54*paso)/2,l=propio(id);
  const pinta=()=>{
    g.fillStyle=CHAPA;g.fillRect(0,0,W,H);
    const Y=f=>y0+f*paso;
    rotulo(g,x0+2,Y(7.4),35,'Hora','','time');
    rotulo(g,x0+34*paso,Y(7.4),35,'Tren',l?.[0],'train');
    rotulo(g,x0+2,Y(25.9),35,'Destino',l?.[1],'destination');
    // Marcos rehundidos de las franjas.
    g.fillStyle='#08090a';for(const [x,y,w,h] of [[0,9,30,11],[34,9,86,11],[0,27,120,11],[0,39,120,11]])g.fillRect(x0+x*paso-3,Y(y)-3,w*paso+6,h*paso+6);
    const xv=vuelto?.045*u:(.05+1.24+.055)*u;
    g.textAlign='left';g.fillStyle='#eef0f0';pon(g,500,31);g.fillText('Vía',xv,Y(6.6));
    let y=Y(6.6);if(l){y+=31;pon(g,800,31);g.fillText(l[2],xv,y)}
    y+=22;pon(g,500,17);g.fillText('PLATFORM',xv,y);
    const n=String(via||'');pon(g,400,186);const a=g.measureText(n).width,sitio=.225*u;
    g.save();g.translate(xv-4,H-44);g.scale(Math.min(1,sitio/Math.max(1,a)),1);g.fillText(n,0,0);g.restore();
  };
  pinta();
  const chapa=new T.CanvasTexture(cv);chapa.colorSpace=T.SRGBColorSpace;chapa.anisotropy=8;
  const m=new Matriz(120,54),zona=[x0/W,y0/H,(x0+120*paso)/W,(y0+54*paso)/H];
  const f={hora:m.franja(0,9,30,11),tren:m.franja(34,9,86,11),destino:m.franja(0,27,120,11),aviso:m.franja(0,39,120,11)};
  return {cv,chapa,matriz:m,f,zona,repinta(){pinta();chapa.needsUpdate=true}};
}
const PASO=34;                                     // columnas por segundo del texto que corre
// Desplazamiento: espera, corre hasta perderse por la izquierda y vuelve a entrar por la derecha.
function vuelta(ancho,sitio,t,espera=1.6){
  if(t==null)return ancho>sitio?0:0;
  const total=espera+(ancho+sitio)/PASO,q=t/1000%total;
  return q<espera?0:(()=>{const c=Math.floor((q-espera)*PASO);return c<ancho+8?c:c-(ancho+8)-sitio})();
}
const nombreTren=(r,cat)=>{
  const p=String(r.product||''),l=lineaDe(r);
  if(r.local||l)return [/^R/.test(l?.k||'')||cat?'RETARDIES':'CERCANIAS',l?l.texto.replace('-',''):''];
  return [/^avlo/i.test(p)?'AVMI':p,String(r.number||'')];
};
// Devuelve si hay texto en movimiento. `r` lleva `falta`, los minutos que quedan.
export function ponVia(q,r,t=null,{cat=false}={}){
  const {matriz:m,f}=q;for(const k of Object.values(f))m.borra(k);
  let mueve=false;
  if(r){
    const fin=!!r.finEnVia,at=fin?r.arrival:r.dep,tarde=Math.round(r.delay||0),[tren,num]=nombreTren(r,cat);
    const luce=t==null||r.falta>1.05||r.falta< -3||t%1000<620;
    if(luce)m.escribe(f.hora,hora(at),AMBAR);
    m.escribe(f.tren,tren,AMBAR);if(num&&anchoDe(tren)+anchoDe(num)+8<=f.tren.w)m.escribe(f.tren,num,AMBAR,{lado:'der'});
    const d=fin?(r.origin||r.origen?'DE '+(r.origin||r.origen):'FIN DE TRAYECTO'):String(r.destination||''),a=anchoDe(d);
    if(a<=f.destino.w)m.escribe(f.destino,d,AMBAR,{lado:'centro'});
    else{m.escribe(f.destino,d,AMBAR,{corre:vuelta(a,f.destino.w,t,2.4)});mueve=true}
    const avisos=[];
    if(tarde>0)avisos.push(`RETRASO ${tarde} MIN. SALIDA PREVISTA ${hora(at+tarde)}`);
    if(fin)avisos.push('FIN DE TRAYECTO. NO ADMITE VIAJEROS');
    else if(r.stops?.length)avisos.push((cat?'PARADES: ':'PARADAS: ')+[...r.stops.map(s=>s.n??s),r.fin!=null?r.destination:null].filter(Boolean).join(', '));
    const s=avisos.join('   >   ');
    if(s){const w=anchoDe(s);if(w<=f.aviso.w)m.escribe(f.aviso,s,ROJO,{lado:'centro'});else{m.escribe(f.aviso,s,ROJO,{corre:vuelta(w,f.aviso.w,t,1.2)});mueve=true}}
  }
  m.sube();return mueve;
}

// Tablero de salidas o llegadas del vestíbulo, con la cabecera verde.
export function tableroLed({w=3.18,h=1.79,llegada=false,id='',acceso=false}={}){
  const pitch=Math.max(.0098,w/330),cols=Math.round((w-.06)/pitch),filas=Math.round((h-.03)/pitch);
  const W=w>=h?1400:Math.round(1400*w/h),H=Math.round(W*h/w),cv=Object.assign(document.createElement('canvas'),{width:W,height:H}),g=cv.getContext('2d',{alpha:false});
  const u=W/w,p=pitch*u,x0=(W-cols*p)/2,y0=(H-filas*p)/2,l=propio(id);
  const cab=23,rot=9,paso=15,n=Math.max(1,Math.floor((filas-cab-rot-15)/paso));
  const anchos={hora:30,tren:54,num:30,via:acceso?35:17,acc:acceso?24:0,obs:54};
  let col=0;const C={};const mete=(k,a)=>{C[k]=[col,a];col+=a+4};
  const resto=cols-(anchos.hora+anchos.tren+anchos.num+anchos.via+anchos.obs+(acceso?anchos.acc+4:0))-20;
  if(resto<66){anchos.obs=Math.max(0,anchos.obs-66+resto)}
  mete('hora',anchos.hora);mete('destino',Math.max(66,resto));mete('tren',anchos.tren);mete('num',anchos.num);if(acceso)mete('acc',anchos.acc);mete('via',anchos.via);if(anchos.obs>20)mete('obs',cols-col);
  const m=new Matriz(cols,filas),F=[],Y=i=>cab+rot+i*paso;
  for(let i=0;i<n;i++)F.push(Object.fromEntries(Object.entries(C).map(([k,[x,a]])=>[k,m.franja(x,Y(i),a,11)])));
  const pie=m.franja(24,Y(n),cols-48,11);
  const pinta=()=>{
    g.fillStyle=CHAPA;g.fillRect(0,0,W,H);
    g.fillStyle='#0a7a3f';g.fillRect(x0-4,y0-4,cols*p+8,(cab-2)*p);
    g.textBaseline='alphabetic';g.textAlign='left';g.fillStyle='#fff';const px=cab*p*.52,by=y0+cab*p*.6;
    const es=llegada?'Llegadas':'Salidas',en=llegada?'ARRIVALS':'DEPARTURES',pr=l?.[llegada?4:3];
    let x=x0+14;for(const [s,peso,k] of [[es,800,1],...(pr?[[pr,500,.9]]:[]),[en,500,.56]]){pon(g,peso,px*k);g.fillText(s,x,by);x+=g.measureText(s).width+px*.28;if(s!==en){g.fillRect(x-px*.1,by-px*.8,2,px);x+=px*.16}}
    logo(g,x0+cols*p-px*3.5,y0+p*4.4,px*.98,'#fff');
    const t=p*5.6,yb=y0+(cab+6.8)*p,rotula=(k,s,sub)=>{if(!C[k])return;const X=x0+C[k][0]*p;g.fillStyle='#e6e9e9';pon(g,500,t);g.fillText(s,X,yb-t*.34);pon(g,500,t*.5);g.fillText(sub,X,yb+t*.24)};
    rotula('hora','Hora','TIME');rotula('destino',llegada?'Procedencia':'Destino',llegada?'COMING FROM':'DESTINATION');rotula('tren','Tren','TRAIN');rotula('via','Vía','PLATFORM');
    rotula('acc','Acceso','GATE');rotula('obs','Observaciones','REMARKS');
    g.fillStyle='#08090a';for(const q of m.franjas)g.fillRect(x0+q.x*p-2,y0+q.y*p-2,q.w*p+4,q.h*p+4);
  };
  pinta();
  const chapa=new T.CanvasTexture(cv);chapa.colorSpace=T.SRGBColorSpace;chapa.anisotropy=8;
  return {cv,chapa,matriz:m,F,pie,n,llegada,zona:[x0/W,y0/H,(x0+cols*p)/W,(y0+filas*p)/H],repinta(){pinta();chapa.needsUpdate=true}};
}
export function ponTablero(q,filas,t=null,{cuenta,accesoDe,viaDe,aviso='',cat=false}={}){
  const {matriz:m,F,pie,llegada}=q;let mueve=false;
  for(const k of m.franjas)m.borra(k);
  F.forEach((f,i)=>{
    const r=filas[i];if(!r)return;
    const at=llegada?r.arrival:r.dep,falta=cuenta?cuenta(r):99,tarde=Math.round(r.delay||0),[tren,num]=nombreTren(r,cat);
    if(t==null||falta>3||falta< -3||t%1000<620)m.escribe(f.hora,hora(at));
    const d=String(llegada?r.origin||r.origen||'':r.destination||''),a=anchoDe(d);
    if(a<=f.destino.w)m.escribe(f.destino,d);else{m.escribe(f.destino,d,AMBAR,{corre:vuelta(a,f.destino.w,t==null?null:t+i*900,3)});mueve=true}
    const corto=anchoDe(tren)<=f.tren.w?tren:limpio(tren).slice(0,Math.floor((f.tren.w+1)/6));m.escribe(f.tren,corto);
    m.escribe(f.num,num,AMBAR,{lado:'der'});
    const v=viaDe?viaDe(r,falta):r.platform!=null&&falta<=30?{texto:String(r.platform)}:null;if(v)m.escribe(f.via,v.texto.replace(/ [·-] /,'-'),AMBAR,{lado:'der',margen:3});
    if(f.acc){const s=accesoDe?.(r);if(s)m.escribe(f.acc,limpio(s).slice(0,4).trim(),AMBAR,{lado:'centro'})}
    if(f.obs){
      const trozos=[];if(tarde>0)trozos.push([`RETRASO ${tarde} MIN`,ROJO]);
      if(trozos.length){const [s,c]=trozos[t==null?0:Math.floor(t/4200)%trozos.length],w=anchoDe(s);
        if(w<=f.obs.w)m.escribe(f.obs,s,c);else{m.escribe(f.obs,s,c,{corre:vuelta(w,f.obs.w,t,1.5)});mueve=true}}
      if(trozos.length>1)mueve=true;
    }
  });
  if(aviso){const a=anchoDe(aviso);m.escribe(pie,aviso,ROJO,{corre:a>pie.w?vuelta(a,pie.w,t,1):0,lado:a>pie.w?'izq':'centro'});if(a>pie.w)mueve=true}
  m.sube();return mueve;
}
