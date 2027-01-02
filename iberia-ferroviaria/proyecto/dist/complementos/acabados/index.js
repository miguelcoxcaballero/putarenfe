// Acabados del visor de estaciones: suelos, muros, techos, metales y vidrio con textura
// física propia, medida en metros. Se engancha a la clase Look de estaciones/materials.js.
//
//   import {vestir} from '../complementos/acabados/index.js';
//   look.acabados=vestir(look,{compacto});     // null si el equipo no da: Look sigue como estaba
//   look.acabados.elige('paint',0xb7b5ac,lote) // [acabado, tinte] de una pieza del visor
//   look.acabados.material('terrazo')          // material o null
//   look.acabados.medir(malla,datos)           // lo llama Batch.finish con cada malla instanciada
//   look.acabados.dispose()
import * as T from '../../estaciones/vendor/three.js';
import {recetas,suelo,suelos} from './recetas.js';
import {claseAcabado} from './superficie.js';
import {elige} from './eleccion.js';
import {ajusta,ladoMax} from '../memoria.js';
export {recetas,suelo,suelos};

const base=new URL('./texturas/',import.meta.url);
export const hayNodos=!!(T.TSL&&T.MeshStandardNodeMaterial);

export function vestir(look,{compacto=false,nivel}={}){
  if(look.textures===false)return null;
  const n=nivel??(look.software?0:compacto||!look.detailed?1:2);
  if(n&&!hayNodos)return null;
  return new Vestidor(look,n);
}

class Vestidor{
  constructor(look,nivel){
    this.look=look;this.nivel=nivel;this.texturas=new Map();this.hechos=new Map();this.serie=0;this.muerto=false;
    this.noche=nivel?T.TSL.uniform(0):null;
  }
  // La textura existe desde ya; la imagen llega después y el visor se vuelve a dibujar.
  textura(archivo,color=false){
    if(this.texturas.has(archivo))return this.texturas.get(archivo);
    let listo;
    this.look.pending?.push(new Promise(r=>{listo=r}));
    const t=new T.TextureLoader().load(new URL(archivo+'.webp',base).href,()=>{
      // En tableta, un pavimento de 1024 por cada par de metros ya supera lo que enseña la pantalla.
      ajusta(t,this.nivel<2?Math.min(1024,ladoMax()):ladoMax());
      if(this.muerto)t.dispose();else this.look.invalidate?.();listo();
    },undefined,()=>listo());
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
    if(color)t.colorSpace=T.SRGBColorSpace;
    this.texturas.set(archivo,t);
    return t;
  }
  material(nombre){
    const r=recetas[nombre];
    if(!r)return null;
    if(this.hechos.has(r.id))return this.hechos.get(r.id);
    const m=this.nivel?this.fisico(r):this.sencillo(r);
    if(m){m.name=r.nombre;this.hechos.set(r.id,m)}
    return m;
  }
  // Pavimento del muestrario del modo construir, con la ficha que usan los modelos a medida.
  propio(id,f){
    if(this.hechos.has(id))return this.hechos.get(id);
    const n=f.mapas||'',r={id,nombre:'Pavimento nuevo',c:f.tex||null,n:f.tex&&n.includes('n')?f.tex:null,o:f.tex&&n.includes('o')?f.tex:null,lado:f.lado||1,losa:f.losa,traba:f.traba||0,
      junta:f.junta??.003,bisel:.003,canto:.3,rejunte:f.rejunte||[.2,.2,.2],rug:f.rug||[.4,.7],color:f.color,f0:f.f0,relieve:f.relieve??1,macro:f.macro??.05,tinte:f.tono_losa??.03,pisado:f.pisado??.08,sucio:f.sucio??.15};
    const m=this.nivel?this.fisico(r):this.sencillo(r);
    if(m){m.name='Pavimento nuevo';this.hechos.set(id,m)}
    return m;
  }
  // Equipos sin aceleración: solo el color, con el sombreado barato de siempre.
  sencillo(r){
    if(!r.c||r.gris!=null)return null;
    const t=this.textura(r.c+'_c',true),l=[].concat(r.lado,r.lado);
    t.repeat.set(1/l[0],1/l[1]);
    const m=new T.MeshLambertMaterial({map:t,vertexColors:true,side:T.DoubleSide});
    if(r.color)m.color.setRGB(...r.color.map(v=>Math.min(1.4,v)));
    return m;
  }
  fisico(r){
    const {texture}=T.TSL,n=this.nivel,Acabado=claseAcabado(),mapas={};
    if(r.c)mapas.c=texture(this.textura(r.c+'_c',true));
    if(r.o)mapas.o=texture(this.textura(r.o+'_o'));
    if(r.n&&n>1)mapas.n=texture(this.textura(r.n+'_n'));
    if(r.macro||r.pisado||r.sucio)mapas.macro=texture(this.textura('macro'));
    if(r.piel||r.cepillo)mapas.detalle=texture(this.textura('detalle'));
    if(r.ondas&&n>1)mapas.ondas=texture(this.textura('ondas_n'));
    const m=new Acabado(r,mapas,n,{color:0xffffff,vertexColors:true,side:T.DoubleSide,
      roughness:((r.rug?.[0]??.5)+(r.rug?.[1]??.7))/2,metalness:r.metal||0});
    if(r.id==='ventana'){
      // Luz de dentro: cálida, más fuerte arriba, con el color de cada despacho algo distinto.
      const {uv,vec3,step,mix,fract}=T.TSL,u=uv();
      m.emissiveNode=mix(vec3(.30,.185,.088),vec3(.21,.195,.155),fract(T.TSL.positionWorld.x.mul(.11).floor().mul(.37))).mul(step(500,u.x)).mul(u.y.mul(.3).clamp(0,1).mul(.45).add(.6)).mul(this.noche);
    }
    if(r.vidrio){
      m.transparent=true;m.depthWrite=false;m.forceSinglePass=true;
      m.userData={order:r.id==='lucernario'?3:4};
    }
    m.addEventListener('dispose',()=>{if(this.hechos.get(r.id)===m)this.hechos.delete(r.id)});
    return m;
  }
  // datos: 19 números por pieza (matriz por columnas y color), tal como los guarda Batch.
  medir(malla,datos){
    if(!this.nivel||!(malla.material instanceof claseAcabado()))return;
    const n=malla.count,a=new Float32Array(n*4);
    for(let i=0;i<n;i++){
      const o=i*19;
      a[i*4]=Math.hypot(datos[o],datos[o+1],datos[o+2]);
      a[i*4+1]=Math.hypot(datos[o+4],datos[o+5],datos[o+6]);
      a[i*4+2]=Math.hypot(datos[o+8],datos[o+9],datos[o+10]);
      const s=Math.sin(datos[o+12]*12.9898+datos[o+13]*78.233+datos[o+14]*37.719)*43758.5453;
      a[i*4+3]=s-Math.floor(s);
    }
    // Copia propia: Look comparte la geometría entre mallas y aquí cada una lleva sus medidas.
    const g=malla.geometry.clone();
    g.setAttribute('medida',new T.InstancedBufferAttribute(a,4));
    malla.geometry=g;
  }
  elige(mat,color,lote,forma){return elige(mat,color,lote,forma)}
  // Antes de levantar una sala: su estilo decide suelo y techo, y si debajo hay otra sala
  // el forjado se ve como techo; si hay vías, como hormigón.
  sala(sala,layout,...lotes){
    const debajo=layout.halls?.find(k=>k!==sala&&k.y<sala.y-2&&Math.abs(k.x-sala.x)<(k.w+sala.w)*.42&&Math.abs(k.z-sala.z)<(k.d+sala.d)*.42);
    for(const l of lotes){l.estilo=sala.style||layout.style;l.debajo=!!debajo;l.techo=debajo?.style||l.estilo}
  }
  dispose(){
    if(this.muerto)return;
    this.muerto=true;
    for(const t of this.texturas.values())t.dispose();
    for(const m of [...this.hechos.values()])m.dispose();
    this.texturas.clear();this.hechos.clear();
  }
}
