// Personas medio difuminadas, como en los vídeos de la portada. La gente se dibuja en una
// capa propia, con su distancia, y se difumina esa capa entera: cuerpo, mochila y maleta. El
// lugar se dibuja sin ellas, así que nunca se mancha, y al juntar las dos manda la distancia:
// lo que pasa por delante de una persona queda nítido. Se juntan antes de la acumulación
// temporal, que asienta los bordes y evita parpadeos.
import {T,TSL,Pase,lienzoMedio} from './nucleo.js';

export const CAPA_GENTE=5;
// Medidas en metros. Va arrastrada a lo ancho, como una foto movida, también si está quieta: una persona pierde los rasgos, pero no el gesto ni la ropa.
const ANCHO=.028,ALTO=.012,BALDOSA=32,TOPE=.036;
const A_LO_ANCHO=14,A_LO_ALTO=9,ALCANCE=2.5;

export class Siluetas{
  constructor(renderer,{u,color,prof,vista}){
    const {texture,vec2,vec3,vec4,float,Fn,If,uv}=TSL;
    const conMips={generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter};
    this.u=u;this.fuerza=TSL.uniform((globalThis.iberiaSuavidad??4)/4);
    const e=this.escena=new T.RenderTarget(4,4,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:true,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,samples:0});
    e.texture.name='output';e.depthTexture=new T.DepthTexture(4,4);e.depthTexture.type=T.FloatType;
    this.recorte=lienzoMedio(4,4,conMips);this.hondo=lienzoMedio(4,4,conMips);
    this.zonas=[lienzoMedio(4,4),lienzoMedio(4,4)];
    this.suave=[lienzoMedio(4,4),lienzoMedio(4,4)];this.lejos=[lienzoMedio(4,4),lienzoMedio(4,4)];
    this.junta=lienzoMedio(4,4);
    const C=texture(e.texture),D=texture(e.depthTexture);
    const medio=u.tamMedio,foco=u.proy.element(1).y.mul(.5);
    const radio=z=>foco.mul(ANCHO).mul(this.fuerza).div(z.max(.45)).min(TOPE);
    // A media resolución: color con su cobertura y, aparte, la distancia.
    const pinta=saca=>Fn(()=>{
      const q=uv().toConst(),px=u.tam.reciprocal().toConst(),s=vec4(0).toVar();
      for(const [x,y] of [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]){
        const o=q.add(px.mul(vec2(x,y))).toConst(),c=C.sample(o).level(0).toConst();
        If(c.a.greaterThan(.5),()=>{s.addAssign(saca(c,o).mul(.25))});
      }
      return s;
    })();
    this.pRecorte=new Pase(renderer,'gente, color',pinta(c=>vec4(c.rgb.max(0).min(60),1)));
    this.pHondo=new Pase(renderer,'gente, distancia',pinta((c,o)=>vec4(vista(o,D.sample(o).level(0).r.min(.9999995)).z.negate(),0,0,1)));
    const H=texture(this.hondo.texture),R=texture(this.recorte.texture);
    // Baldosas: la mayor anchura que hay cerca. Fuera de ellas no se hace nada.
    this.pZona=new Pase(renderer,'gente, zonas',Fn(()=>{
      const q=uv().toConst(),t=vec2(BALDOSA).div(u.tam).toConst(),m=float(0).toVar();
      for(let i=0;i<6;i++)for(let j=0;j<6;j++){
        const h=H.sample(q.add(t.mul(vec2((i+.5)/6-.5,(j+.5)/6-.5)))).level(1).toConst();
        If(h.a.greaterThan(.004),()=>{m.assign(TSL.max(m,radio(h.x.div(h.a))))});
      }
      return vec4(m,0,0,1);
    })());
    const Z0=texture(this.zonas[0].texture),Z=texture(this.zonas[1].texture);
    this.pCrece=new Pase(renderer,'gente, alrededor',Fn(()=>{
      const q=uv().toConst(),t=vec2(BALDOSA).div(u.tam).toConst(),asp=u.tam.y.div(u.tam.x),m=float(0).toVar();
      for(let i=-6;i<=6;i++)for(let j=-3;j<=3;j++){
        const r=Z0.sample(q.add(t.mul(vec2(i,j)))).level(0).r.toConst();
        const llega=TSL.step(float(Math.max(0,Math.abs(i)-1)).mul(t.x),r.mul(ALCANCE*1.15).mul(asp))
          .mul(TSL.step(float(Math.max(0,Math.abs(j)-1)).mul(t.y),r.mul(ALCANCE*1.15*ALTO/ANCHO)));
        m.assign(TSL.max(m,r.mul(llega)));
      }
      return vec4(m,0,0,1);
    })());
    // Meseta con caída suave: la huella de algo que se mueve, no una mancha redonda.
    const arrastre=x=>{const a=x.mul(x).toConst();return TSL.exp(a.mul(a).mul(-.125)).mul(.328)};
    // La misma campana para el color y para la distancia, para que siempre vayan juntas.
    const ancho=X=>Fn(()=>{
      const q=uv().toConst(),s=vec4(0).toVar(),r=Z.sample(q).level(0).r.toConst();
      If(r.greaterThan(.0002),()=>{
        const asp=u.tam.y.div(u.tam.x),paso=r.mul(ALCANCE/A_LO_ANCHO).max(medio.y.reciprocal().mul(.5)).toConst();
        const nivel=TSL.log2(paso.mul(medio.y).mul(.9).max(1)).toConst();
        for(let i=-A_LO_ANCHO;i<=A_LO_ANCHO;i++){
          const o=q.add(vec2(paso.mul(i).mul(asp),0)).toConst(),h=H.sample(o).level(nivel).toConst();
          If(h.a.greaterThan(.002),()=>{
            const a=radio(h.x.div(h.a)).max(paso.mul(.8)).toConst();
            s.addAssign(X.sample(o).level(nivel).mul(arrastre(paso.mul(i).div(a)).mul(paso).div(a)));
          });
        }
      });
      return s;
    })();
    const alto=X=>Fn(()=>{
      const q=uv().toConst(),s=X.sample(q).level(0).toVar(),r=Z.sample(q).level(0).r.mul(ALTO/ANCHO).toConst();
      If(r.greaterThan(.0001),()=>{
        const paso=r.mul(ALCANCE/A_LO_ALTO).toConst();let k=1;
        for(let i=1;i<=A_LO_ALTO;i++){
          const w=Math.exp(-.5*(i*ALCANCE/A_LO_ALTO)**2);
          for(const d of [-i,i])s.addAssign(X.sample(q.add(vec2(0,paso.mul(d)))).level(0).mul(w));
          k+=2*w;
        }
        s.divAssign(k);
      });
      return s;
    })();
    this.pAncho=new Pase(renderer,'gente, a lo ancho',ancho(R));
    this.pLejosA=new Pase(renderer,'gente, distancia a lo ancho',ancho(H));
    this.pAlto=new Pase(renderer,'gente, a lo alto',alto(texture(this.suave[0].texture)));
    this.pLejosB=new Pase(renderer,'gente, distancia a lo alto',alto(texture(this.lejos[0].texture)));
    const S=texture(this.suave[1].texture),L=texture(this.lejos[1].texture);
    this.pJunta=new Pase(renderer,'gente, en su sitio',Fn(()=>{
      const q=uv().toConst(),c=color.sample(q).level(0).rgb.toVar();
      If(Z.sample(q).level(0).r.greaterThan(.0002),()=>{
        const P=S.sample(q).level(0).toConst();
        If(P.a.greaterThan(.003),()=>{
          const h=L.sample(q).level(0).toConst(),zp=h.x.div(h.a.max(.0005)).toConst();
          const zc=vista(q,prof.sample(q).level(0).r.min(.9999995)).z.negate().toConst();
          // Media persona de margen: el banco en que se sienta o el suelo que pisa no la cortan.
          const se=TSL.smoothstep(.62,.34,zp.sub(zc)).div(P.a.max(1)).toConst();
          c.assign(c.mul(P.a.mul(se).oneMinus()).add(P.rgb.mul(se)));
        });
      });
      return vec4(c,1);
    })());
    this.pases=[[this.pRecorte,this.recorte],[this.pHondo,this.hondo],[this.pZona,this.zonas[0]],[this.pCrece,this.zonas[1]],
      [this.pAncho,this.suave[0]],[this.pLejosA,this.lejos[0]],[this.pAlto,this.suave[1]],[this.pLejosB,this.lejos[1]],[this.pJunta,this.junta]];
  }
  // Las láminas se reservan cuando aparece la primera persona.
  ajusta(){
    const {x:w,y:h}=this.u.tam.value;
    if(this.w===w&&this.h===h)return;this.w=w;this.h=h;
    const a=Math.ceil(w/2),b=Math.ceil(h/2);
    this.escena.setSize(w,h);this.junta.setSize(w,h);
    for(const r of [this.recorte,this.hondo,...this.suave,...this.lejos])r.setSize(a,b);
    for(const r of this.zonas)r.setSize(Math.max(2,Math.ceil(w/BALDOSA)),Math.max(2,Math.ceil(h/BALDOSA)));
  }
  dibuja(){for(const [p,d] of this.pases)p.dibuja(d)}
  prepara(){return Promise.all(this.pases.map(([p,d])=>p.prepara(d)))}
  dispose(){for(const r of [this.escena,this.recorte,this.hondo,this.junta,...this.zonas,...this.suave,...this.lejos])r.dispose();for(const [p] of this.pases)p.dispose()}
}
