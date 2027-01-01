// Maqueta cortada de una gran obra. El tren recorre el trazado de verdad y el túnel se enciende a su paso.
import {cl,sm,mx,cubre,imagen,json,letra,lienzo,rgb} from './util.js';
export const OBRAS=[
  ['pajares','Variante de Pajares','León y Asturias','Dos túneles gemelos de 24,7 km bajo la Cordillera'],
  ['vasca','La Y vasca','Mondragón y el valle del Deba','Montañas atravesadas túnel a túnel y viaducto a viaducto'],
  ['madrid','Túnel de Madrid','Chamartín y Atocha','7,3 km en ancho internacional por debajo de la ciudad'],
  ['barajas','Alta velocidad a Barajas','Chamartín y Terminal 4','La conexión del aeropuerto con la red de alta velocidad'],
  ['guadarrama','Túneles de Guadarrama','Madrid y Segovia','28,4 km bajo la sierra, los más largos de España'],
  ['barcelona','Túnel de Barcelona','Sants y La Sagrera','5,8 km bajo el Eixample, al lado de la Sagrada Família'],
  ['contreras','Embalse de Contreras','Cuenca y València','Viaductos y túneles encadenados sobre el pantano'],
  ['almonte','Viaducto de Almonte','Extremadura','Un arco de 384 metros sobre el embalse de Alcántara'],
  ['pertus','Túnel de Le Perthus','Figueres y Perpignan','8,3 km para unir las vías de España y Francia'],
  ['abdalajis','Túnel de Abdalajís','Antequera y Málaga','7,3 km de sierra caliza camino de la costa']];
const LISTAS=OBRAS.length;
const tipos=letras=>[letra('Barlow Condensed',letras+'barlow-condensed-latin-600-normal.woff2','600'),letra('Barlow',letras+'barlow-latin-500-normal.woff2','500')];
export const trae=({letras})=>Promise.all(tipos(letras));
export async function crea({base,letras,vuelta,pequeño,faja,obra}){
  const o=OBRAS.find(q=>q[0]===obra)||OBRAS[Math.floor(vuelta/4)%LISTAS],b=base+'relieve/'+o[0];
  const [a,z,d]=await Promise.all([imagen(b+'-a.webp'),imagen(b+'-b.webp'),json(b+'.json'),...tipos(letras)]);
  const P=d.pts,N=P.length-1,en=u=>{const q=cl(u)*N,i=Math.min(N-1,Math.floor(q)),f=q-i;return [0,1,2].map(k=>mx(P[i][k],P[i+1][k],f)).concat(P[i][3])};
  let masc=null;
  return {nombre:'relieve',obra:o,cierra(){a.close();z.close()},
    dibuja(c,W,H,t,p,fin){
      const vert=H>W,u=sm(0,1,p)*.35+p*.65,tr=en(u),acerca=sm(0,.9,fin);
      const k=cubre(W,H,a.width,a.height,(vert?1.0:1.03)+.05*u+.55*acerca*acerca,vert?mx(.16,.84,mx(u,tr[0],.7)):mx(.5,tr[0],.10+.5*acerca),mx(faja?.55:.47,tr[1],.5*acerca));
      c.drawImage(a,k.x,k.y,k.w,k.h);
      // Lo ya recorrido queda encendido, con el borde difuminado a la altura del tren.
      const mw=Math.ceil(W/2),mh=Math.ceil(H/2);if(!masc||masc.width!==mw||masc.height!==mh)masc=lienzo(mw,mh);
      const g=masc.getContext('2d'),xt=(k.x+tr[0]*k.w)/2,pr=k.w*.05/2;
      g.globalCompositeOperation='copy';g.drawImage(z,k.x/2,k.y/2,k.w/2,k.h/2);g.globalCompositeOperation='destination-in';
      const q=g.createLinearGradient(xt-pr,0,xt+pr*1.5,0);q.addColorStop(0,'#000');q.addColorStop(1,'#0000');g.fillStyle=q;g.fillRect(0,0,mw,mh);
      c.drawImage(masc,0,0,W,H);
      tren(c,k,en,u,t);
      if(acerca>0){const x=k.x+tr[0]*k.w,y=k.y+tr[1]*k.h,l=c.createRadialGradient(x,y,0,x,y,Math.max(W,H)*(.12+1.1*acerca));l.addColorStop(0,rgb([255,240,214],sm(.2,1,acerca)));l.addColorStop(1,rgb([255,214,160],0));c.globalCompositeOperation='lighter';c.fillStyle=l;c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over'}
      if(faja){
        // Qué obra es, en una línea y pegado al borde derecho.
        const d=H/24,e=sm(.3,1,t)*(1-sm(.1,.4,fin)),x=W-Math.max(d*1.4,W*.03),y=H*.74;c.globalAlpha=e;c.textAlign='right';c.textBaseline='alphabetic';c.shadowColor='#180614';c.shadowBlur=d*.7;
        c.fillStyle='#fff8ee';c.font=`600 ${d*1.5}px "Barlow Condensed",sans-serif`;c.fillText(o[1],x,y);c.fillStyle='#ffcf9a';c.font=`500 ${d*.72}px Barlow,sans-serif`;c.fillText(o[2],x,y+d*1.05);c.shadowBlur=0;c.globalAlpha=1;return;
      }
      // Cartela de la obra
      const m=Math.min(W,H)*.06,s=Math.min(W*.085,H*.072),e=sm(.25,1,t)*(1-sm(.1,.5,fin));c.globalAlpha=e;c.textBaseline='alphabetic';c.textAlign='left';
      let y=m+s*.9+(vert?H*.05:0);c.fillStyle='#fff8ee';let f=s;c.font=`600 ${f}px "Barlow Condensed",sans-serif`;const an=c.measureText(o[1]).width;if(an>W-m*2){f*=(W-m*2)/an;c.font=`600 ${f}px "Barlow Condensed",sans-serif`}
      c.fillText(o[1],m-(1-e)*s*.4,y);c.font=`500 ${s*.36}px Barlow,sans-serif`;c.fillStyle='#ffcf9a';y+=s*.56;c.fillText(o[2],m,y);
      c.fillStyle='#f0e2dccc';const pal=o[3].split(' ');let l='';for(const w of pal){if(c.measureText(l+' '+w).width>W-m*2&&l){y+=s*.5;c.fillText(l,m,y);l=w}else l=l?l+' '+w:w}y+=s*.5;c.fillText(l,m,y);c.globalAlpha=1;
    }};
  // Composición pegada a la vía, coche a coche, a la escala de la maqueta.
  function tren(c,k,en,u,t){
    const h=P[0][2]*k.h*.95,L=h*5.2/k.w,n=8;
    for(let i=n-1;i>=0;i--){
      const a=en(u-i*L*1.03),b=en(u-(i+1)*L*1.03+L*.03);if(u-i*L<=.001)continue;
      const x0=k.x+b[0]*k.w,y0=k.y+b[1]*k.h,x1=k.x+a[0]*k.w,y1=k.y+a[1]*k.h,w=Math.hypot(x1-x0,y1-y0);
      c.save();c.translate(x0,y0);c.rotate(Math.atan2(y1-y0,x1-x0));
      const g=c.createLinearGradient(0,-h*.55,0,h*.5);g.addColorStop(0,'#fffdf8');g.addColorStop(.55,'#e9e0da');g.addColorStop(1,'#8d7f83');
      c.beginPath();if(i===0){c.moveTo(0,-h*.5);c.lineTo(w*.72,-h*.5);c.quadraticCurveTo(w*.95,-h*.42,w*1.06,h*.22);c.quadraticCurveTo(w*1.05,h*.45,w*.95,h*.45);c.lineTo(0,h*.45)}
      else if(i===n-1){c.moveTo(w,-h*.5);c.lineTo(w*.28,-h*.5);c.quadraticCurveTo(w*.05,-h*.42,-w*.06,h*.22);c.quadraticCurveTo(-w*.05,h*.45,w*.05,h*.45);c.lineTo(w,h*.45)}
      else c.rect(0,-h*.5,w,h*.95);c.closePath();c.fillStyle=g;c.fill();
      c.fillStyle='#a3127a';c.fillRect(i===n-1?w*.02:0,h*.12,w*(i?1:.97),h*.13);
      c.fillStyle='#ffdf9c';for(let j=0;j<7;j++)if(!(i===0&&j>4)&&!(i===n-1&&j<2))c.fillRect(w*(.07+j*.128),-h*.26,w*.094,h*.25);
      if(i===0){c.fillStyle='#22262f';c.beginPath();c.moveTo(w*.74,-h*.34);c.lineTo(w*.86,-h*.3);c.lineTo(w*.93,-h*.04);c.lineTo(w*.76,-h*.08);c.fill()}
      c.restore();
      if(i===0){const x=x1,y=y1+h*.15,r=h*7,l=c.createRadialGradient(x,y,0,x+r*.25,y,r);l.addColorStop(0,'rgba(255,244,214,1)');l.addColorStop(.12,'rgba(255,224,170,.55)');l.addColorStop(1,'rgba(255,200,130,0)');c.globalCompositeOperation='lighter';c.fillStyle=l;c.fillRect(x-r,y-r,r*2.4,r*2);c.globalCompositeOperation='source-over'}
    }
  }
}
