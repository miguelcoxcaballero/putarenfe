// Plantación instanciada con tres niveles de detalle. Un vigía invisible, que se dibuja el
// primero, reparte las plantas entre niveles según la cámara: no hay que tocar el bucle del visor.
import * as T from '../../estaciones/vendor/three.js';
import {geometria,tinta} from './malla.js';
import {ESPECIES} from './plantas.js';
import {follaje,modesto} from './materiales.js';

const modelos=new Map();                                // las mallas se calculan una vez por página
export function modelo(especie,variante,catalogo=ESPECIES){
  const clave=especie+'·'+variante;
  if(!modelos.has(clave)){
    const niveles=[0,1,2].map(d=>catalogo[especie](d,variante).datos());
    const q=niveles[1];
    modelos.set(clave,{clave,especie,niveles,radio:Math.max(q.radio,(q.alto-q.bajo)/2),medio:(q.alto+q.bajo)/2,alto:q.alto});
  }
  return modelos.get(clave);
}
// Especies cuyos niveles 1 y 2 llevan hojas recortadas en la textura, y las que las llevan siempre.
const RECORTE=new Set(['palmaReal','pindo','kentia','helechoArboreo','cica','helecho','tapiz','cocotero']);
const RECORTE_TODO=new Set(['arbolillo','taxodio']);
const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),E=new T.Euler(),V=new T.Vector3();

// Según lo fina que sea la hoja: las pinnadas gastan mucho y de lejos no se nota.
export const CORTES={palmaReal:[9.5,25],pindo:[9.5,25],cocotero:[11,27],livistona:[9,25],kentia:[8.5,21],helechoArboreo:[8,20],cica:[5,13],helecho:[4.5,12],
  papiro:[8,20],arbolillo:[8,21],ravenala:[13,32],taxodio:[12,26],tapiz:[5.5,14],calatea:[7,18],aspidistra:[7,18],ficus:[8,22],dracena:[7,18],otras:[11,28]};

// Metros a partir de los que una planta baja deja de dibujarse: la tapan las altas o el techo.
export const ALCANCE={tapiz:62,calatea:72,aspidistra:72,helecho:78,dracena:95,monstera:105,alocasia:110,avePaiso:95,cica:100,papiro:130,nenufar:120,ficus:170,kentia:170,platanera:190,strelitziaGrande:190,helechoArboreo:190,arbolillo:210};

export class Campo{
  // cortes: metros a los que cada especie pasa al nivel 1 y al 2 (con el objetivo de 45°).
  constructor(look,{nombre='Plantas',catalogo=ESPECIES,cortes=CORTES,alcance=ALCANCE,lejos=Infinity,calle=false,sombra=1,recorte=false}={}){
    this.look=look;this.catalogo=catalogo;this.calle=calle;this.sombra=sombra;this.recorte=recorte;
    this.grupo=new T.Group();this.grupo.name=nombre;this.lotes=new Map();
    const k=look.software?.35:!look.detailed||modesto()?.55:1;
    this.cortes=cortes;this.alcance=alcance;this.k=k;this.lejos=lejos;this.total=0;
  }
  // tinte: color hexadecimal multiplicador; ancla: matriz del Batch donde se planta.
  planta(especie,variante,x,y,z,{giro=0,escala=1,alto=escala,tinte=0xffffff,ladeo=0,sombra=true,ancla=null,hasta=null,recorte=false,brillo=1}={}){
    const clave=especie+'·'+variante+(sombra?'':'-')+(recorte?'r':'');
    let l=this.lotes.get(clave);
    if(!l){l={m:modelo(especie,variante,this.catalogo),sombra,recorte,filas:[]};this.lotes.set(clave,l)}
    E.set(ladeo*Math.cos(giro*3),giro,ladeo*Math.sin(giro*3),'YXZ');
    M.compose(P.set(x,y,z),Q.setFromEuler(E),S.set(escala,alto,escala));
    if(ancla)M.premultiply(ancla);
    const c=tinta(tinte),e=Math.max(escala,alto),w=V.set(0,l.m.medio,0).applyMatrix4(M);
    hasta??=(this.alcance[especie]||Infinity)*(.8+.5*((this.total*.618034)%1))*(this.k<1?.8:1);
    l.filas.push({e:Float32Array.from(M.elements),c:[c[0]*brillo,c[1]*brillo,c[2]*brillo],x:w.x,y:w.y,z:w.z,r:l.m.radio*1.25*e,h:l.m.alto*e,hasta});
    this.total++;
  }
  termina(){
    const {look,grupo}=this;
    for(const l of this.lotes.values()){
      l.mallas=l.m.niveles.map((d,n)=>{
        const mat=follaje(look,{recorte:l.recorte||RECORTE_TODO.has(l.m.especie)||n>0&&RECORTE.has(l.m.especie),calle:this.calle});
        const clave='jardin·'+l.m.clave+'·'+n;
        let g=look.geometry.get(clave);if(!g){g=geometria(d);look.geometry.set(clave,g)}
        const q=new T.InstancedMesh(g,mat,l.filas.length);
        q.instanceMatrix.setUsage(T.DynamicDrawUsage);
        q.instanceColor=new T.InstancedBufferAttribute(new Float32Array(l.filas.length*3).fill(1),3);
        q.instanceColor.setUsage(T.DynamicDrawUsage);
        q.count=0;q.frustumCulled=false;q.matrixAutoUpdate=false;
        q.name=l.m.especie+' · detalle '+n;
        // En el mapa de sombras las plantas cercanas proyectan con la malla del nivel siguiente.
        q.castShadow=l.sombra&&this.sombra>0&&n>0;q.receiveShadow=true;
        q.userData.a=q.userData.b=0;
        if(q.castShadow)q.onBeforeRender=(r,e,camara)=>{q.count=camara.isPerspectiveCamera?q.userData.a:q.userData.b};
        grupo.add(q);
        return q;
      });
    }
    if(look.software){
      this.previo=new Float32Array(32);
      (look.vegetation||=new Set()).add(this);
    }else{
      this.vigia();
      this.reparte(null);
    }
    // Las plantas salen cuando sus hojas están pintadas; entre tanto no tapan nada.
    const hojas=look.jardinAtlas;
    if(hojas&&!hojas.puesto&&!this.calle){grupo.visible=false;hojas.listo.then(()=>{grupo.visible=true;look.invalidate?.()})}
    return grupo;
  }
  vigia(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([0,-900,0,0,-900,0,0,-900,0],3));
    const m=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false});
    const v=new T.Mesh(g,m);
    v.name='Vigía del jardín';v.frustumCulled=false;v.renderOrder=-1000;v.matrixAutoUpdate=false;
    this.previo=new Float32Array(32);
    v.onBeforeRender=(r,escena,camara)=>{if(camara?.isPerspectiveCamera)this.mira(camara)};
    this.grupo.add(v);
  }
  mira(camara){
    const a=camara.matrixWorld.elements,b=camara.projectionMatrix.elements,p=this.previo;let d=0;
    for(let i=0;i<16;i++)d=Math.max(d,Math.abs(a[i]-p[i])*(i>11?.25:4),Math.abs(b[i]-p[i+16])*8);
    if(d<.06&&this.gesto===this.look.preview)return;
    this.gesto=this.look.preview;
    for(let i=0;i<16;i++){p[i]=a[i];p[i+16]=b[i]}
    this.reparte(camara);
  }
  reparte(camara){
    let marco=null,cx=0,cy=0,cz=0,zoom=1;
    if(camara){
      marco=new T.Frustum().setFromProjectionMatrix(M.multiplyMatrices(camara.projectionMatrix,camara.matrixWorldInverse),camara.coordinateSystem);
      [cx,cy,cz]=camara.matrixWorld.elements.slice(12,15);
      zoom=.4142/Math.max(.05,1/camara.projectionMatrix.elements[5]);          // 45° de campo = 1
    }
    this.triangulos=0;
    const tope=Math.min(this.lejos,camara&&this.limite?this.limite([cx,cy,cz]):Infinity);
    if(this.look.software&&this.gesto)zoom*=.57;
    const niveles=[[],[],[]];
    for(const l of this.lotes.values()){
      const corte=this.cortes[l.m.especie]||this.cortes.otras,c0=corte[0]*this.k,c1=corte[1]*this.k,fuera=[];
      for(const n of niveles)n.length=0;
      for(const f of l.filas){
        const d=Math.hypot(f.x-cx,f.y-cy,f.z-cz),real=Math.max(0,d-Math.min(f.r*.5,3))/zoom;
        if(!camara){niveles[2].push(f);continue}
        if(real>f.hasta||real>tope)continue;
        let dentro=true;
        for(const q of marco.planes)if(q.normal.x*f.x+q.normal.y*f.y+q.normal.z*f.z+q.constant<-f.r){dentro=false;break}
        if(!dentro){if(l.sombra&&d<30)fuera.push(f);continue}                   // no se ve, pero su sombra puede entrar
        niveles[real<c0?0:real<c1?1:2].push(f);
      }
      // En cada búfer van primero las que se ven y detrás las que solo dan sombra.
      const extra=[null,niveles[0],fuera];
      l.mallas.forEach((q,i)=>{
        const filas=niveles[i],mas=l.sombra&&extra[i]||[];let k=0;
        for(const g of [filas,mas])for(const f of g){q.instanceMatrix.array.set(f.e,k*16);q.instanceColor.array.set(f.c,k*3);k++}
        q.count=q.userData.a=filas.length;q.userData.b=k;
        if(this.look.software)q.visible=filas.length>0;
        if(k){q.instanceMatrix.needsUpdate=true;q.instanceColor.needsUpdate=true}
        this.triangulos+=filas.length*l.m.niveles[i].triangulos;
      });
    }
  }
}
