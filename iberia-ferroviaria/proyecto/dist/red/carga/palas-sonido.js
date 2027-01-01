// El repiqueteo del panel de paletas, en el hilo de audio. El dibujo avisa por su propio cable de
// cuántas palas caen y dónde, así que suena a la vez que se ve aunque la página esté ocupada.
// Cada pala es un chasquido seco de plástico: el golpe, el cuerpo de la pala y la chapa de la caja.
const VARIAS=12;
class Palas extends AudioWorkletProcessor{
  constructor(){
    super();
    this.sonidos=Array.from({length:VARIAS},(_,k)=>this.pala(k+1));
    this.voces=[];this.n=0;this.eco=new Float32Array(Math.round(sampleRate*.043));this.e=0;this.tapa=0;this.vivo=true;
    this.port.onmessage=e=>{
      if(e.data==='fin'){this.vivo=false;return}
      const cable=e.data.cable;if(cable)cable.onmessage=m=>this.caen(m.data.palas,m.data.lado);
    };
  }
  pala(k){
    const f=sampleRate,d=new Float32Array(Math.floor(f*.075));let s=k*7919+13|0,a=0;
    const az=()=>{s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0;return ((s^s>>>13)>>>0)/4294967296};
    const cuerpo=1700+az()*950,chapa=400+az()*190,canto=4200+az()*1600,doble=.004+az()*.005,T=6.2832;
    for(let i=0;i<d.length;i++){
      const t=i/f,r=az()*2-1;a+=(r-a)*.62;
      const golpe=x=>x<0?0:Math.exp(-x*1150);
      d[i]=Math.min(1,t/.00035)*((r-a)*.8*(golpe(t)+.55*golpe(t-doble))+Math.sin(T*cuerpo*t)*.34*Math.exp(-t*240)
        +Math.sin(T*canto*t)*.12*Math.exp(-t*520)+Math.sin(T*chapa*t)*.2*Math.exp(-t*95));
    }
    return d;
  }
  // n palas en este cuadro: unas pocas se distinguen; el resto engorda el murmullo.
  caen(n,lado=.5){
    const voces=Math.min(6,Math.ceil(Math.sqrt(n))),fuerza=Math.min(1,.3+.1*Math.sqrt(n))/Math.sqrt(voces);
    for(let i=0;i<voces&&this.voces.length<48;i++){
      const p=Math.max(.12,Math.min(.88,lado+(Math.random()-.5)*.4)),g=fuerza*(.55+Math.random()*.6);
      this.voces.push({s:this.sonidos[(this.n+=1+Math.floor(Math.random()*3))%VARIAS],i:-Math.random()*.016*sampleRate,v:.86+Math.random()*.3,l:g*Math.cos(p*1.5708),r:g*Math.sin(p*1.5708)});
    }
  }
  process(_,[o]){
    const L=o[0],R=o[1]||L;
    for(const q of this.voces)for(let k=0;k<L.length;k++){
      const i=q.i;q.i+=q.v;if(i<0)continue;
      const a=i|0;if(a+1>=q.s.length){q.fin=true;break}
      const x=q.s[a]+(q.s[a+1]-q.s[a])*(i-a);L[k]+=x*q.l;R[k]+=x*q.r;
    }
    if(this.voces.length)this.voces=this.voces.filter(q=>!q.fin);
    for(let k=0;k<L.length;k++){
      const m=this.eco[this.e];this.tapa+=(m-this.tapa)*.28;
      this.eco[this.e]=(L[k]+R[k])*.16+this.tapa*.32;this.e=(this.e+1)%this.eco.length;
      L[k]=Math.tanh(L[k]+this.tapa*.8);R[k]=Math.tanh(R[k]+this.tapa*.8);
    }
    return this.vivo;
  }
}
registerProcessor('palas',Palas);
