// Lápiz del plano. Se dibuja en recto, con las mismas medidas que el modelo, y cada trazo se
// dobla siguiendo el eje real de los andenes antes de llegar al papel.
const PASO=6;
export function pluma(g,eje){
  if(!eje)return g;
  const q={};let m=[1,0,0,1,0,0],x=0,y=0,x0=0,y0=0;const pila=[];
  const punto=(a,b,abre)=>{
    eje.va(m[0]*a+m[2]*b+m[4],m[1]*a+m[3]*b+m[5],q);
    if(abre)g.moveTo(q.x,q.z);else g.lineTo(q.x,q.z);
  };
  const mueve=(a,b)=>{x=x0=a;y=y0=b;punto(a,b,true)};
  const linea=(a,b)=>{
    const n=Math.max(1,Math.ceil(Math.abs((m[1]*(a-x)+m[3]*(b-y)))/PASO));
    for(let i=1;i<=n;i++)punto(x+(a-x)*i/n,y+(b-y)*i/n);
    x=a;y=b;
  };
  const cierra=()=>{linea(x0,y0);g.closePath()};
  const gira=(c,s)=>{m=[m[0]*c+m[2]*s,m[1]*c+m[3]*s,m[2]*c-m[0]*s,m[3]*c-m[1]*s,m[4],m[5]]};
  const propio={
    save(){pila.push(m);g.save()},restore(){m=pila.pop()||m;g.restore()},
    translate(a,b){m=[m[0],m[1],m[2],m[3],m[0]*a+m[2]*b+m[4],m[1]*a+m[3]*b+m[5]]},
    rotate(a){gira(Math.cos(a),Math.sin(a))},
    moveTo:mueve,lineTo:linea,closePath:cierra,
    roundRect(a,b,w,h,r=0){
      r=Math.min(Math.abs(r),Math.abs(w)/2,Math.abs(h)/2);
      if(r<.05){mueve(a,b);linea(a+w,b);linea(a+w,b+h);linea(a,b+h);cierra();return}
      const k=r*.293;
      mueve(a+r,b);linea(a+w-r,b);linea(a+w-k,b+k);linea(a+w,b+r);linea(a+w,b+h-r);linea(a+w-k,b+h-k);linea(a+w-r,b+h);
      linea(a+r,b+h);linea(a+k,b+h-k);linea(a,b+h-r);linea(a,b+r);linea(a+k,b+k);cierra();
    },
    arc(a,b,r,i,f){eje.va(m[0]*a+m[2]*b+m[4],m[1]*a+m[3]*b+m[5],q);g.moveTo(q.x+r,q.z);g.arc(q.x,q.z,r,i,f)}
  };
  return new Proxy(g,{
    get(o,k){if(k in propio)return propio[k];const v=o[k];return typeof v==='function'?v.bind(o):v},
    set(o,k,v){o[k]=v;return true}
  });
}
