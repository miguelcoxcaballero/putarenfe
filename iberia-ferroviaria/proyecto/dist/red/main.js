import {precalienta} from './aparicion.js';
import {landInfo} from './terrenos.js';
import {arranca,huboCaida} from '../complementos/memoria.js';
import {titleScreen,scenarioPicker,liveCover} from './portada.js';
import {scenario,SPEEDS} from './campanas.js';
import {Catalogue,addDays,daysBetween} from './catalogo.js';
import {file,clamp,coordinates,project,unproject,lengths,pointAt} from './geo.js';
import {marquesina,cabeceras} from './piezas.js';
import {newBrand,poster,brandImage,STOCK,setEra} from './material.js';
import {Atlas,STYLE_DEFAULT} from './atlas.js';
import {Simulation,parseSave,PAYLOAD} from './partida.js';
import {Traffic} from './circulacion.js';
import {prefs,savePrefs,Archive,makeId,oldSave} from './memoria.js';
import {dashboard,widgets,viewport,navActive,groupTabs,dock,speedsPanel,helpPanel,preferencesPanel,atlasSources,creditsPanel,calendarPanel,menuPanel,layersPanel} from './cabina.js';
import {$,$$,web,icon,esc,prosa,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,saveFile,enterImage,PhotoLibrary,distanceLabel} from './ui.js';
import * as places from './paradas.js';
import * as services from './lineas.js';
import * as journeys from './viajes.js';
import * as connections from './combinaciones.js';
import * as rail from './proyectos.js';
import * as design from './trazado.js';
import * as company from './empresa.js';
import * as press from './prensa.js';
import {Titulares} from './titular.js';
import * as market from './trenespop.js';
import {GRANDES} from './ventanas.js';
import * as direction from './direccion.js';
import * as dispatch from './control.js';
import * as council from './consejo.js';
import * as rivalry from './competencia.js';
import * as audio from './sonido.js';
import * as tableta from './tableta.js';
import {abreCarga,precarga,preparaFaja} from './carga.js';

const modules=[places,services,journeys,connections,design,rail,company,market,press,audio,direction,council,dispatch,rivalry,tableta];
const panels=Object.assign({layers:layersPanel},...modules.map(m=>m.panels||{}));
const actions=Object.assign({},...modules.map(m=>m.actions||{}));
const small=()=>innerWidth<=720;
// Ficha inferior: todo teléfono en vertical, también cuando el teclado encoge la página.
const sheetBelow=()=>small()&&(innerHeight>490||innerWidth<540);
const escAttr=x=>CSS.escape(String(x));
const textInput=el=>el?.matches('input,textarea,select,[contenteditable]');
const opening=()=>!!$('.opening');
const now=()=>performance.now();
const focusable='input:not([type=hidden]):not(:disabled),button:not(:disabled),a[href],select:not(:disabled),textarea:not(:disabled)';
const idle=fn=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:1600}):setTimeout(fn,100);
const focusInput=selector=>$(selector)?.focus({preventScroll:true});
const nextFrame=()=>new Promise(requestAnimationFrame);
function camera(view){
  const valid=view&&view.region==='peninsula'&&['x','y','scale','pitch','bearing'].every(k=>Number.isFinite(view[k]));
  if(!valid||Math.abs(view.x)>3500||view.y>0||view.y< -7000||view.scale<=0)return null;
  const {region,x,y,scale,pitch,bearing}=view;
  return {region,x,y,scale,pitch,bearing,cxRatio:.5,cyRatio:.49};
}
class Iberia{
  constructor(){
    this.root=$('#root');this.overlay=$('#overlay');this.pref=prefs();
    this.archive=new Archive();this.photos=new PhotoLibrary();
    this.day=this.archive.latest?.date||'2026-03-16';
    this.launch={id:'today',company:'ten fe',teach:true,difficulty:'standard',startYear:2027};
    this.session=0;this.modalName='';this.sessionKey='';this.reset();
    audio.arranque?.(this);
    arranca();this.bind();this.title();
    this.archive.pending.then(()=>{
      if(opening()&&!this.modalName&&this.archive.latest&&$('.opening-play')?.dataset.do!=='resume'){
        this.day=this.archive.latest.date;this.title();
      }
    });
    this.photos.load();
    idle(()=>this.catalogue().catch(()=>{}));
  }
  reset(){
    this.speed=1;this.previous=1;this.lastShown=null;this.lastPaint=0;this.dayStart=0;
    this.page=null;this.history=[];this.folded=false;this.expanded=false;
    this.sim=null;this.s=null;this.traffic=null;this.atlas=null;this.focus={};
    this.line=null;this.work=null;this.follow=null;this.schedule=null;this.viewer=null;
    this.playback=null;this.lastDate='';this.ready=false;this.engine='';this.eventsShown=0;
    this.fresh=false;this.focusedUnit=null;this.monthLast='';this.lastMinute=-1;
    this.preview=false;this.dirty=false;this.skip=null;
  }
  get active(){return !!this.sim}
  get mobile(){return small()}
  get time(){return this.playback?.t??this.s.minute}
  async catalogue(){
    if(!this.catPromise)this.catPromise=Catalogue.load().then(cat=>this.cat=cat).catch(e=>{this.catPromise=null;throw e});
    return this.catPromise;
  }
  title(){
    this.root.className='start';
    this.root.innerHTML=titleScreen({day:this.day,owned:this.archive.latest,music:this.pref.sound,hadLegacy:oldSave()});
    setEra(this.day);liveCover();
    document.title='Iberia Ferroviaria';
    setTimeout(()=>{if(!this.carga)precarga(this.day)},60);
  }
  async start({scenario:config=null,save=null,copy=false,raw=null,preview=null}={}){
    const token=++this.session;
    if(this.ready)await this.save();
    if(token!==this.session)return;
    this.clean();this.reset();
    const fichaGuardada=save?this.archive.list.find(r=>r.id===save):null,dia0=config?.date||config?.day||(save||raw?fichaGuardada?.date:this.launch?.date)||this.day;
    const carga=this.carga=abreCarga(this.overlay,{volumen:this.pref.sound?(this.pref.effects??.55)*1.1:0,nombre:fichaGuardada?.name||config?.name||(save||raw?'Tu red':this.launch?.name)||'Iberia Ferroviaria',fecha:dia0?date(dia0):'',iso:dia0||'2027-01-01',paso:preview==='stations'?'Abriendo las estaciones':preview==='schedules'?'Cargando los horarios':save||raw?'Recuperando tu red':'Leyendo los horarios de 1.502 estaciones'});
    this.modalName='loading';
    this.root.inert=true;
    try{
      await carga.visible();if(this.session!==token)return;
      const data=await Promise.all([this.catalogue().then(c=>{carga.avanza(.34,'Poniendo los trenes en hora');return c}),save?this.archive.read(save):raw]);
      await carga.respira();
      if(this.session!==token)return;
      const [cat,json]=data;
      const sim=json?new Simulation(cat,parseSave(json,cat)):Simulation.start(cat,config||{...this.launch,id:'today'});
      if(this.session!==token)return;
      this.sim=sim;this.s=sim.s;this.traffic=new Traffic(sim);
      carga.avanza(.52,'Levantando el relieve de España');await carga.respira();if(this.session!==token)return;
      this.sessionKey=save&&!copy?save:makeId();
      this.preview=preview;this.fresh=!json;
      this.dayStart=sim.s.ridersAtDawn??sim.s.all.riders;
      this.s.ridersAtDawn=this.dayStart;
      this.root.className='game';
      this.root.innerHTML=dashboard(this);
      if(preview)this.speed=0;
      const atlas=this.atlas=new Atlas($('#atlas'),cat,this.pref,{
        view:cam=>viewport(this,cam),
        select:(item,pt,e)=>this.run(()=>this.select(item,pt,e)),
        visit:(station,mode)=>{if(!this.viewer&&!this.modalName)this.run(()=>places.visit(this,station.id,mode))},
        engine:name=>{this.engine=name},
        manual:()=>this.stopFollow(),
        obstacles:()=>this.blockers(),
        tooltip:(item,point)=>this.tooltip(item,point),
        pointer:(p,z)=>{rail.pointer?.(this,p,z)},
        region:()=>{this.data()},
        settle:()=>{this.updateMarkers();rail.onSettle?.(this)}
      });
      this.bounds();this.data();atlas.setMinute(sim.s.minute);
      for(const module of modules)module.init?.(this);
      await atlas.open(camera(sim.s.view),p=>carga.avanza(.6+.34*p,p>.5?'Tendiendo las vías':''));
      if(this.session!==token)return;
      atlas.draw();await carga.fin();
      if(this.session!==token)return;
      this.carga=null;this.modalName='';this.overlay.replaceChildren();this.root.inert=false;
      this.ready=true;
      precalienta(atlas);setTimeout(preparaFaja,2500);
      this.lastFrame=now();this.lastMinute=-1;this.lastDate=sim.s.date;
      this.lastTick=0;this.lastPaint=0;this.lastAutosave=now();
      this.update(true);atlas.draw();this.frame=requestAnimationFrame(t=>this.loop(t));
      this.day=sim.s.date;
      document.title=sim.s.name+', Iberia Ferroviaria';
      if(preview==='stations')this.open('stations','',{tab:'plans'});
      else if(preview==='schedules')this.open('schedules');
      else{
        if(!json){
          if(['pajares','history','basque'].includes(sim.s.scenario)){
            const ids=sim.s.scenario==='basque'?['vit','bil','don']:sim.s.scenario==='pajares'?['leo','ovi','gij']:['mad','vll','bur','leo','ovi'];
            atlas.fit(ids.map(k=>cat.node(k)).filter(Boolean).map(coordinates),{padding:105,pitch:.6});
          }
          if(sim.s.scenario==='brand')notice('Faltan 18 minutos para el cambio de imagen.','news','calendar','Calendario',7700);
          if(sim.s.scenario==='empty'||sim.s.scenario==='free')this.open('lines');
        }
        await this.save();
      }
      if(huboCaida())notice('El navegador se quedó sin memoria la última vez. Las estaciones se abrirán con gráficos más ligeros.','info','settings','Ajustes',9000);
      if(!this.page)$('#atlas')?.focus({preventScroll:true});
    }catch(error){
      if(this.session!==token)return;
      console.error(error);
      this.clean();this.reset();this.title();
      this.modal('failed','No se ha podido abrir',`<div class="stack">${blurb(error.message,'triangle-alert','warn')}<p>Comprueba que se han descargado los datos. Puedes probar el modo ligero en Ajustes.</p><div class="actions">${btn('settings','Ajustes','settings-2')}${btn('close-modal','Volver al menú','arrow-left','','primary')}</div></div>`);
    }
  }
  clean(){
    this.carga?.corta();this.carga=null;
    cancelAnimationFrame(this.frame);this.frame=0;this.closeViewer?.({depart:true});
    this.saveTimer&&clearTimeout(this.saveTimer);
    this.closeFloat();this.dismiss();this.atlas?.dispose();
    if(this.sim)for(const m of modules)m.dispose?.(this);
    this.root.inert=false;$('#notices').replaceChildren();
  }
  async home(){
    if(this.active&&this.ready){this.day=this.s.date;await this.save()}
    this.session++;this.clean();this.reset();this.title();
  }
  async save(manual=false){
    if(!this.ready||this.preview&&!manual)return false;
    if(this.preview)this.preview=false;
    const token=this.session;
    this.s.view=this.atlas.state();
    this.lastAutosave=now();this.dirty=false;
    try{
      await this.archive.write(this.sessionKey,this.s);
      if(manual&&this.session===token)notice('Partida guardada.','save');
      return true;
    }catch(e){this.fail(e);return false}
  }
  laterSave(){
    if(!this.active||this.preview||!this.ready)return;
    this.dirty=true;
    clearTimeout(this.saveTimer);this.saveTimer=setTimeout(()=>{if(this.dirty)this.save()},950);
  }
  claim(){
    if(this.preview){this.preview=false;this.setSpeed(1);this.laterSave();notice('Esta partida ya se guarda en tu navegador.','save')}
  }
  async duplicate(title){
    const id=makeId();this.s.view=this.atlas.state();
    await this.archive.write(id,this.s,String(title).trim().slice(0,60)||this.s.name,true);
    this.saves();notice('Se ha creado una copia de la partida.','save');
  }
  saves(){this.modal('saves','Partidas guardadas',this.archive.screen(this.ready),'medium')}
  scenario(){this.modal('scenarios','Nueva partida',scenarioPicker(this.launch),'wide',{keep:true})}
  modal(name,title,content,width='',opts={}){
    // Desde la pausa se puede abrir otra partida: su pantalla de carga se va preparando.
    if(name==='game-menu'||name==='saves')precarga(this.day);
    const previous=name===this.modalName&&opts.keep?$('.modal-body',this.overlay):null;
    const scroll=previous?.scrollTop||0,otra=name===this.modalName;
    this.closeFloat();this.modalName=name;this.confirmSound=opts.confirmSound||'';
    this.modalCancel=opts.cancel||null;this.modalSubmit=opts.submit||null;
    this.returnFocus=this.returnFocus?.isConnected?this.returnFocus:document.activeElement;
    this.root.inert=true;
    this.overlay.innerHTML=`<div class="scrim" data-bg="close">
      <section class="modal modal-${name} ${width}${otra?' still':''}" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
        ${width==='pop'?`<header class="modal-header"><h2 id="modal-heading">${esc(prosa(title))}</h2>${ib('close-modal','Cerrar','x','','close')}</header>`:(cabeceras.get(name)||marquesina)(name,prosa(title),{id:'modal-heading',botones:ib('close-modal','Cerrar','x','','close'),cerrar:ib('close-modal','Cerrar','x','','close'),g:this})}
        <div class="modal-body">${prosa(content)}</div>
      </section></div>`;
    const body=$('.modal-body');if(body)body.scrollTop=scroll;
    focusInput(opts.focus||'.modal .close');
    this.lastFrame=now();
  }
  ask(title,message,caption,submit,destructive=false,confirmSound=''){
    this.modal('confirm',title,`<div class="stack"><p>${esc(message)}</p>
      <div class="actions even">${btn('close-modal','Cancelar')}${btn('confirm',caption,'','','tall '+(destructive?'danger':'primary'))}</div></div>`,'slim',{submit,confirmSound});
  }
  dismiss(){
    const closing=this.modalName,after=this.modalCancel;
    this.overlay.replaceChildren();this.root.inert=false;
    this.modalName='';this.confirmSound='';this.modalSubmit=this.modalCancel=null;this.lastFrame=now();
    if(this.returnFocus?.isConnected)this.returnFocus.focus?.({preventScroll:true});
    this.returnFocus=null;
    if(closing==='paper')press.leave?.(this);
    if(this.active&&this.ready)widgets(this,true);
    return after;
  }
  closeModal(){
    if(this.modalName==='loading'){this.session++;this.clean();this.reset();this.title();return}
    const fn=this.dismiss();fn?.();
  }
  closeFloat(){const n=$('#floater');if(n){n.hidden=true;n.replaceChildren()}}
  floating(html){
    const n=$('#floater');if(!n)return;
    if(!n.hidden){this.closeFloat();return}
    n.hidden=false;n.innerHTML=prosa(html);
  }
  setSpeed(level){
    if(!this.sim)return;
    level=clamp(Math.trunc(+level||0),0,SPEEDS.length-1);
    if(this.playback&&level>3)level=3;
    this.speed=level;
    if(this.speed)this.previous=level;
    this.lastFrame=now();widgets(this);this.closeFloat();
  }
  async advance(day){
    if(!this.ready||this.skip)return;
    const diff=daysBetween(this.s.date,day);
    if(!Number.isFinite(diff)||diff<1||diff>3650)throw Error('Elige una fecha futura a un máximo de diez años.');
    this.dismiss();this.setSpeed(0);this.stopFollow();this.stopPlayback();
    const token=this.session,large=diff>75;
    const expired=()=>{const {caducados,vencidos}=this.sim.purpose.estado().cuenta;return caducados+vencidos};
    const before=expired();
    this.skip=day;
    if(large){
      this.overlay.innerHTML=progress('Avanzando hasta '+date(day),'Simulando los horarios y las obras…',true);
      this.modalName='skip';this.root.inert=true;
      await nextFrame();
    }
    try{
      const first=this.s.date;
      while(this.skip&&this.s.date<day&&token===this.session){
        const end=daysBetween(this.s.date,day)>74?addDays(this.s.date,74):day;
        this.sim.to(end,480,{haltBrand:true});
        if(this.s.date==='2027-01-01'&&first<this.s.date)break;
        this.sim.events=this.sim.events.filter(e=>e.key!=='month');
        if(large&&this.s.date<day){
          const n=$('.loading>span');
          setText(n,date(this.s.date,'long')+', '+num(this.s.all.riders)+' viajeros');
          await nextFrame();
        }
      }
    }finally{
      this.skip=null;if(this.modalName==='skip')this.dismiss();
      if(token===this.session){
        this.update(true);this.render(true);this.save();
        if(!this.modalName)notice('Llegada al '+date(this.s.date,'long')+'.','ok');
        const lost=expired()-before;
        if(lost>0)notice(lost===1?'Ha vencido un asunto del buzón durante el salto.':'Han vencido '+lost+' asuntos del buzón durante el salto.','warn','commissions','Buzón',9500);
      }
    }
  }
  setMap(patch){
    Object.assign(this.pref.map,patch);savePrefs(this.pref);
    if(this.atlas){this.atlas.setStyle(patch);if(['people','access'].includes(patch.layer))this.data();this.updateMarkers()}
    if(patch.layer&&sheetBelow()&&['layers','territory'].includes(this.page?.kind)){
      this.expanded=false;this.folded=true;
    }
    if(this.page?.kind==='layers')this.render(true);
  }
  updatePreference(name,value){
    this.pref[name]=value;savePrefs(this.pref);
    if(name==='online'&&this.atlas){
      this.atlas.opts.online=value;this.atlas.surface.opts.online=value;
      if(value)this.atlas.loadDetails();
    }
    if(name==='sound'||['music','speech','effects'].includes(name))audio.refresh?.(this);
    if(name==='reference')this.updateMarkers();
    if(this.ready)widgets(this);
  }
  fail(error){
    if(error?.name==='AbortError')return;
    if(error instanceof TypeError||error instanceof ReferenceError)console.error(error);
    notice(error?.message||String(error),'warn','','',6100);
  }
  run(fn){
    try{const res=fn();if(res?.then)res.catch(e=>this.fail(e));return res}
    catch(e){this.fail(e)}
  }
  blockers(){
    if(!this.ready&&!this.atlas)return [];
    return $$('.left-top,.right-top,.dock,.transport,.side-tools,.coach-zone,#sheet:not([hidden]),.tab-saliente,.more-map,#map-legend,#inset').flatMap(n=>{
      const r=n.getBoundingClientRect();return r.width&&r.height?[[r.left-3,r.top-3,r.width+6,r.height+6]]:[];
    });
  }
  bounds(){
    if(!this.atlas)return;
    const r=$('#sheet')?.getBoundingClientRect();
    const visible=r&&r.width>0&&!$('#sheet').classList.contains('grande')&&!$('#sheet').closest('#tableta');
    const lower=sheetBelow();
    this.atlas.setMargin({left:visible&&!lower?r.right+8:0,top:small()?56:73,bottom:visible&&lower?innerHeight-r.top+6:small()&&!visible?104:96,right:small()?22:57});
    const {cam}=this.atlas;
    if(small()&&!this.expanded&&!this.atlas.animation&&cam.resting&&Math.abs(cam.cyRatio-cam.home(true).cyRatio)>.02)this.atlas.home();
  }
  data(){
    if(!this.sim||!this.atlas)return;
    const {sim,s}=this,activity=new Map();
    for(const l of sim.ops.list){
      if(!l.plan.ok||l.paused||l.blocked)continue;
      for(const k of l.plan.stops){
        const n=this.cat.node(k.id,s);if(n)activity.set(n.id,l.color);
        if(n?.city)activity.set(n.city,l.color);
        if(n?.town&&!n.cargo)activity.set(n.town,l.color);
      }
    }
    if(['people','access'].includes(this.atlas.style.layer)&&sim.purposePlan!==sim.revision)sim.insight();
    this.atlas.setData({s,net:sim.net,services:this.playback?.ref?[]:sim.ops.list,works:sim.works,region:sim.purpose.region,activity,focus:this.focus});
  }
  describeWork(part){
    return (part.type===1?'Túnel':'Viaducto')+', '+distanceLabel(part.length,2);
  }
  showWork(pts,part){
    const cum=lengths(pts);
    this.atlas.marker={point:pointAt(pts,cum,cum.at(-1)*.5),label:this.describeWork(part)};
    this.atlas.fit(pts,{maxScale:165,pitch:.93});
  }
  tooltip(item,point){
    if(item?.type==='civil'&&this.work?.adding!=='via'){
      const s=item.part;
      return this.describeWork(s)+'\\nPK '+num(s.from,2)+' – '+num(s.to,2)+', '+num(s.max)+' m de '+(s.type===1?'cobertura':'altura');
    }
    if(item?.type==='population'){
      const q=item.cluster,t=q.n===1?q.name:'Zona de '+q.name+', '+num(q.n)+' núcleos';
      return t+', '+num(q.total)+' hab.\n'+(this.atlas.style.layer==='people'?'Tendencia anual '+(q.growth>0?'+':'')+num(q.growth,2)+' %':'Acceso al tren '+num(q.access)+'/100');
    }
    if(item?.type==='train')return item.unit.label+', '+(item.unit.ref?'Horario real':'Tu tren')+'\n'+num(item.unit.position.kmh||0)+' km/h';
    if(item?.type==='job')return item.job.name+', '+pct(item.job.progress);
    if(item?.type==='service')return item.service.name+', '+item.service.count+' salidas por sentido';
    if(item?.node){
      const n=item.node;
      if(this.focus.planning)return 'Añadir '+n.name;
      if(n.cargo)return n.name+', terminal de mercancías';
      if(n.plan)return n.name+', estación 3D';
      if(n.kind==='city')return n.name+', '+num(n.stations.length)+' estaciones';
      return n.name;
    }
    if(this.page?.kind==='build')return design.tooltip?.(this,point);
    return '';
  }
  select(item,pt,e){
    this.closeFloat();
    if(this.viewer||this.modalName)return;
    if(item?.type==='civil'&&this.work?.adding!=='via')return this.showWork(item.points,item.part);
    if(this.page?.kind==='build')return design.tap(this,item,pt,e);
    if(this.page?.kind==='editor')return services.tap(this,item,pt,e);
    if(item?.type==='population'){
      if(item.cluster.n>1)return this.atlas.center(item.point,Math.max(7,this.atlas.cam.scale*3.1));
      return this.open('town',item.id,{focus:false,reset:true});
    }
    if(item?.type==='train')return this.do('trip',item.unit.id);
    if(item?.type==='place'||item?.node)return this.open('place',item.node?.id||item.id,{focus:false,reset:true});
    if(item?.type==='job')return this.do('project',item.id);
    if(item?.type==='service')return this.do('line',item.id);
    if(item?.type)return this.do(item.type,item.id);
    if(this.page)this.closePage();
  }
  open(kind,id='',opts={}){
    if(!this.sim||!panels[kind])return;
    this.closeFloat();if(this.modalName)this.dismiss();
    const last=this.page;
    if(opts.reset)this.history=[];
    else if(last&&!opts.replace&&(kind!==last.kind||last.id!==id)){
      this.history.push({...last,scroll:$('.panel-body')?.scrollTop||0});
      if(this.history.length>12)this.history.shift();
    }
    if(last?.kind!==kind||last?.id!==id)this.atlas.marker=null;
    if(last?.kind!==kind){
      this.stopFollow();
      if(this.playback)this.stopPlayback();
      for(const m of modules)m.leavePanel?.(this,last?.kind,kind);
    }
    this.page={kind,id,...opts};
    this.expanded=this.folded=false;
    this.render(false,true);
    if(this.page?.scroll&&$('.panel-body'))$('.panel-body').scrollTop=this.page.scroll;
  }
  back(){
    if(!this.history.length){this.closePage();return}
    const page=this.history.pop();
    this.open(page.kind,page.id,{...page,focus:false,replace:true,reset:false});
  }
  closePage(){
    if(!this.page)return;
    this.closeFloat();this.stopFollow();this.stopPlayback();
    for(const m of modules)m.leavePanel?.(this,this.page.kind,'');
    this.atlas.marker=null;
    this.history=[];this.page=null;this.focus={};this.expanded=false;this.folded=false;
    const sheet=$('#sheet');sheet.hidden=true;sheet.className='sheet';sheet.replaceChildren();
    navActive(this);this.bounds();this.data();this.updateMarkers();
    $('#atlas')?.focus({preventScroll:true});
  }
  render(keep=true,enter=false){
    if(!this.ready||!this.page)return;
    const sheet=$('#sheet'),p=this.page;
    const fn=panels[p.kind];
    const old=keep?$('.panel-body',sheet):null;
    const scroll=old?.scrollTop||0,act=document.activeElement;
    const selection=old?.contains(act)&&act.id&&textInput(act)?{id:act.id,start:act.selectionStart,end:act.selectionEnd}:null;
    const model=fn(this,p);
    if(!model){this.closePage();return}
    const {title,head='',content,footer='',focus={},overline='',cover=false,editing=false,fit,after}=model;
    this.focus=focus;this.focusedUnit=focus.unit||null;
    const grande=GRANDES.has(p.kind);
    sheet.className='sheet panel-'+p.kind+(grande?' grande'+(enter&&!sheet.classList.contains('grande')?' entra':''):'')+(cover?' cover':'')+(editing?' editing':'')+(this.expanded?' expanded':'');
    sheet.hidden=false;sheet.setAttribute('aria-label',title);
    const cabecera=cabeceras.get(p.kind)||marquesina,cerrar=ib('close-panel','Cerrar','x','','close'),antes=this.history.length?ib('back','Atrás','arrow-left','','before'):'',
      plegar=ib('fold',this.folded?'Abrir ficha':'Recoger ficha',this.folded?'chevron-up':'chevron-down','','sheet-handle small');
    sheet.innerHTML=`<button class="sheet-grip" title="${this.expanded?'Reducir':'Ampliar'} ficha" aria-label="${this.expanded?'Reducir':'Ampliar'} ficha" data-do="expand" aria-expanded="${!!this.expanded}"></button>
      ${cabecera(p.kind,prosa(title),{sobre:prosa(overline),antes,botones:prosa(head)+plegar+cerrar,extra:prosa(head),plegar,cerrar,pestanas:groupTabs(p.kind),g:this,p})}
      <div class="panel-body">${prosa(content)}</div><div class="panel-foot">${prosa(footer)}</div>`;
    navActive(this);
    if(scroll)$('.panel-body',sheet).scrollTop=scroll;
    if(selection){
      const n=document.getElementById(selection.id);
      if(n){n.focus({preventScroll:true});if(selection.start!==null)n.setSelectionRange?.(selection.start,selection.end)}
    }
    this.bounds();this.data();this.updateMarkers();
    if(enter&&p.focus!==false)fit?.(this,p);
    after?.(this,p,enter);
  }
  stopFollow(){
    if(this.follow){this.follow=null;$('#follow-info').hidden=true;setText($('#follow-info'),'');journeys.followChanged?.(this)}
  }
  stopPlayback(){
    if(!this.playback)return;
    const v=this.playback.previous;
    this.playback=null;this.setSpeed(v);this.stopFollow();this.data();
  }
  updateMarkers(){
    if(!this.ready||!this.atlas||this.viewer)return;
    const cam=this.atlas.cam,t=this.time,select=this.follow||this.focus?.unit;
    const units=this.traffic.visible(cam,{select,playback:!!this.playback,reference:this.pref.reference,
      day:this.playback?.ref?this.playback.day:null,minute:t,limit:this.pref.quality==='low'?110:260});
    if(this.follow){
      const u=units.find(n=>n.id===this.follow);
      if(u&&!this.atlas.animation){
        const [x,y]=project(u.position.point);
        if(x!==cam.x||y!==cam.y){
          cam.x=x;cam.y=y;cam.update();this.atlas.glide(this.speed>1);
        }
        journeys.followTick?.(this,u);
      }else if(!u)this.stopFollow();
    }
    this.atlas.setUnits(units,SPEEDS[this.speed].n);
  }
  handleEvents(){
    if(!this.sim)return;
    const prensa=this.titulares??=new Titulares(this);
    if(prensa.partida!==this.sim){prensa.partida=this.sim;if(prensa.visto!==null)prensa.empieza(this.s)}
    prensa.recoge();
    const events=this.sim.drain();
    if(!events.length)return;
    audio.events(this,events);
    const brand=events.find(e=>e.key==='brand');
    if(brand){
      this.setSpeed(0);
      if(this.viewer)this.closeViewer();
      $('#notices').replaceChildren();audio.premiere(this);press.read(this,brand.story.id);
      this.laterSave();
    }
    if(brand)return;
    for(const {key,record,story} of events.slice(-7)){
      if(story&&key!=='month'&&prensa.activo())continue;
      if(key==='commission'){notice(record.titulo||'Hay una nueva propuesta en el buzón.','info','commissions','Ver',6800);continue}
      if(key==='bid'){notice(record.marca+' puja por tu andén de '+record.sitio+'.','warn','slots','Responder',12000);continue}
      if(key==='rival'){notice(story.title,'news','rivals','Ver',8500);continue}
      if(key==='career'&&story){notice(story.title,'news',story.link?.type||'goals','Ver',7500);continue}
      if(key==='scenario'){notice('Reto superado, +'+money(record.premio),'ok','campaign','Resultado',9500);continue}
      if(key==='unlocked'){notice(record.length===1?'Logro, '+record[0].nombre:record.length+' logros desbloqueados','ok','achievements','Logros');continue}
      if(key==='decision'){notice(record?.titulo||'Decisión registrada.','ok');continue}
      if(key==='month'&&this.speed<5&&!brand)notice('Cierre mensual, '+signed(record.profit),'info','finances','Cuentas');
      else if(key==='award')notice(record.title+', +'+money(record.award),'ok','goals','Retos');
      else if(key==='insufficient'){this.setSpeed(0);notice('Saldo insuficiente. Se han pausado las obras.','warn','finances','Revisar',9000)}
      else if(key==='intervened'){this.setSpeed(0);notice('Sin tesorería ni crédito. El banco suspende '+record.join(', ')+'.','warn','finances','Revisar',12000)}
      else if(key==='credit')notice('Crédito automático, '+money(record),'warn','finances','Revisar');
      else if(key==='dividend')notice('Dividendo al Estado, '+money(record)+' de beneficio sin invertir','info','finances','Cuentas',7500);
      else if(key==='delivered')notice('Entrega disponible en el parque de trenes.','train','fleet','Parque');
      else if(key==='end'){this.setSpeed(0);notice('Has alcanzado el final del calendario.','info')}
      else if(key!=='line'&&story&&key!=='month')notice(story.title,key==='public'?'news':'work','paper','Leer',5900);
    }
  }
  changed(rerender=true){
    this.claim();this.update(true);
    if(rerender)this.render();
    this.laterSave();
  }
  update(force=false){
    if(!this.ready)return;
    const {sim,s}=this,minute=Math.floor(this.time);
    const newDay=s.date!==this.lastDate;
    const plans=force||this.lastRev!==sim.revision;
    if(newDay){
      // La selección conserva la expedición de ayer, incluso si hoy no circula.
      const prior=id=>sim.byNight?.has(id+'.'+this.lastDate)?id+'.'+this.lastDate:id;
      if(this.follow)this.follow=prior(this.follow);
      if(this.page?.kind==='journey')this.page.id=prior(this.page.id);
      this.dayStart=s.ridersAtDawn??s.all.riders;
      this.lastDate=s.date;
    }
    if(plans||newDay){
      this.lastRev=sim.revision;this.data();this.updateMarkers();
    }
    if(newDay||force||minute!==this.lastMinute||plans){
      this.lastMinute=minute;this.handleEvents();
      this.atlas.setMinute(this.time);
      // A toda velocidad los rótulos se escriben diez veces por segundo; el mapa, siempre.
      const t=now(),show=force||newDay||this.speed<3||t-(this.lastHud||0)>95;
      if(show){this.lastHud=t;widgets(this,force||newDay)}
      if(this.page&&!force&&show){
        for(const m of modules)m.tick?.(this,newDay,plans);
      }
      if(this.viewer)places.updateVisit?.(this);
      audio.tick?.(this);
    }
  }
  loop(t){
    if(!this.ready)return;
    this.frame=requestAnimationFrame(now=>this.loop(now));
    const dt=Math.max(0,Math.min(.33,(t-this.lastFrame)/1000));
    this.lastFrame=t;
    if(document.hidden||this.skip||this.modalName||this.viewer)return;
    // Con el mapa quieto se va dejando listo el horario que pedirá la próxima estación.
    const pose=this.atlas.cam,sello=pose.x+pose.y+pose.scale;
    if(sello!==this.selloMapa){this.selloMapa=sello;this.quietoDesde=t}
    else if(t-this.quietoDesde>700&&this.cat.feed&&this.listoHorario!==this.s.date){
      this.quietoDesde=t;if(!this.cat.calienta(this.s.date))this.listoHorario=this.s.date;
    }
    if(this.speed)this.atlas.pulse(dt*1000);
    try{
      const advance=dt*SPEEDS[this.speed].n;
      if(advance>0){
        if(this.playback){
          this.playback.t+=advance;
          if(this.playback.t>this.playback.end){this.playback.t=this.playback.end;this.setSpeed(0)}
        }else this.sim.advance(advance,{haltBrand:true});
        this.update();
      }
      if(t-this.lastPaint>=(this.pref.quality==='low'?24:this.paintCost>13?30:0)&&(advance>0||this.follow)){
        const p0=performance.now();this.updateMarkers();this.lastPaint=t;
        this.paintCost=(this.paintCost??4)*.9+(performance.now()-p0)*.1;
      }
      if(t-this.lastAutosave>30000&&!this.preview)this.save();
    }catch(error){
      this.setSpeed(0);this.fail(error);
    }
  }
  async do(key,id='',el=null){
    if(!key)return;
    if(key!=='speeds')this.closeFloat();
    if(!['sound','music','song','audio-play','prev-song','next-song','song-cue'].includes(key))audio.gesture?.(this,key,id);
    if(['stations','schedules','explore'].includes(key)&&!this.ready){
      return this.start({preview:key==='schedules'?'schedules':'stations',scenario:{id:'today',teach:false}});
    }
    if(actions[key])return actions[key](this,id,el);
    const trigger=dock.find(([k])=>k===key);
    if(trigger&&this.page?.kind===key&&el?.classList.contains('dock-btn'))return this.closePage();
    if(panels[key])return this.open(key,id,{reset:!!trigger||key==='lookup'});
    switch(key){
      case 'quick':return this.start({scenario:{id:'today',teach:true}});
      case 'resume':return this.start({save:this.archive.latest.id,copy:this.archive.latest.manual});
      case 'scenarios':return this.scenario();
      case 'scenario':this.launch.id=id;return this.scenario();
      case 'launch':return this.start({scenario:{...this.launch}});
      case 'enter-scene':return this.start({preview:'stations',scenario:{id:'today',teach:false}}).then(()=>this.ready&&places.visit(this,id));
      case 'saves':return this.saves();
      case 'save':if(await this.save(true))this.dismiss();return;
      case 'load':return this.start({save:id,copy:this.archive.list.find(r=>r.id===id)?.manual});
      case 'duplicate':return this.modal('duplicate','Crear una copia',`<div class="stack">${field('Nombre',`<input type="text" id="copy-name" maxlength="60" value="${esc(this.s.name+', '+date(this.s.date))}">`)}${btn('do-copy','Guardar copia','copy','','primary')}</div>`,'slim',{focus:'#copy-name'});
      case 'do-copy':return this.duplicate($('#copy-name').value);
      case 'delete-slot':return this.ask('Borrar partida','Se borrará la partida seleccionada de este navegador.','Borrar',async()=>{
        await this.archive.remove(id);if(this.sessionKey===id)this.sessionKey=makeId();
        this.saves();
      },true);
      case 'export':this.s.view=this.atlas.state();return saveFile('ten-fe-'+this.s.date+'.json',JSON.stringify(this.s));
      case 'export-slot':return saveFile('ten-fe-'+id+'.json',await this.archive.read(id));
      case 'import':return $('#import-file').click();
      case 'title':return this.home();
      case 'cancel-load':if(this.skip)this.skip=null;else this.closeModal();return;
      case 'menu':return this.modal('game-menu','Partida en pausa',menuPanel(this),'slim');
      case 'land-info':return this.modal('land-info','Suelo y expropiaciones',landInfo(),'medium');
      case 'close-modal':return this.closeModal();
      case 'dismiss':return;
      case 'confirm':{const fn=this.modalSubmit;this.dismiss();return fn?.()}
      case 'close-panel':return this.closePage();
      case 'back':return this.back();
      case 'fold':this.folded=!this.folded;this.expanded=false;return this.render();
      case 'expand':this.expanded=!this.expanded;this.folded=false;return this.render();
      case 'hide-coach':this.s.coach=false;widgets(this,true);this.laterSave();return;
      case 'help':return this.modal(key,'Cómo jugar',helpPanel(),'medium');
      case 'settings':return this.modal(key,'Ajustes',preferencesPanel(this));
      case 'credits':return this.modal(key,'Créditos',creditsPanel());
      case 'sources':return this.modal(key,'Cartografía y datos',atlasSources(this));
      case 'full':return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
      case 'speed':return this.setSpeed(id);
      case 'pause':return this.setSpeed(this.speed?0:this.previous);
      case 'speed-cycle':return this.setSpeed(this.speed>=(this.playback?3:SPEEDS.length-1)?1:this.speed+1);
      case 'speeds':return this.floating(speedsPanel(this));
      case 'calendar':return this.modal('calendar','Calendario',calendarPanel(this));
      case 'skip':return this.advance(id);
      case 'jump':return this.advance($('#jump-to').value);
      case 'zoom':return this.atlas.scroll(Number(id));
      case 'north':return this.atlas.north();
      case 'tilt':return this.atlas.tilt();
      case 'home':this.stopFollow();return this.atlas.home();
      case 'areas':return this.modal('areas','Territorio',`<div>${row('area','peninsula','Península y Baleares','Ceuta y Melilla incluidas','map')}${row('area','balear','Islas Baleares','Mallorca, Menorca, Ibiza y Formentera','waves')}</div>`,'slim');
      case 'area':this.dismiss();this.stopFollow();if(id==='balear')this.atlas.fit([[1.1,38.7],[4.4,40.05]]);else{await this.atlas.region(id);this.atlas.home()}return;
      case 'layer':return this.setMap({layer:id});
      case 'lamp':return this.setMap({light:id});
    }
  }
  input(el,finished){
    const d=el.dataset,value=el.type==='checkbox'?el.checked:['number','range'].includes(el.type)?el.valueAsNumber:el.value;
    if(d.start){
      this.launch[d.start]=value;
      if(finished&&['startYear','difficulty'].includes(d.start))this.scenario();
      return;
    }
    if(el.id==='import-file'&&finished){
      const f=el.files?.[0];if(!f)return;
      if(f.size>PAYLOAD)throw Error('La partida supera el máximo de 20 MB.');
      // Se valida antes de cerrar la partida en curso.
      return f.text().then(async raw=>{parseSave(raw,await this.catalogue());return this.start({raw})});
    }
    if(d.pref){if(finished||el.type==='range')this.updatePreference(d.pref,value);return}
    if(d.map&&finished){this.setMap({[d.map]:value});return}
    if(d.session&&finished){
      this.s[d.session]=value;widgets(this,true);this.laterSave();return;
    }
    for(const m of modules){
      const result=m.input?.(this,el,value,finished);
      if(result)return result;
    }
  }
  key(e){
    if(this.viewer||e.defaultPrevented)return;
    if(this.modalName&&e.key==='Tab'){
      const all=$$(focusable,this.overlay).filter(n=>n.getClientRects().length);
      if(all.length){
        if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1).focus()}
        if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0].focus()}
      }
      return;
    }
    if(e.key==='Escape'){
      e.preventDefault();
      if(this.skip){this.skip=null;return}
      if(this.modalName)return this.closeModal();
      if($('#floater:not([hidden])'))return this.closeFloat();
      if(places.closeSearch?.(this))return;
      if(textInput(e.target)){e.target.blur();return}
      if(this.follow)return this.stopFollow();
      if(this.page)return this.back();
      if(this.ready)return this.do('menu');
    }
    if(e.key==='Enter'&&textInput(e.target)){
      if(places.enter?.(this,e.target)){e.preventDefault();return}
      if(e.target.id==='copy-name'){e.preventDefault();return this.do('do-copy')}
    }
    if(this.modalName||!this.ready||textInput(e.target)||e.altKey||this.skip)return;
    if(e.ctrlKey||e.metaKey){
      if(e.key.toLowerCase()==='s'){e.preventDefault();return this.save(true)}
      return;
    }
    if(e.key===' '&&e.target.matches('button:focus-visible'))return;
    const key=e.key.toLowerCase();
    if(/^[0-6]$/.test(key)){e.preventDefault();return this.setSpeed(+key)}
    const action={' ':'pause',f:'lookup','/':'lookup',l:'new-line',b:'build',m:'layers',n:'north',t:'tilt',home:'home',p:'paper','?':'help'}[key];
    if(action){e.preventDefault();return this.do(action)}
  }
  bind(){
    document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)enterImage(e.target)},true);
    document.addEventListener('click',e=>{
      if(this.viewer)return;
      if(!e.target.closest?.('#floater,[data-do=speeds]'))this.closeFloat();
      if(e.target.closest?.('.sheet-grip')&&now()<(this.afterDrag||0))return;
      const el=e.target.closest?.('[data-do]');
      if(el&&!el.disabled&&!el.closest('[inert]')){
        this.run(()=>this.do(el.dataset.do,el.dataset.id||'',el));return;
      }
      if(e.target.dataset.bg==='close'&&this.downOnScrim)this.closeModal();
    });
    document.addEventListener('pointerdown',e=>{
      this.downOnScrim=e.target.dataset?.bg==='close';
      if(sheetBelow()&&e.isPrimary&&e.button===0&&this.page&&!this.viewer
        &&e.target.closest?.('#sheet .sheet-grip,#sheet .marquesina')&&!e.target.closest?.('.marquesina button')){
        const el=e.target.closest('.sheet-grip,.marquesina');
        const y=e.clientY;
        el.setPointerCapture(e.pointerId);
        const release=ev=>{
          el.removeEventListener('pointerup',release);
          el.removeEventListener('pointercancel',release);
          const dy=ev.clientY-y;
          if(ev.type==='pointercancel'||Math.abs(dy)<27||!el.isConnected)return;
          this.afterDrag=now()+260;
          if(dy<0){
            this.expanded=!this.folded||dy<-130;
            this.folded=false;
          }else{
            this.folded=!this.expanded||dy>130;
            this.expanded=false;
          }
          this.run(()=>this.render());
        };
        el.addEventListener('pointerup',release);
        el.addEventListener('pointercancel',release);
      }
      if(!this.viewer&&!e.target.closest?.('.finder'))places.closeSearch?.(this);
    });
    for(const name of ['input','change'])document.addEventListener(name,e=>{
      if(!this.viewer&&e.target.dataset)this.run(()=>this.input(e.target,name==='change'));
    });
    document.addEventListener('keydown',e=>this.run(()=>this.key(e)));
    const suspend=()=>{
      if(this.ready&&(this.dirty||!this.preview))this.save();
      this.lastFrame=now();
    };
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)suspend();else this.lastFrame=now();
      audio.visibility?.(this);
    });
    window.addEventListener('pagehide',suspend);
    window.addEventListener('resize',()=>{if(this.ready)this.bounds()});
  }
}

const game=new Iberia();
// Local QA can drive the same controller as pointer, keyboard and touch.
if(['127.0.0.1','localhost','[::1]'].includes(location.hostname))globalThis.iberia=game;
