// Sombra solar de los mismos triángulos que proyecta WebGL, sobre el plano
// de la calle. Sólo cambia al cambiar el edificio o la dirección del sol.
// Se genera fuera del hilo de la cámara, sin una pasada por fotograma.
const SIDE=1024,half=SIDE/2;
function imprint(field,mesh,scale,floor,ox,oz,dx,dz,bit){
  if(!mesh)return;
  const {vertices:v,indices}=mesh;
  const flat=new Float32Array(v.length/5*2);
  for(let i=0,j=0;i<v.length;i+=5){
    const h=Math.max(0,v[i+1]-floor);
    flat[j++]=half+(v[i]-ox+dx*h)*scale;
    flat[j++]=half+(v[i+2]-oz+dz*h)*scale;
  }
  for(let i=0;i<indices.length;i+=3){
    let a=indices[i]*2,b=indices[i+1]*2,c=indices[i+2]*2;
    if(flat[a+1]>flat[b+1]){const k=a;a=b;b=k}
    if(flat[b+1]>flat[c+1]){const k=b;b=c;c=k}
    if(flat[a+1]>flat[b+1]){const k=a;a=b;b=k}
    const x=flat[a],y=flat[a+1],x1=flat[b],y1=flat[b+1],x2=flat[c],y2=flat[c+1];
    if(y2<=y||y2<1||y>=SIDE-1)continue;
    const ab=(x1-x)/(y1-y||1),ac=(x2-x)/(y2-y),bc=(x2-x1)/(y2-y1||1);
    const top=Math.max(1,Math.ceil(y)),end=Math.min(SIDE-1,Math.ceil(y2));
    for(let j=top;j<end;j++){
      const left=x+(j-y)*ac,right=j<y1?x+(j-y)*ab:x1+(j-y1)*bc;
      const start=Math.max(1,Math.ceil(Math.min(left,right)))+j*SIDE;
      const stop=Math.min(SIDE-1,Math.ceil(Math.max(left,right)))+j*SIDE;
      for(let k=start;k<stop;k++)field[k]|=bit;
    }
  }
}

export function shadeMap(batches,survey,sun,previous){
  const dx=sun?.dx??-.37,dz=sun?.dz??.46;
  if(previous&&Math.abs(dx-previous.dx)+Math.abs(dz-previous.dz)<.064)return previous;
  const {x,z,w,d}=survey.bounds;
  const scale=SIDE/Math.max(1450,Math.max(w,d)*1.75);
  const field=previous?.field||new Uint8Array(SIDE*SIDE);
  field.fill(0);
  // Solapar varias fachadas no puede oscurecer dos veces la misma acera.
  for(const name of ['city','trees','station','works','other']){
    imprint(field,batches.get(name),scale,survey.floor,x,z,dx,dz,name==='city'||name==='trees'?1:8);
  }
  // Cuatro muestras por celda. La suma conserva las dos coberturas.
  for(let i=0;i<field.length-SIDE-1;i++){
    field[i]+=field[i+1]+field[i+SIDE]+field[i+SIDE+1];
  }
  return {field,scale,dx,dz};
}

export function shadeTable(city,station,strength){
  const levels=new Float32Array(37);
  for(let i=0;i<=36;i++){
    levels[i]=strength*.25*Math.max(city*(i&7),station*(i>>3));
  }
  return levels;
}
