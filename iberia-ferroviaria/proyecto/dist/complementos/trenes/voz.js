// La voz de cada tren. Se sintetiza a partir de su equipo: tipo de tracción,
// portadora del convertidor, marchas de impulsos, motor diésel, compresor,
// puertas y pantógrafo. No son grabaciones: son modelos sonoros de cada serie.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const azar=(a,b)=>a+Math.random()*(b-a);

// marchas: [km/h hasta, 'a' portadora fija Hz | 's' impulsos por periodo]
// k: Hz eléctricos del motor por km/h. dientes: Hz de engrane por km/h.
const IGBT=(fc,k,sinc=70)=>({tipo:'inversor',k,marchas:[[sinc*.55,'a',fc],[sinc,'a',fc*1.18],[sinc*1.35,'s',9],[sinc*1.9,'s',5],[999,'s',1]]});
const GTO=(fc,k,pasos)=>({tipo:'inversor',k,bronco:1,marchas:[[pasos[0],'a',fc],...[21,15,9,5,3].map((n,i)=>[pasos[i+1],'s',n]),[999,'s',1]]});
const ELECTRICA={panto:'fino',aire:'tornillo',puerta:'encajable',aviso:'pitido'};
export const EQUIPOS={
  // Alta velocidad
  s100:{casa:'Alstom',...ELECTRICA,traccion:{tipo:'tiristor',k:.5},dientes:5.1,aire:'piston',puerta:'encajable',aviso:'timbre',clima:.8},
  s103:{casa:'Siemens',...ELECTRICA,traccion:IGBT(1050,.46,95),dientes:6.4,aviso:'doble',clima:1.1},
  s112:{casa:'Talgo y Bombardier',...ELECTRICA,traccion:IGBT(720,.5,80),dientes:5.7,puerta:'talgo',aviso:'grave',clima:.9},
  s104:{casa:'Alstom y CAF',...ELECTRICA,traccion:IGBT(880,.62,72),dientes:7.2,aviso:'pitido',clima:.85},
  s114:{casa:'Alstom y CAF',...ELECTRICA,traccion:IGBT(960,.6,76),dientes:6.9,aviso:'pitido',clima:.9},
  s106:{casa:'Talgo',...ELECTRICA,traccion:IGBT(1320,.44,100),dientes:5.2,puerta:'talgo',aviso:'suave',clima:1},
  iryo:{casa:'Hitachi y Bombardier',...ELECTRICA,traccion:IGBT(1180,.47,92),dientes:6,aviso:'terna',clima:1},
  ouigo:{casa:'Alstom',...ELECTRICA,traccion:IGBT(640,.5,84),dientes:4.9,aviso:'timbre',clima:.95},
  av2030:{casa:'ten fe',...ELECTRICA,traccion:IGBT(1850,.42,120),dientes:4.2,aviso:'suave',clima:.7},
  // Larga y media distancia
  s120:{casa:'CAF y Alstom',...ELECTRICA,traccion:IGBT(790,.58,74),dientes:7.6,aviso:'pitido',clima:.9},
  s130:{casa:'Talgo y Bombardier',...ELECTRICA,traccion:IGBT(620,.6,70),dientes:6.6,puerta:'talgo',aviso:'grave',clima:.85},
  s730:{casa:'Talgo, Bombardier y MTU',...ELECTRICA,traccion:IGBT(620,.6,70),dientes:6.6,puerta:'talgo',aviso:'grave',clima:.85,diesel:{cil:12,ciclo:4,min:700,max:1800,cuerpo:92}},
  s449:{casa:'CAF',...ELECTRICA,traccion:IGBT(1000,.92,58),dientes:9.4,aviso:'doble',clima:1},
  // Cercanías
  r465:{casa:'CAF, Alstom y Siemens',...ELECTRICA,traccion:IGBT(860,1.02,52),dientes:10.2,aviso:'rapido',clima:1.05},
  s452:{casa:'Alstom',...ELECTRICA,traccion:IGBT(1400,.98,60),dientes:8.8,aviso:'suave',clima:.9},
  s450:{casa:'CAF y Alstom',...ELECTRICA,traccion:GTO(400,1,[9,15,24,38,54,72]),dientes:9.8,aviso:'zumbador',clima:.95},
  s446:{casa:'CAF, MTM y Mitsubishi',...ELECTRICA,traccion:{tipo:'chopper',f:300},dientes:10.6,panto:'recio',aire:'piston',puerta:'corredera',aviso:'zumbador',clima:.7},
  s440:{casa:'CAF, MACOSA y Westinghouse',...ELECTRICA,traccion:{tipo:'reostato'},dientes:9.1,panto:'recio',aire:'piston',puerta:'neumatica',aviso:'chicharra',clima:.45},
  s3600:{casa:'CAF',...ELECTRICA,traccion:{tipo:'chopper',f:420},dientes:11,panto:'recio',aire:'piston',puerta:'corredera',aviso:'pitido',clima:.7},
  // Diésel
  r592:{casa:'MACOSA y MAN',traccion:{tipo:'hidraulica'},dientes:8.4,aire:'piston',puerta:'neumatica',aviso:'chicharra',clima:.5,diesel:{cil:6,ciclo:4,min:620,max:2050,cuerpo:128}},
  s594:{casa:'CAF y MAN',traccion:{tipo:'hidraulica'},dientes:8,aire:'piston',puerta:'encajable',aviso:'zumbador',clima:.7,diesel:{cil:6,ciclo:4,min:650,max:2000,cuerpo:140}},
  r599:{casa:'CAF y MAN',traccion:{tipo:'hidraulica'},dientes:8.7,aire:'tornillo',puerta:'encajable',aviso:'doble',clima:1,diesel:{cil:6,ciclo:4,min:700,max:1900,cuerpo:112}},
  s2400:{casa:'MTU y FEVE',traccion:{tipo:'hidraulica'},dientes:9.5,aire:'piston',puerta:'neumatica',aviso:'chicharra',clima:.4,diesel:{cil:8,ciclo:4,min:650,max:2100,cuerpo:150}},
  s2700:{casa:'CAF y MAN',traccion:{tipo:'hidraulica'},dientes:9,aire:'tornillo',puerta:'encajable',aviso:'pitido',clima:.9,diesel:{cil:6,ciclo:4,min:700,max:2000,cuerpo:135}},
  // Locomotoras
  s253:{casa:'Bombardier',panto:'recio',traccion:IGBT(510,.95,64),dientes:9.9,aire:'tornillo',clima:1.4},
  s333:{casa:'Alstom y GM',traccion:{tipo:'electrodiesel'},dientes:8.1,aire:'piston',clima:.8,diesel:{cil:16,ciclo:2,min:235,max:900,cuerpo:58}},
  s334:{casa:'Vossloh y EMD',traccion:{tipo:'electrodiesel'},dientes:8.6,aire:'piston',clima:.8,diesel:{cil:16,ciclo:2,min:260,max:900,cuerpo:66}}
};
const APODOS={s447:'s450',s451:'s450',s102:'s112',s121:'s120',s470:'s440',s448:'s440',s463:'r465',s464:'r465',s465:'r465',s592:'r592',s599:'r599',s101:'s100',s106avlo:'s106',s448r:'s440'};
export function equipo(modelo=''){
  const m=String(modelo).toLowerCase();
  const k=EQUIPOS[m]?m:APODOS[m]||Object.keys(EQUIPOS).find(x=>m.startsWith(x))||Object.keys(EQUIPOS).find(x=>x.slice(1)===m.replace(/\D/g,'').slice(0,x.length-1))||'r465';
  return {clave:k,...EQUIPOS[k]};
}
// Avisos de cierre: [frecuencia, encendido s, apagado s, forma]
const AVISOS={
  pitido:[[1960],.12,.13,'square'],doble:[[1480,1865],.16,.12,'triangle'],grave:[[880],.24,.2,'triangle'],suave:[[1318,1760],.2,.22,'sine'],
  terna:[[1175,1480,1760],.1,.07,'triangle'],rapido:[[2350],.075,.075,'square'],timbre:[[1245,2490],.05,.03,'sine'],
  zumbador:[[425],.42,.1,'sawtooth'],chicharra:[[238],1.4,.05,'sawtooth']
};
// Ciclo completo de un motor de explosión, con cilindros algo desiguales.
function cicloDiesel(ctx,d){
  const vueltas=d.ciclo===4?2:1,ref=d.min*1.5,seg=vueltas*60/ref,rep=Math.max(4,Math.round(1.1/seg)),n=Math.round(seg*rep*ctx.sampleRate);
  const b=ctx.createBuffer(1,n,ctx.sampleRate),a=b.getChannelData(0),paso=n/(rep*d.cil),sr=ctx.sampleRate;
  const cil=Array.from({length:d.cil},()=>azar(.72,1.12));
  for(let i=0;i<rep*d.cil;i++){
    const t0=i*paso+azar(-.02,.02)*paso,f=cil[i%d.cil]*azar(.93,1.05);let ruido=0;
    for(let j=0;j<paso*3.2;j++){
      const t=j/sr,q=Math.floor(t0+j+n)%n;ruido+=(Math.random()*2-1-ruido)*.24;
      a[q]+=f*(Math.exp(-t*46)*Math.sin(2*Math.PI*d.cuerpo*t)*.62+Math.exp(-t*170)*ruido*.8+Math.exp(-t*26)*Math.sin(2*Math.PI*d.cuerpo*.5*t)*.32);
    }
  }
  let pico=0;for(const v of a)pico=Math.max(pico,Math.abs(v));for(let i=0;i<n;i++)a[i]/=pico;
  return {b,ref};
}
export class VozTren{
  constructor(ctx,salida,ruido,modelo){
    this.ctx=ctx;this.ruido=ruido;this.e=equipo(modelo);this.vivos=[];this.t=0;this.v=0;this.compresor=ctx.currentTime+azar(3,16);this.muesca=0;
    const g=this.g=ctx.createGain();g.gain.value=0;
    const eq=this.eq=ctx.createBiquadFilter();eq.type='lowpass';eq.frequency.value=15000;eq.Q.value=.4;
    this.pan=ctx.createStereoPanner?.()||null;g.connect(eq);if(this.pan){eq.connect(this.pan);this.pan.connect(salida)}else eq.connect(salida);
    const {traccion:tr,diesel}=this.e;
    this.osc=[];const formas={inversor:['triangle','triangle','sine','sawtooth'],tiristor:['sawtooth','square'],chopper:['sawtooth','sine'],reostato:['triangle']}[tr.tipo]||[];
    const tono=this.tono=ctx.createBiquadFilter();tono.type='lowpass';tono.frequency.value=2600;tono.Q.value=.6;tono.connect(g);
    for(const f of formas)this.osc.push(this.nota(f,120,tono));
    this.motor=this.nota('triangle',60,g);this.engrane=this.nota('sine',200,g);
    // Convertidor auxiliar en 3 kV, transformador en 25 kV y ventiladores.
    this.red=this.nota('sine',diesel&&!this.e.panto?50:100,g);this.red2=this.nota('triangle',tr.tipo==='reostato'?296:tr.tipo==='chopper'?tr.f:400,g);
    this.vent=this.soplo('bandpass',tr.tipo==='reostato'?380:640,.6,g);this.rueda=this.soplo('bandpass',420,.7,g);this.chirrido=this.soplo('bandpass',3150,16,g);
    if(diesel){
      const {b,ref}=cicloDiesel(ctx,diesel),s=ctx.createBufferSource(),v=ctx.createGain();s.buffer=b;s.loop=true;v.gain.value=0;s.connect(v);v.connect(g);s.start();
      this.dies={s,v,ref,rpm:diesel.min};this.vivos.push(s);this.turbo=this.nota('sine',1500,g);
    }
  }
  nota(forma,f,a){const o=this.ctx.createOscillator(),v=this.ctx.createGain();o.type=forma;o.frequency.value=f;v.gain.value=0;o.connect(v);v.connect(a);o.start();this.vivos.push(o);return {o,v}}
  soplo(tipo,f,q,a){const s=this.ctx.createBufferSource(),e=this.ctx.createBiquadFilter(),v=this.ctx.createGain();s.buffer=this.ruido;s.loop=true;e.type=tipo;e.frequency.value=f;e.Q.value=q;v.gain.value=0;s.connect(e);e.connect(v);v.connect(a);s.start(0,Math.random()*2);this.vivos.push(s);return {s,e,v}}
  va(p,v,s=.09){if(Number.isFinite(v))p.setTargetAtTime(v,this.ctx.currentTime,s)}
  poner(n,f,v,s){if(f)this.va(n.o.frequency,clamp(f,12,9000),.05);this.va(n.v.gain,v,s)}
  golpe(f,vol,dur,t=0,forma=null,fin=null,ataque=.003,q=.8){
    const c=this.ctx,i=c.currentTime+t,v=c.createGain();let s;
    if(forma){s=c.createOscillator();s.type=forma;s.frequency.setValueAtTime(f,i);if(fin)s.frequency.exponentialRampToValueAtTime(fin,i+dur);s.connect(v)}
    else{s=c.createBufferSource();s.buffer=this.ruido;s.loop=true;const e=c.createBiquadFilter();e.type='bandpass';e.Q.value=q;e.frequency.setValueAtTime(f,i);if(fin)e.frequency.exponentialRampToValueAtTime(fin,i+dur);s.connect(e);e.connect(v)}
    v.gain.setValueAtTime(.00001,i);v.gain.linearRampToValueAtTime(vol,i+Math.min(ataque,dur*.6));v.gain.exponentialRampToValueAtTime(.00001,i+dur);
    v.connect(this.g);forma?s.start(i):s.start(i,Math.random()*2);s.stop(i+dur+.02);
  }
  // Aviso de cierre: cada familia lleva el suyo.
  aviso(seg=3.4){
    const a=AVISOS[this.e.aviso];if(!a)return;
    const [fs,on,off,forma]=a;let t=0,i=0;
    for(;t<seg&&i<40;i++){const f=fs[i%fs.length];
      this.golpe(f,forma==='sine'||forma==='triangle'?.13:.05,on,t,forma,null,.006);
      if(this.e.aviso==='timbre')this.golpe(f*2.76,.03,on,t,'sine');
      t+=on+off;}
  }
  puertas(abrir,ritmo=1){
    const p=this.e.puerta,k=1/Math.sqrt(ritmo);if(!p)return;
    if(p==='neumatica'){
      this.golpe(2900,.24,.55*k,0,null,1500,.02);this.golpe(620,.15,1.25*k,.12*k,null,420,.1);
      this.golpe(118,.34,.13,1.35*k,'sine',72);this.golpe(1500,.2,.07,1.35*k);this.golpe(3300,.13,.34,1.42*k,null,1900);
    }else if(p==='corredera'){
      this.golpe(2500,.13,.32*k,0,null,1700,.02);this.golpe(880,.1,1.6*k,.1*k,null,700,.2,2);
      this.golpe(146,.27,.11,1.75*k,'sine',90);this.golpe(1900,.13,.06,1.75*k);
    }else{
      // Encajable: desbloqueo, motor eléctrico y cierre hermético.
      const talgo=p==='talgo',f=talgo?210:290;
      this.golpe(1700,.13,.05);this.golpe(190,.16,.08,0,'sine',120);
      this.golpe(f,.055,1.9*k,.12*k,'sawtooth',abrir?f*1.28:f*.82,.25);this.golpe(1250,.055,1.85*k,.14*k,null,abrir?1700:950,.3,2.4);
      const fin=2.15*k;this.golpe(talgo?92:112,.32,.14,fin,'sine',58);this.golpe(talgo?900:1300,.13,.07,fin);
      if(!abrir)this.golpe(3600,.1,.42,fin+.06,null,2100,.03);
    }
  }
  pantografo(sube,ritmo=1){
    const recio=this.e.panto==='recio',k=1/Math.sqrt(ritmo),dur=(recio?4.6:6)*k;if(!this.e.panto)return;
    if(sube){
      this.golpe(3700,.13,.5,0,null,2600,.02);this.golpe(1900,.035,dur,.2,null,2700,.6,1.4);
      if(recio)for(let i=0;i<5;i++)this.golpe(azar(700,1300),.07,.04,.5+i*dur/6);
      // La mesilla toca el hilo: golpe metálico, chispa y arranque del convertidor.
      this.golpe(1180,.16,.5,dur,'triangle',1150);this.golpe(2940,.07,.36,dur,'sine');this.golpe(6200,.22,.09,dur+.015);this.golpe(5400,.13,.06,dur+.13);
      this.golpe(105,.32,.11,dur+.7,'sine',64);this.golpe(1500,.16,.06,dur+.7);
      this.enciende=this.ctx.currentTime+dur+.8;
    }else{
      this.golpe(120,.3,.1,0,'sine',70);this.golpe(1600,.15,.05);this.golpe(6000,.2,.12,.12);
      this.golpe(3200,.18,1.7*k,.2,null,1300,.03);this.golpe(170,.3,.18,2*k,'sine',95);this.golpe(980,.13,.24,2*k,'triangle');
    }
  }
  soltarFreno(){this.golpe(this.e.aire==='piston'?2300:3300,.2,this.e.aire==='piston'?1.35:.8,0,null,900,.03);this.golpe(155,.15,.09,.05,'sine',100)}
  apretarFreno(){this.golpe(2700,.14,.55,.1,null,1500,.02);this.golpe(82,.2,.2,0,'sine',50)}
  comprimir(){
    // De tornillo, continuo; de pistón, traqueteo.
    const seg=azar(6,11),p=this.e.aire==='piston';
    if(p)for(let t=0;t<seg;t+=.098){this.golpe(azar(105,120),.085,.07,t,'sine',68);if(t*10%2<1)this.golpe(1450,.022,.03,t+.03)}
    else{this.golpe(196,.05,seg,0,'sawtooth',204,.8);this.golpe(2050,.024,seg,0,null,2150,.8,3)}
    this.golpe(4100,.18,.5,seg+.05,null,2300,.01);this.compresor=this.ctx.currentTime+seg+azar(25,65);
  }
  // s: {v km/h, a m/s², tension 0..1, electrico, ritmo, vol, pan, dentro}
  tick(s){
    const c=this.ctx,now=c.currentTime,e=this.e,tr=e.traccion,v=Math.max(0,s.v),x=clamp(Math.abs(s.a||0)/.5,0,1.3),dies=this.dies&&(!e.panto||!s.electrico);
    const vivo=(s.tension??1)>.92&&now>(this.enciende||0)||dies?1:0;
    this.va(this.g.gain,s.vol,.12);this.va(this.eq.frequency,s.dentro?760:clamp(16000*s.brillo,900,16000),.15);if(this.pan)this.va(this.pan.pan,clamp(s.pan,-1,1),.12);
    const carga=v>.15&&vivo&&!dies?x:0,arranque=clamp(v/2,0,1);
    if(tr.tipo==='inversor'){
      const fm=v*tr.k,[,modo,n]=tr.marchas.find(m=>v<m[0])||tr.marchas.at(-1),vol=carga*arranque*(tr.bronco?.085:.055)*clamp(1.35-v/190,.35,1);
      const p=modo==='a'?n*(.8+.4*clamp(v/60,0,1)):Math.max(40,n*fm);
      this.poner(this.osc[0],Math.abs(p-3*fm)||n,vol,.05);this.poner(this.osc[1],p+3*fm,vol*.9,.05);
      this.poner(this.osc[2],2*p+fm,vol*.55,.05);this.poner(this.osc[3],6*fm,vol*(modo==='s'?.5:.12),.05);
      this.va(this.tono.frequency,tr.bronco?2300:3800);
    }else if(tr.tipo==='tiristor'){
      const fm=v*tr.k;this.poner(this.osc[0],v<18?100:6*fm,carga*arranque*.075);this.poner(this.osc[1],v<18?300:12*fm,carga*arranque*.03);this.va(this.tono.frequency,900+v*9);
    }else if(tr.tipo==='chopper'){
      const vol=carga*.06*clamp(1.2-v/85,.12,1);this.poner(this.osc[0],tr.f,vol);this.poner(this.osc[1],tr.f*2,vol*1.3);this.va(this.tono.frequency,1500);
    }else if(tr.tipo==='reostato'){
      this.poner(this.osc[0],30+v*1.7,carga*.09);
      // Árbol de levas: un contactor por escalón mientras acelera.
      if(s.a>.1&&v>.3&&v<46&&now>this.muesca){this.golpe(azar(1050,1300),.17,.045);this.golpe(135,.2,.06,0,'sine',85);this.muesca=now+azar(.55,.95)/s.ritmo}
    }
    this.poner(this.motor,28+v*1.9,(carga*.5+.25)*clamp(v/45,0,1)*.075);
    this.poner(this.engrane,e.dientes*v,clamp(v/55,0,1)*(.02+carga*.026)*clamp(1.3-v/260,.3,1));
    const c25=s.tensionKV===3?.25:1;
    this.poner(this.red,null,vivo&&!dies?.05*c25:0);this.poner(this.red2,null,vivo&&!dies?(tr.tipo==='reostato'?.03:.011)*(1+(1-c25)):0,.35);
    this.va(this.vent.v.gain,vivo?.11*e.clima*(1+carga*.6):0,.8);this.va(this.vent.e.frequency,560+carga*330,1);
    this.va(this.rueda.v.gain,clamp(v/62,0,1.4)*.42,.12);this.va(this.rueda.e.frequency,240+v*9,.12);
    // Zapatas y discos cantan al final de la frenada.
    const canta=s.a<-.08&&v>1.2&&v<17?Math.sin(Math.PI*clamp((v-1.2)/15.8,0,1)):0;
    this.va(this.chirrido.v.gain,canta*(e.aire==='piston'?.62:.27),.1);this.va(this.chirrido.e.frequency,(e.aire==='piston'?2350:3300)+v*16,.1);
    if(this.dies){
      const d=e.diesel,genera=tr.tipo==='electrodiesel'||e.panto,pide=s.a>.05&&v>.05?1:0;
      const rpm=dies?d.min+(d.max-d.min)*(pide?genera?.82:clamp(.55+v/130,.5,.95):v>8?.12:0):d.min;
      this.dies.rpm+=(rpm-this.dies.rpm)*(genera?.045:.075);
      this.va(this.dies.s.playbackRate,this.dies.rpm/this.dies.ref,.12);this.va(this.dies.v.gain,dies?.34+.3*(this.dies.rpm-d.min)/(d.max-d.min):0,.3);
      this.poner(this.turbo,900+this.dies.rpm*1.6,dies?.018*clamp((this.dies.rpm-d.min)/(d.max-d.min),0,1):0,.3);
    }
    if(vivo&&now>this.compresor&&v<3&&s.vol>.05)this.comprimir();
    this.v=v;
  }
  fin(){const t=this.ctx.currentTime;this.g.gain.setTargetAtTime(0,t,.12);for(const n of this.vivos)try{n.stop(t+.8)}catch{}setTimeout(()=>{(this.pan||this.eq).disconnect()},1000)}
}
// Reparto: suenan como mucho los cuatro trenes más cercanos al oído.
export class CoroTrenes{
  constructor(ctx,salida,ruido){Object.assign(this,{ctx,salida,ruido});this.voces=new Map()}
  calla(){for(const x of this.voces.values())x.voz.fin();this.voces.clear()}
  tick(escena,abordo=null){
    if(abordo){
      // Viaje largo: solo el propio tren, oído desde dentro.
      const k='viaje|'+abordo.modelo;for(const [q,x] of this.voces)if(q!==k){x.voz.fin();this.voces.delete(q)}
      let x=this.voces.get(k);if(!x)this.voces.set(k,x={voz:new VozTren(this.ctx,this.salida,this.ruido,abordo.modelo),v:abordo.v,t:this.ctx.currentTime,a:0,puerta:abordo.puertas});
      const t=this.ctx.currentTime,dt=t-x.t;if(dt>.02){x.a+=(clamp((abordo.v-x.v)/3.6/dt,-1,1)-x.a)*.35;x.v=abordo.v;x.t=t}
      if((x.puerta>.03)!==(abordo.puertas>.03))x.voz.puertas(abordo.puertas>x.puerta);x.puerta=abordo.puertas;
      x.voz.tick({v:abordo.v,a:x.a,tension:1,electrico:abordo.electrico,ritmo:1,vol:.5,brillo:1,pan:0,dentro:abordo.dentro});return;
    }
    const {ojo,derecha,trenes,ritmo,dentro}=escena,cerca=[];
    for(const t of trenes){
      const z=clamp(ojo[2],t.z,t.z+t.largo),dx=t.x-ojo[0],dy=t.y+1.5-ojo[1],dz=z-ojo[2],d=Math.hypot(dx,dy,dz);
      if(d>130&&!this.voces.has(t.clave)||d>160)continue;
      const planta=Math.abs(dy)>4.5?.3:1,vol=dentro===t.clave?.62:planta*Math.min(1,8/(5+d))*(dentro?.4:1);
      cerca.push({t,d,vol,pan:clamp((dx*derecha[0]+dz*derecha[2])/Math.max(6,d),-1,1)*.8});
    }
    cerca.sort((a,b)=>a.d-b.d).splice(4);
    const siguen=new Set(cerca.map(q=>q.t.clave));
    for(const [k,x] of this.voces)if(!siguen.has(k)){x.voz.fin();this.voces.delete(k)}
    for(const {t,d,vol,pan} of cerca){
      let x=this.voces.get(t.clave);
      if(!x)this.voces.set(t.clave,x={voz:new VozTren(this.ctx,this.salida,this.ruido,t.modelo),puerta:t.puertas,panto:t.panto,falta:t.falta,v:t.v});
      const {voz}=x;
      voz.tick({v:t.v,a:t.a,tension:t.panto,electrico:t.electrico,tensionKV:t.kv,ritmo,vol,pan,brillo:clamp(1.2-d/110,.12,1),dentro:!!dentro});
      if(x.puerta<=0&&t.puertas>0)voz.puertas(true,ritmo);else if(x.puerta>=1&&t.puertas<1)voz.puertas(false,ritmo);
      if(t.panto>x.panto&&!x.subiendo){voz.pantografo(true,ritmo);x.subiendo=true}else if(t.panto<x.panto&&!x.bajando){voz.pantografo(false,ritmo);x.bajando=true}
      if(t.panto===x.panto)x.subiendo=x.bajando=false;
      if(x.falta>8&&t.falta<=8&&t.falta>4&&t.conPuertas)voz.aviso((t.falta-4)/ritmo);
      if(x.falta>1.2&&t.falta<=1.2&&t.falta>-3)voz.soltarFreno();
      if(x.v>.6&&t.v<=.6)voz.apretarFreno();
      Object.assign(x,{puerta:t.puertas,panto:t.panto,falta:t.falta,v:t.v});
    }
  }
}
