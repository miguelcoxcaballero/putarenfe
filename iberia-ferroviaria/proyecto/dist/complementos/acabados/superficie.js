// Material físico con coordenadas en metros. Una sola clase sirve a todos los acabados:
// la receta dice qué texturas lleva, qué despiece tiene y cuánto brilla.
//
// De dónde salen los metros:
//  · Paños fundidos (suelos, muros, cubiertas): su UV ya viene en metros.
//  · Piezas instanciadas (cajas, columnas): del atributo «medida», que Vestidor.medir()
//    añade a cada malla con el tamaño real de cada pieza y una semilla.
//  · Mallas sin ninguna de las dos cosas (viajeros): solo color y brillo, sin dibujo.
import * as T from '../../estaciones/vendor/three.js';

let Clase=null;
export function claseAcabado(){
  if(Clase)return Clase;
  const {attribute,uv,vec2,vec3,vec4,float,mix,smoothstep,select,fract,sin,exp,max,min,varying,
    normalGeometry,positionGeometry,positionWorld,positionView,positionViewDirection,normalViewGeometry,faceDirection,
    diffuseColor,roughness,metalness,ambientOcclusion,diffuseContribution,specularColor,specularColorBlended,specularF90,
    getRoughness,uniform}=T.TSL;
  const azar=p=>fract(sin(vec3(p.dot(vec2(127.1,311.7)),p.dot(vec2(269.5,183.3)),p.dot(vec2(419.2,371.9)))).mul(43758.5453));
  const V2=a=>Array.isArray(a)?vec2(a[0],a[1]):vec2(a,a);
  const luz=uniform(2.6);
  const obras=new WeakMap();

  Clase=class Acabado extends T.MeshStandardNodeMaterial{
    static focos=luz;                                                   // brillo de los focos empotrados
    static get type(){return 'AcabadoTenfe'}
    constructor(receta,mapas,nivel,params){
      super(params);
      // Con guion bajo: la clave del programa no debe recorrer estos objetos.
      this._r=receta;this._m=mapas;this._nivel=nivel;
    }
    customProgramCacheKey(){return 'acabado:'+this._r.id+':'+this._nivel}

    // Todo lo que depende del punto se calcula una vez y lo leen color, brillo y normal.
    obra(builder){
      let o=obras.get(builder);
      if(!o){o=this.calcula(builder);obras.set(builder,o)}
      return o;
    }
    calcula(builder){
      const r=this._r,m=this._m,alto=this._nivel>1,geo=builder.geometry,tipo=geo.type;
      const o={color:null,rug:float(r.rug?.[0]??this.roughness),met:float(r.metal??this.metalness),ao:null,normal:null,alfa:null};
      const medido=geo.hasAttribute('medida'),caja=medido&&/^Box/.test(tipo),tubo=medido&&/^Cyl/.test(tipo);
      const pano=!medido&&!builder.object.isInstancedMesh&&geo.hasAttribute('uv');
      if(!caja&&!tubo&&!pano)return this.liso(o,medido);

      // ---- coordenadas ----
      let c,semi=null,semilla=float(0),desv=vec2(0,0),largo=null;
      if(pano)c=uv().toVar();
      else{
        const d=attribute('medida','vec4'),n=normalGeometry.abs(),p=positionGeometry.mul(d.xyz);
        const enX=n.x.greaterThan(.5),enY=n.y.greaterThan(.5);
        if(caja){
          const v=varying(vec4(select(enX,p.zy,select(enY,p.xz,p.xy)),select(enX,d.zy,select(enY,d.xz,d.xy)).mul(.5)));
          semi=v.zw;c=v.xy.add(v.zw).toVar();
        }else{
          const v=varying(select(enY,p.xz,vec2(uv().x.mul(d.x).mul(Math.PI),p.y.add(d.y.mul(.5)))));
          c=v.toVar();
        }
        semilla=varying(d.w);desv=varying(fract(vec2(d.w.mul(17.31),d.w.mul(41.77))).mul(9.7));
        largo=d;
      }
      const cx=c.dFdx().toVar(),cy=c.dFdy().toVar();
      const pix=max(cx.abs().add(cy.abs()),vec2(1e-5)).toVar();       // metros por píxel en cada eje
      const pm=max(pix.x,pix.y);

      // ---- despiece ----
      let p=c.add(desv),junta=null,cel=null,pend=vec2(0,0);
      const L=r.losa&&V2(r.losa);
      if(L){
        const q=c.add(V2(r.origen||0)).div(L).toVar();
        const fila=q.y.floor().toVar();
        if(r.traba)q.x.addAssign(fila.mul(r.traba));
        const col=q.x.floor(),f=vec2(fract(q.x),fract(q.y)).toVar();
        cel=azar(vec2(col,fila).add(desv.floor().mul(3))).toVar();
        const e=f.sub(.5),d=vec2(.5).sub(e.abs()).mul(L).toVar();       // metros hasta la junta más próxima, por eje
        const w=V2(r.junta??.003).mul(.5),W=max(w,pix.mul(.5)),k=w.div(W);
        const lin=vec2(1).sub(smoothstep(W.sub(pix.mul(.5)).max(0),W.add(pix.mul(.5)),d)).mul(k);
        junta=max(lin.x,lin.y).clamp(0,1).toVar();
        if(alto&&r.bisel){
          const g=exp(d.div(r.bisel).negate()).mul(vec2(r.bisel).div(pix.add(r.bisel))).mul(r.canto??.5);
          pend=pend.add(e.sign().mul(g));
        }
        if(r.losas!==false){                                             // cada pieza sale de otro sitio del bloque…
          p=c.add(cel.xy.mul(13.7)).add(desv);
          if(r.volteo&&!m.n)p=p.mul(vec2(cel.x.greaterThan(.5).select(1,-1),cel.z.greaterThan(.5).select(1,-1)));   // …y puede ir girada
        }
      }
      p=p.toVar();
      const lado=V2(r.lado||1);
      const lee=(t,sin)=>{
        const s=t.sample(p.div(lado));
        return L&&r.losas!==false?s.grad(cx.div(lado),cy.div(lado)):s;
      };

      // ---- texturas ----
      let color=vec3(1),orm=null;
      if(m.c)color=lee(m.c).rgb;
      if(r.gris!=null){                                                // reaprovecha el dibujo con otro color
        const l=color.dot(vec3(.2126,.7152,.0722)).div(r.gris);
        color=mix(vec3(l),color.div(vec3(...r.media)),r.croma??0);
      }
      if(r.color)color=color.mul(vec3(...r.color));
      color=color.toVar();
      if(m.o)orm=lee(m.o).toVar();
      if(r.mortero&&orm)color.assign(mix(vec3(...r.mortero),color,orm.b));
      // Macro: dos escalas que no encajan entre sí ni con la pieza.
      let mac=null,cepo=null;
      if(m.macro){
        const a=m.macro.sample((pano?c:c.add(desv)).div(r.macroLado||9.3)).toVar();
        mac=alto?a.mul(.6).add(m.macro.sample((pano?c:c.add(desv)).mul(vec2(.83,-1)).div((r.macroLado||9.3)*4.37)).gbr.mul(.4)).toVar():a;
      }
      const tono=float(1).toVar();
      if(mac)tono.addAssign(mac.r.sub(.5).mul(2*(r.macro??.12)));
      if(cel)tono.addAssign(cel.z.sub(.5).mul(2*(r.tinte??.04)));
      if(!pano)tono.addAssign(semilla.sub(.5).mul(r.lote??.05));
      color.mulAssign(tono);
      if(cel&&r.vira)color.mulAssign(vec3(1).add(cel.x.sub(.5).mul(2).mul(vec3(...r.vira))));

      // ---- brillo ----
      const [r0,r1]=r.rug||[.5,.7];
      let rug=orm?mix(float(r0),float(r1),orm.g):float((r0+r1)/2);
      if(mac)rug=rug.add(mac.g.sub(.5).mul(2*(r.pisado??.10)));
      if(cel)rug=rug.add(cel.y.sub(.5).mul(r.pulido??.05));
      if(r.cepillo&&m.detalle){                                         // acero inoxidable: veta a lo largo de la pieza
        cepo=m.detalle.sample(p.mul(V2(r.cepillo))).r.sub(.5).toVar();
        rug=rug.add(cepo.mul(.42));color.mulAssign(cepo.mul(.09).add(1));
      }else if(r.piel&&m.detalle){
        const d=m.detalle.sample(p.div(r.piel)).g.sub(.5);
        rug=rug.add(d.mul(.34));color.mulAssign(d.mul(.10).add(1));
      }
      let ao=orm?mix(float(1),orm.r,r.fondo??1):float(1);

      // ---- suciedad ----
      const suc=r.sucio??.3;
      if(mac&&suc){
        const k=smoothstep(.50,.95,mac.b).mul(suc);
        color.mulAssign(mix(vec3(1),vec3(.62,.57,.50),k));rug=rug.add(k.mul(.18));
      }
      if(caja&&r.pie){                                                  // salpicado del fregado, a ras de suelo
        const alta=smoothstep(1.1,1.8,semi.y),vert=normalGeometry.y.abs().lessThan(.5).select(1,0);
        const k=exp(c.y.div(.16).negate()).mul(alta).mul(varying(vert)).mul(r.pie);
        color.mulAssign(k.oneMinus());ao=ao.mul(k.mul(.8).oneMinus());
      }
      if(r.conos&&alto&&L){                                             // conos del encofrado: cuatro por tablero
        const f=fract(c.add(V2(r.origen||0)).div(L)).sub(.5).abs().mul(L).sub(L.mul(.25)).length();
        const k=float(1).sub(smoothstep(.011,.0155,f)).mul(min(float(1),float(.012).div(pm)));
        color.mulAssign(k.mul(.62).oneMinus());ao=ao.mul(k.mul(.5).oneMinus());
      }
      if(junta){
        color.assign(mix(color,vec3(...(r.rejunte||[.16,.15,.135])),junta.mul(r.juntaK??.8)));
        rug=mix(rug,float(.9),junta);ao=ao.mul(junta.mul(.35).oneMinus());
      }

      if(r.focos){                                                      // focos redondos empotrados, con su aro
        const [px,py,ra]=r.focos,f=fract(c.div(vec2(px,py))).sub(.5).mul(vec2(px,py)).length(),s=pm.mul(.7).max(.004);
        const abajo=caja?varying(normalGeometry.y.lessThan(-.5).select(1,0)):float(1);
        const disco=float(1).sub(smoothstep(float(ra).sub(s),float(ra).add(s),f)).mul(abajo).mul(min(float(1),float(ra*2).div(pm))).toVar();
        const aro=float(1).sub(smoothstep(float(ra*1.35).sub(s),float(ra*1.35).add(s),f)).mul(abajo).sub(disco).max(0);
        const halo=exp(f.div(-ra*2.4)).mul(abajo).mul(.10);
        color.assign(mix(color,vec3(.72),aro));o.luz=vec3(1,.93,.80).mul(disco.add(halo)).mul(luz);
      }

      // ---- relieve ----
      if(alto){
        const suma=(t,q,k)=>{const n=t.sample?q.mul(2).sub(1):q;pend=pend.add(n.xy.div(n.z.max(.25)).mul(k))};
        if(m.n)suma(m.n,lee(m.n),r.relieve??1);
        if(m.ondas&&r.ondas)suma(m.ondas,m.ondas.sample((L&&r.losas!==false?p:c.add(desv)).div(r.ondasLado||2)),r.ondas);
        if(cepo)pend=pend.add(vec2(cepo.mul(.10),0));
        if(L&&r.asiento)pend=pend.add(cel.xy.sub(.5).mul(r.asiento));    // cada loseta asienta con su mínima inclinación
        if(caja&&r.arista!==0){
          // Canto matado: la normal gira hacia la cara vecina en los últimos milímetros.
          const bis=min(float(r.arista??.007),min(semi.x,semi.y).mul(.22)).toVar();
          const u=c.sub(semi),d=semi.sub(u.abs());
          const g=smoothstep(vec2(bis),vec2(0),d).mul(min(vec2(1),vec2(bis).div(pix)));
          pend=pend.add(u.sign().mul(g).mul(.62));
          const roce=max(g.x,g.y).mul(r.roce??.12);
          color.assign(mix(color,vec3(...(r.imprimacion||[1.25,1.22,1.18])).mul(color).add(.012),roce.clamp(0,1)));
        }
      }
      o.color=color;o.rug=rug.clamp(.04,1).toVar();o.ao=ao;
      if(alto&&(m.n||r.ondas||L||caja))o.normal=[pend.toVar(),cx,cy];
      if(r.vidrio)this.vidrio(o,p,c,mac);
      return o;
    }
    // Viajeros, bolas y demás: material sin dibujo.
    liso(o){return o}
    // Vidrio delgado: lo que se ve es el reflejo (Fresnel de dos caras) más un velo de polvo.
    vidrio(o,p,c,mac){
      const r=this._r,m=this._m;
      const nv=positionViewDirection.dot(normalViewGeometry).abs().clamp(0,1);
      const F=float(1).sub(nv).pow(5).mul(.92).add(.08).toVar();
      let velo=float(r.velo??.08);
      if(m.detalle)velo=velo.mul(m.detalle.sample(p.div(r.piel||1.7)).b.mul(1.9).add(.3));
      if(mac)velo=velo.mul(mac.b.mul(1.2).add(.4));
      const a=F.add(velo).clamp(0,.97).toVar();
      o.met=F.div(a).mul(r.espejo??1).toVar();
      o.color=mix(o.color.mul(r.tono??.9),vec3(1),o.met);o.alfa=a;
      o.tinta=o.met.oneMinus();
    }

    setupDiffuseColor(builder){
      super.setupDiffuseColor(builder);
      const o=this.obra(builder);
      if(o.alfa){                                                       // el tinte de la pieza solo tiñe el polvo, no el reflejo
        diffuseColor.assign(vec4(mix(diffuseColor.rgb.mul(o.color),vec3(.96),o.met),o.alfa));
      }else if(o.color)diffuseColor.rgb.mulAssign(o.color);
    }
    setupLighting(builder){
      const o=this.obra(builder),fuera=super.setupLighting(builder);
      return o.luz?fuera.add(o.luz):fuera;
    }
    setupAmbientOcclusion(builder){
      const o=this.obra(builder),ctx=builder.context.ao;
      let ao=o.ao;
      if(ctx&&!this.transparent)ao=ao?ao.mul(ctx):ctx;
      if(ao){ambientOcclusion.assign(ao);builder.context.ambientOcclusion=ambientOcclusion}
    }
    setupVariants(builder){
      const o=this.obra(builder);
      metalness.assign(o.met);
      roughness.assign(getRoughness({roughness:o.rug}));
      const f0=vec3(this._r.f0??.04);
      specularColor.assign(f0);
      specularColorBlended.assign(mix(f0,diffuseColor.rgb,metalness));
      specularF90.assign(1);
      diffuseContribution.assign(diffuseColor.rgb.mul(metalness.oneMinus()));
    }
    setupNormal(builder){
      const o=this.obra(builder),N=normalViewGeometry.mul(faceDirection).toVar();
      if(!o.normal)return N;
      const [pend,cx,cy]=o.normal;
      // Marco tangente a partir de las derivadas de las coordenadas en metros.
      const a=positionView.dFdx(),b=positionView.dFdy(),bN=b.cross(N),Na=N.cross(a);
      const t=bN.mul(cx.x).add(Na.mul(cy.x)),s=bN.mul(cx.y).add(Na.mul(cy.y));
      const k=max(t.dot(t),s.dot(s)).max(1e-20).inverseSqrt();
      return N.add(t.mul(k).mul(pend.x)).add(s.mul(k).mul(pend.y)).normalize();
    }
  };
  return Clase;
}
