// Una pasada de profundidad sobre la cartografía. La perspectiva es continua:
// con t=0 se usa la proyección del atlas, con t=1 la lente de la estación.
// La sombra se dibuja una vez sobre el papel, incluso con patios y voladizos.
import {focal,smooth} from './enlace.js';
import {clamp} from './geo.js';
import {cartography} from '../estaciones/urban.js';

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec2 material;
uniform vec4 aim, lens, screen, ground;
uniform vec4 direction;
uniform vec3 growth;
uniform float shadow;
out vec3 colour;
out vec2 uv;
out vec3 point;
flat out float part;
void main(){
  vec3 p=position;
  float floorY=ground.z;
  part=floor(material.y);
  float phase=fract(material.y);
  float raised=1.;
  float high=max(0.,p.y-floorY);
  if(part==3.)raised=smoothstep(.34*phase,.34*phase+.54,growth.x);
  if(part==4.)raised=smoothstep(.21*phase,.21*phase+.67,growth.y);
  if(part==2.)raised=smoothstep(0.,.5,growth.z);
  if(part>0.)p.y=max(floorY+.022,p.y);
  if(part>1.)p.y=mix(floorY+.055,p.y,raised);
  // Sombra solar de las fachadas. Una única cobertura evita los solapes oscuros.
  if(shadow>0.){
    p.xz+=vec2(-.37,.46)*(p.y-floorY);
    p.y=floorY+.012;
  }
  point=p-vec3(ground.x,floorY,ground.y);
  uv=.5+point.xz/ground.w;
  vec3 rgb=mod(floor(material.x/vec3(65536.,256.,1.)),256.)/255.;
  colour=rgb*mix(.79,1.,smoothstep(0.,2.8,high)+float(part<2.));
  if(part==3.)colour=rgb;
  vec3 q=p-aim.xyz;
  float across=dot(q.xz,vec2(direction.x,-direction.y));
  float along=dot(q.xz,direction.yx);
  float up=q.y*direction.z-along*direction.w;
  float forward=along*direction.z+q.y*direction.w;
  float distance=aim.w-forward;
  float w=mix(aim.w,distance,lens.x);
  float nearZ=min(64.,aim.w*.08),farZ=10000.;
  float wn=mix(aim.w,nearZ,lens.x),wf=mix(aim.w,farZ,lens.x);
  float z=(distance-nearZ)*(wn+wf)/(farZ-nearZ)-wn;
  vec2 xy=vec2(across,up)*lens.y*2./screen.xy+screen.zw*w;
  gl_Position=vec4(xy,z,w);
}`;

const pixel=`#version 300 es
precision highp float;
uniform sampler2D paper;
uniform vec4 ground,lens;
uniform float shadow;
in vec3 colour;
in vec2 uv;
in vec3 point;
flat in float part;
out vec4 outPixel;
void main(){
  float r=length(point.xz)/ground.w;
  float cover=mix(1.-smoothstep(.275,.502,r),1.,smoothstep(.08,.98,lens.z));
  vec3 col=colour;
  if(part<.5||shadow>0.){
    col=texture(paper,clamp(uv,.001,.999)).rgb;
    if(shadow>0.)col*=vec3(.75,.775,.815);
    // El papel toma el tono del terreno y se aclara al acercarse.
    col*=mix(vec3(.86,.88,.86),vec3(.985,.988,.982),lens.z);
  }
  if(part==3.&&shadow==0.)col*=vec3(.985,.978,.96);
  if(lens.w>.0){
    vec3 night=col*vec3(.18,.267,.37)+vec3(.035,.045,.079);
    if(part>1.5&&shadow==0.){
      float glow=1.-smoothstep(.05,.56,abs(fract(point.y/3.5)-.55));
      vec2 grad=vec2(dFdx(point.y),dFdy(point.y));
      float side=smoothstep(.04,.44,length(grad));
      night+=vec3(.44,.286,.122)*glow*side*step(.5,fract(dot(floor(point.xz/4.),vec2(.127,.414))));
    }
    col=mix(col,night,lens.w);
  }
  outPixel=vec4(col*cover,cover);
}`;

function program(gl){
  const prog=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,pixel]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    gl.attachShader(prog,s);gl.deleteShader(s);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){
    const msg=gl.getAttachedShaders(prog).map(s=>gl.getShaderInfoLog(s)).join(' ');
    gl.deleteProgram(prog);throw Error('Relieve urbano: '+msg);
  }
  return prog;
}
const floorMesh=(x,y,z)=>({
  vertices:new Float32Array([-1,1,1,-1].flatMap((q,i)=>[x+q*8500,y,z+(i<2?-8500:8500),0,0])),
  indices:new Uint16Array([0,1,2,2,3,0])
});
export class Town {
  constructor(canvas,compact){
    this.canvas=canvas;this.compact=compact;this.batches=new Map();
    const gl=this.gl=canvas.getContext('webgl2',{alpha:true,antialias:!compact,premultipliedAlpha:true,powerPreference:'low-power'});
    if(!gl)throw Error('Sin WebGL');
    const prog=this.program=program(gl);
    this.uniform={};
    for(const k of ['aim','lens','screen','direction','shadow','ground','growth'])this.uniform[k]=gl.getUniformLocation(prog,k);
    gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  }
  paper(layout,survey){
    const gl=this.gl,{x,z,w,d}=layout.bounds;
    this.survey=survey;
    this.span=Math.max(1550,Math.max(w,d)*2.65);
    const map=cartography(layout,this.span,false,this.compact?768:1536);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
    gl.generateMipmap(gl.TEXTURE_2D);map.width=map.height=1;
    this.batch('ground',floorMesh(x,survey.floor,z));
  }
  remove(name){
    const gl=this.gl,old=this.batches.get(name);
    if(old){
      gl.deleteVertexArray(old.vao);gl.deleteBuffer(old.v);gl.deleteBuffer(old.e);this.batches.delete(name);
    }
  }
  batch(name,data){
    this.remove(name);
    if(!data?.indices.length)return;
    const gl=this.gl,vao=gl.createVertexArray(),v=gl.createBuffer(),e=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,v);
    gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.batches.set(name,{vao,v,e,count:data.indices.length,type:data.indices.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT});
  }
  draw(c,phase,light,growth){
    const gl=this.gl,s=this.survey,cv=this.canvas,u=this.uniform;
    if(!s||gl.isContextLost())return;
    const dpr=Math.min(window.devicePixelRatio||1,this.compact?1.12:1.75,2200/Math.max(c.w,c.h));
    const w=Math.round(c.w*dpr),h=Math.round(c.h*dpr);
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const p=s.pose(c),{x,z}=s.bounds;
    const hill=(c.heightAt(...s.map(x,z))*c.factor-c.h0)*c.st*c.scale*(1-phase);
    gl.uniform4f(u.aim,p.x,p.y,p.z,p.range);
    gl.uniform4f(u.direction,Math.cos(p.yaw),Math.sin(p.yaw),Math.cos(p.tilt),Math.sin(p.tilt));
    gl.uniform4f(u.screen,c.w,c.h,2*c.cx/c.w-1,1-2*(c.cy-hill)/c.h);
    gl.uniform4f(u.lens,smooth(phase),focal(c),phase,clamp(light,0,1));
    gl.uniform4f(u.ground,x,z,s.floor,this.span);
    gl.uniform3f(u.growth,growth.city,growth.station,growth.yard);
    const draw=name=>{
      const b=this.batches.get(name);
      if(!b)return;
      gl.bindVertexArray(b.vao);gl.drawElements(gl.TRIANGLES,b.count,b.type,0);
    };
    gl.uniform1f(u.shadow,0);draw('ground');
    gl.uniform1f(u.shadow,1);
    // Un pequeño sesgo de profundidad mantiene la sombra pegada al plano.
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1);
    if(growth.city>0)draw('city');
    if(growth.station>0)draw('station');
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniform1f(u.shadow,0);draw('yard');
    if(growth.city>0)draw('city');
    if(growth.station>0)draw('station');
    gl.bindVertexArray(null);
  }
  clear(){
    for(const name of this.batches.keys())this.remove(name);
    this.survey=null;
    this.canvas.width=this.canvas.height=1;
  }
  dispose(){
    this.clear();const gl=this.gl;
    gl.deleteProgram(this.program);gl.deleteTexture(this.texture);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.canvas.remove();
  }
}
