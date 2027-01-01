// The equipment is a replaceable scene layer. Baked buildings and generated
// halls therefore obey the same edits and share the same one-way permissions.
import * as T from './vendor/three.js';
import {rad,clamp} from './layout.js';
import {Batch,span} from './geometry.js';
import {configureSecurity,securityPlan,gateLane} from './seguridad.js';
import {forward} from './recintos.js';

const PI=Math.PI;
const alu=0xc6cdce,steel=0x5d686d,edge=0x343d43,black=0x1d242a;
const glass=0x9fc3cb,band=0xd6e0e0,jade=0x137160,ruby=0xb93036,amber=0xf5bd40;
const type={bg:'#181e25',fg:'#fafbfe',weight:620,resolution:90};
const wayOut={bg:'#13624f',fg:'#ffffff',weight:660,resolution:84};
const closed={bg:'#942932',fg:'#ffffff',weight:670,resolution:74};

function boundary(b,e,y){
  const a=e.a,d=e.b;
  const w=Math.hypot(d.x-a.x,d.z-a.z);
  if(w<.006)return;
  b.at((a.x+d.x)*.5,y,(a.z+d.z)*.5,rad(e.angle),()=>{
    const h=1.97;
    b.wall(0,h*.5+.018,0,w,h,glass,'glass');
    b.box(0,.068,0,w,.114,.081,steel,'metal');
    b.box(0,h+.016,0,w,.039,.061,alu,'metal');
    for(const z of [.012,-.012]){
      b.wall(0,.974,z,w,.049,band,'paint',z>0?0:PI);
      b.wall(0,1.493,z,w,.019,band,'paint',z>0?0:PI);
    }
    // A continuous low kick rail with intermittent clamp channels. Use a
    // fixed maximum span so a short painted notch never gets a floating post.
    span(-w*.5,w*.5,2.1,x=>{
      b.box(x,1,0,.037,1.989,.062,alu,'aluminium');
      b.box(x,.123,0,.094,.237,.104,steel,'steel');
      if(b.detailed)for(const h of [.31,1.78])b.box(x,h,0,.112,.049,.079,steel,'metal');
    });
  });
}

function panel(b,x,y,z,w,h,dir,label,style){
  b.box(x,y,z,w+.04,h+.042,.109,edge,'steel');
  b.sign(x,y,z+.056*dir,w,h,label,dir<0?PI:0,style);
}

// Local +Z points into the public concourse. Separate leaf groups move
// together with their vinyl strips, rubber seals and warning decals.
function exitDoor(b,g,h,doors){
  const height=Math.min(2.28,h-.25);
  for(const s of [-1,1]){
    const x=s*1.531;
    b.box(x,height*.5,0,.123,height,.236,steel,'aluminium');
    b.box(x,height*.5,-.121,.068,height,.009,alu,'metal');
    b.box(x,.14,0,.142,.27,.273,edge,'steel');
    b.wall(s*1.271,height*.5,-.061,.451,height-.039,glass,'glass');
    b.box(s*1.036,height*.5,-.065,.038,height,.063,alu,'aluminium');
    for(const y of [.974,1.493])b.box(s*1.273,y,-.066,.452,.042,.032,band);
    b.box(x,1.56,-.132,.062,.141,.04,g.active?0x48e9b3:0xff744b,'light');
    b.box(x,1.56,.132,.062,.141,.04,0xff796b,'light');
  }
  b.box(0,height+.089,0,3.2,.23,.323,edge,'steel');
  b.box(0,height+.183,0,3.2,.047,.348,alu,'aluminium');
  b.box(0,height-.024,0,3.182,.034,.353,black);
  b.box(0,height-.018,-.179,.245,.085,.109,black,'steel');
  b.box(0,height-.02,-.24,.104,.033,.016,0x263646,'glass');
  b.sign(0,height+.076,-.163,2.922,.153,g.active?'↑    Salida    ·    Exit':'Fuera de servicio',PI,g.active?wayOut:closed);
  b.sign(0,height+.076,.163,2.922,.153,'Sin entrada   ·   No entry',0,closed);
  b.floor(0,.018,0,2.979,.153,steel,'metal');
  for(const x of [-.031,.031])b.box(0,.021,x,2.944,.013,.012,black,'steel');
  if(g.active)arrow(b,0,-1.45,jade);
  const pivot=new T.Group();
  pivot.name='Salida automática · '+g.id;pivot.userData.accessId=g.id;
  pivot.matrix.copy(b.transform);pivot.matrixAutoUpdate=false;
  b.group.add(pivot);
  const leaves=[];
  for(const s of [-1,1]){
    const q=new Batch(b.look,'Hoja corredera');
    const w=1.054;
    q.wall(0,height*.5,.014,w,height-.041,glass,'glass');
    for(const x of [-.514,.514])q.box(x,height*.5,.014,.026,height-.05,.043,alu,'aluminium');
    q.box(-s*.519,height*.5,.014,.018,height-.041,.051,black);
    q.box(0,.079,.014,w,.092,.057,steel,'metal');
    q.box(0,height-.076,.014,w,.109,.063,alu,'aluminium');
    for(const y of [.974,1.493])q.box(0,y,.014,w-.043,.039,.024,band);
    q.solid('wheel',s*.015,1.356,.042,.326,.015,.326,ruby,'paint',0,PI*.5);
    q.box(s*.015,1.356,.052,.223,.058,.007,0xf5f2ee,'paint');
    q.sign(s*.015,1.356,-.017,.291,.291,'↑',PI,g.active?wayOut:closed);
    const leaf=q.finish();leaves.push(leaf);pivot.add(leaf);
  }
  const door={g,y:b.transform.elements[13],leaves,pivot,hold:0,open:0};
  doors.push(door);slide(door,0);
}

function slide(door,t){
  door.open=t;
  const u=t*t*(3-2*t);
  for(let i=0;i<2;i++)door.leaves[i].position.x=(i?1:-1)*(.525+u*1.005);
}

function updateDoor(door,dt,walkers,eye){
  const {g,y}=door;
  if(!g.active)return false;
  function sensed(p){
    if(!p||Math.abs((p.y??y)-y-.8)>1.39)return false;
    const dx=p.x-g.x,dz=p.z-g.z;
    if(Math.abs(dx*g.c-dz*g.s)>1.145)return false;
    const v=dx*g.s+dz*g.c;
    // Open only on approach from inside. A person already in the opening
    // holds the leaves until clear, without unlocking the reverse route.
    return v>=-2.85&&v<=(door.open>.04?.55:0);
  }
  const here=sensed(eye)||walkers.some(sensed);
  door.hold=here?.79:Math.max(0,door.hold-dt);
  const t=!dt?Number(here):door.hold>0?Math.min(1,door.open+dt/.48):Math.max(0,door.open-dt/.73);
  if(t===door.open)return false;
  slide(door,t);
  return true;
}

function arrow(b,x,z,color){
  b.floor(x,.024,z,.65,.76,color);
  b.floor(x,.026,z-.09,.074,.353,0xeff4f1);
  b.panel([[x-.187,.027,z+.043],[x,.027,z+.264],[x+.187,.027,z+.043]],0xeff4f1);
}

function control(b,g,n,h,scanner,list){
  const x=gateLane(g),s=.302;
  const top=Math.min(2.705,h-.225);
  // One suspended information fascia. The lane itself stays open, with no
  // overhead detector. The inspection wand belongs to the member of staff.
  const colour=g.active?jade:ruby;
  b.box(0,top,-1.362,3.197,.34,.147,edge,'metal');
  b.sign(0,top,-1.437,3.178,.32,g.active?'Control de equipaje':'Fuera de servicio',PI,g.active?type:closed);
  b.sign(0,top,-1.287,3.178,.32,'Solo entrada   ·   No exit',0,type);
  b.box(0,top-.176,-1.362,3.171,.017,.066,0xfff2d3,'light');
  for(const u of [-1.371,1.371]){
    const len=Math.max(.028,h-top-.17);
    b.column(u,top+.17+len*.5,-1.362,.012,len,alu,'steel','tube');
  }
  const stand=s+.334;
  b.box(stand,1.696,-.095,.035,.272,.048,steel,'metal');
  panel(b,stand,1.818,-.095,.332,.213,-1,String(n).padStart(2,'0'),g.active?wayOut:closed);
  b.contact(s,.014,0,2.134,5.095,.91);
  b.floor(0,.013,-2.206,3.071,.068,amber,'paint');
  if(g.active)arrow(b,x,-1.62,colour);
  else{
    // El paso de pasajeros queda cerrado también a la vista. Los postes
    // quedan fuera del ancho útil cuando la cinta vuelve a funcionar.
    for(const a of [-1.492,-.267]){
      b.column(a,.034,-1.122,.095,.048,steel,'metal');
      b.column(a,.56,-1.122,.029,1.08,alu,'aluminium');
    }
    b.box(-.879,.99,-1.122,1.258,.102,.033,ruby,'cloth');
    b.sign(-.879,.981,-1.143,.94,.096,'Paso cerrado',PI,closed);
  }
  // El extremo del puesto del operador queda entre el escáner y la
  // mampara. El zócalo cierra ese lateral incluso a baja resolución.
  b.box(1.184,.419,-.745,.714,.82,.039,alu,'aluminium');
  b.box(1.184,.074,-.768,.715,.131,.056,steel,'metal');
  b.box(1.184,.857,-.745,.715,.065,.092,steel,'metal');
  b.wall(1.184,1.203,-.745,.714,.63,glass,'glass',PI);
  for(const a of [.836,1.532])b.box(a,1.181,-.745,.032,.743,.048,alu,'aluminium');
  b.box(1.184,1.522,-.745,.72,.036,.055,alu,'aluminium');
  b.sign(1.184,.633,-.771,.556,.142,'Personal',PI,type);
  b.wall(1.538,.798,0,1.73,1.48,glass,"glass",PI*.5);
  for(const z of [-.851,.851])b.box(1.538,.766,z,.042,1.524,.043,alu,"metal");
  b.box(1.538,1.544,0,.043,.039,1.738,alu,"metal");
  b.wall(-1.551,.813,.235,2.959,1.496,glass,'glass',PI*.5);
  for(const y of [.107,1.566])b.box(-1.551,y,.235,.047,.043,2.989,alu,'metal');
  b.box(-1.551,.973,.235,.052,.038,2.96,band);
  for(const z of [-1.229,1.711]){
    b.box(-1.551,.79,z,.069,1.58,.054,steel,'steel');
    b.box(-1.551,.11,z,.091,.171,.112,alu,'aluminium');
  }
  for(const z of [-2.428,-1.281]){
    b.column(-1.55,.031,z,.153,.054,steel,'metal');
    b.column(-1.55,.477,z,.025,.902,alu,'aluminium');
    b.column(-1.55,.953,z,.052,.164,edge,'paint');
  }
  b.box(-1.55,.948,-1.859,.023,.059,1.15,jade,'cloth');
  const p=forward(g,s,0);
  list.push({id:'escaner-equipajes',...p,giro:rad(g.angle)+PI,y:b.transform.elements[13]+.012,
    datos:{fueraServicio:!g.active,canal:g.id}});
  // This version remains available without the optional detail pack.
  scanner.transformed(b.transform,()=>{
    const a=scanner;
    a.box(s,.425,0,1.078,.694,1.473,edge,'paint');
    a.box(s,1.5,0,1.087,.206,1.479,alu,'aluminium');
    a.box(s,.725,0,.863,.131,4.039,steel,'metal');
    for(const k of [-1,1]){
      a.box(s+.473*k,1.054,0,.143,.921,1.479,alu,'aluminium');
      a.box(s+.421*k,.775,0,.031,.067,4.056,alu,'metal');
      a.box(s,.897,k*.735,.81,.247,.037,black);
      for(let i=0;i<11;i++)a.box(s-.362+i*.072,1.096,k*.747,.068,.607,.018,black,'cloth');
      for(const x of [-.372,.372])a.box(s+x,.366,k*1.704,.051,.732,.055,steel,'metal');
      for(let i=0;i<13;i++)a.tube([s-.381,.751,k*(.839+i*.093)],[s+.381,.751,k*(.839+i*.093)],.041,alu,'metal');
      a.box(s,1.482,k*.742,.762,.113,.025,edge);
      a.box(s-.448,1.48,k*.749,.071,.036,.027,g.active?0x73ecae:0xff796b,'light');
    }
    a.box(s+.804,.814,0,.531,.067,.709,steel,'metal');
    a.box(s+.81,.983,.126,.041,.356,.051,alu,'steel');
    a.box(s+.81,1.14,.136,.416,.274,.056,black);
    a.box(s+.81,1.14,.101,.376,.229,.016,0x50898a,'light');
    a.box(s+.81,.859,-.145,.078,.038,.303,black);
    a.box(s+.81,.879,-.188,.083,.01,.024,amber);
  });
}

function ceiling(layout,level,g){
  let h=4.6;
  for(const r of level.halls){
    const x=g.x-r.x,z=g.z-r.z,c=Math.cos(rad(r.angle)),s=Math.sin(rad(r.angle));
    if(Math.abs(x*c-z*s)<=r.w*.5&&Math.abs(z*c+x*s)<=r.d*.5)h=Math.min(h,r.h);
  }
  return layout.id==='71801'&&level.id==='P0'?Math.min(h,2.41):h;
}

// Instanced primitive geometry, materials and sign atlases belong to Look
// and are reused by other layers after a construction edit. Free only what
// this batch owns. The optional object pack has its own lifetime below.
function release(group){
  group.removeFromParent();
  group.traverse(m=>{
    if(m.isInstancedMesh)m.dispose();
    else if(m.isMesh)m.geometry.dispose();
  });
}

function mount(plan,layout,levels,look,options,extra){
  const render=[],doors=[],pending=[];
  const module=extra.objetos;
  const detailed=module?.crearObjetos&&plan.levels.some(l=>l.checks.length);
  const palette=detailed&&!extra.building?.taller?module.crearPaleta?.(look):null;
  const things=detailed?module.crearObjetos({taller:extra.building?.taller||palette,
    luz:extra.building?.illumination,look,layout,date:options.date,minute:options.minute,seguridad:true}):null;
  let closed=false;
  for(const row of levels){
    const {level}=row,l=plan.level(level.id);
    if(!l.gates.length&&!l.borders.length)continue;
    const b=new Batch(look,'Control de equipajes y salidas · '+level.id);
    const fallback=new Batch(look,'Cintas de equipajes');
    const list=[];
    for(const e of l.borders)if(e.kind==='glass')boundary(b,e,level.y);
    for(const [i,g] of l.gates.entries()){
      const h=ceiling(layout,level,g);
      b.at(g.x,level.y,g.z,rad(g.angle),()=>{
        if(g.kind==='check')control(b,g,i+1,h,fallback,list);
        else exitDoor(b,g,h,doors);
      });
    }
    const group=b.finish(),spare=fallback.finish();
    group.add(spare);row.container.add(group);render.push(group);
    if(things&&list.length){
      const models=new T.Group();models.name='Equipaje · '+level.id;
      row.container.add(models);
      // Keep model meshes outside the disposable primitive batch.
      models.userData.securityObjects=true;
      render.push(models);
      pending.push(things.colocar(models,list).then(()=>{
        if(closed)return;
        if(models.children.length)spare.visible=false;
        look.invalidate();
      }).catch(e=>{if(!closed)extra.issue?.('seguridad',e)}));
    }
  }
  return {plan,doors,ready:Promise.all(pending),
    tick(dt,camera,fleet,crowd){
      let changed=things?.tick(dt,{camera,personas:crowd,minute:fleet?.minute})||false;
      const people=crowd.posiciones?.()||[];
      const eye=camera?.userData?.paseante?camera.position:null;
      for(const door of doors)changed=updateDoor(door,clamp(dt,0,.15),people,eye)||changed;
      return changed;
    },
    dispose(){
      if(closed)return;
      closed=true;things?.dispose();palette?.dispose();
      for(const group of render){
        if(group.userData.securityObjects)group.removeFromParent();
        else release(group);
      }
    }};
}

export function securityLayer(layout,levels,look,options,extra,crowd){
  let layer=mount(securityPlan(layout),layout,levels,look,options,extra);
  look.pending?.push(layer.ready);
  return {
    get plan(){return layer?.plan},
    get doors(){return layer?.doors||[]},
    tick(dt,camera,fleet){return layer?.tick(dt,camera,fleet,crowd)||false},
    async refresh(edits){
      if(!layer)return;
      const plan=edits===undefined?securityPlan(layout):configureSecurity(layout,edits);
      const old=layer;
      layer=mount(plan,layout,levels,look,options,extra);old.dispose();
      crowd.replan?.();
      look.invalidate();
      await layer.ready;
      return layer?.plan;
    },
    dispose(){layer?.dispose();layer=null}
  };
}
