// Junto a la ventanilla. El vagón está renderizado y el paisaje pasa por capas, cada una a la
// velocidad que le toca por su distancia. A media carga hay un túnel y al final, la luz.
import {cl,sm,mx,az,nz,cubre,imagen,json,lienzo,rgb} from './util.js';
export const SITIOS=['norte','dehesa','pinar'];
const ORDEN='edcba',PXM={e:1700/7000,d:1700/1300,c:1700/300,b:1700/92,a:1700/36};
const LUZ={norte:[[226,236,255],.10],dehesa:[[255,190,120],.34],pinar:[[255,238,212],.16]};
// En el norte, prados y nieve; en el resto se turnan la dehesa y el pinar.
export const paisaje=(vuelta,lat)=>{const r=SITIOS.filter(s=>lat==null||(s==='norte')===(lat>41.6)),l=r.length?r:SITIOS;return l[Math.floor(vuelta/4)%l.length]};
// Deja en la caché del navegador lo que se va a pintar: la franja de una estación no espera a la red.
export const trae=({base,pequeño})=>Promise.all(['interior.webp','noche.webp',...SITIOS.flatMap(s=>[s+'.json',s+'-cielo.webp',...[...ORDEN].map(c=>s+'-'+c+(pequeño?'-m':'')+'.webp')])].map(f=>fetch(base+'ventanilla/'+f).then(r=>r.blob()).catch(()=>null)));
export async function crea({base,vuelta,pequeño,faja,lat}){
  const s=paisaje(vuelta,lat),b=base+'ventanilla/',m=pequeño?'-m':'';
  const [ficha,int,noc,hueco,cielo,...cap]=await Promise.all([json(b+s+'.json'),imagen(b+'interior.webp'),imagen(b+'noche.webp'),json(b+'interior.json'),imagen(b+s+'-cielo.webp'),...[...ORDEN].map(c=>imagen(b+s+'-'+c+m+'.webp'))]);
  let x=300+az(vuelta,3)*4000,tun=-1,vel=34,vis=null;
  const V=hueco;                                       // hueco del cristal en fracciones de la imagen
  return {nombre:'ventanilla',sitio:s,cierra(){for(const i of [int,noc,cielo,...cap])i.close()},
    dibuja(c,W,H,t,p,fin,datos,dt){
      const vert=H>W,arr=faja?0:sm(0,.95,fin);
      vel+=((fin>0&&!faja?95:mx(40,72,p))-vel)*Math.min(1,dt*1.6);x+=vel*dt;
      if(tun<0&&p>.52&&p<.9)tun=0;if(tun>=0)tun+=dt;
      const D=1.25,os=tun<0?0:sm(0,.10,tun)*(1-sm(D,D+.14,tun)),sale=tun<0?0:sm(D,D+.10,tun)*(1-sm(D+.12,D+1.0,tun));
      const vx=Math.sin(t*2.3)*.0006+Math.sin(t*7.1)*.00022,vy=Math.sin(t*3.1)*.0007+Math.sin(t*11.3)*.00028;
      const cx=(V.x0+V.x1)/2,cy=(V.y0+V.y1)/2,k=cubre(W,H,int.width,int.height,1.04+.03*p+.9*arr*arr+(vert?.0:0),vert?mx(cx-.05,cx+.06,p):mx(.5,cx,arr),faja?.5:vert?.5:mx(.49,cy,arr));
      const ix=k.x+vx*W,iy=k.y+vy*W,vw=(V.x1-V.x0)*k.w,vh=(V.y1-V.y0)*k.h,wx=ix+V.x0*k.w,wy=iy+V.y0*k.h,e=vw/1560,hor=wy+vh*.545;
      c.fillStyle='#000';c.fillRect(0,0,W,H);
      if(os<1){
        c.save();c.beginPath();c.rect(wx-4,wy-4,vw+8,vh+8);c.clip();
        // fuera todo va algo desplazado con el balanceo: el cristal se mueve, el monte no
        const cw=cielo.width*e*1.0,ch=cielo.height*e*1.0,c0=-((x*.02*e)%cw);for(let q=c0;q<wx+vw;q+=cw)if(q+cw>wx)c.drawImage(cielo,q,hor-ch+2*e,cw+1,ch);
        c.fillStyle=s==='dehesa'?'#c9a27c':'#b9c9dc';c.fillRect(wx,hor,vw,vh);
        [...ORDEN].forEach((n,i)=>{
          const f=ficha[n],I=cap[i],w=f.w*e,h=f.h*e,y=hor+(f.y-430)*e-vy*W*(.3+i*.2),o=(x*PXM[n]*e)%w,bal=n==='a'?nz(t*1.3,5)*3*e:0;
          for(let q=wx-o;q<wx+vw;q+=w)if(q+w>wx)c.drawImage(I,q,y+bal,w+.7,h);
          // aire entre planos
          if(i<3){
            const col=s==='dehesa'?'244,180,122':'190,208,232',al=(s==='dehesa'?.10:.09)-.03*i,g=c.createLinearGradient(0,hor-vh*.42,0,hor+vh*.16);
            g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(.6,`rgba(${col},${al})`);g.addColorStop(.85,`rgba(${col},${al})`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.fillRect(wx,hor-vh*.42,vw,vh*.58);
          }
        });
        // postes de la catenaria, apenas un parpadeo
        const po=((x/58)%1),px=wx+vw*(1.5-po*58*vel*.0010*8);if(px>wx-vw*.3&&px<wx+vw*1.3){const g=c.createLinearGradient(px-vw*.13,0,px+vw*.13,0);g.addColorStop(0,'rgba(60,58,62,0)');g.addColorStop(.5,'rgba(60,58,62,.30)');g.addColorStop(1,'rgba(60,58,62,0)');c.fillStyle=g;c.fillRect(px-vw*.13,wy,vw*.26,vh)}
        // luz del sol en el cristal
        const g=c.createLinearGradient(wx,wy,wx+vw*.8,wy+vh);g.addColorStop(0,`rgba(255,244,222,${s==='dehesa'?.30:.15})`);g.addColorStop(.45,'rgba(255,240,215,0)');g.addColorStop(.62,'rgba(255,255,255,.045)');g.addColorStop(.66,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(wx,wy,vw,vh);
        c.restore();
      }
      c.drawImage(int,ix,iy,k.w,k.h);
      // Sol y sombra de los árboles barriendo el interior
      const so=LUZ[s],par=.45+.55*nz(x*.11,7)*(.6+.4*nz(x*.4,9));c.globalCompositeOperation='soft-light';
      const q=c.createLinearGradient(wx+vw*.2,wy,wx+vw*.55,iy+k.h);q.addColorStop(0,rgb(so[0],so[1]*2.2*par*(1-os)));q.addColorStop(1,rgb(so[0],so[1]*3*par*(1-os)));c.fillStyle=q;c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over';
      if(os>0){
        c.globalAlpha=os;c.drawImage(noc,ix,iy,k.w,k.h);c.globalAlpha=1;
        // luminarias del túnel por detrás del cristal
        c.save();c.beginPath();c.rect(wx,wy,vw,vh);c.clip();c.globalCompositeOperation='lighter';
        for(let i=-1;i<4;i++){const lx=wx+vw*(1.2-((tun*2.9+i*.55)%2.2)),ly=wy+vh*.30;const g=c.createLinearGradient(lx-vw*.16,0,lx+vw*.16,0);g.addColorStop(0,'rgba(255,214,150,0)');g.addColorStop(.5,`rgba(255,222,168,${.75*os})`);g.addColorStop(1,'rgba(255,214,150,0)');c.fillStyle=g;c.fillRect(lx-vw*.16,ly,vw*.32,vh*.018);c.globalAlpha=.16;c.fillRect(lx-vw*.16,ly-vh*.03,vw*.32,vh*.08);c.globalAlpha=1}
        c.restore();
      }
      const b=Math.max(sale*.85,arr*arr);if(b>0){const X=wx+vw/2,Y=wy+vh/2,g=c.createRadialGradient(X,Y,0,X,Y,Math.max(W,H)*(.35+.9*b));g.addColorStop(0,`rgba(255,247,230,${b})`);g.addColorStop(.5,`rgba(255,240,214,${b*.6})`);g.addColorStop(1,`rgba(255,232,200,${arr>.8?b*.6:0})`);c.fillStyle=g;c.fillRect(0,0,W,H)}
    }};
}
