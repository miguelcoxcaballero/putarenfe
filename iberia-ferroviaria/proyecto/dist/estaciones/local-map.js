// Fixed plan orientation, with a rotating field of view. Work in a small
// radius around the traveller. No canvas is allocated until the first walk.
import {rad,trackInk} from './layout.js';

const key=(x,z)=>Math.round(x/21)*100+Math.round(z/11);
const colours={garden:'#487759',lift:'#efac65',escalator:'#efac65',stairs:'#efac65',gate:'#89e2cd',check:'#89e2cd',
  entry:'#83a3be',info:'#83a3be',retail:'#596775',ticket:'#83a3be',wc:'#596775',metro:'#83a3be'};
function drawMap(c,status,p){
  const w=c.clientWidth,h=c.clientHeight;
  if(!w||!h)return false;
  const scale=Math.min(2,window.devicePixelRatio||1);
  if(c.width!==Math.round(w*scale)||c.height!==Math.round(h*scale)){
    c.width=Math.round(w*scale);c.height=Math.round(h*scale);
  }
  const m=c.getContext('2d',{alpha:false});
  m.setTransform(scale,0,0,scale,0,0);
  m.fillStyle='#132937';m.fillRect(0,0,w,h);
  const a=w/2,b=h/2,k=Math.max(2.085,w/66);
  const u=x=>a+(x-p.x)*k,v=z=>b+(z-p.z)*k;
  const l=status.level;
  const symbols=[];
  const tile=(r,color,edge)=>{
    const x=u(r.x),z=v(r.z),hw=r.w*k*.5,hd=r.d*k*.5;
    if(Math.abs(x-a)>a+hw+hd||Math.abs(z-b)>b+hw+hd)return;
    m.save();m.translate(x,z);
    if(r.angle)m.rotate(-rad(r.angle));
    m.fillStyle=color;m.fillRect(-hw,-hd,hw*2,hd*2);
    if(edge){m.strokeStyle=edge;m.lineWidth=.85;m.strokeRect(-hw,-hd,hw*2,hd*2)}
    m.restore();
  };
  for(const t of l.tracks){
    const x=u(t.x),z=v(t.z0);
    if(x<-5||x>w+5)continue;
    m.fillStyle=trackInk(t);
    for(const dir of [-1,1])m.fillRect(x+dir*1.76,z,.81,k*(t.z1-t.z0));
    if(z<h&&v(t.z1)>0)symbols.push([x,Math.min(h-8,Math.max(10,z+6)),t.n,'#a4bac8']);
  }
  for(const r of l.halls)tile(r,'#36515d','#718e97');
  for(const r of l.aprons||[])tile(r,'#455e6a');
  for(const r of l.platforms)tile(r,'#455e6a','#e5c08b');
  for(const room of l.rooms){
    m.beginPath();
    for(const [x,z] of room.points)m.lineTo(u(x),v(z));
    m.closePath();m.strokeStyle='#7695a3';m.lineWidth=.67;m.stroke();
  }
  for(const f of l.features){
    if(f.kind==='check'&&status.access)continue;
    const color=colours[f.kind];if(!color||f.to)continue;
    tile(f,color);
    if(f.kind==='info')symbols.push([u(f.x),v(f.z),'i','#f2f1e9']);
  }
  if(status.access){
    const {solids,borders,gates}=status.access;
    for(const s of solids)tile(s,'#637788');
    for(const e of borders){
      if(e.kind==='check'||e.kind==='exit')continue;
      m.beginPath();m.moveTo(u(e.a.x),v(e.a.z));m.lineTo(u(e.b.x),v(e.b.z));
      m.strokeStyle=e.kind==='glass'?'#9cc9ce':'#b9bec2';m.lineWidth=1.28;m.stroke();
    }
    for(const g of gates){
      const x=u(g.x),z=v(g.z);
      if(x< -8||z< -8||x>w+8||z>h+8)continue;
      m.save();m.translate(x,z);m.rotate(-rad(g.angle));
      m.fillStyle=g.active?g.kind==='check'?'#57d6c1':'#f6c477':'#af5761';
      m.fillRect(-3.48,-4.5,6.96,9);
      m.strokeStyle='#132937';m.lineWidth=1.3;
      m.beginPath();m.moveTo(-2.2,-.4);m.lineTo(0,g.active?2.45:-.4);m.lineTo(2.2,-.4);
      if(g.active){m.moveTo(0,2.37);m.lineTo(0,-2.62)}
      m.stroke();m.restore();
    }
  }
  for(const link of status.links||[]){
    const {feature:f}=link;
    tile(f,'#907357','#efac65');
    symbols.push([u(link.x),v(link.z),link.up?'↑':'↓','#ffd093']);
  }
  m.save();m.translate(a,b);m.rotate(-p.yaw);
  const light=m.createRadialGradient(0,0,4,0,0,h*.54);
  light.addColorStop(0,'#71eed1ad');light.addColorStop(1,'#71eed100');
  m.beginPath();m.moveTo(0,0);m.arc(0,0,h*.54,-2.16,-.98);m.closePath();m.fillStyle=light;m.fill();
  m.restore();
  const used=new Set();
  m.font='800 10px "IF Station Inter",sans-serif';m.textAlign='center';m.textBaseline='middle';
  m.lineWidth=2.3;m.lineJoin='round';m.strokeStyle='#142e38';
  for(const [x,z,text,color] of symbols.reverse()){
    if(x<5||x>w-5||z<5||z>h-4||Math.hypot(x-a,z-b)<11)continue;
    const id=key(x,z);
    if(used.has(id))continue;
    used.add(id);
    m.fillStyle=color;m.strokeText(text,x,z);m.fillText(text,x,z);
  }
  m.save();m.translate(a,b);m.rotate(-p.yaw);
  m.strokeStyle='#132a35';m.lineWidth=2.3;m.fillStyle='#71eed1';
  m.beginPath();m.moveTo(0,-8);m.lineTo(5.5,6.6);m.lineTo(0,4.4);m.lineTo(-5.5,6.6);m.closePath();
  m.stroke();m.fill();m.restore();
  return true;
}

export function locator(canvas){
  let x=0,z=0,yaw=0,level=null,access=null,width=0;
  return (status,p,force=false)=>{
    if(!status?.walk||!p||!canvas.isConnected)return;
    if(!force&&access===status.access&&level===status.level&&Math.abs(x-p.x)<.095&&Math.abs(z-p.z)<.095&&
      Math.abs(yaw-p.yaw)<.009&&canvas.clientWidth===width)return;
    if(!drawMap(canvas,status,p))return;
    x=p.x;z=p.z;yaw=p.yaw;level=status.level;access=status.access;width=canvas.clientWidth;
  };
}
