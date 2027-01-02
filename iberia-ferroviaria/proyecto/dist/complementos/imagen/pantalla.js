// Pases de pantalla: oclusión de contacto, reflejos, haces de sol, acumulación
// temporal, resplandor de las luces, exposición y revelado final.
import {T,TSL,Pase,lienzoMedio} from './nucleo.js';
import {Siluetas} from './siluetas.js';

export class Pantalla{
  constructor(renderer,{sombra,cielo,claridad}){
    this.renderer=renderer;
    const {uniform,texture,vec2,vec3,vec4,float,Fn,If,uv}=TSL;
    const RT=T.RenderTarget;
    // Imagen principal: color + normal de vista y brillo (a: 1−rugosidad; 2 = luz propia).
    const p=this.escena=new RT(4,4,{type:T.HalfFloatType,format:T.RGBAFormat,count:2,depthBuffer:true,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,samples:0});
    p.textures[0].name='output';p.textures[1].name='superficie';
    p.textures[1].minFilter=p.textures[1].magFilter=T.NearestFilter;
    p.depthTexture=new T.DepthTexture(4,4);p.depthTexture.type=T.FloatType;
    this.oc=[lienzoMedio(4,4),lienzoMedio(4,4)];
    this.re=[lienzoMedio(4,4),lienzoMedio(4,4)];
    this.haz=[lienzoMedio(4,4),lienzoMedio(4,4)];
    this.hist=[lienzoMedio(4,4),lienzoMedio(4,4)];
    this.brillo=Array.from({length:5},()=>lienzoMedio(4,4));
    this.sube=Array.from({length:4},()=>lienzoMedio(4,4));
    this.expo=[lienzoMedio(1,1),lienzoMedio(1,1)];
    for(const e of [...this.expo,...this.oc,...this.re])e.texture.minFilter=e.texture.magFilter=T.NearestFilter;
    const M=()=>uniform(new T.Matrix4());
    const u=this.u={
      proy:M(),inv:M(),vista:M(),mundo:M(),vpPrevio:M(),vpActual:M(),vpAO:M(),
      ojo:uniform(new T.Vector3()),tam:uniform(new T.Vector2(4,4)),tamMedio:uniform(new T.Vector2(2,2)),
      cuadro:uniform(0),radio:uniform(1.4),ao:uniform(0),reflejo:uniform(0),haces:uniform(0),
      mezcla:uniform(1),gamma:uniform(1.1),adapta:uniform(1),expMin:uniform(.12),expMax:uniform(6),
      clave:uniform(.17),resplandor:uniform(.05),sombras:uniform(0),
      vineta:uniform(.1),nitidez:uniform(.28),niebla:uniform(.0011),blanco:uniform(new T.Vector3(1,1,1)),lejos:uniform(80)
    };
    // Trenes en marcha que se ven: eje de la vía, principio, final y lo que avanzan en un cuadro.
    u.trenes=Array.from({length:4},()=>uniform(new T.Vector4()));u.cotas=uniform(new T.Vector4());u.estela=uniform(0);
    this.U=u;
    // Ruido entrelazado de Jiménez, desplazado en cada cuadro.
    this.fase=()=>TSL.fract(TSL.fract(TSL.screenCoordinate.xy.add(u.cuadro.mul(5.588238)).dot(vec2(.06711056,.00583715))).mul(52.9829189));
    const prof=texture(p.depthTexture),sup=texture(p.textures[1]),color=texture(p.textures[0]);
    const vista=(q,d)=>TSL.getViewPosition(q,d,u.inv);
    const z=q=>prof.sample(q).level(0).r;
    const lumi=c=>c.dot(vec3(.2126,.7152,.0722));
    // Lo que se acumula: la escena sola o, si hay gente a la vista, con ella ya difuminada.
    this.gente=new Siluetas(renderer,{u,color,prof,vista});
    const conGente=this.conGente=texture(p.textures[0]);

    // ---- Oclusión de contacto por horizontes (GTAO), a media resolución.
    const oclusion=(cortes,pasos)=>Fn(()=>{
      const q=uv().mul(u.tam).floor().add(.5).div(u.tam).toConst();
      const d=z(q).toConst(),S=sup.sample(q).level(0).toConst();
      const P=vista(q,d).toConst(),sale=vec4(1,P.z.negate(),0,1).toVar();
      If(S.xyz.dot(S.xyz).greaterThan(.2).and(d.lessThan(.999999)),()=>{
        const V=P.negate().normalize().toConst(),N=S.xyz.normalize().toConst();
        // Se separa un pelo de la superficie: evita la autooclusión rasante.
        const A=P.mul(.9992).toConst();
        const R=u.radio.mul(P.z.negate().mul(.012).max(1)).toConst();
        const esc=u.proy.element(1).y.mul(.5).mul(R).div(P.z.negate()).min(.24).toConst();
        const asp=u.tam.y.div(u.tam.x),n1=this.fase().toConst(),n2=TSL.fract(n1.mul(7.31).add(.37)).toConst();
        const vis=float(0).toVar();
        for(let s=0;s<cortes;s++){
          const a=n1.add(s).mul(Math.PI/cortes).toConst(),w=vec2(TSL.cos(a),TSL.sin(a)).toConst();
          const D=vec3(w,0),eje=TSL.cross(D,V).normalize().toConst(),orto=D.sub(V.mul(D.dot(V))).toConst();
          const Np=N.sub(eje.mul(N.dot(eje))).toConst(),l=Np.length().max(1e-4).toConst();
          const cn=Np.dot(V).div(l).clamp(-1,1).toConst(),g=TSL.sign(orto.dot(Np)).mul(TSL.acos(cn)).toConst();
          const b0=TSL.cos(g.add(Math.PI/2)).toConst(),b1=TSL.cos(g.sub(Math.PI/2)).toConst();
          const h0=b0.toVar(),h1=b1.toVar();
          for(let j=0;j<pasos;j++){
            const t=float(j).add(n2).add(.08).div(pasos).toConst();
            const o=w.mul(vec2(asp,-1)).mul(esc.mul(t.mul(t).mul(.85).add(t.mul(.15))).add(u.tam.y.reciprocal().mul(1.5))).toConst();
            const toma=(qq,h,b)=>{
              const E=vista(qq,z(qq)).sub(A).toConst(),r=E.length().max(1e-4).toConst();
              const f=TSL.saturate(float(1).sub(r.div(R).pow2())).toConst();
              h.assign(TSL.max(h,TSL.mix(b,E.dot(V).div(r),f)));
            };
            toma(q.add(o),h0,b0);toma(q.sub(o),h1,b1);
          }
          const H0=TSL.acos(h1.clamp(-1,1)).negate().toConst(),H1=TSL.acos(h0.clamp(-1,1)).toConst(),sg=TSL.sin(g).toConst();
          const arco=h=>cn.add(h.mul(2).mul(sg)).sub(TSL.cos(h.mul(2).sub(g))).mul(.25);
          vis.addAssign(l.mul(arco(H0).add(arco(H1))));
        }
        sale.x.assign(TSL.pow(vis.div(cortes).clamp(.02,1),1.35));
      });
      return sale;
    })();
    const O0=texture(this.oc[0].texture);
    // Filtro que respeta los bordes, para oclusión.
    const limpiaAO=Fn(()=>{
      const q=uv().toConst(),c=O0.sample(q).level(0).toConst(),s=c.x.toVar(),k=float(1).toVar();
      const paso=u.tamMedio.reciprocal().toConst();
      for(const [x,y] of [[-1,-1],[0,-1.6],[1,-1],[-1.6,0],[1.6,0],[-1,1],[0,1.6],[1,1],[-2.4,-2.4],[2.4,-2.4],[-2.4,2.4],[2.4,2.4]]){
        const o=O0.sample(q.add(paso.mul(vec2(x,y)))).level(0).toConst();
        const w=TSL.exp(o.y.sub(c.y).abs().div(c.y.mul(.012).add(.02)).negate()).mul(Math.abs(x)>2?.5:1).toConst();
        s.addAssign(o.x.mul(w));k.addAssign(w);
      }
      return vec4(s.div(k),c.y,0,1);
    })();

    // ---- Reflejos de pantalla para lo pulido.
    const reflejos=(pasos)=>Fn(()=>{
      const q=uv().mul(u.tam).floor().add(.5).div(u.tam).toConst();
      const S=sup.sample(q).level(0).toConst(),sale=vec4(0).toVar();
      const liso=TSL.smoothstep(.52,.74,S.a).mul(TSL.step(S.a,1.5)).toConst();
      If(liso.greaterThan(.01).and(S.xyz.dot(S.xyz).greaterThan(.2)),()=>{
        const P=vista(q,z(q)).toConst(),V=P.negate().normalize().toConst(),n=this.fase().toConst();
        const m=TSL.fract(n.mul(13.7).add(.21)),rug=float(1).sub(S.a).toConst();
        // Lóbulo: la normal se inclina al azar según la rugosidad.
        const a=n.mul(6.2831853),r=TSL.sqrt(m).mul(rug.mul(rug)).mul(.42);
        const N=S.xyz.normalize().add(vec3(TSL.cos(a).mul(r),TSL.sin(a).mul(r),0)).normalize().toConst();
        const R=TSL.reflect(V.negate(),N).normalize().toConst();
        const fin=float(1).toVar(),largo=P.z.negate().mul(.9).add(9).min(60).toConst();
        const ini=P.add(N.mul(P.z.negate().mul(.0016).add(.004))).toConst();
        const t0=float(0).toVar(),tg=float(-1).toVar();
        const pr=X=>{const c=u.proy.mul(vec4(X,1)).toConst();const s=c.xy.div(c.w).mul(.5).add(.5);return vec2(s.x,s.y.oneMinus())};
        for(let i=0;i<pasos;i++){
          const f=float(i+1).sub(n.mul(.9)).div(pasos).toConst(),t=f.mul(f).mul(largo).toConst();
          If(fin.greaterThan(.5),()=>{
            const X=ini.add(R.mul(t)).toConst();
            If(X.z.greaterThan(-.1),()=>{fin.assign(0)}).Else(()=>{
              const s=pr(X).toConst();
              If(s.x.lessThan(0).or(s.x.greaterThan(1)).or(s.y.lessThan(0)).or(s.y.greaterThan(1)),()=>{fin.assign(0)}).Else(()=>{
                const dz=vista(s,z(s)).z.sub(X.z).toConst();       // >0: el rayo va por detrás
                If(dz.greaterThan(0).and(dz.lessThan(t.sub(t0).mul(1.25).add(.12))),()=>{tg.assign(t);fin.assign(0)}).Else(()=>{t0.assign(t)});
              });
            });
          });
        }
        If(tg.greaterThan(0),()=>{
          const a0=t0.toVar(),a1=tg.toVar();
          for(let i=0;i<4;i++){
            const m=a0.add(a1).mul(.5).toConst(),X=ini.add(R.mul(m)).toConst(),s=pr(X).toConst();
            If(vista(s,z(s)).z.sub(X.z).greaterThan(0),()=>{a1.assign(m)}).Else(()=>{a0.assign(m)});
          }
          const s=pr(ini.add(R.mul(a1))).toConst(),Q=sup.sample(s).level(0);
          const borde=TSL.smoothstep(0,.09,TSL.min(TSL.min(s.x,s.x.oneMinus()),TSL.min(s.y,s.y.oneMinus())));
          const cara=TSL.smoothstep(.12,-.05,Q.xyz.dot(R));
          const w=liso.mul(borde).mul(cara).mul(float(1).sub(a1.div(largo)).mul(3).saturate());
          const C=color.sample(s).level(0).rgb.toConst(),tope=float(9).div(lumi(C).max(9));
          sale.assign(vec4(C.mul(tope).mul(w),w));
        });
      });
      return sale;
    })();
    const R0=texture(this.re[0].texture),Oz=texture(this.oc[1].texture);
    const limpiaRe=Fn(()=>{
      const q=uv().toConst(),z0=Oz.sample(q).level(0).y.toConst(),s=R0.sample(q).level(0).toVar(),k=float(1).toVar();
      const rug=sup.sample(q).level(0).a.oneMinus().clamp(0,.6),paso=u.tamMedio.reciprocal().mul(rug.mul(4).add(.8)).toConst();
      for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1],[-1.4,-1.4],[1.4,-1.4],[-1.4,1.4],[1.4,1.4]]){
        const o=q.add(paso.mul(vec2(x,y))).toConst(),w=TSL.exp(Oz.sample(o).level(0).y.sub(z0).abs().div(z0.mul(.02).add(.03)).negate()).mul(.8).toConst();
        s.addAssign(R0.sample(o).level(0).mul(w));k.addAssign(w);
      }
      return s.div(k);
    })();

    // ---- Haces de sol: polvo en suspensión iluminado, muestreando el mapa de sombra.
    const haces=pasos=>Fn(()=>{
      const q=uv().toConst(),d=z(q),P=vista(q,d).toConst();
      const W=u.mundo.mul(vec4(P,1)).xyz.toConst(),v=W.sub(u.ojo).toConst(),L=v.length().min(u.lejos).toConst(),D=v.normalize().toConst();
      const n=this.fase().toConst(),s=float(0).toVar();
      for(let i=0;i<pasos;i++){
        const t=float(i).add(n).div(pasos).toConst(),X=u.ojo.add(D.mul(L.mul(t))).toConst();
        s.addAssign(sombra.punto(X).mul(claridad?TSL.smoothstep(.98,.5,claridad.lee(X).x):1));
      }
      const mu=D.dot(cielo.u.sol),g=.42,f=float((1-g*g)*.0796).div(TSL.pow(float(1+g*g).sub(mu.mul(2*g)),1.5));
      return vec4(cielo.u.colorSol.mul(s.div(pasos).mul(L).mul(u.niebla).mul(f.add(.02))),1);
    })();
    const H0=texture(this.haz[0].texture);
    const limpiaHaz=Fn(()=>{
      const q=uv().toConst(),paso=vec2(4).div(u.tam).toConst(),s=vec3(0).toVar();
      for(const [x,y,w] of [[0,0,.2],[1.3,0,.12],[-1.3,0,.12],[0,1.3,.12],[0,-1.3,.12],[1,1,.08],[-1,1,.08],[1,-1,.08],[-1,-1,.08]])
        s.addAssign(H0.sample(q.add(paso.mul(vec2(x,y)))).level(0).rgb.mul(w));
      return vec4(s,1);
    })();

    // ---- Acumulación temporal: suaviza bordes y ruido y converge al parar la cámara.
    const E=[texture(this.expo[0].texture),texture(this.expo[1].texture)];
    this.exposicion=texture(this.expo[0].texture);
    const Hz=texture(this.haz[1].texture);
    const temporal=(h)=>{
      const A=texture(h.texture);
      return Fn(()=>{
        const q=uv().toConst(),px=u.tam.reciprocal().toConst();
        const ex=this.exposicion.sample(vec2(.5)).level(0).r.max(.001).toConst();
        const ida=c=>{const k=c.mul(ex).toConst();return k.div(lumi(k).add(1))};
        const vuelta=c=>c.div(float(1).sub(lumi(c)).max(.002)).div(ex);
        const rayo=Hz.sample(q).level(0).rgb.mul(u.haces).toConst();
        const m1=vec3(0).toVar(),m2=vec3(0).toVar(),cur=vec3(0).toVar(),dm=float(1).toVar(),qm=q.toVar();
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          const s=q.add(px.mul(vec2(i,j))).toConst(),c=ida(conGente.sample(s).level(0).rgb.max(0).min(400).add(rayo)).toConst();
          m1.addAssign(c);m2.addAssign(c.mul(c));
          if(!i&&!j)cur.assign(c);
          if((i&&j)||(!i&&!j)){const d=z(s).toConst();If(d.lessThan(dm),()=>{dm.assign(d);qm.assign(s)})}
        }
        const P=vista(qm,dm.min(.9999995)),W=u.mundo.mul(vec4(P,1)).toConst();
        const a=u.vpActual.mul(W).toConst(),b=u.vpPrevio.mul(W).toConst();
        const vel=a.xy.div(a.w).sub(b.xy.div(b.w)).mul(vec2(.5,-.5)).toConst(),o=q.sub(vel).toConst();
        const fuera=o.x.lessThan(0).or(o.x.greaterThan(1)).or(o.y.lessThan(0)).or(o.y.greaterThan(1)).or(b.w.lessThan(0));
        // Historia con Catmull-Rom (5 tomas): no emborrona al moverse.
        const pos=o.mul(u.tam).toConst(),c1=pos.sub(.5).floor().add(.5).toConst(),f=pos.sub(c1).toConst();
        const w0=f.mul(f.mul(float(1).sub(f.mul(.5))).sub(.5)).toConst(),w1=f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toConst();
        const w2=f.mul(f.mul(float(2).sub(f.mul(1.5))).add(.5)).toConst(),w3=f.mul(f).mul(f.mul(.5).sub(.5)).toConst();
        const w12=w1.add(w2).toConst(),p12=c1.add(w2.div(w12)).mul(px).toConst(),p0=c1.sub(1).mul(px).toConst(),p3=c1.add(2).mul(px).toConst();
        const s=(x,y,w)=>vec4(A.sample(vec2(x,y)).level(0).rgb,1).mul(w);
        const hs=s(p12.x,p0.y,w12.x.mul(w0.y)).add(s(p0.x,p12.y,w0.x.mul(w12.y))).add(s(p12.x,p12.y,w12.x.mul(w12.y)))
          .add(s(p3.x,p12.y,w3.x.mul(w12.y))).add(s(p12.x,p3.y,w12.x.mul(w3.y))).toConst();
        const hist=ida(hs.rgb.div(hs.a).max(0)).toVar();
        const med=m1.div(9).toConst(),des=TSL.sqrt(m2.div(9).sub(med.mul(med)).max(0)).mul(u.gamma).add(.0015).toConst();
        // Recorte hacia la media (conserva el tono mejor que recortar por canal).
        const dir=hist.sub(med).toConst(),un=dir.abs().div(des).toConst(),mx=TSL.max(un.x,TSL.max(un.y,un.z));
        hist.assign(med.add(dir.div(mx.max(1))));
        const k=TSL.select(fuera,float(1),u.mezcla);
        return vec4(vuelta(TSL.mix(hist,cur,k)).max(0),1);
      })();
    };

    // ---- Exposición: media logarítmica de 96 puntos con más peso en el centro.
    const Tl=this.texLista=texture(this.hist[0].texture);
    const expone=prev=>Fn(()=>{
      const s=float(0).toVar(),k=float(0).toVar();
      for(let i=0;i<12;i++)for(let j=0;j<8;j++){
        const q=vec2((i+.5)/12,(j+.5)/8),w=Math.exp(-(((i-5.5)/6)**2+((j-4)/4.4)**2)*.9);
        const cielo=TSL.step(.9999995,z(q)).mul(-.55).add(1).mul(w).toConst();
        s.addAssign(TSL.log(lumi(Tl.sample(q).level(0).rgb).clamp(.0004,60)).mul(cielo));k.addAssign(cielo);
      }
      const L=TSL.exp(s.div(k)).toConst(),e=u.clave.div(L).pow(.92).clamp(u.expMin,u.expMax);
      const v=texture(prev.texture).sample(vec2(.5)).level(0).r.max(.001);
      return vec4(TSL.exp(TSL.mix(TSL.log(v),TSL.log(e),u.adapta)),L,0,1);
    })();

    // ---- Resplandor: solo luces, rótulos encendidos y reflejos muy intensos.
    const separa=Fn(()=>{
      const q=uv().toConst(),px=u.tam.reciprocal().toConst(),s=vec3(0).toVar(),k=float(0).toVar();
      const ex=this.exposicion.sample(vec2(.5)).level(0).r;
      for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
        const o=q.add(px.mul(vec2(x,y))).toConst(),c=Tl.sample(o).level(0).rgb.mul(ex).toConst(),l=lumi(c).toConst();
        const a=sup.sample(o).level(0).a.toConst(),luz=TSL.step(1.5,a).mul(TSL.step(a,2.5));
        const f=TSL.max(luz.mul(TSL.smoothstep(.6,1.6,l)),TSL.smoothstep(4,9,l).mul(.5));
        const w=float(1).div(l.add(1));
        s.addAssign(c.mul(f).mul(w));k.addAssign(w);
      }
      return vec4(s.div(k),1);
    })();
    const baja=de=>{const X=texture(de.texture);return Fn(()=>{
      const q=uv().toConst(),px=vec2(1).div(vec2(TSL.textureSize(X,0))).toConst();
      let s=X.sample(q).level(0).rgb.mul(.25);
      for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]])s=s.add(X.sample(q.add(px.mul(vec2(x,y)))).level(0).rgb.mul(.1875));
      return vec4(s,1);
    })()};
    const subida=(de,suma,peso)=>{const X=texture(de.texture),Y=texture(suma.texture);return Fn(()=>{
      const q=uv().toConst(),px=vec2(1).div(vec2(TSL.textureSize(X,0))).toConst();let s=vec3(0);
      for(const [x,y,w] of [[-1,0,.1667],[1,0,.1667],[0,-1,.1667],[0,1,.1667],[-.6,-.6,.0833],[.6,-.6,.0833],[-.6,.6,.0833],[.6,.6,.0833]])
        s=s.add(X.sample(q.add(px.mul(vec2(x,y)))).level(0).rgb.mul(w));
      return vec4(s.mul(peso).add(Y.sample(q).level(0).rgb),1);
    })()};

    // ---- Estela de los trenes: cada punto se promedia a lo largo de lo que recorre el tren
    // en un cuadro. Lo quieto (andén, gente, pilares) no se mueve ni se mancha.
    const punto=X=>{const c=u.vpActual.mul(vec4(X,1)).toConst();return c.xy.div(c.w.max(.05)).mul(vec2(.5,-.5)).add(.5)};
    const estela=Fn(([q])=>{
      const c=Tl.sample(q).level(0).rgb.toVar();
      If(u.estela.greaterThan(.5),()=>{
        const W=u.mundo.mul(vec4(vista(q,z(q).min(.9999995)),1)).xyz.toConst(),v=W.sub(u.ojo).toConst(),L=v.length().toConst(),D=v.div(L).toConst();
        const cerca=float(1e6).toVar(),paso=float(0).toVar(),donde=vec3(0).toVar();
        const iD=vec3(1).div(D.add(vec3(1e-5))).toConst();
        for(let i=0;i<4;i++){
          const t=u.trenes[i],y=u.cotas.element(i),m=t.w.abs().mul(.5);
          const a=vec3(t.x.sub(1.62),y.sub(.35),t.y.sub(m)).sub(u.ojo).mul(iD).toConst(),b=vec3(t.x.add(1.62),y.add(4.5),t.z.add(m)).sub(u.ojo).mul(iD).toConst();
          const lo=TSL.min(a,b).toConst(),hi=TSL.max(a,b).toConst();
          const e=TSL.max(TSL.max(lo.x,lo.y),TSL.max(lo.z,0)).toConst(),s=TSL.min(hi.x,TSL.min(hi.y,hi.z)).toConst();
          // Desde dentro del propio tren no hay estela.
          If(t.w.abs().greaterThan(.02).and(e.greaterThan(.01)).and(e.lessThan(s)).and(e.lessThan(L.add(.15))).and(e.lessThan(cerca)),()=>{
            cerca.assign(e);paso.assign(t.w);donde.assign(u.ojo.add(D.mul(TSL.min(L,s))));
          });
        }
        If(paso.abs().greaterThan(.02),()=>{
          const h=vec3(0,0,paso.mul(.5)).toConst(),vel=punto(donde.add(h)).sub(punto(donde.sub(h))).toVar();
          vel.mulAssign(float(.24).div(vel.length().max(.24)));
          const r=TSL.fract(TSL.fract(TSL.screenCoordinate.xy.dot(vec2(.06711056,.00583715))).mul(52.9829189)).toConst();
          const s=c.mul(.5).toVar(),k=float(.5).toVar(),N=14;
          for(let i=0;i<N;i++){
            const o=q.add(vel.mul(r.add(i).div(N).sub(.5))).toConst(),d=vista(o,z(o)).length();
            const w=TSL.step(cerca.sub(.3),d).mul(TSL.step(0,o.x)).mul(TSL.step(o.x,1)).mul(TSL.step(0,o.y)).mul(TSL.step(o.y,1)).toConst();
            s.addAssign(Tl.sample(o).level(0).rgb.mul(w));k.addAssign(w);
          }
          c.assign(s.div(k));
        });
      });
      return c;
    });

    // ---- Revelado: exposición, curva suave, gradación, viñeta y salida sRGB.
    const B=texture(this.sube[0].texture);
    const revela=Fn(()=>{
      const q=uv().toConst(),px=u.tam.reciprocal().toConst(),ex=this.exposicion.sample(vec2(.5)).level(0).r.toConst();
      const c=estela(q).toVar();
      const blanda=u.estela;
      // Nitidez adaptada al contraste local, para compensar la acumulación.
      const n=[[0,-1],[-1,0],[1,0],[0,1]].map(([x,y])=>Tl.sample(q.add(px.mul(vec2(x,y)))).level(0).rgb.toConst());
      const ap=v=>v.mul(ex).div(v.mul(ex).add(1));
      const mn=TSL.min(TSL.min(n[0],n[1]),TSL.min(TSL.min(n[2],n[3]),c)).toConst(),mxx=TSL.max(TSL.max(n[0],n[1]),TSL.max(TSL.max(n[2],n[3]),c)).toConst();
      const w=TSL.sqrt(TSL.min(ap(mn),ap(mxx).oneMinus()).div(ap(mxx).max(.001)).clamp(0,1)).mul(u.nitidez).mul(u.estela.mul(-.8).add(1)).mul(-.25).toConst();
      c.assign(n[0].add(n[1]).add(n[2]).add(n[3]).mul(w).add(c).div(w.mul(4).add(1)).clamp(TSL.mix(mn.mul(.8),vec3(0),blanda),TSL.mix(mxx.mul(1.2),vec3(400),blanda)));
      c.mulAssign(u.blanco.mul(ex));
      c.addAssign(B.sample(q).level(0).rgb.mul(u.resplandor));
      const e=q.sub(.5).mul(vec2(u.tam.x.div(u.tam.y).min(1.8),1)).toConst();
      c.mulAssign(float(1).sub(e.dot(e).mul(u.vineta)));
      // Sombras levantadas: lo oscuro sube conservando su tono y lo claro se queda igual.
      // Con sol, y sobre todo desde el aire, los muros en sombra no deben caer a negro.
      const som=lumi(c).max(0).toConst();
      c.mulAssign(u.sombras.mul(1.9).div(som.mul(som).mul(260).add(som.mul(9)).add(1)).add(1));
      // Trama de un escalón de 8 bits: evita bandas en los cielos.
      const trama=TSL.fract(TSL.fract(TSL.screenCoordinate.xy.dot(vec2(.06711056,.00583715))).mul(52.9829189)).sub(.5).div(255);
      return vec4(this.revelado(c).add(trama),1);
    })();
    // Curva por canal con hombro largo, mezclada con la misma curva por luminancia:
    // las libreas y la señalización conservan su tono en las altas luces.
    this.revelado=Fn(([x])=>{
      const curva=v=>{                                      // sombras con pie, blanco en ~7
        const a=v.max(0).toConst();
        return a.mul(a.mul(2.45).add(.035)).div(a.mul(a.mul(2.36).add(.62)).add(.135));
      };
      const l=lumi(x).max(1e-5).toConst(),tl=curva(vec3(l)).x.toConst();
      const canal=curva(x).toConst(),tono=x.mul(tl.div(l)).toConst();
      const c=TSL.mix(tono.min(1.15),canal,TSL.smoothstep(.1,1.3,tl).mul(.5).add(.42)).clamp(0,1).toVar();
      // Gradación: sombras un punto frías, luces un punto cálidas.
      const g=lumi(c).toConst();
      c.mulAssign(TSL.mix(vec3(.985,1,1.022),vec3(1.012,1.001,.982),TSL.smoothstep(.06,.75,g)));
      c.assign(TSL.mix(vec3(g),c,1.05).clamp(0,1));
      const e=TSL.sRGBTransferOETF(c).toConst();
      // Contraste medio en S alrededor del gris: quita el velo sin aplastar negros.
      const s=TSL.mix(e,e.mul(e).mul(float(3).sub(e.mul(2))),.34);
      return s;
    },{x:'vec3',return:'vec3'});

    const P=(n,f,o)=>new Pase(renderer,n,f,o);
    this.pases={
      ao2:P('oclusión 2',oclusion(2,3)),ao3:P('oclusión 3',oclusion(3,5)),aoL:P('oclusión limpia',limpiaAO),
      re2:P('reflejos 2',reflejos(14)),re3:P('reflejos 3',reflejos(26)),reL:P('reflejos limpios',limpiaRe),
      hz2:P('haces 2',haces(8)),hz3:P('haces 3',haces(16)),hzL:P('haces limpios',limpiaHaz),
      t0:P('temporal a',temporal(this.hist[1])),t1:P('temporal b',temporal(this.hist[0])),
      e0:P('exposición a',expone(this.expo[1])),e1:P('exposición b',expone(this.expo[0])),
      sep:P('luces',separa),fin:P('revelado',revela)
    };
    this.bajadas=[1,2,3,4].map(i=>P('resplandor baja '+i,baja(this.brillo[i-1])));
    this.subidas=[0,1,2,3].map(i=>P('resplandor sube '+i,subida(i===3?this.brillo[4]:this.sube[i+1],this.brillo[i],[.75,.85,.95,1.1][i])));
    this.negro=P('vacío',vec4(0,0,0,1));this.unos=P('sin oclusión',vec4(1,0,0,1));
    this.par=0;this.cuadros=0;

    // ---- Lo que leen los materiales: oclusión y reflejos del cuadro anterior,
    // llevados a su sitio con la matriz de aquel cuadro.
    const Ao=texture(this.oc[1].texture),Re=texture(this.re[1].texture);
    const busca=(tex,otra)=>{
      const c=u.vpAO.mul(vec4(TSL.positionWorld,1)).toConst(),s=c.xy.div(c.w).mul(vec2(.5,-.5)).add(.5).toConst();
      const h=s.mul(u.tamMedio).sub(.5).toConst(),b=h.floor().toConst(),f=h.sub(b).toConst();
      const suma=vec4(0).toVar(),k=float(0).toVar();
      for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){
        const q=b.add(vec2(x,y)).add(.5).div(u.tamMedio).toConst(),o=Ao.sample(q).level(0).toConst();
        const w=(x?f.x:f.x.oneMinus()).mul(y?f.y:f.y.oneMinus()).add(.01)
          .mul(TSL.exp(o.y.sub(c.w).abs().div(c.w.mul(.02).add(.03)).negate())).toConst();
        suma.addAssign((otra?Re.sample(q).level(0):o).mul(w));k.addAssign(w);
      }
      const dentro=TSL.step(0,s.x).mul(TSL.step(s.x,1)).mul(TSL.step(0,s.y)).mul(TSL.step(s.y,1)).mul(TSL.step(.004,k)).mul(TSL.step(0,c.w));
      return {v:suma.div(k.max(.0001)),dentro};
    };
    this.oclusionMaterial=Fn(()=>{
      const v=float(1).toVar();
      If(u.ao.greaterThan(.5),()=>{const b=busca(Ao,false);v.assign(TSL.mix(float(1),b.v.x,b.dentro))});
      return v;
    });
    this.reflejoMaterial=Fn(()=>{
      const v=vec4(0).toVar();
      If(u.reflejo.greaterThan(.01),()=>{const b=busca(Ao,true);v.assign(b.v.mul(b.dentro).mul(u.reflejo))});
      return v;
    });
  }
  resize(w,h){
    w=Math.max(8,Math.round(w));h=Math.max(8,Math.round(h));
    if(this.w===w&&this.h===h)return false;
    this.w=w;this.h=h;
    const hw=Math.ceil(w/2),hh=Math.ceil(h/2),qw=Math.ceil(w/4),qh=Math.ceil(h/4);
    this.escena.setSize(w,h);
    for(const r of [...this.oc,...this.re])r.setSize(hw,hh);
    for(const r of this.haz)r.setSize(qw,qh);
    for(const r of this.hist)r.setSize(w,h);
    this.brillo.forEach((r,i)=>r.setSize(Math.max(2,w>>i+1),Math.max(2,h>>i+1)));
    this.sube.forEach((r,i)=>r.setSize(Math.max(2,w>>i+1),Math.max(2,h>>i+1)));
    this.U.tam.value.set(w,h);this.U.tamMedio.value.set(hw,hh);
    this.corta();
    return true;
  }
  corta(){this.cuadros=0;this.sinAO=true}
  // Los mismos pases, compilados de uno en uno antes de que hagan falta.
  async prepara(n,respira,vale=()=>true){
    const p=this.pases,l=[[p.t0,this.hist[0]],[p.t1,this.hist[1]],[p.e0,this.expo[0]],[p.e1,this.expo[1]],[p.fin,null]];
    if(n>=1)l.push([p.sep,this.brillo[0]],...this.bajadas.map((b,k)=>[b,this.brillo[k+1]]),...this.subidas.map((b,k)=>[b,this.sube[k]]));
    if(n>=2)l.push([p[n>2?'ao3':'ao2'],this.oc[0]],[p.aoL,this.oc[1]],[p[n>2?'re3':'re2'],this.re[0]],[p.reL,this.re[1]]);
    const hechos=this.listos||=new Set();
    // Se lanzan seguidos y la gráfica los traduce a la vez.
    const marcha=[];
    for(const [pase,destino] of l){
      if(!pase||hechos.has(pase))continue;
      await respira();if(!vale())return;
      hechos.add(pase);marcha.push(pase.prepara(destino));
    }
    await Promise.all(marcha);
  }
  // Pases tras dibujar la escena. `n` es el nivel de calidad.
  compone(n,gente=false){
    const p=this.pases,u=this.U;
    if(gente)this.gente.dibuja();
    this.conGente.value=gente?this.gente.junta.texture:this.escena.textures[0];
    if(n>=2){
      p[n>2?'ao3':'ao2'].dibuja(this.oc[0]);p.aoL.dibuja(this.oc[1]);
      p[n>2?'re3':'re2'].dibuja(this.re[0]);p.reL.dibuja(this.re[1]);
    }
    if(u.haces.value>.01){p[n>2?'hz3':'hz2'].dibuja(this.haz[0]);p.hzL.dibuja(this.haz[1])}
    this.par^=1;
    const i=this.par;
    p[i?'t1':'t0'].dibuja(this.hist[i]);
    this.texLista.value=this.hist[i].texture;
    p[i?'e1':'e0'].dibuja(this.expo[i]);
    this.exposicion.value=this.expo[i].texture;
    if(n>=1){
      p.sep.dibuja(this.brillo[0]);
      this.bajadas.forEach((b,k)=>b.dibuja(this.brillo[k+1]));
      for(let k=3;k>=0;k--)this.subidas[k].dibuja(this.sube[k]);
    }
    this.cuadros++;
  }
  revelar(destino=null){this.pases.fin.dibuja(destino)}
  dispose(){
    this.gente.dispose();
    for(const r of [this.escena,...this.oc,...this.re,...this.haz,...this.hist,...this.brillo,...this.sube,...this.expo])r.dispose();
    for(const p of [...Object.values(this.pases),...this.bajadas,...this.subidas,this.negro,this.unos])p.dispose();
  }
}
