// En estaciones sin iluminación precalculada, la lámina de materiales recibe
// el cielo y las sombras de la escena. El mapa ORM es común a todos los usos.
import {ajusta,ladoGente,ladoMax} from '../memoria.js';
import * as T from '../../estaciones/vendor/three.js';

const recetas={
  vidrio:{clase:'vidrio'},lampara:{clase:'emisor'},pantalla:{clase:'pantalla'}
};
export class Paleta {
  constructor(look) {
    this.look=look;
    this.catalogo={};
    this.mapas=new Map();
    this.materiales=new Map();
    this.cerrada=false;
  }
  receta(nombre){return recetas[nombre]||this.catalogo[nombre]||{}}
  textura(nombre,base,srgb=false){
    const url=new URL(nombre+'.webp',base).href;
    if(this.mapas.has(url))return this.mapas.get(url);
    let fin;
    const carga=new Promise(resolve=>{fin=resolve});
    this.look?.pending?.push(carga);
    const mapa=new T.TextureLoader().load(url,t=>{
      ajusta(t,nombre==='viajeros'?ladoGente():ladoMax());
      if(this.cerrada)t.dispose();
      else this.look?.invalidate?.();
      fin();
    },undefined,()=>fin());
    mapa.anisotropy=6;
    if(srgb)mapa.colorSpace=T.SRGBColorSpace;
    this.mapas.set(url,mapa);
    return mapa;
  }
  material({material:nombre,tinte=[1,1,1],textura,base,doble}) {
    const k=[nombre,...tinte,textura,doble].join('_');
    let m=this.materiales.get(k);
    if(m)return m;
    const color=new T.Color(...tinte),side=doble?T.DoubleSide:T.FrontSide;
    if(nombre==='vidrio'){
      m=new T.MeshStandardMaterial({color:0xabc9ca,roughness:.12,metalness:.22,transparent:true,
        opacity:.28,depthWrite:false,side:T.DoubleSide});
      m.forceSinglePass=true;m.userData.order=6;
    }else if(nombre==='lampara'){
      m=new T.MeshBasicMaterial({color:color.multiplyScalar(3.14),side,toneMapped:false});
    }else{
      const datos={color,side,vertexColors:true,metalness:.18,roughness:.52};
      if(textura){
        datos.map=this.textura(textura,base,true);
        const mapas=this.catalogo[nombre]?.mapas||'cno';
        if(mapas.includes('o')){
          datos.roughnessMap=datos.metalnessMap=this.textura(textura+'_o',base);
          datos.metalness=datos.roughness=1;
        }
        if(mapas.includes('n')&&this.look?.detailed)datos.normalMap=this.textura(textura+'_n',base);
        if(textura==='mobiliario')datos.alphaTest=.47;
      }
      m=new T.MeshStandardMaterial(datos);
    }
    m.name='Mobiliario · '+(textura||nombre);
    this.materiales.set(k,m);
    return m;
  }
  prepara(g) {
    // El cuarto canal incluye la sombra horneada, no opacidad de los vértices.
    const colores=g.getAttribute('color');
    if(!colores||colores.itemSize!==4)return g;
    const {count,array}=colores,rgb=new Uint8Array(count*4);
    for(let i=0;i<count;i++){
      const ao=.12+.88*array[i*4+3]/255;
      for(let j=0;j<3;j++)rgb[i*4+j]=Math.round(ao*array[i*4+j]);
      rgb[i*4+3]=255;
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,4,true));
    return g;
  }
  dispose(){
    this.cerrada=true;
    for(const m of this.materiales.values())m.dispose();
    for(const t of this.mapas.values())t.dispose();
    this.materiales.clear();this.mapas.clear();
  }
}
