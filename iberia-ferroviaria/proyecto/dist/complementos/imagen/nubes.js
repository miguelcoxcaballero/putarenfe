// Nubes volumétricas en una bóveda. Se recorren con rayos sobre una textura que cubre
// todo el cielo, un trozo por fotograma, así que el coste no depende de la resolución de
// la pantalla. Las bóvedas se funden sin parar:
// las nubes avanzan y cambian de forma con el viento.
import {T,TSL,Pase,lienzoMedio} from './nucleo.js';

const N=64,LADO=8,CELDA=N+2,HOJA=CELDA*LADO;               // 64 cortes en una lámina, con borde repetido
const BASE=1150,TECHO=2750;
function lamina(b){
  // Rojo: el corte z. Verde: el corte z+1. Una sola lectura basta para interpolar.
  const d=new Uint8Array(HOJA*HOJA*4),w=v=>(v+N)%N;
  for(let z=0;z<N;z++){
    const x0=z%LADO*CELDA,y0=(z>>3)*CELDA,a=z*N*N,c=w(z+1)*N*N;
    for(let y=0;y<CELDA;y++)for(let x=0;x<CELDA;x++){
      const i=w(y-1)*N+w(x-1),o=((y0+y)*HOJA+x0+x)*4;d[o]=b[a+i];d[o+1]=b[c+i];d[o+3]=255;
    }
  }
  const t=new T.DataTexture(d,HOJA,HOJA,T.RGBAFormat,T.UnsignedByteType);
  t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
export class Nubes{
  constructor(renderer,cielo,{compact=false}={}){
    this.renderer=renderer;this.cielo=cielo;this.compact=compact;
    this.w=compact?1536:2560;this.h=compact?384:640;
    this.trozos=[16,8];                                    // columnas y filas: 128 fotogramas por vuelta
    this.lista=false;this.i=0;this.vuelta=0;
    fetch(new URL('nubes.bin',import.meta.url)).then(r=>r.ok?r.arrayBuffer():null).then(b=>{if(b&&!this.muerta)this.monta(new Uint8Array(b))}).catch(()=>{});
  }
  monta(b){
    const {vec2,vec3,vec4,float,uniform,texture,Fn,Loop,If}=TSL,c=this.cielo.u;
    this.ruido=lamina(b);
    const o={wrapS:T.RepeatWrapping,wrapT:T.ClampToEdgeWrapping};
    this.rt=[0,1,2].map(()=>lienzoMedio(this.w,this.h,o));
    this.u={tiempo:uniform(0),sol:uniform(new T.Vector3(0,1,0)),cobertura:uniform(.4),fase:uniform(0)};
    const u=this.u,R=texture(this.ruido),M=texture(this.cielo.ruido),PASOS=this.compact?30:44;
    const n3=p=>{
      const q=p.fract().mul(N).toConst(),z=q.z.sub(.5).add(N).mod(N).toConst(),k=z.floor().toConst();
      const celda=vec2(k.mod(LADO),k.div(LADO).floor()).mul(CELDA).add(1);
      const s=R.sample(celda.add(q.xy).div(HOJA)).level(0).rg.toConst();
      return TSL.mix(s.r,s.g,z.sub(k));
    };
    // Densidad de 0 a 1. Fondo plano, copa redonda y más alta donde hay más nube.
    const densidad=Fn(([p,fina])=>{
      const h=p.y.sub(BASE).div(TECHO-BASE).toConst(),v=vec2(u.tiempo.mul(9),u.tiempo.mul(3.5)).toConst(),x=p.xz.add(v).toConst();
      const m=M.sample(x.div(15500)).level(0).toConst();
      const mapa=m.x.mul(.56).add(m.y.mul(.3)).add(m.z.mul(.14)).toConst();
      const umbral=TSL.mix(.735,.2,u.cobertura).toConst();
      const c=mapa.sub(umbral).div(.3).toConst();
      const forma=c.min(1).sub(h.mul(h.mul(.55).add(.42))).mul(TSL.smoothstep(-.01,.07,h)).toVar();
      If(forma.greaterThan(-.02).and(h.lessThan(1)),()=>{
        const q=vec3(x.x,p.y.sub(u.tiempo.mul(2.2)),x.y).toConst();
        forma.subAssign(float(1).sub(n3(q.div(2300))).mul(.44));
        If(fina.greaterThan(.5),()=>{forma.subAssign(float(1).sub(n3(q.div(610))).mul(.17))}).Else(()=>{forma.subAssign(.07)});
      });
      return forma.mul(7).clamp(0,1);
    },{p:'vec3',fina:'float',return:'float'});
    const nodo=Fn(()=>{
      const st=TSL.uv().toConst(),az=st.x.mul(Math.PI*2),el=st.y.mul(st.y).mul(Math.PI/2);
      const d=vec3(TSL.sin(az).mul(TSL.cos(el)),TSL.sin(el),TSL.cos(az).mul(TSL.cos(el))).toConst();
      const alto=d.y.max(.035).toConst(),t0=float(BASE).div(alto).toConst(),largo=float(TECHO-BASE).div(alto).min(7600).toConst();
      const paso=largo.div(PASOS).toConst();
      const azar=TSL.fract(TSL.sin(TSL.screenCoordinate.xy.dot(vec2(12.9898,78.233)).add(u.fase)).mul(43758.5453)).toConst();
      const deja=float(1).toVar(),luz=float(0).toVar(),cielo=float(0).toVar();
      Loop(PASOS,({i})=>{
        If(deja.greaterThan(.02),()=>{
          const p=d.mul(t0.add(float(i).add(azar).mul(paso))).toConst(),q=densidad(p,float(1)).toConst();
          If(q.greaterThan(.003),()=>{
            const h=p.y.sub(BASE).div(TECHO-BASE).toConst();
            // Cuánto sol llega: cuatro lecturas cada vez más separadas hacia él.
            const s=densidad(p.add(u.sol.mul(45)),float(1)).mul(70).add(densidad(p.add(u.sol.mul(130)),float(0)).mul(110))
              .add(densidad(p.add(u.sol.mul(300)),float(0)).mul(220)).add(densidad(p.add(u.sol.mul(680)),float(0)).mul(420)).mul(.021).toConst();
            const sol=TSL.exp(s.negate()).mul(.72).add(TSL.exp(s.mul(-.22)).mul(.3)).mul(TSL.exp(q.mul(-3.2)).mul(-.42).add(1));
            const tr=TSL.exp(q.mul(paso).mul(-.021)).toConst(),k=deja.mul(tr.oneMinus()).toConst();
            luz.addAssign(k.mul(sol));cielo.addAssign(k.mul(h.mul(.75).add(.4).min(1.05)));deja.mulAssign(tr);
          });
        });
      });
      const a=deja.oneMinus().toConst(),z=a.max(1e-3);
      return vec4(luz.div(z),cielo.div(z),TSL.exp(t0.div(-21000)),a);
    })();
    this.pase=new Pase(this.renderer,'nubes',nodo);
    this.cielo.enlazaNubes(this.rt.map(r=>r.texture));
  }
  get preparando(){return !!this.pase&&!this.lista}
  // Un trozo por llamada. Las dos primeras vueltas van más deprisa, tras las nubes de siempre.
  // Hay tres bóvedas: una se pinta mientras las otras dos, ya acabadas, se funden entre sí.
  avanza(){
    if(!this.pase||this.muerta)return;
    const [X,Y]=this.trozos,total=X*Y,c=this.cielo.u,n=this.lista?1:this.compact?2:4;
    if(this.i===0){
      const s=this.u.sol.value.copy(c.sol.value);
      if(s.y<.06){s.y=this.cielo.noche>.6?.7:.06;s.normalize()}
      this.u.tiempo.value=performance.now()*.001%36000;this.u.fase.value=Math.random()*6;
      this.u.cobertura.value=Math.min(1,Math.max(0,(c.nubes.value-.105)/1.141));
    }
    const pinta=this.vuelta%3,rt=this.rt[pinta],w=this.w/X,h=this.h/Y;
    for(let k=0;k<n&&this.i<total;k++,this.i++){
      rt.scissorTest=true;rt.scissor.set(this.i%X*w,Math.floor(this.i/X)*h,w,h);
      this.pase.dibuja(rt);
    }
    this.renderer.setRenderTarget(null);
    if(this.lista){
      const f=this.i/total,p=[0,0,0];p[(pinta+1)%3]=1-f;p[(pinta+2)%3]=f;c.fundido.value.set(...p);
      c.volumen.value=Math.min(1,c.volumen.value+.025);
    }
    if(this.i>=total){this.i=0;if(++this.vuelta===2)this.lista=true}
  }
  dispose(){this.muerta=true;this.pase?.dispose();this.ruido?.dispose();for(const r of this.rt||[])r.dispose()}
}
