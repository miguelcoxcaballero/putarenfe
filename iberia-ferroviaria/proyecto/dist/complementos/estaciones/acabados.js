// Acabados procedurales: cada uno dibuja en lienzo un color y una altura, y de la
// altura sale el mapa de normales. Las coordenadas UV van siempre en metros, igual que
// en los materiales de estaciones/materials.js. Los materiales se guardan en
// look.materials, así que se liberan con él y se comparten entre piezas.
//
//   const piedra=acabado(b.look,'sillar',{color:'#d9cdb2',largo:.9,alto:.42});
//   b.wall(0,4,0,20,8,0xffffff,piedra);          // blanco = color del acabado; otro color lo tiñe
import * as T from '../../estaciones/vendor/three.js';
import {canvasOf} from '../../estaciones/materials.js';
import {seeded} from '../../estaciones/layout.js';

const css=c=>typeof c==='number'?'#'+c.toString(16).padStart(6,'0'):c;
const rgb=c=>{const n=parseInt(css(c).slice(1),16);return [n>>16,n>>8&255,n&255]};
const gris=v=>{const n=Math.max(0,Math.min(255,Math.round(v*255)));return 'rgb('+n+','+n+','+n+')'};
// Aclara (k>0) u oscurece (k<0) un color y lo desplaza un poco hacia cálido o frío.
const matiz=(c,k,calor=0)=>{const [r,g,b]=rgb(c),f=v=>Math.max(0,Math.min(255,Math.round(k>0?v+(255-v)*k:v*(1+k))));
  return 'rgb('+f(r+calor*14)+','+f(g+calor*3)+','+f(b-calor*12)+')'};

// Pincel doble: todo lo que pinta en el color lo deja también en la altura (0 hondo, 1 saliente).
class Pincel{
  constructor(w,h,mx,my,semilla,conAltura){
    this.w=w;this.h=h;this.mx=mx;this.my=my;this.k=w/mx;this.ky=h/my;
    this.rand=seeded(semilla);
    this.lienzo=canvasOf(w,h);this.c=this.lienzo.getContext('2d');
    this.c.setTransform(this.k,0,0,this.ky,0,0);
    if(conAltura){
      this.altura=canvasOf(w,h);this.a=this.altura.getContext('2d',{willReadFrequently:true});
      this.a.setTransform(this.k,0,0,this.ky,0,0);
    }
  }
  az(a=0,b=1){return a+(b-a)*this.rand()}
  fondo(color,alt=.5){this.rect(0,0,this.mx,this.my,color,alt)}
  // Repite la pieza al otro lado si se sale del lienzo, para que el dibujo empalme.
  repetido(x,y,w,h,fn){
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const X=x+i*this.mx,Y=y+j*this.my;
      if(X+w<=0||Y+h<=0||X>=this.mx||Y>=this.my)continue;
      fn(X,Y);
    }
  }
  rect(x,y,w,h,color,alt){
    this.repetido(x,y,w,h,(X,Y)=>{
      if(color){this.c.fillStyle=css(color);this.c.fillRect(X,Y,w,h)}
      if(alt!=null&&this.a){this.a.fillStyle=gris(alt);this.a.fillRect(X,Y,w,h)}
    });
  }
  // Bloque con cantos redondeados y un bisel en la altura.
  bloque(x,y,w,h,color,alt=.8,bisel=.01,radio=0){
    this.repetido(x-bisel,y-bisel,w+2*bisel,h+2*bisel,(X,Y)=>{
      X+=bisel;Y+=bisel;
      if(color){this.c.fillStyle=css(color);this.c.beginPath();this.c.roundRect(X,Y,w,h,radio);this.c.fill()}
      if(!this.a)return;
      const n=4;
      for(let i=0;i<=n;i++){
        const t=i/n,m=bisel*t;
        this.a.fillStyle=gris(alt*(.62+.38*Math.sqrt(t)));
        this.a.beginPath();this.a.roundRect(X+m,Y+m,Math.max(.001,w-2*m),Math.max(.001,h-2*m),radio);this.a.fill();
      }
    });
  }
  figura(puntos,color,alt,x=0,y=0){
    const xs=puntos.map(p=>p[0]),ys=puntos.map(p=>p[1]),a=Math.min(...xs),b=Math.min(...ys);
    this.repetido(x+a,y+b,Math.max(...xs)-a,Math.max(...ys)-b,(X,Y)=>{
      for(const [g,f] of [[this.c,color&&css(color)],[this.a,alt!=null&&gris(alt)]]){
        if(!g||!f)continue;
        g.fillStyle=f;g.beginPath();
        puntos.forEach((p,i)=>g[i?'lineTo':'moveTo'](X-a+p[0],Y-b+p[1]));g.closePath();g.fill();
      }
    });
  }
  disco(x,y,r,color,alt){
    this.repetido(x-r,y-r,2*r,2*r,(X,Y)=>{
      if(color){this.c.fillStyle=css(color);this.c.beginPath();this.c.arc(X+r,Y+r,r,0,7);this.c.fill()}
      if(alt!=null&&this.a){this.a.fillStyle=gris(alt);this.a.beginPath();this.a.arc(X+r,Y+r,r,0,7);this.a.fill()}
    });
  }
  linea(x0,y0,x1,y1,g,color,alt){
    for(const [c,f] of [[this.c,color&&css(color)],[this.a,alt!=null&&gris(alt)]]){
      if(!c||!f)continue;
      c.strokeStyle=f;c.lineWidth=g;
      for(const i of [-1,0,1])for(const j of [-1,0,1]){c.beginPath();c.moveTo(x0+i*this.mx,y0+j*this.my);c.lineTo(x1+i*this.mx,y1+j*this.my);c.stroke()}
    }
  }
  // Grano fino: miles de motas claras y oscuras. En la altura deja rugosidad.
  grano(n,tam=.004,fuerza=.1,relieve=.05,claro='255,252,244',oscuro='38,32,26'){
    for(let i=0;i<n;i++){
      const x=this.rand()*this.mx,y=this.rand()*this.my,s=tam*this.az(.4,1.6),k=this.rand();
      this.c.fillStyle='rgba('+(k>.5?claro:oscuro)+','+(fuerza*this.az(.3,1)).toFixed(3)+')';this.c.fillRect(x,y,s,s*this.az(.6,1.4));
      if(this.a&&relieve&&i%2){this.a.fillStyle='rgba('+(k>.5?'255,255,255':'0,0,0')+','+relieve+')';this.a.fillRect(x,y,s,s)}
    }
  }
  // Manchas amplias y suaves: suciedad, escorrentías, variación de tanda.
  manchas(n,r=.5,fuerza=.08,colores=['60,50,38','255,250,238']){
    for(let i=0;i<n;i++){
      const R=r*this.az(.45,1.5),x=this.rand()*this.mx,y=this.rand()*this.my,col=colores[i%colores.length],f=fuerza*this.az(.4,1);
      this.repetido(x-R,y-R,2*R,2*R,(X,Y)=>{
        const g=this.c.createRadialGradient(X+R,Y+R,0,X+R,Y+R,R);
        g.addColorStop(0,'rgba('+col+','+f+')');g.addColorStop(1,'rgba('+col+',0)');
        this.c.fillStyle=g;this.c.fillRect(X,Y,2*R,2*R);
      });
    }
  }
  // Vetas onduladas (mármol, madera). dir 0 = horizontal.
  vetas(n,color,ancho=.004,onda=.05,alfa=.3){
    const c=this.c;c.strokeStyle=css(color);
    for(let i=0;i<n;i++){
      const y=this.rand()*this.my,f=1+Math.floor(this.rand()*3),fase=this.rand()*7,am=onda*this.az(.4,1.5);
      c.globalAlpha=alfa*this.az(.3,1);c.lineWidth=ancho*this.az(.3,1.8);
      for(const j of [-1,0,1]){
        c.beginPath();
        for(let k=0;k<=24;k++){const x=k/24*this.mx,Y=y+j*this.my+am*Math.sin(k/24*Math.PI*2*f+fase);c[k?'lineTo':'moveTo'](x,Y)}
        c.stroke();
      }
    }
    c.globalAlpha=1;
  }
}

function normales(altura,fuerza){
  const {width:w,height:h}=altura,s=altura.getContext('2d').getImageData(0,0,w,h).data;
  const c=canvasOf(w,h),g=c.getContext('2d'),im=g.createImageData(w,h),d=im.data,k=fuerza/255;
  for(let y=0,i=0;y<h;y++){
    const a=((y+h-1)%h)*w,m=y*w,b=((y+1)%h)*w;
    for(let x=0;x<w;x++,i+=4){
      const l=(x+w-1)%w,r=(x+1)%w;
      const nx=(s[(m+l)*4]-s[(m+r)*4])*k,ny=(s[(b+x)*4]-s[(a+x)*4])*k,n=127.5/Math.sqrt(nx*nx+ny*ny+1);
      d[i]=nx*n+127.5;d[i+1]=ny*n+127.5;d[i+2]=n+127.5;d[i+3]=255;
    }
  }
  g.putImageData(im,0,0);
  return c;
}
function textura(look,lienzo,mx,my,color){
  const t=new T.CanvasTexture(lienzo);
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1/mx,1/my);
  t.anisotropy=look.detailed?8:2;
  return t;
}

// Material con dibujo propio, por si ningún acabado sirve. `pinta(p)` recibe un Pincel en metros.
//   materialPropio(look,'friso de cerámica',{metros:[2,.6],pinta:p=>{p.fondo('#fff');p.disco(.5,.3,.1,'#07a',.8)}})
// Opciones: px (lado mayor), rugosidad, metal, fuerza (relieve), alfa (recorta lo transparente),
// emite (0..1, brilla con su propio dibujo: vidrieras, rótulos), transparente (opacidad), lado.
export function materialPropio(look,nombre,{metros:[mx,my],pinta,px=1024,rugosidad=.8,metal=.02,fuerza=2,alfa=false,emite=0,transparente=0,ambiente=1}){
  const clave='c:'+nombre;
  if(look.materials.has(clave))return look.materials.get(clave);
  const lado=look.detailed?px:Math.min(512,px/2),e=lado/Math.max(mx,my);
  const w=Math.max(16,Math.round(mx*e)),h=Math.max(16,Math.round(my*e));
  const p=new Pincel(w,h,mx,my,nombre,look.detailed&&fuerza>0);
  pinta(p);
  const m=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide,roughness:rugosidad,metalness:metal,envMapIntensity:ambiente});
  m.map=textura(look,p.lienzo,mx,my,true);
  if(p.altura){m.normalMap=textura(look,normales(p.altura,fuerza),mx,my,false);p.altura.width=1}
  if(alfa)m.alphaTest=.5;
  if(transparente){m.transparent=true;m.opacity=transparente;m.depthWrite=false;m.forceSinglePass=true}
  if(emite){m.emissive=new T.Color(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=emite}
  m.name=nombre;m.userData={...m.userData,order:transparente?3:0};
  look.materials.set(clave,m);
  return m;
}

// Cada acabado: medida de la repetición en metros, opciones del material y dibujo.
const catalogo={
  // aparejo: soga | tizon | flamenco | ingles
  ladrillo:{color:'#b0614a',junta:'#c9bba6',largo:.245,alto:.055,tendel:.011,aparejo:'flamenco',variacion:.16,rugosidad:.88,fuerza:2.6,
    metros:o=>[8*(o.largo+o.tendel),16*(o.alto+o.tendel)],
    pinta(p,o){
      p.fondo(o.junta,.3);p.grano(16000,.004,.18,.08);
      const L=o.largo+o.tendel,H=o.alto+o.tendel,tizon=(o.largo-o.tendel)/2;
      for(let f=0;f<16;f++){
        const a=o.aparejo,todoTizon=a==='tizon'||a==='ingles'&&f%2;
        let x=a==='flamenco'?(f%2?(L+tizon+o.tendel)/2:0):todoTizon?(f%2?L/4:0):f%2?L/2:0,i=0;
        const fin=x+8*L-.002;
        // El flamenco no cierra exacto en ocho sogas: se estira cada pareja a un submúltiplo.
        const par=8*L/6,ajuste=a==='flamenco'?par/(L+tizon+o.tendel):1;
        while(x<fin){
          const corto=a==='flamenco'?i%2:todoTizon,w=(corto?tizon:o.largo)*ajuste;
          const paso=(corto?tizon+o.tendel:L)*ajuste;
          const k=p.az(-o.variacion,o.variacion*.75)-(p.rand()<.07?.16:0);
          p.bloque(x+.002*p.rand(),f*H+.0015*p.rand(),Math.min(w,paso-o.tendel*.8),o.alto,matiz(o.color,k,p.az(-.6,.6)),p.az(.72,.9),.0035,.002);
          x+=paso;i++;
        }
      }
      p.grano(26000,.0035,.16,.06);p.manchas(26,.5,.07);
    }},
  // relieve: liso | almohadillado | rustico
  sillar:{color:'#d8cbb0',junta:null,largo:.92,alto:.44,llaga:.007,relieve:'liso',variacion:.07,rugosidad:.84,fuerza:3,
    metros:o=>[4*o.largo,6*o.alto],
    pinta(p,o){
      p.fondo(o.junta||matiz(o.color,-.34),.12);
      const hondo=o.relieve==='almohadillado'?.045:o.relieve==='rustico'?.03:.006;
      for(let f=0;f<6;f++)for(let i=0;i<4;i++){
        const x=(i+(f%2)*.5)*o.largo+o.llaga/2,y=f*o.alto+o.llaga/2,w=o.largo-o.llaga,h=o.alto-o.llaga;
        p.bloque(x,y,w,h,matiz(o.color,p.az(-o.variacion,o.variacion),p.az(-.5,.5)),p.az(.78,.86),hondo,hondo*.3);
        if(o.relieve==='rustico')for(let n=0;n<60;n++){
          const r=p.az(.02,.07),a=p.az(.55,1);
          if(p.a){p.a.globalAlpha=.35;p.disco(x+hondo+r+p.rand()*(w-2*hondo-2*r),y+hondo+r+p.rand()*(h-2*hondo-2*r),r,null,a);p.a.globalAlpha=1}
        }
      }
      p.grano(42000,.007,.11,o.relieve==='liso'?.05:.12);p.manchas(34,.55,.075);
    }},
  mamposteria:{color:'#b9ab93',junta:'#cfc4ae',piedra:.34,variacion:.2,rugosidad:.93,fuerza:4.5,px:768,
    metros:()=>[3,3],
    pinta(p,o){
      p.fondo(o.junta,.25);p.grano(20000,.007,.18,.1);
      const n=Math.max(3,Math.round(3/o.piedra)),m=Math.round(n*1.35),e=3/n,q=3/m;
      const pt=(i,j)=>{const r=seeded(((i%n)+n)%n+'/'+((j%m)+m)%m),a=r(),b=r();return [(i+.5*(((j%2)+2)%2)+a*.42-.21)*e,(j+b*.42-.21)*q]};
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){
        const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1),x=(a[0]+b[0]+c[0]+d[0])/4,y=(a[1]+b[1]+c[1]+d[1])/4;
        const tono=matiz(o.color,p.az(-o.variacion,o.variacion),p.az(-1,1));
        for(let k=0;k<4;k++){
          const f=.93-k*.055,cont=[];
          for(const [s,t] of [[a,b],[b,c],[c,d],[d,a]])for(const u of [.12,.5,.88]){
            const ab=u===.5?1.03:1;cont.push([x+(s[0]+(t[0]-s[0])*u-x)*f*ab,y+(s[1]+(t[1]-s[1])*u-y)*f*ab]);
          }
          p.figura(cont,k?null:tono,.5+k*.13);
        }
      }
      p.grano(34000,.008,.15,.12);p.manchas(22,.4,.08);
    }},
  // dibujo: liso | damero | estrella | zigzag | talavera
  azulejo:{lado:.15,junta:'#e6e0d2',colores:['#f3efe2','#2c5f8f','#d9a63c','#3f7f58'],dibujo:'liso',variacion:.05,rugosidad:.16,fuerza:1.6,ambiente:1.3,
    metros:o=>[8*o.lado,8*o.lado],
    pinta(p,o){
      const L=o.lado,g=.003,[a,b,c,d]=o.colores;
      p.fondo(o.junta,.35);
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        const x=i*L,y=j*L,k=p.az(-o.variacion,o.variacion);
        const base=o.dibujo==='damero'&&(i+j)%2?b:a;
        p.bloque(x+g/2,y+g/2,L-g,L-g,matiz(base,k),.8,.004,.003);
        const F=(pts,col)=>p.figura(pts.map(([u,v])=>[u*L,v*L]),matiz(col,k),null,x,y);
        if(o.dibujo==='estrella'){
          const e=[];for(let q=0;q<16;q++){const r=q%2?.27:.46,t=q*Math.PI/8;e.push([.5+r*Math.cos(t),.5+r*Math.sin(t)])}
          F(e,(i+j)%2?b:d);p.disco(x+L/2,y+L/2,L*.13,matiz(c,k));
          for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]])F([[u,v],[u+(u?-.2:.2),v],[u,v+(v?-.2:.2)]],c);
        }else if(o.dibujo==='zigzag'){
          F([[.02,.02],[.98,.02],[.02,.98]],[b,c,d][(i+2*j)%3]);
        }else if(o.dibujo==='talavera'){
          for(const [u,v,s] of [[0,0,0],[1,0,1],[1,1,2],[0,1,3]]){
            const t0=s*Math.PI/2,cx=x+u*L,cy=y+v*L;p.c.lineWidth=L*.05;
            for(const [r,col] of [[.42,b],[.3,c]]){p.c.strokeStyle=css(col);p.c.beginPath();p.c.arc(cx,cy,r*L,t0,t0+Math.PI/2);p.c.stroke()}
          }
          for(let q=0;q<4;q++){const t=q*Math.PI/2;p.disco(x+L*(.5+.13*Math.cos(t)),y+L*(.5+.13*Math.sin(t)),L*.085,matiz(b,k))}
          p.disco(x+L/2,y+L/2,L*.07,matiz(c,k));
        }
      }
    }},
  // Teja curva: canales y cobijas por hiladas, con la v creciendo hacia la cumbrera.
  teja:{color:'#b96f4b',ancho:.21,hilada:.34,variacion:.2,rugosidad:.9,fuerza:7,
    metros:o=>[8*o.ancho,6*o.hilada],
    pinta(p,o){
      p.fondo(matiz(o.color,-.62),.05);
      for(let j=-1;j<7;j++)for(let i=0;i<8;i++){
        const x=i*o.ancho,y=j*o.hilada+p.az(-.012,.012),tono=matiz(o.color,p.az(-o.variacion,o.variacion*.8),p.az(-1,1)),n=12;
        for(let s=0;s<n;s++){
          const u=(s+.5)/n,al=Math.sqrt(Math.max(0,1-(2*u-1)**2)),w=o.ancho*.64;
          p.rect(x+w*s/n,y,w/n+.001,o.hilada+.012,s?null:tono,.34+.6*al);
        }
        p.rect(x,y,o.ancho*.64,o.hilada+.012,tono);
        const g=p.c.createLinearGradient(x,0,x+o.ancho*.64,0);
        g.addColorStop(0,'rgba(40,20,12,.5)');g.addColorStop(.28,'rgba(255,226,190,.12)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(40,20,12,.55)');
        p.c.fillStyle=g;p.c.fillRect(x,y,o.ancho*.64,o.hilada+.012);
        p.rect(x,y+o.hilada-.016,o.ancho*.64,.016,matiz(o.color,-.55),.2);
      }
      p.grano(24000,.007,.17,.06);p.manchas(24,.4,.13,['60,58,34','250,220,180','40,34,30']);
    }},
  // forma: recta | escama
  pizarra:{color:'#565d66',ancho:.22,hilada:.13,forma:'recta',variacion:.085,rugosidad:.52,fuerza:2.6,ambiente:1.2,
    metros:o=>[10*o.ancho,14*o.hilada],
    pinta(p,o){
      p.fondo(matiz(o.color,-.5),.2);
      for(let j=14;j>=-1;j--)for(let i=-1;i<=10;i++){
        const x=(i+(j&1)*.5)*o.ancho,y=j*o.hilada,w=o.ancho-.004,h=o.hilada*1.04,t=matiz(o.color,p.az(-o.variacion,o.variacion)-(p.rand()<.05?.1:0),p.az(-.35,.2));
        if(o.forma==='escama'){
          const r=w/2,c=[[0,0],[w,0],[w,h-r*.7]];
          for(let k=0;k<=6;k++){const a=k*Math.PI/6;c.push([w/2+r*Math.cos(a),h-r*.7+r*.72*Math.sin(a)])}
          c.push([0,h-r*.7]);p.figura(c.map(([u,v])=>[u+.003,v+.004]),matiz(o.color,-.6),.15,x,y);p.figura(c,t,.8,x,y);
        }else{p.rect(x,y,w,h,t,.8);p.rect(x,y+h-.007,w,.007,matiz(o.color,-.5),.25)}
      }
      p.grano(16000,.006,.12,.05);p.manchas(18,.35,.09);
    }},
  // Chapa engatillada. La junta corre a lo largo de v (la pendiente).
  zinc:{color:'#a3abae',paso:.6,junta:.028,variacion:.035,rugosidad:.42,metal:.45,fuerza:3,ambiente:1.2,
    metros:o=>[4*o.paso,3],
    pinta(p,o){
      for(let i=0;i<4;i++){
        p.rect(i*o.paso,0,o.paso,3,matiz(o.color,p.az(-o.variacion,o.variacion)),.4);
        const x=(i+.5)*o.paso;
        for(const [d,a] of [[1,.62],[.7,.85],[.4,1]])p.rect(x-o.junta*d/2,0,o.junta*d,3,d===1?matiz(o.color,-.3):matiz(o.color,.12),a);
      }
      p.manchas(20,.6,.06);p.grano(9000,.006,.05,0);
      p.c.globalAlpha=.05;for(let i=0;i<60;i++)p.rect(p.rand()*p.mx,p.rand()*3,.004,p.az(.3,1.4),'#ffffff');p.c.globalAlpha=1;
    }},
  // tabla: ancho de la tabla de encofrar (0 = liso). panel: despiece [ancho, alto]. pasadores: agujeros de las espadas.
  hormigon:{color:'#cfccc4',tabla:0,panel:[2.4,1.2],berenjeno:.014,pasadores:true,variacion:.04,rugosidad:.86,fuerza:2.2,
    metros:o=>[2*o.panel[0],2*o.panel[1]],
    pinta(p,o){
      p.fondo(o.color,.75);
      const [w,h]=o.panel;
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        p.rect(i*w,j*h,w,h,matiz(o.color,p.az(-o.variacion,o.variacion),p.az(-.3,.3)),.75);
        if(o.tabla)for(let k=0,n=Math.round(h/o.tabla);k<n;k++){
          const y=j*h+k*h/n;
          p.rect(i*w,y,w,h/n,matiz(o.color,p.az(-.09,.05),p.az(-.4,.4)),p.az(.62,.88));p.rect(i*w,y,w,.004,matiz(o.color,-.2),.4);
        }
      }
      p.manchas(46,.55,.05,['88,82,70','255,255,252']);p.grano(30000,.006,.075,.04);
      for(let n=0;n<130;n++)p.disco(p.rand()*p.mx,p.rand()*p.my,p.az(.0015,.005),matiz(o.color,-.3),.35);
      if(o.berenjeno)for(let i=0;i<2;i++){
        p.rect(i*w-o.berenjeno/2,0,o.berenjeno,p.my,matiz(o.color,-.4),.12);p.rect(0,i*h-o.berenjeno/2,p.mx,o.berenjeno,matiz(o.color,-.4),.12);
      }
      if(o.pasadores)for(let j=0;j<2;j++)for(let i=0;i<2;i++)for(const u of [.2,.8])for(const v of [.25,.75]){
        p.disco((i+u)*w,(j+v)*h,.022,matiz(o.color,-.22),.45);p.disco((i+u)*w,(j+v)*h,.014,matiz(o.color,-.5),.08);
      }
    }},
  estuco:{color:'#ead9b5',rugosidad:.93,fuerza:1.4,variacion:.05,
    metros:()=>[4,4],
    pinta(p,o){p.fondo(o.color,.6);p.manchas(60,.8,.05,['120,92,56','255,252,240']);p.grano(60000,.012,.05,.09);p.manchas(16,.35,.045,['70,60,48']);}},
  terrazo:{color:'#d9d2c4',granos:['#8d8578','#5d5953','#efeadf','#a58266'],losa:.6,junta:'#a39c8f',rugosidad:.24,fuerza:0,
    metros:o=>[4*o.losa,4*o.losa],
    pinta(p,o){
      p.fondo(o.color);
      for(let i=0;i<9000;i++){const r=p.az(.002,.009),x=p.rand()*p.mx,y=p.rand()*p.my,c=[];for(let k=0;k<5;k++){const a=k*1.257+p.rand(),q=r*p.az(.6,1.3);c.push([q*Math.cos(a),q*Math.sin(a)])}p.figura(c,o.granos[i%o.granos.length],null,x,y)}
      for(let i=0;i<4;i++){p.rect(i*o.losa,0,.004,p.my,o.junta);p.rect(0,i*o.losa,p.mx,.004,o.junta)}
      p.manchas(16,.6,.04);
    }},
  marmol:{color:'#eae6dd',veta:'#8d8a86',losa:[1.2,.6],damero:null,junta:.003,rugosidad:.18,fuerza:0,ambiente:1.25,
    metros:o=>[2*o.losa[0],4*o.losa[1]],
    pinta(p,o){
      const [w,h]=o.losa;p.fondo(o.color);
      for(let j=0;j<4;j++)for(let i=0;i<2;i++){
        const x=i*w,y=j*h,g=p.c;p.rect(x,y,w,h,matiz(o.damero&&(i+j)%2?o.damero:o.color,p.az(-.05,.04)));
        g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
        for(let k=0;k<9;k++){
          let a=x+p.rand()*w,b=y-.05,t=p.az(.9,1.9);g.strokeStyle=css(o.veta);g.globalAlpha=p.az(.06,.34);g.lineWidth=p.az(.001,.007);g.beginPath();g.moveTo(a,b);
          while(b<y+h+.05){t+=p.az(-.5,.5);a+=.06*Math.cos(t)*p.az(.5,2);b+=.05*Math.abs(Math.sin(t));g.lineTo(a,b)}g.stroke();
        }
        g.restore();
      }
      p.manchas(26,.4,.05);
      for(let i=0;i<2;i++)p.rect(i*w,0,o.junta,p.my,matiz(o.color,-.4));for(let j=0;j<4;j++)p.rect(0,j*h,p.mx,o.junta,matiz(o.color,-.4));
    }},
  // Baldosa hidráulica: cuatro losetas forman la figura.
  hidraulico:{lado:.2,colores:['#e4dccb','#6b7f86','#9c4d3c','#3b4246'],rugosidad:.5,fuerza:.6,
    metros:o=>[4*o.lado,4*o.lado],
    pinta(p,o){
      const L=o.lado,[a,b,c,d]=o.colores;p.fondo(a,.7);
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        const x=i*L,y=j*L;p.rect(x,y,L,L,matiz(a,p.az(-.05,.04)),.7);
        const F=(q,k)=>p.figura(q.map(([u,v])=>[u*L,v*L]),matiz(k,p.az(-.06,.04)),null,x,y);
        F([[.5,.1],[.9,.5],[.5,.9],[.1,.5]],b);F([[.5,.26],[.74,.5],[.5,.74],[.26,.5]],(i+j)%2?c:d);
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]])F([[u,v],[u+(u?-.26:.26),v],[u,v+(v?-.26:.26)]],c);
        p.rect(x,y,.002,L,matiz(a,-.4),.4);p.rect(x,y,L,.002,matiz(a,-.4),.4);
      }
      p.grano(9000,.004,.08,.03);p.manchas(12,.2,.06);
    }},
  // Losas de suelo o de revestimiento, a junta corrida o trabada.
  losa:{color:'#c9c3b7',lado:[.6,.6],traba:0,junta:.004,variacion:.05,rugosidad:.55,fuerza:1.4,
    metros:o=>[4*o.lado[0],4*o.lado[1]],
    pinta(p,o){
      const [w,h]=o.lado;p.fondo(matiz(o.color,-.35),.3);
      for(let j=0;j<4;j++)for(let i=0;i<4;i++)p.bloque((i+(j%2)*o.traba)*w+o.junta/2,j*h+o.junta/2,w-o.junta,h-o.junta,matiz(o.color,p.az(-o.variacion,o.variacion),p.az(-.4,.4)),.8,.004);
      p.grano(42000,.005,.13,.03);p.manchas(18,.5,.05);
    }},
  // Las tablas corren a lo largo de u.
  madera:{color:'#a9743f',tabla:.12,rugosidad:.56,fuerza:1.6,variacion:.14,
    metros:o=>[2.4,10*o.tabla],
    pinta(p,o){
      p.fondo(matiz(o.color,-.6),.1);
      for(let i=0;i<10;i++){
        const y=i*o.tabla,g=p.c;p.bloque(0,y+.0015,2.4,o.tabla-.003,matiz(o.color,p.az(-o.variacion,o.variacion),p.az(-.6,.6)),.8,.002);
        g.save();g.beginPath();g.rect(0,y+.002,2.4,o.tabla-.004);g.clip();
        for(let k=0;k<16;k++){
          const Y=y+p.rand()*o.tabla,f=1+Math.floor(p.rand()*2),q=p.rand()*7,am=p.az(.001,.009);
          g.strokeStyle='rgba(52,26,10,'+p.az(.06,.26)+')';g.lineWidth=p.az(.0008,.003);g.beginPath();
          for(let n=0;n<=20;n++)g[n?'lineTo':'moveTo'](n*.12,Y+am*Math.sin(n/20*Math.PI*2*f+q));g.stroke();
        }
        g.restore();
      }
      p.manchas(12,.3,.05);
    }},
  // tipo: ondulada | grecada | perforada | casete (con panel:[ancho,alto])
  chapa:{color:'#b9bfc1',tipo:'grecada',onda:.2,panel:[1.5,.75],variacion:.03,rugosidad:.4,metal:.4,fuerza:3,ambiente:1.15,
    metros:o=>o.tipo==='casete'?[2*o.panel[0],2*o.panel[1]]:o.tipo==='perforada'?[.32,.32]:[8*o.onda,8*o.onda],
    pinta(p,o){
      p.fondo(o.color,.5);
      if(o.tipo==='casete'){
        const [w,h]=o.panel;
        for(let j=0;j<2;j++)for(let i=0;i<2;i++)p.bloque(i*w+.006,j*h+.006,w-.012,h-.012,matiz(o.color,p.az(-o.variacion,o.variacion)),.85,.006);
        for(let i=0;i<2;i++){p.rect(i*w-.006,0,.012,p.my,matiz(o.color,-.6),.05);p.rect(0,i*h-.006,p.mx,.012,matiz(o.color,-.6),.05)}
        p.manchas(14,.7,.035);return;
      }
      if(o.tipo==='perforada'){for(let j=0;j<16;j++)for(let i=0;i<16;i++)p.disco((i+.5+(j%2)*.5)*.02,(j+.5)*.02,.0062,matiz(o.color,-.82),.1);return}
      const n=o.tipo==='ondulada'?24:0;
      for(let i=0;i<8;i++){
        const x=i*o.onda;
        if(n)for(let k=0;k<n;k++){const a=.5+.5*Math.cos(k/n*Math.PI*2);p.rect(x+k*o.onda/n,0,o.onda/n+.001,p.my,matiz(o.color,(a-.62)*.34),a)}
        else{p.rect(x,0,o.onda*.42,p.my,matiz(o.color,.06),.9);p.rect(x+o.onda*.42,0,o.onda*.08,p.my,matiz(o.color,-.26),.5);
          p.rect(x+o.onda*.5,0,o.onda*.42,p.my,matiz(o.color,-.07),.15);p.rect(x+o.onda*.92,0,o.onda*.08,p.my,matiz(o.color,-.2),.5)}
      }
      p.manchas(18,.4,.05);
    }},
  // Celosía calada: recorta por alfa. dibujo: lazo | rombo | cuadro
  celosia:{color:'#e6dcc6',lado:.3,grueso:.045,dibujo:'lazo',rugosidad:.8,fuerza:2.4,alfa:true,px:512,
    metros:o=>[4*o.lado,4*o.lado],
    pinta(p,o){
      const L=o.lado,g=o.grueso;
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        const x=i*L,y=j*L;
        if(o.dibujo!=='rombo'){p.rect(x-g/2,y,g,L,o.color,.8);p.rect(x,y-g/2,L,g,o.color,.8)}
        if(o.dibujo!=='cuadro'){p.linea(x,y,x+L,y+L,g*.8,matiz(o.color,-.05),.7);p.linea(x+L,y,x,y+L,g*.8,matiz(o.color,-.05),.7)}
        if(o.dibujo==='lazo'){const e=[];for(let k=0;k<8;k++){const a=k*Math.PI/4+Math.PI/8;e.push([x+L/2+L*.27*Math.cos(a),y+L/2+L*.27*Math.sin(a)])}
          e.forEach((q,k)=>{const r=e[(k+1)%8];p.linea(...q,...r,g*.8,o.color,.9)})}
      }
    }},
  adoquin:{color:'#8d8a84',lado:.12,variacion:.17,rugosidad:.86,fuerza:3.5,
    metros:o=>[12*o.lado,12*o.lado],
    pinta(p,o){
      p.fondo(matiz(o.color,-.5),.1);const L=o.lado;
      for(let j=0;j<12;j++)for(let i=0;i<12;i++)p.bloque((i+(j%2)*.5)*L+.005,j*L+.005,L-.01,L-.01,matiz(o.color,p.az(-o.variacion,o.variacion),p.az(-.6,.6)),p.az(.7,.9),.014,.01);
      p.grano(22000,.006,.14,.07);
    }}
};
export const nombresAcabados=Object.keys(catalogo);
export function acabado(look,nombre,opciones={}){
  const def=catalogo[nombre];
  if(!def)throw Error('No existe el acabado «'+nombre+'». Hay: '+nombresAcabados.join(', '));
  const o={...def,...opciones},{metros,pinta}=def;
  return materialPropio(look,nombre+(Object.keys(opciones).length?' '+JSON.stringify(opciones):''),
    {metros:metros(o),pinta:p=>pinta(p,o),px:o.px,rugosidad:o.rugosidad,metal:o.metal,fuerza:o.fuerza,alfa:o.alfa,emite:o.emite,transparente:o.transparente,ambiente:o.ambiente});
}
export {matiz,css};
