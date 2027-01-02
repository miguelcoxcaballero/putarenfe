// Materiales de las estaciones 3D. Una sola clase para toda la obra: lo que cambia de un
// material a otro (textura, despiece, brillo, mapa de luz, zona de reflejo) son valores que
// se leen de la propia ficha del material, así que decenas de materiales comparten un
// puñado de programas y abrir una estación no compila cien sombreadores.
//
// La luz indirecta sale horneada: del mapa de luz, o de las sondas si la malla no lo lleva.
// De la escena solo se toman el sol y los focos marcados con userData.dinamica.
import {ajusta} from '../memoria.js';
import {posicionPlano} from '../../estaciones/curva.js';
import * as T from '../../estaciones/vendor/three.js';

const raiz=globalThis.TENFE_COMPLEMENTOS_ROOT?new URL(globalThis.TENFE_COMPLEMENTOS_ROOT.replace(/\/?$/,'/'),location.href):new URL('../',import.meta.url);
const texturas=new URL('acabados/texturas/',raiz);
const V4=(...a)=>new T.Vector4(...a);
const punto=(r,g,b,srgb)=>{
  const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1,T.RGBAFormat,T.UnsignedByteType);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;return t;
};

const blanco=()=>{const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1,1);return c};

let Clase=null;
function clase(){
  if(Clase)return Clase;
  const S=T.TSL,{vec2,vec3,vec4,float,mix,smoothstep,select,fract,sin,exp,max,min,uv,attribute,
    positionWorld,positionView,positionViewDirection,normalViewGeometry,normalView,normalWorld,faceDirection,
    diffuseColor,roughness,metalness,ambientOcclusion,diffuseContribution,specularColor,specularColorBlended,specularF90,getRoughness}=S;
  const azar=p=>fract(sin(vec3(p.dot(vec2(127.1,311.7)),p.dot(vec2(269.5,183.3)),p.dot(vec2(419.2,371.9)))).mul(43758.5453));
  const obras=new WeakMap();

  Clase=class ObraTenfe extends T.MeshStandardNodeMaterial{
    static get type(){return 'ObraTenfe'}
    constructor(taller,receta,p){
      super({color:0xffffff,side:p.doble===false?T.FrontSide:T.DoubleSide});
      this._taller=taller;this._r=receta;this._p=p;
      this._clave=['obra',taller.nivel,p.c?'c':'',p.n?'n':'',p.o?'o':'',receta.losa?'L':'',receta.cepillo?'z':'',receta.gris?'g':'',receta.ondas?'w':'',
        receta.clase==='vidrio'?(receta.transmite<.7?'T':'V'):'',p.tinta?'v':'',p.luz?'M':'S',p.propia?'P':'',p.recorta?'R'+p.c.id:''].join('.');
      if(!taller.nivel){
        this._clave=['obra-ligera',p.c?'c':'',p.o?'o':'',receta.gris?'g':'',
          receta.clase==='vidrio'?'V':'',p.tinta?'v':'',p.luz?'M':'S',p.propia?'P':'',p.recorta?'R'+p.c.id:''].join('.');
        this.lights=false;
      }
      this.marca=taller.marca;                       // nodo cualquiera: obliga a refrescar los valores de cada objeto
      this.vertexColors=!!p.tinta;
      if(p.recorta)this.maskNode=S.texture(p.c).sample(uv()).a.greaterThan(.5);      // vale también para la sombra
      if(receta.clase==='vidrio'){this.transparent=true;this.depthWrite=false;this.forceSinglePass=true}
    }
    customProgramCacheKey(){return this._clave}
    obra(b){let o=obras.get(b);if(!o){o=this.calcula(b);obras.set(b,o)}return o}

    calcula(){
      const r=this._r,p=this._p,{u,t,nivel}=this._taller,alto=nivel>1,o={};
      const c=uv().toVar(),cx=c.dFdx().toVar(),cy=c.dFdy().toVar();
      const pix=max(cx.abs().add(cy.abs()),vec2(1e-5)).toVar();
      let q=c,junta=null,cel=null;const pend=vec2(0,0).toVar();
      const lado=u.medida.xy,L=u.medida.zw;
      // ---- despiece ----
      if(r.losa&&nivel){
        const g=c.div(L).toVar(),fila=g.y.floor().toVar();
        g.x.addAssign(fila.mul(u.varia.w));
        const col=g.x.floor(),f=vec2(fract(g.x),fract(g.y)).toVar();
        cel=azar(vec2(col,fila)).toVar();
        const e=f.sub(.5),d=vec2(.5).sub(e.abs()).mul(L).toVar();
        const w=u.junta.w.mul(.5),W=max(vec2(w),pix.mul(.5)),k=vec2(w).div(W);
        const lin=vec2(1).sub(smoothstep(W.sub(pix.mul(.5)).max(0),W.add(pix.mul(.5)),d)).mul(k);
        junta=max(lin.x,lin.y).clamp(0,1).toVar();
        if(alto){
          const bis=u.junta.w.mul(1.1);
          pend.addAssign(e.sign().mul(exp(d.div(bis).negate())).mul(vec2(bis).div(pix.add(bis))).mul(.32));
          pend.addAssign(cel.xy.sub(.5).mul(.006));      // cada pieza asienta con su mínima inclinación
        }
        q=c.add(cel.xy.mul(13.7));
      }
      q=q.toVar();
      const lee=x=>{if(p.propia)return x.sample(c);const s=x.sample(q.div(lado));return r.losa&&nivel?s.grad(cx.div(lado),cy.div(lado)):s};
      // ---- texturas ----
      let color=vec3(1),orm=null;
      if(p.propia){const k=t.c.sample(c).toVar();color=k.rgb}
      else if(p.c)color=lee(t.c).rgb;
      if(p.o)orm=lee(t.o).toVar();
      if(r.gris){                                        // el mismo dibujo con otro color y el mortero aparte
        const l=color.dot(vec3(.2126,.7152,.0722)).div(u.extra.w);
        color=mix(vec3(l),color,.12);
      }
      color=color.mul(u.color.rgb).toVar();
      if(r.gris&&orm)color.assign(mix(u.extra.rgb,color,orm.b));
      // ---- variación a gran escala ----
      const tono=float(1).toVar();let mac=null;
      if(nivel){
        mac=t.macro.sample(c.div(9.3)).toVar();
        if(alto)mac.assign(mac.mul(.6).add(t.macro.sample(c.div(40.7)).mul(.4)));
        tono.addAssign(mac.r.sub(.5).mul(2).mul(u.varia.x));
      }
      if(cel)tono.addAssign(cel.z.sub(.5).mul(2).mul(u.varia.y));
      color.mulAssign(tono);
      // ---- brillo ----
      let rug=orm?(p.propia?orm.g:mix(u.brillo.x,u.brillo.y,orm.g)):u.brillo.x.add(u.brillo.y).mul(.5);
      if(mac)rug=rug.add(mac.g.sub(.5).mul(2).mul(u.varia.z));
      if(cel)rug=rug.add(cel.y.sub(.5).mul(.05));
      let cepo=null;
      if(alto&&r.cepillo){
        cepo=t.detalle.sample(q.mul(vec2(.8,2.6))).r.sub(.5).toVar();
        rug=rug.add(cepo.mul(.2));color.mulAssign(cepo.mul(.07).add(1));
      }else if(alto&&!p.n&&!p.propia){
        const d=t.detalle.sample(q.div(.62)).toVar();
        rug=rug.add(d.g.sub(.5).mul(.24));color.mulAssign(d.g.sub(.5).mul(.06).add(1));
      }
      let ao=orm?(p.propia?orm.r:orm.r.mul(.75).add(.25)):float(1);
      if(mac){                                           // suciedad: manchas grandes y suaves
        const k=smoothstep(.55,.95,mac.b).mul(u.extra2.x);
        color.mulAssign(mix(vec3(1),vec3(.66,.61,.54),k));rug=rug.add(k.mul(.15));
      }
      if(junta){
        color.assign(mix(color,u.junta.rgb,junta.mul(.82)));
        rug=mix(rug,float(.9),junta);ao=ao.mul(junta.mul(.35).oneMinus());
      }
      if(p.tinta){const v=attribute('color','vec4');color.mulAssign(v.rgb);ao=ao.mul(v.a)}
      // ---- relieve ----
      if(alto){
        if(p.n){const n=lee(t.n).xyz.mul(2).sub(1);pend.addAssign(n.xy.div(n.z.max(.25)).mul(u.brillo2.y))}
        else if(r.ondas){const n=t.n.sample((cel?q:c).div(2.3)).xyz.mul(2).sub(1);pend.addAssign(n.xy.div(n.z.max(.25)).mul(u.brillo2.y))}
        if(cepo)pend.addAssign(vec2(0,cepo.mul(.03)));
        o.normal=[pend,cx,cy];
      }
      o.color=color;o.rug=rug.clamp(.045,1).toVar();o.met=p.propia&&orm?orm.b:u.brillo.z;o.f0=u.brillo.w;o.ao=ao;
      return o;
    }
    setupDiffuseColor(b){
      const o=this.obra(b),r=this._r,{u}=this._taller;
      if(r.clase!=='vidrio'){diffuseColor.assign(vec4(o.color,1));return}
      // Vidrio: lo que tapa es el reflejo de sus dos caras y un velo de polvo o de mateado.
      const nv=positionViewDirection.dot(normalViewGeometry).abs().clamp(0,1);
      const F=float(1).sub(nv).pow(5).mul(.90).add(.08).toVar();
      // Claro: absorbe un poco lo que hay detrás. Mate: además dispersa con su propio color.
      const velo=u.color.w.toVar();
      const a=F.add(velo.mul(F.oneMinus())).clamp(0,.985).toVar();
      o.espejo=F.div(a).toVar();
      diffuseColor.assign(vec4(o.color,a));
      o.met=float(0);
    }
    setupAmbientOcclusion(b){
      const o=this.obra(b),ctx=b.context.ao;let ao=o.ao;
      // El mapa de luz ya trae la oclusión grande: la de pantalla solo aporta el contacto
      // de lo que se mueve.
      if(ctx&&!this.transparent)ao=ao.mul(mix(float(1),ctx,this._p.luz?.5:.85));
      ambientOcclusion.assign(ao);b.context.ambientOcclusion=ambientOcclusion;
    }
    setupVariants(b){
      if(!this._taller.nivel)return;
      const o=this.obra(b);
      metalness.assign(o.met);roughness.assign(getRoughness({roughness:o.rug}));
      specularColor.assign(vec3(o.f0));specularF90.assign(1);
      specularColorBlended.assign(mix(vec3(o.f0),diffuseColor.rgb,metalness));
      diffuseContribution.assign(diffuseColor.rgb.mul(metalness.oneMinus()));
      if(o.espejo){                                      // el reflejo va entero en la parte de espejo
        specularColor.assign(vec3(o.espejo));specularColorBlended.assign(vec3(o.espejo));specularF90.assign(o.espejo);
        diffuseContribution.mulAssign(o.espejo.oneMinus());
      }
    }
    setupNormal(b){
      const o=this.obra(b),N=normalViewGeometry.mul(faceDirection).toVar();
      if(!o.normal)return N;
      const [pend,cx,cy]=o.normal;
      const a=positionView.dFdx(),e=positionView.dFdy(),bN=e.cross(N),Na=N.cross(a);
      const t=bN.mul(cx.x).add(Na.mul(cy.x)),s=bN.mul(cx.y).add(Na.mul(cy.y));
      const k=max(t.dot(t),s.dot(s)).max(1e-20).inverseSqrt();
      return N.add(t.mul(k).mul(pend.x)).add(s.mul(k).mul(pend.y)).normalize();
    }
    // El equipo sin GPU mantiene el atlas de irradiancia, el volumen de
    // sondas y el brillo rasante de las lunas. El reflejo se aproxima con
    // la luz de la estancia. Evita compilar el modelo completo de focos y
    // el filtro de entorno para cada combinación de acabado y máscara.
    luzLigera(b){
      const {luz:L,t,u:P}=this._taller,{u}=L,o=this.obra(b);
      const E=vec3(0).toVar();
      if(this._p.luz){
        const q=uv(1).toConst();
        E.assign(L.mapa(t.dia,q,false).mul(P.escalas.x).mul(u.kDia)
          .add(L.mapa(t.art,q,false).mul(P.escalas.y).mul(u.kArt)));
      }else{
        const world=normalViewGeometry.mul(faceDirection).transformDirection(S.cameraWorldMatrix).toConst();
        const local=this._taller.look?.railLocal;
        const n=local?world.transformDirection(local):world;
        const pos=local?local.mul(vec4(positionWorld,1)).xyz:posicionPlano();
        E.assign(L.deSondas(pos.add(n.mul(.35)),n));
      }
      L.templa(E);
      E.addAssign(u.rebote.div(E.mul(1.7).add(1)));
      let pigmento;
      if(o.espejo)pigmento=mix(o.color,vec3(1),o.espejo);
      else{
        const nv=positionViewDirection.dot(normalViewGeometry).abs().clamp(0,1);
        const ang=float(1).sub(nv).pow(5).mul(o.rug.mul(.842).oneMinus());
        const f0=mix(vec3(o.f0),o.color,o.met);
        const reflejo=mix(f0,vec3(1),ang);
        pigmento=o.color.mul(o.met.oneMinus()).mul(.961).add(reflejo);
      }
      return pigmento.mul(E).mul(o.ao).mul(1/Math.PI);
    }
    // De la escena, solo el sol y los focos dinámicos. Lo demás ya está en el horneado.
    setupLighting(b){
      if(!this._taller.nivel)return this.luzLigera(b);
      const antes=this.lightsNode,l=(b.lightsNode?.getLights?.()||[]).filter(esDirecta);
      this.lightsNode=S.lights(l);
      try{return super.setupLighting(b)}finally{this.lightsNode=antes}
    }
    setupEnvironment(){return this._taller.nodoLuz(this)}
  };
  return Clase;
}
export {raiz};
export const esDirecta=l=>l.userData?.dinamica===true||(l.isDirectionalLight===true&&l.castShadow===true);

// ---------------------------------------------------------------------------
// Taller: crea y comparte materiales, texturas y valores.
// ---------------------------------------------------------------------------
export class TallerMateriales{
  constructor({catalogo,look,luz,nivel=2}){
    catalogo.lamina||={tex:null,mapas:'cno',color:[1,1,1],rug:[.4,.6],metal:0,relieve:1,macro:.03,sucio:0,pisado:.03};
    this.catalogo=catalogo;this.look=look;this.luz=luz;this.nivel=nivel;
    this.hechos=new Map();this.mapas=new Map();this.pendientes=[];
    const S=T.TSL,de=(k)=>S.uniform(V4()).onObjectUpdate(({material},yo)=>{const v=material?._p?.[k];if(v)yo.value=v});
    this.marca=S.float(1);
    this.u={color:de('color'),medida:de('medida'),junta:de('junta'),brillo:de('brillo'),brillo2:de('brillo2'),varia:de('varia'),
      extra:de('extra'),extra2:de('extra2'),caja0:de('caja0'),caja1:de('caja1'),centro:de('centro'),escalas:de('escalas')};
    const nodo=(k,vacia)=>{
      const n=S.texture(vacia);n.mergeable=false;
      return n.onObjectUpdate(({material},yo)=>{const v=material?._p?.[k];yo.value=v&&!v.falta?v:material?._p?.vacia?.[k]||vacia});
    };
    this.vacias=[punto(255,255,255,true),punto(128,128,255),punto(255,128,255),punto(0,0,0),punto(0,0,0)];
    this.vaciaLamina=punto(255,Math.round(((catalogo.lamina?.rug?.[0]??.4)+(catalogo.lamina?.rug?.[1]??.6))*127),0);
    this.t={c:nodo('c',this.vacias[0]),n:nodo('relieve',this.vacias[1]),o:nodo('o',this.vacias[2]),dia:nodo('dia',this.vacias[3]),art:nodo('art',this.vacias[4])};
    if(nivel){this.t.macro=S.texture(this.textura('macro'));this.t.detalle=S.texture(this.textura('detalle'))}
  }
  textura(nombre,srgb=false,base=texturas){
    const url=new URL(nombre+'.webp',base).href;
    if(this.mapas.has(url))return this.mapas.get(url);
    let listo;const espera=new Promise(r=>{listo=r});this.pendientes.push(espera);this.look?.pending?.push?.(espera);
    const t=new T.TextureLoader().load(url,()=>{ajusta(t);this.look?.invalidate?.();listo()},undefined,()=>{t.falta=true;t.image=blanco();t.needsUpdate=true;this.look?.invalidate?.();listo()});
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
    if(srgb)t.colorSpace=T.SRGBColorSpace;
    this.mapas.set(url,t);
    return t;
  }
  receta(nombre){
    const r=this.catalogo[nombre];
    if(r)return r;
    if(!this.avisado?.has(nombre)){(this.avisado||=new Set()).add(nombre);console.warn('Material sin ficha:',nombre)}
    return this.catalogo.pintura||{color:[.7,.7,.7],rug:[.4,.6]};
  }
  // pide: {material,tinte,luz:{dia,art,escalaDia,escalaArt}|null,zona,doble,tinta,textura}
  material(pide){
    const r0=this.receta(pide.material),k=[pide.material,(pide.tinte||[]).map(v=>(+v).toFixed(3)).join(),pide.luz?.id??'-',pide.zona?.id??'-',
      pide.doble===false?1:0,pide.tinta?1:0,pide.textura||'',r0.mapas||''].join('|');
    if(this.hechos.has(k))return this.hechos.get(k);
    let m;
    if(r0.clase==='emisor')m=this.emisor(r0,pide);
    else m=this.obra(r0,pide);
    m.name=r0.clase==='emisor'?'light':pide.material;
    m._pide=pide;this.hechos.set(k,m);
    return m;
  }
  emisor(r,pide){
    const c=(r.color||[1,1,1]).map((v,i)=>v*(pide.tinte?.[i]??1)),S=T.TSL;
    const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,toneMapped:false});
    m.colorNode=S.vec4(S.vec3(...c).mul(this.luz.u.encendido),1);
    m.userData={luz:true,noCast:true};
    return m;
  }
  obra(r,pide){
    const propia=pide.textura,tex=propia?null:r.tex,mapas=r.mapas||'',t3=pide.tinte||[1,1,1],c=r.color||[1,1,1];
    const alto=this.nivel>1,pulido=!mapas.includes('n')&&(r.rug?.[0]??1)<.2&&r.clase!=='vidrio'&&!pide.textura;
    const l=[].concat(r.lado||1,r.lado||1),L=r.losa||[1,1],j=r.rejunte||[.2,.2,.2],z=pide.zona;
    const vidrio=r.clase==='vidrio',turbio=vidrio&&(r.opacidad??.1)>.3;
    const receta={losa:!!r.losa,cepillo:!!r.cepillo,gris:!!r.gris,clase:r.clase,transmite:r.transmite??0,ondas:(pulido||vidrio)&&alto};
    const p={
      c:pide.textura?this.textura(pide.textura,true,pide.base):tex?this.textura(tex+'_c',true):null,propia:!!pide.textura,
      n:alto&&mapas.includes('n')?propia?this.textura(propia+'_n',false,pide.base):this.textura(tex+'_n'):null,
      o:(this.nivel||propia)&&mapas.includes('o')?propia?this.textura(propia+'_o',false,pide.base):this.textura(tex+'_o'):null,
      recorta:!!propia&&r.recorta!==false&&r.clase!=='vidrio',vacia:propia?{o:this.vaciaLamina}:null,
      luz:!!pide.luz,dia:pide.luz?.dia||null,art:pide.luz?.art||null,tinta:!!pide.tinta,doble:pide.doble,
      color:turbio?V4(c[0]*t3[0],c[1]*t3[1],c[2]*t3[2],Math.min(.95,(r.opacidad??.5)*.8+.2)):V4(c[0]*t3[0]*(vidrio?.05:1),c[1]*t3[1]*(vidrio?.055:1),c[2]*t3[2]*(vidrio?.05:1),vidrio?1-(r.transmite??.85):1),
      medida:V4(l[0],l[1],L[0],L[1]),junta:V4(j[0],j[1],j[2],r.junta??.003),
      brillo:V4(r.rug?.[0]??.5,r.rug?.[1]??.7,r.metal??0,r.f0??.04),
      brillo2:V4(r.transmite??0,receta.ondas?(vidrio?.45:.30):r.relieve??1,0,0),
      varia:V4(r.macro??.05,r.tono_losa??.03,r.pisado??.05,r.traba??0),
      extra:V4(...(r.mortero||[.4,.36,.3]),r.gris||.186),extra2:V4(r.sucio??(vidrio||pide.textura?0:.22),0,0,0),
      escalas:V4(pide.luz?.escalaDia??1,pide.luz?.escalaArt??1,0,0),
      caja0:z?.caja0||V4(),caja1:z?.caja1||V4(),centro:z?.centro||V4(),zona:z||null
    };
    // Las ondulaciones del pulido van en el hueco de la normal, que estos materiales no llevan.
    if(receta.ondas)p.relieve=this.textura('ondas_n');else p.relieve=p.n;
    const m=new (clase())(this,receta,p);
    if(vidrio)m.userData={order:pide.material==='vidrio'?4:3,noCast:(r.transmite??0)>.3};
    return m;
  }
  nodoLuz(material){return this.luz.nodo(material,this)}
  dispose(){
    for(const m of this.hechos.values())m.dispose();
    for(const t of [...this.mapas.values(),...this.vacias,this.vaciaLamina])t.dispose();
    this.hechos.clear();this.mapas.clear();
  }
}
