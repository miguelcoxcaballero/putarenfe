// Quién es cada cual: cuerpo, piel, pelo, ropa y equipaje. Colores sRGB en un entero.
const PIEL=[0xe6bda0,0xdfb092,0xd8a684,0xcf9a76,0xe3b596,0xc58f6b,0xd3a07e,0xa8734f,0x7f5339,0x5b3a28];
const PELO=[0x2a1e19,0x1c1613,0x3b2a21,0x4d3627,0x6a4c33,0x15120f,0x8a6a47,0x33241c,0x5b3a26,0xb39363];
const CANAS=[0xa9a7a3,0xc4c2bd,0x87837e,0xd8d5cf];
const ABRIGO={
  oscuro:[0x26303f,0x23262b,0x3a3f45,0x2c2622,0x1f2a36,0x4a4138,0x33383a,0x3d2f33],
  abrigo:[0x23282f,0x7d6a4e,0x2b3444,0x5c5a57,0x3b332d,0x8b7a60,0x3f4a44],
  color:[0x7a2c36,0x2f4d6d,0x3d5a4c,0x9a7b3c,0x27303b,0x5d3f58,0x3f6b73,0x8c4a32,0x20242a,0x9aa0a5,0x4a5560],
  punto:[0x6d6a66,0x7b4a4e,0x35506b,0x8a7a62,0x4d5f55,0x9c9a93,0x3a3b42,0xa0785a],
  gabardina:[0xa38e6c,0x2a3140,0x8d8069,0x5a5f58,0x3a2f35]};
const CAMISA=[0xe8e8e4,0xd9e2ec,0xc9d6e6,0xf0ece2,0x9db4cb,0xe6dfe3,0x4f5f73,0xb8c4b9,0x2d3138,0xcbb8a5,0x8f3f45];
const VAQUERO=[0x3a4a62,0x2a3444,0x54667e,0x1f242c,0x46556a,0x6c7a8c],VESTIR=[0x2b2f37,0x3b3a3c,0x4a4640,0x232830,0x5d5548,0x6d6858,0x34404a];
const ZAPATO=[0x241f1d,0x3a2a20,0x17181b,0x51382a,0x2b2e33],DEPORTE=[0xd9d8d4,0x2a2d33,0x8d9299,0x3c4a5e,0xb9b2a6];
const ACENTO=[0x7c2f3c,0x2f5570,0x8c7440,0x3f5e50,0x5a4668,0x9b5a35,0x2d333c,0xb0a898];
const MALETA=[0x23262c,0x2d4560,0x7a2f38,0x8d949b,0x3e5a50,0x4b4038,0xb7a98d,0x563f60,0x1f5c66,0x9c5d2e,0x12151a];

// nombre del cuerpo → rasgos. `alt` = variación de estatura; `luz` = manga corta o ropa de entretiempo.
const RASGOS={
  joven:{peso:11,ropa:'color',pant:VAQUERO,zap:DEPORTE,moch:.62,mal:.18,movil:.5,luz:1},
  ejecutivo:{peso:9,ropa:'oscuro',pant:null,zap:ZAPATO,moch:.05,mal:.5,movil:.35,luz:.8},
  abrigo:{peso:10,ropa:'abrigo',pant:VESTIR,zap:ZAPATO,moch:.0,mal:.45,movil:.3,luz:0},
  cazadora:{peso:12,ropa:'oscuro',pant:VAQUERO,zap:ZAPATO,moch:.35,mal:.3,movil:.35,luz:.35},
  camisero:{peso:11,ropa:'color',pant:VAQUERO,zap:ZAPATO,moch:.42,mal:.3,movil:.4,luz:1.6},
  plumas:{peso:12,ropa:'color',pant:VAQUERO,zap:DEPORTE,moch:.3,mal:.38,movil:.45,luz:.05,mujer:1},
  falda:{peso:11,ropa:'punto',pant:VESTIR,zap:ZAPATO,moch:.05,mal:.35,movil:.4,bol:.6,luz:1.2,mujer:1},
  gabardina:{peso:11,ropa:'gabardina',pant:VESTIR,zap:ZAPATO,moch:0,mal:.42,movil:.35,bol:.3,luz:.35,mujer:1},
  mayor:{peso:5,ropa:'punto',pant:VESTIR,zap:ZAPATO,moch:0,mal:0,movil:0,bol:.5,canas:1,baston:1,luz:1,mujer:1,lento:1},
  jubilado:{peso:7,ropa:'punto',pant:VESTIR,zap:ZAPATO,moch:.0,mal:.35,movil:.1,canas:.85,luz:1},
  nino:{peso:0,ropa:'color',pant:VAQUERO,zap:DEPORTE,moch:.6,mal:0,movil:0,luz:1},
  madre:{peso:8,ropa:'color',pant:VAQUERO,zap:DEPORTE,moch:.25,mal:.35,movil:.25,bol:.35,luz:.8,mujer:1},
  azafata:{peso:0},vigilante:{peso:0},operario:{peso:0}
};
// Uniformes. La imagen nueva entra el 1 de enero de 2027.
const UNIFORME={
  antes:{abrigo:0x55565e,camisa:0xe9e7ea,pantalon:0x3a3b43,acento:0x7b1f57,zapato:0x1d1c1f},
  nueva:{abrigo:0x16324c,camisa:0xf2f4f3,pantalon:0x14283d,acento:0x19a6a0,zapato:0x1b1d22}
};
const elige=(r,l)=>l[Math.floor(r()*l.length)];
const varia=(r,c,q=.09)=>{let s=0;const k=1+(r()-.5)*q*2;for(const b of [16,8,0]){const v=Math.min(255,Math.round((c>>b&255)*k*(1+(r()-.5)*q*.5)));s|=v<<b}return s};

export class Vestuario{
  constructor(modelos,fecha='',luz=1){
    this.idx=Object.fromEntries(modelos.cuerpos.map((c,i)=>[c.nombre,i]));this.cuerpos=modelos.cuerpos;
    this.fecha=fecha;
    const mes=Number(String(fecha).slice(5,7))||5;
    this.calor=mes>5&&mes<10?1:mes===5||mes===10?.5:0;
    this.uniforme=String(fecha)>='2027-01-01'?UNIFORME.nueva:UNIFORME.antes;
    this.lista=Object.entries(RASGOS).filter(([n,x])=>x.peso&&n in this.idx)
      .map(([n,x])=>[n,x.peso*(this.calor*x.luz*1.3+(1-this.calor)*(1.15-.35*Math.min(1,x.luz)))]);
    this.suma=this.lista.reduce((a,x)=>a+x[1],0);
  }
  cual(r,vale){
    for(let j=0;j<12;j++){let q=r()*this.suma,n=this.lista[0][0];for(const [m,p] of this.lista){n=m;if((q-=p)<0)break}if(!vale||vale(RASGOS[n],n))return n}
    return vale===undefined?this.lista[0][0]:this.lista.find(([n])=>vale(RASGOS[n],n))?.[0]||this.lista[0][0];
  }
  // Crea una persona. `pide`: {cuerpo, sinMaleta, conMaleta, vale, silla, carrito}
  persona(r,pide={}){
    const nombre=pide.cuerpo||this.cual(r,pide.vale),x=RASGOS[nombre],i=this.idx[nombre],c=this.cuerpos[i];
    const cana=r()<(x.canas||.06),pelo=cana?elige(r,CANAS):PELO[Math.floor(r()**1.35*PELO.length)];
    const p={nombre,i,rasgos:x,cuerpo:c,escala:nombre==='nino'?.86+r()*.30:.955+r()*.085,fase:r(),umbral:r(),
      piel:varia(r,PIEL[Math.floor(r()**1.25*PIEL.length)],.05),pelo:varia(r,pelo,.12)};
    if(x.peso||nombre==='nino'){
      p.abrigo=varia(r,elige(r,ABRIGO[x.ropa]));p.camisa=varia(r,elige(r,CAMISA),.04);
      p.pantalon=x.pant?varia(r,elige(r,x.pant)):p.abrigo;p.zapato=varia(r,elige(r,x.zap));p.acento=varia(r,elige(r,ACENTO));
      const q=r();
      p.silla=!!pide.silla;p.carrito=!!pide.carrito;p.baston=!!x.baston&&!p.silla;
      p.maleta=!p.baston&&!p.silla&&!p.carrito&&!pide.sinMaleta&&(pide.conMaleta||q<x.mal)?(r()<.68?'maleta':'maletaG'):null;
      p.mochila=!pide.sinMochila&&r()<x.moch*(p.maleta?.45:1);p.bolso=!p.mochila&&r()<(x.bol||0);
      p.movil=r()<x.movil;
    }else{
      const u=nombre==='azafata'?this.uniforme:nombre==='vigilante'?{abrigo:0x2a3038,camisa:0x4a4f58,pantalon:0x23272e,acento:0x1f242b,zapato:0x17181a}:
        {abrigo:0xffffff,camisa:0x31465a,pantalon:0x2f3d4d,acento:0xe4e4e0,zapato:0x33291f};
      Object.assign(p,u);p.maleta=null;
    }
    p.tMaleta=varia(r,elige(r,MALETA),.06);p.tBolsa=p.acento;
    p.marcas=(p.mochila?1:0)+(p.bolso?2:0);
    p.columna=i*56;p.zancada=c.kp*p.escala;
    // Paso natural de cada uno: gesto y velocidad van juntos.
    const g=r();
    p.andar=p.silla?'rodar':p.carrito?'carrito':p.baston?'bastonAndar':p.maleta?'andarMaleta':g<.25||x.lento?'pasear':'andar';
    p.v={rodar:.98,carrito:.92,bastonAndar:.56,andarMaleta:1.22,pasear:.94,andar:1.33}[p.andar]*(.93+r()*.16)*(nombre==='nino'?.82:1);
    p.correr=p.maleta?'correrMaleta':'correr';p.vCorrer=p.maleta?2.75:3.3;
    return p;
  }
  // Misma persona con otro cuerpo: el personal cambia de un tren a otro.
  cambia(p,nombre){
    const i=this.idx[nombre],c=this.cuerpos[i];
    Object.assign(p,{nombre,i,cuerpo:c,rasgos:RASGOS[nombre],columna:i*56,zancada:c.kp*p.escala,
      maleta:null,mochila:false,bolso:false,silla:false,carrito:false,baston:false,movil:false,marcas:0});
    return p;
  }
  // Gestos de espera que le van a esta persona, en orden barajado.
  esperas(p,r,mira=false){
    if(p.silla)return ['rodarParado'];if(p.baston)return ['bastonEsperar'];if(p.carrito)return ['esperar'];
    const l=[];
    if(p.movil)l.push('movil','movil');
    if(p.maleta)l.push('esperarMaleta','esperarMaleta');
    l.push(r()<.5?'bolsillos':'esperar','cruzados');if(mira)l.push('panel','panel');
    for(let i=l.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[l[i],l[j]]=[l[j],l[i]]}
    return l;
  }
}
