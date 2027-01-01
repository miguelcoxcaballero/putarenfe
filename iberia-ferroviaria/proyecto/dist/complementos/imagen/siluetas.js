// Personas medio difuminadas, como en los vídeos de la portada: siluetas suaves, algo
// arrastradas en horizontal y sin cara. Se hace sobre la imagen ya acumulada y solo
// alrededor de la gente. La escena marca a las personas con un 3 en el brillo de
// superficie (3,5 si van andando).
import {T,TSL,Pase,lienzoMedio} from './nucleo.js';

const QUIETO=.040,ANDA=.030,ALTO=.019,BALDOSA=32;
const A_LO_ANCHO=7,A_LO_ALTO=4,ALCANCE=2.5;

export class Siluetas{
  constructor(renderer,{u,lista,sup,prof,vista}){
    const {texture,vec2,vec3,vec4,float,Fn,If,uv}=TSL;
    const conMips={generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter};
    this.u=u;this.activas=TSL.uniform(0);
    this.recorte=lienzoMedio(4,4,conMips);this.detras=lienzoMedio(4,4,conMips);this.hondo=lienzoMedio(4,4,conMips);
    this.zonas=[lienzoMedio(4,4),lienzoMedio(4,4)];this.suave=[lienzoMedio(4,4),lienzoMedio(4,4)];
    const fondo=q=>vista(q,prof.sample(q).level(0).r.min(.9999995)).z.negate();
    const esGente=q=>{const a=sup.sample(q).level(0).a;return TSL.step(2.5,a)};
    // El contorno suavizado también es gente: si no, queda un ribete del color de la ropa.
    const roza=q=>{const p=u.tam.reciprocal().mul(1.6).toConst();let m=esGente(q);
      for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]])m=TSL.max(m,esGente(q.add(p.mul(vec2(x,y)))));return m};
    const medio=u.tamMedio,foco=u.proy.element(1).y.mul(.5);
    // Cuánto se difumina, en altos de pantalla, a una distancia.
    const radio=(z,anda)=>foco.mul(anda.mul(ANDA).add(QUIETO)).div(z.max(.45)).min(.060);
    // Persona sobre negro con su cobertura, y aparte su distancia y si camina.
    const pinta=saca=>Fn(()=>{
      const q=uv().toConst(),px=u.tam.reciprocal().toConst(),s=vec4(0).toVar();
      for(const [x,y] of [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]){
        const o=q.add(px.mul(vec2(x,y))).toConst(),a=sup.sample(o).level(0).a.toConst();
        If(a.greaterThan(2.5),()=>{s.addAssign(saca(o,a).mul(.25))});
      }
      return s;
    })();
    const C=lista;
    this.pRecorte=new Pase(renderer,'gente, color',pinta(o=>vec4(C.sample(o).level(0).rgb.min(60),1)));
    this.pHondo=new Pase(renderer,'gente, distancia',pinta((o,a)=>vec4(fondo(o),TSL.step(3.25,a),0,1)));
    // El lugar sin gente, con sus reducciones: de ahí sale lo que se ve a través.
    this.pDetras=new Pase(renderer,'gente, fondo',Fn(()=>{
      const q=uv().toConst(),n=roza(q).oneMinus().toConst();
      return vec4(C.sample(q).level(0).rgb.min(60).mul(n),n);
    })());
    const F=texture(this.detras.texture);
    // Baldosas: la mayor anchura que hay cerca. Fuera de ellas no se hace nada.
    const H=texture(this.hondo.texture),R=texture(this.recorte.texture);
    this.pZona=new Pase(renderer,'gente, zonas',Fn(()=>{
      const q=uv().toConst(),t=vec2(BALDOSA).div(u.tam).toConst(),m=float(0).toVar();
      for(let i=0;i<6;i++)for(let j=0;j<6;j++){
        const h=H.sample(q.add(t.mul(vec2((i+.5)/6-.5,(j+.5)/6-.5)))).level(1).toConst();
        If(h.a.greaterThan(.004),()=>{m.assign(TSL.max(m,radio(h.x.div(h.a),h.y.div(h.a))))});
      }
      return vec4(m,0,0,1);
    })());
    const Z0=texture(this.zonas[0].texture),Z=texture(this.zonas[1].texture);
    this.pCrece=new Pase(renderer,'gente, alrededor',Fn(()=>{
      const q=uv().toConst(),t=vec2(BALDOSA).div(u.tam).toConst(),asp=u.tam.y.div(u.tam.x),m=float(0).toVar();
      for(let i=-6;i<=6;i++)for(let j=-2;j<=2;j++){
        const r=Z0.sample(q.add(t.mul(vec2(i,j)))).level(0).r.toConst();
        // Solo llega hasta aquí lo que de verdad es tan ancho.
        const llega=TSL.step(float(Math.max(0,Math.abs(i)-1)).mul(t.x),r.mul(ALCANCE*1.15).mul(asp));
        m.assign(TSL.max(m,r.mul(llega)));
      }
      return vec4(m,0,0,1);
    })());
    const gauss=x=>TSL.exp(x.mul(x).mul(-.5));
    this.pAncho=new Pase(renderer,'gente, a lo ancho',Fn(()=>{
      const q=uv().toConst(),s=vec4(0).toVar(),r=Z.sample(q).level(0).r.toConst();
      If(r.greaterThan(.0004),()=>{
        const asp=u.tam.y.div(u.tam.x),paso=r.mul(ALCANCE/A_LO_ANCHO).toConst(),zc=fondo(q).toConst();
        const nivel=TSL.log2(paso.mul(medio.y).max(1)).toConst(),k=float(0).toVar();
        for(let i=-A_LO_ANCHO;i<=A_LO_ANCHO;i++){
          const o=q.add(vec2(paso.mul(i).mul(asp),0)).toConst(),h=H.sample(o).level(nivel).toConst();
          If(h.a.greaterThan(.002),()=>{
            const z=h.x.div(h.a).toConst(),ancho=radio(z,h.y.div(h.a)).max(paso.mul(.8)).toConst();
            // Lo que está delante de la persona no se mancha.
            const w=gauss(paso.mul(i).div(ancho)).mul(paso).div(ancho).mul(.39894).mul(TSL.smoothstep(.55,.25,z.sub(zc))).toConst();
            s.addAssign(R.sample(o).level(nivel).mul(w));
          });
        }
        s.assign(s.min(vec4(1e3,1e3,1e3,1)));
      });
      return s;
    })());
    const S0=texture(this.suave[0].texture),S=texture(this.suave[1].texture);
    this.pAlto=new Pase(renderer,'gente, a lo alto',Fn(()=>{
      const q=uv().toConst(),s=S0.sample(q).level(0).toVar(),r=Z.sample(q).level(0).r.mul(ALTO/QUIETO).toConst();
      If(r.greaterThan(.0002),()=>{
        const paso=r.mul(ALCANCE/A_LO_ALTO).max(medio.y.reciprocal()).toConst(),k=float(1).toVar();
        for(let i=1;i<=A_LO_ALTO;i++){
          const w=Math.exp(-.5*(i*ALCANCE/A_LO_ALTO)**2);
          for(const d of [-i,i])s.addAssign(S0.sample(q.add(vec2(0,paso.mul(d)))).level(0).mul(w));
          k.addAssign(2*w);
        }
        s.divAssign(k);
      });
      return s;
    })());
    // Lo que usa el revelado: dónde hay gente y cómo queda cada punto.
    this.zona=q=>TSL.step(.0004,Z.sample(q).level(0).r).mul(this.activas);
    this.mezcla=(q,c)=>{
      If(this.activas.greaterThan(.5).and(Z.sample(q).level(0).r.greaterThan(.0004)),()=>{
        const P=S.sample(q).level(0).toConst();
        // Bajo la silueta original hace falta el fondo: se rellena con lo que la rodea.
        If(P.a.greaterThan(.004).and(P.a.lessThan(.995)).and(roza(q).greaterThan(.5)),()=>{
          const b=vec4(0).toVar();
          for(let l=0;l<7;l++){const f=F.sample(q).level(l).toConst();b.addAssign(f.mul(b.a.oneMinus().mul(float(l<2?.6:1.6).mul(f.a).min(1)).div(f.a.max(.0001))))}
          // Si alrededor solo hay más gente, la propia silueta hace de fondo.
          c.assign(TSL.mix(P.rgb.div(P.a.max(.05)),b.rgb.div(b.a.max(.0001)),TSL.smoothstep(.02,.3,b.a)));
        });
        c.assign(c.mul(P.a.oneMinus()).add(P.rgb));
      });
    };
    this.pases=[[this.pRecorte,this.recorte],[this.pDetras,this.detras],[this.pHondo,this.hondo],[this.pZona,this.zonas[0]],[this.pCrece,this.zonas[1]],[this.pAncho,this.suave[0]],[this.pAlto,this.suave[1]]];
  }
  resize(w,h){
    const a=Math.ceil(w/2),b=Math.ceil(h/2);
    for(const r of [this.recorte,this.detras,this.hondo,...this.suave])r.setSize(a,b);
    for(const r of this.zonas)r.setSize(Math.max(2,Math.ceil(w/BALDOSA)),Math.max(2,Math.ceil(h/BALDOSA)));
  }
  dibuja(){if(this.activas.value)for(const [p,d] of this.pases)p.dibuja(d)}
  dispose(){for(const r of [this.recorte,this.detras,this.hondo,...this.zonas,...this.suave])r.dispose();for(const [p] of this.pases)p.dispose()}
}
