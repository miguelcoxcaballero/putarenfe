// La cuantización en el archivo es local a trozos de 60 m. Una vez pasados
// los vértices a metros podemos unir los trozos de igual material sin perder
// precisión. El vidrio mantiene su orden de transparencia y las instancias,
// puertas, rótulos y objetos animados siguen siendo independientes.
const firma=g=>Object.entries(g.attributes).map(([k,a])=>
  [k,a.array.constructor.name,a.itemSize,+a.normalized].join('/')).join('.');

function unir(lista,vertices,indices){
  const primero=lista[0],g=primero.geometry;
  const matrices=Object.entries(g.attributes).map(([k,a])=>{
    const d=new a.array.constructor(vertices*a.itemSize);
    return {k,d,atributo:new a.constructor(d,a.itemSize,a.normalized)};
  });
  const caras=new Uint16Array(indices);
  let base=0,j=0;
  const piezas=[];
  for(const q of lista){
    const src=q.geometry;
    piezas.push({first:j,length:src.index.count,box:src.boundingBox});
    for(const {k,d} of matrices){
      const a=src.attributes[k];
      d.set(a.array,base*a.itemSize);
    }
    for(const v of src.index.array)caras[j++]=base+v;
    base+=src.attributes.position.count;
  }
  const destino=new g.constructor();
  destino.userData.piezas=piezas;
  for(const {k,atributo} of matrices)destino.setAttribute(k,atributo);
  destino.setIndex(new g.index.constructor(caras,1));
  destino.computeBoundingBox();destino.computeBoundingSphere();
  for(const q of lista){
    q.geometry.dispose();
    if(q!==primero)q.removeFromParent();
  }
  primero.geometry=destino;
}

export function fusionar(grupo){
  const lotes=new Map();
  // Al cerrar un lote grande se separan sus piezas del padre. Iterar por
  // una copia evita saltar piezas del grupo que aún no se han contabilizado.
  for(const q of [...grupo.children]){
    if(!q.userData?.estatica||q.isInstancedMesh||q.material.transparent||!q.geometry?.index)continue;
    const k=[q.material.id,q.castShadow,q.receiveShadow,q.renderOrder,firma(q.geometry)].join('|');
    let m=lotes.get(k),n=q.geometry.attributes.position.count;
    if(m&&m.vertices+n>65535){
      if(m.lista.length>1)unir(m.lista,m.vertices,m.indices);
      m=null;
    }
    if(!m)lotes.set(k,m={lista:[],vertices:0,indices:0});
    m.lista.push(q);m.vertices+=n;m.indices+=q.geometry.index.count;
  }
  for(const {lista,vertices,indices} of lotes.values())if(lista.length>1)unir(lista,vertices,indices);
}
