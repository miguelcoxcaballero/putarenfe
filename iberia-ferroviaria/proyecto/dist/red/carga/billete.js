// El billete sale de la impresora al ritmo de la carga. Cada vez es otro viaje.
import {cl,sm,mx,az,nz,cubre,imagen,letra,lienzo,rgb,TAU} from './util.js';
// origen, destino, sale, llega, producto, tren, precio
export const VIAJES=[
  ['MADRID CHAM','VALENC.JSO','09.10','11.02','AVE','05100',46.30],['MADRID P.A.','SEVILLA SJ','11.00','13.32','AVE','02110',62.15],
  ['BARNA SANTS','MADRID P.A.','07.40','10.10','AVE','03072',71.90],['MADRID P.A.','MALAGA M.Z','12.35','15.21','AVE','02122',58.45],
  ['MADRID CHAM','A CORUÑA','14.05','17.39','INTERCITY','04145',49.70],['OVIEDO','MADRID CHAM','07.25','10.33','AVE','05073',44.60],
  ['BILBAO AB.','BARNA SANTS','06.30','13.19','INTERCITY','00434',38.95],['ZARAGOZA D.','HUESCA','18.47','19.32','REGIONAL','15664',7.85],
  ['LEON','GIJON','16.20','17.58','REGIONAL','12503',12.40],['CADIZ','SEVILLA SJ','08.05','09.43','REGIONAL','13020',16.75],
  ['MURCIA C.','MADRID CHAM','17.20','20.06','AVE','05172',41.25],['ALICANTE T.','MADRID CHAM','19.05','21.36','AVE','05195',43.80],
  ['GRANADA','MADRID P.A.','06.55','10.23','AVE','02089',52.10],['VIGO URZAIZ','A CORUÑA','10.15','11.38','REGIONAL','09114',18.35],
  ['SALAMANCA','MADRID CHAM','06.48','08.24','INTERCITY','08069',24.50],['S.SEBASTIAN','MADRID CHAM','08.37','13.56','INTERCITY','04086',39.20],
  ['VALENC.NOR','TERUEL','16.13','18.47','REGIONAL','18504',14.90],['CORDOBA C.','ALGECIRAS','15.10','18.22','INTERCITY','09330',21.65],
  ['PAMPLONA','ZARAGOZA D.','07.02','08.52','REGIONAL','16006',15.20],['MADRID P.A.','HUELVA','16.10','19.52','INTERCITY','02384',47.15],
  ['TARRAGONA','BARNA FRANÇA','17.35','18.41','REGIONAL','15040',8.05],['CUENCA F.Z.','VALENC.JSO','07.37','08.35','AVE','05270',24.80],
  ['SANTANDER','MADRID CHAM','14.00','18.12','INTERCITY','04142',36.40],['CARTAGENA','MURCIA C.','20.10','21.01','REGIONAL','14061',5.90]];
const MES=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'],E=10,AN=203,AL=82;
const dosMil=n=>n.toFixed(2).replace('.',',').padStart(8,'*');
function papel(v,iso,n){
  const c=lienzo(AN*E,AL*E),g=c.getContext('2d');g.scale(E,E);
  const q=g.createLinearGradient(0,0,AN,AL);q.addColorStop(0,'#fbf8ea');q.addColorStop(.5,'#f7f4e4');q.addColorStop(1,'#f9f5e7');
  // troquelado: esquinas redondas, muescas a media altura
  g.beginPath();g.roundRect(.3,.3,AN-.6,AL-.6,3.4);g.fillStyle=q;g.fill();
  g.globalCompositeOperation='destination-out';for(const x of [.3,AN-.3]){g.beginPath();g.ellipse(x,AL/2,1.5,3.2,0,0,TAU);g.fill()}g.globalCompositeOperation='source-atop';
  // trama de seguridad
  g.lineWidth=.14;for(let y=3;y<AL;y+=3){g.strokeStyle=y%6?'#e7b98a3d':'#8fb9c433';g.beginPath();for(let x=0;x<=AN;x+=1.5)g.lineTo(x,y+.35*Math.sin(x*.42+y));g.stroke()}
  for(let x=3;x<AN;x+=3){g.strokeStyle=x%6?'#e7b98a33':'#8fb9c42c';g.beginPath();for(let y=0;y<=AL;y+=1.5)g.lineTo(x+.35*Math.sin(y*.42+x),y);g.stroke()}
  for(let i=0;i<2600;i++){g.fillStyle=az(i,4)<.5?'#b49a6a12':'#ffffff30';g.fillRect(az(i,1)*AN,az(i,2)*AL,.12+az(i,3)*.7,.09)}
  g.globalCompositeOperation='source-over';
  const T=(s,x,y,t=3.5,{neg=0,mono=1,al='left',col='#26222b',giro=0,it=0}={})=>{g.save();g.translate(x,y);if(giro)g.rotate(giro);g.fillStyle=col;g.textAlign=al;g.font=`${it?'italic ':''}${neg?700:400} ${t}px ${mono?'"Courier Prime",monospace':'"Barlow Condensed",sans-serif'}`;g.fillText(s,0,0);
    g.restore()};
  // impreso de antemano
  g.save();g.translate(23,12.2);g.font='italic 700 11px "Barlow Condensed",sans-serif';g.fillStyle='#8b0f67';g.transform(1,0,-.10,1,0,0);g.fillText('ten fe',0,0);g.restore();
  for(const [s,x,t,neg] of [['CONSÉRVESE HASTA EL FINAL DEL VIAJE',9.2,2.7,1],['Equipaje máximo: 3 bultos, sin superar en conjunto 20 kg',12.9,1.95,0],['Condiciones generales del contrato en las taquillas de ten fe',16,1.95,0]])T(s,x,AL/2,t,{mono:0,giro:-Math.PI/2,al:'center',neg,col:'#4a3b48'});
  g.strokeStyle='#4a3b48';g.lineWidth=.22;const X=20,Y=24,W=121,H=38.3;g.strokeRect(X,Y,W,H);g.beginPath();g.moveTo(X,Y+18.6);g.lineTo(X+W,Y+18.6);g.moveTo(X,Y+21.4);g.lineTo(X+W,Y+21.4);g.moveTo(X+71,Y);g.lineTo(X+71,Y+18.6);g.moveTo(X+71,Y+21.4);g.lineTo(X+71,Y+H);g.stroke();
  for(const b of [0,21.2]){['Fecha:','Salida:','Llegada:','Producto:'].forEach((s,i)=>i*4.3+b<36&&T(s,X+1,Y+3.5+b+i*4.05,2.5,{mono:0,col:'#4a3b48'}));['Coche:','Plaza:'].forEach((s,i)=>T(s,X+72,Y+3.5+b+i*4.05,2.5,{mono:0,col:'#4a3b48'}))}
  g.setLineDash([1.1,1.1]);g.strokeStyle='#9a8a9055';g.beginPath();g.moveTo(147,1);g.lineTo(147,AL-1);g.stroke();g.setLineDash([]);
  g.fillStyle='#f59b2fcc';g.fillRect(60,74.5,34,4.2);
  // impresión térmica
  const [de,a,s,l,pr,tr,eu]=v,[yy,mm,dd]=iso.split('-'),f=dd+MES[+mm-1]+yy.slice(2),r=k=>Math.floor(az(n*13+k,8)*1e9),ABC='ABCDEFGHJKLMNPQRSTUVWXYZ',cod=Array.from({length:4},(_,i)=>ABC[r(i)%24]).join('')+String(r(9)%1e4).padStart(4,'0'),loc=Array.from({length:6},(_,i)=>(ABC+'23456789')[r(i+20)%32]).join(''),num='7'+String(r(30)).padStart(9,'0')+String(r(31)%1000).padStart(3,'0'),co=1+r(40)%8,pl=1+r(41)%19+'ABCD'[r(42)%4],gas=eu*.035,hh=String(7+r(50)%13).padStart(2,'0')+'.'+String(r(51)%60).padStart(2,'0');
  T('Billete + Reserva',56,10.6,4.6,{neg:1});T('LOC.: '+loc,112,10.2,3.7);T(num,26,22,3.7);T(cod+' '+String(r(60)%9000+1000),104,17.4,3.7);T(f+' '+hh,104,21.8,3.7);
  T(f,X+15,Y+3.7,3.9);T(de,X+15,Y+7.9,3.9,{neg:1});T(s,X+56,Y+7.9,3.9,{neg:1});T(a,X+15,Y+12,3.9,{neg:1});T(l,X+56,Y+12,3.9,{neg:1});T(pr,X+15,Y+16.1,3.9);T(tr,X+54,Y+16.1,3.9);T(String(co),X+81,Y+3.7,3.9,{neg:1});T(pl,X+81,Y+7.9,3.9,{neg:1});T(pr==='REGIONAL'?'UNICA':'ESTANDAR',X+93,Y+3.7,3.9);T('SENTADA',X+93,Y+7.9,3.9);
  T('Cierre del acceso',X+15,Y+25,3.7);T('al tren 2 minutos',X+15,Y+29.1,3.7);T('antes de la salida',X+15,Y+33.2,3.7);
  T('013 GENERAL',20,65.6,3.7);T('TARJETA',20,69.8,3.7);T('450**********0'+String(r(70)%90+10),20,74,3.7);
  T('Precio',79,65.6,3.7);T('Gastos gestion',79,69.8,3.7);T('TOTAL (Euros)',79,74,3.7,{neg:1});T('IVA 10%',79,78.2,3.7);for(const [i,x] of [eu,gas,eu+gas,(eu+gas)/11].entries())T(': '+dosMil(x),115,65.6+i*4.2,3.7,{neg:i===2});
  T('0710'+String(r(80)).padStart(10,'0'),61,78,3.4,{col:'#26222bb0'});
  T(cod,150,10.2,3.7);T(f+' '+hh,150,14.4,3.7);['Fecha:','Tren:','','Coche:','Plaza:'].forEach((s,i)=>T(s,150,21+i*4.8,2.5,{mono:0,col:'#4a3b48'}));[f,tr,de.slice(0,3)+' '+a.slice(0,3),String(co),pl].forEach((s,i)=>T(s,160,21+i*4.8,3.8,{neg:i>1}));
  T('Tarifa: 013',150,65.6,3.5);T('Total '+dosMil(eu+gas),150,69.8,3.5);
  g.fillStyle='#1f1b24';let y=16;for(let i=0;y<62;i++){const h=.28+.3*(r(100+i)%4);g.fillRect(185,y,10,h);y+=h+.28+.28*(r(200+i)%3)}
  // cabezal: alguna línea de puntos algo más floja
  g.globalCompositeOperation='source-atop';for(let i=0;i<5;i++){g.fillStyle='#f8f5e63a';g.fillRect(0,az(n+i,31)*AL,AN,.14)}
  g.globalCompositeOperation='source-over';
  return c;
}
// Un tren de verdad del tablón de la estación, escrito como lo escribe la impresora.
const corto=n=>{const s=String(n||'').toUpperCase().normalize('NFD').replace(/(?!N\u0303)([A-Z])[\u0300-\u036f]+/g,'$1').normalize('NFC').replace(/MADRID.*(CHAM).*/,'MADRID CHAM').replace(/MADRID.*ATOCHA.*/,'MADRID P.A.').replace(/[-/(].*$/,'').trim();
  if(s.length<=11)return s;const w=s.split(/\s+/);let r=w[0].slice(0,11);if(w[1]&&r.length<8)r+=' '+w[1].slice(0,10-r.length-1)+'.';return r};
const reloj=(m,p='.')=>String(Math.floor(m/60)%24).padStart(2,'0')+p+String(Math.floor(m)%60).padStart(2,'0');
export const viaje=(de,r)=>{const min=Math.max(6,(r.fin??r.dep+60)-r.dep),pr=String(r.product||'REGIONAL').toUpperCase(),ave=/AVE|AVMI|OUI|YAIR/.test(pr);
  return [corto(de),corto(r.destination),reloj(r.dep),reloj(r.fin??r.dep+60),pr.slice(0,10),String(r.number||'').replace(/\D/g,'').padStart(5,'0').slice(-5),Math.max(1.9,Math.round(min*(ave?.42:.13)*20)/20),r.platform]};
export async function crea({base,letras,vuelta,faja}){
  const [m]=await Promise.all([imagen(base+'impresora.webp'),letra('Courier Prime',letras+'courier-prime-latin-400-normal.woff2','400'),letra('Courier Prime',letras+'courier-prime-latin-700-normal.woff2','700'),letra('Barlow Condensed',letras+'barlow-condensed-latin-600-normal.woff2','400 700')]);
  let v=VIAJES[(vuelta*7+Math.floor(vuelta/4)*5)%VIAJES.length],puesto=false, hoja=null,fechaHoja="",somb=null,sale=0,pos=0,vel=0;
  return {nombre:'billete',viaje:v,cierra(){m.close()},
    dibuja(c,W,H,t,p,fin,datos,dt){
      if(!puesto&&datos.salen?.length&&!(hoja&&p>.12)){puesto=true;const L=datos.salen;v=viaje(datos.nombre,L[Math.floor(az(vuelta,5)*Math.min(8,L.length))]);hoja=null}
      if(!hoja||fechaHoja!==datos.iso){fechaHoja=datos.iso;hoja=papel(v,datos.iso||'2027-01-01',vuelta+3);somb=lienzo(AN,AL);const g=somb.getContext('2d');g.drawImage(hoja,0,0,AN,AL);g.globalCompositeOperation='source-in';g.fillStyle='#0a0208';g.fillRect(0,0,AN,AL)}
      // El papel avanza a golpes de línea, como en la taquilla.
      const q=p*1.0,obj=q>=1?1:Math.floor(q*46)/46+.5/46;vel+=((obj-pos)*210-vel*25)*dt;pos=cl(pos+vel*dt,0,1);if(fin>0)pos=mx(pos,1,cl(fin*6));
      const tiron=sm(.16,.34,fin),gol=sm(.50,.56,fin)*(1-sm(.56,.66,fin)),vuela=Math.pow(sm(.66,1.05,fin),2)*(faja?0:1);
      const vert=H/W>.9,fuera=pos*AN,z=vert?1.02:1.0+.05*sm(0,1,p),punta=(.0055+fuera/1000+.02*tiron+.095)/.36,cx=vert?mx(.2,cl(punta-.14,.2,.86),sm(.05,.4,p))*(1-sm(.1,.5,fin))+.5*sm(.1,.5,fin):.5;
      const k=cubre(W,H,m.width,m.height,z*(vert?mx(1,.999,fin):1),cx,faja?.53:.5),mm=k.w/360,vib=fin>0?0:Math.sin(t*95)*.10*mm*cl(Math.abs(vel)*3);
      c.drawImage(m,k.x,k.y+vib*.3,k.w,k.h);
      const x0=k.x+(95+5.5)*mm,yc=k.y+k.h/2,ala=Math.sin(t*1.7)*.25;
      c.save();
      if(!tiron){c.beginPath();c.rect(x0,0,W,H);c.clip()}
      const px=x0+(fuera-AN+24*tiron)*mm,py=yc-AL/2*mm+vib,esc=1+.02*tiron+.05*gol*-1+.9*vuela;
      c.translate(px+AN/2*mm,py+AL/2*mm);c.rotate(-.035*tiron+.10*vuela);c.scale(esc,esc);c.translate(-AN/2*mm,-AL/2*mm);
      // sombra: crece conforme el papel se levanta de la mesa
      const lev=1.4+2.2*pos+7*tiron+30*vuela;c.globalAlpha=.30;for(const f of [.35,.7,1.05,1.4]){c.drawImage(somb,lev*mm*f*.8,lev*mm*f*1.25+.6*mm,AN*mm,AL*mm)}c.globalAlpha=1;
      c.drawImage(hoja,0,0,AN*mm,AL*mm);
      // curva del papel: viene de un rollo
      c.globalCompositeOperation='multiply';const g=c.createLinearGradient(0,0,AN*mm,0);const u=i=>{const o=.5+.5*Math.sin(i*7.5+1.2+ala*.3);return rgb([255-34*o,252-40*o,246-50*o],.92)};for(let i=0;i<=10;i++)g.addColorStop(i/10,u(i/10));c.fillStyle=g;c.globalCompositeOperation='source-atop';
      c.globalCompositeOperation='multiply';c.beginPath();c.roundRect(.4*mm,.4*mm,(AN-.8)*mm,(AL-.8)*mm,3.4*mm);c.clip();c.fillRect(0,0,AN*mm,AL*mm);
      c.globalCompositeOperation='soft-light';const b=c.createLinearGradient(0,0,AN*mm*.7,AL*mm);b.addColorStop(0,'rgba(255,236,205,.75)');b.addColorStop(.6,'rgba(255,255,255,0)');b.addColorStop(1,'rgba(30,10,50,.45)');c.fillStyle=b;c.fillRect(0,0,AN*mm,AL*mm);c.globalCompositeOperation='source-over';
      if(fin>.53){const X=134*mm,Y=72*mm,r=2.6*mm;c.fillStyle='#1d0c10';c.beginPath();c.arc(X,Y,r,0,TAU);c.fill();c.strokeStyle='#00000055';c.lineWidth=.35*mm;c.stroke()}
      c.restore();
      // sombra de la boca sobre el papel y trocito de papel de la picada
      if(!tiron&&fuera>1){const g=c.createLinearGradient(x0,0,x0+9*mm,0);g.addColorStop(0,'rgba(12,2,10,.62)');g.addColorStop(1,'rgba(12,2,10,0)');c.fillStyle=g;c.fillRect(x0,yc-AL/2*mm,Math.min(9,fuera)*mm,AL*mm)}
      if(vuela>0&&!faja){c.fillStyle=`rgba(255,244,222,${sm(.35,1,vuela)})`;c.fillRect(0,0,W,H)}
    }};
}
