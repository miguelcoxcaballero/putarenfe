// Cielo de la portada: atmósfera física (Rayleigh, Mie y ozono) y nubes volumétricas con luz propia.
//   gcc -O3 -march=native -ffast-math -fopenmp cielo.c -o cielo -lm
//   cielo pano|vista ancho alto salida.f32 t  elev_sol azim_sol cobertura densidad base techo semilla  [ex ey ez  fx fy fz  ux uy uz  fov_vertical]
// Ejes: y arriba, metros. Salida: RGB float32, radiancia relativa con el sol a 1. La última fila impresa es la luz directa del sol.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float x,y,z;}V;
static inline V v(float x,float y,float z){V r={x,y,z};return r;}
static inline V mas(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V por(V a,float k){return v(a.x*k,a.y*k,a.z*k);}
static inline V mul(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float pto(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V nor(V a){return por(a,1/sqrtf(pto(a,a)));}
static inline V ex(V a){return v(expf(-a.x),expf(-a.y),expf(-a.z));}
static inline float lim(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float suave(float a,float b,float x){x=lim((x-a)/(b-a),0,1);return x*x*(3-2*x);}
#define RT 6360e3f
#define RA 6460e3f
static const V BR={5.8e-6f,13.5e-6f,33.1e-6f},BO={.65e-6f,1.88e-6f,.085e-6f};
static float BM=6e-6f;
static float esfera(V p,V d,float R){float b=pto(p,d),c=pto(p,p)-R*R,q=b*b-c;if(q<0)return -1;q=sqrtf(q);return -b+q;}
static void dens(float h,float*r,float*m,float*o){*r=expf(-h/8000);*m=expf(-h/1200);*o=lim(1-fabsf(h-25000)/15000,0,1);}
#define TL 256
static V LUT[TL][64];
static V hondo(V p,V d){ // transmitancia hasta fuera
  float b=pto(p,d),c=pto(p,p)-RT*RT;if(b<0&&b*b-c>0)return v(0,0,0);
  float L=esfera(p,d,RA),s=L/40;V a=v(0,0,0);
  for(int i=0;i<40;i++){V q=mas(p,por(d,(i+.5f)*s));float r,m,o;dens(sqrtf(pto(q,q))-RT,&r,&m,&o);a=mas(a,v((BR.x*r+BM*1.1f*m+BO.x*o)*s,(BR.y*r+BM*1.1f*m+BO.y*o)*s,(BR.z*r+BM*1.1f*m+BO.z*o)*s));}
  return ex(a);}
static void tabla(){
  #pragma omp parallel for
  for(int i=0;i<TL;i++)for(int j=0;j<64;j++){float mu=-.25f+1.25f*i/(TL-1),h=100e3f*powf(j/63.f,2);V d=v(sqrtf(fmaxf(0,1-mu*mu)),mu,0);LUT[i][j]=hondo(v(0,RT+h+1,0),d);}}
static V trans(float h,float mu){float a=lim((mu+.25f)/1.25f*(TL-1),0,TL-1.001f),b=lim(sqrtf(fmaxf(h,0)/100e3f)*63,0,62.999f);int i=a,j=b;a-=i;b-=j;
  V p=mas(por(LUT[i][j],1-b),por(LUT[i][j+1],b)),q=mas(por(LUT[i+1][j],1-b),por(LUT[i+1][j+1],b));return mas(por(p,1-a),por(q,a));}
static float hg(float c,float g){float k=1+g*g-2*g*c;return (1-g*g)/(12.56637f*k*sqrtf(k));}
static V SOL;
// Luz dispersada entre la cámara y la distancia L; devuelve además la transmitancia del tramo.
static V aire(V d,float L,V*T,int N){
  V p=v(0,RT+20,0);float top=esfera(p,d,RA),b=pto(p,d),c=pto(p,p)-RT*RT,q=b*b-c;if(b<0&&q>0)top=fminf(top,-b-sqrtf(q));
  if(L>top)L=top;float mu=pto(d,SOL),fr=3/(50.2655f)*(1+mu*mu),fm=hg(mu,.8f)*.93f+.07f/12.566f,t0=0;V a=v(0,0,0),l=v(0,0,0);
  for(int i=0;i<N;i++){float t1=L*powf((i+1.f)/N,2.2f),s=t1-t0,t=t0+s*.5f;t0=t1;V x=mas(p,por(d,t));float R=sqrtf(pto(x,x)),h=R-RT,r,m,o;dens(h,&r,&m,&o);
    V k=v((BR.x*r+BM*1.1f*m+BO.x*o)*s,(BR.y*r+BM*1.1f*m+BO.y*o)*s,(BR.z*r+BM*1.1f*m+BO.z*o)*s);V tr=ex(mas(a,por(k,.5f)));a=mas(a,k);
    float ms=pto(x,SOL)/R;V S=trans(h,ms);
    // Dispersión múltiple aproximada: isótropa, según la altura del sol.
    float e=suave(-.18f,.5f,ms)*.055f;V mm=v(e*.75f,e*.95f,e*1.15f);
    V in=v(BR.x*r*(S.x*fr+mm.x)+BM*m*(S.x*fm+mm.x*.8f),BR.y*r*(S.y*fr+mm.y)+BM*m*(S.y*fm+mm.y*.8f),BR.z*r*(S.z*fr+mm.z)+BM*m*(S.z*fm+mm.z*.8f));
    l=mas(l,por(mul(in,tr),s));}
  if(T)*T=ex(a);return l;}
// ---- Ruido ----
static unsigned SEM=7;
static inline unsigned hs(int x,int y,int z){unsigned h=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)z*2147483647u*3u+SEM*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;return h^(h>>13);}
static inline float gr(int x,int y,int z,float a,float b,float c){unsigned h=hs(x,y,z)&15;float u=h<8?a:b,w=h<4?b:(h==12||h==14)?a:c;return ((h&1)?-u:u)+((h&2)?-w:w);}
static float perlin(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);x-=i;y-=j;z-=k;float u=x*x*x*(x*(x*6-15)+10),w=y*y*y*(y*(y*6-15)+10),q=z*z*z*(z*(z*6-15)+10);
  #define L(a,b,t) ((a)+(t)*((b)-(a)))
  return L(L(L(gr(i,j,k,x,y,z),gr(i+1,j,k,x-1,y,z),u),L(gr(i,j+1,k,x,y-1,z),gr(i+1,j+1,k,x-1,y-1,z),u),w),L(L(gr(i,j,k+1,x,y,z-1),gr(i+1,j,k+1,x-1,y,z-1),u),L(gr(i,j+1,k+1,x,y-1,z-1),gr(i+1,j+1,k+1,x-1,y-1,z-1),u),w),q);}
static float worley(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);float m=9;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){unsigned h=hs(i+a,j+b,k+c);float dx=i+a+(h&1023)/1023.f-x,dy=j+b+((h>>10)&1023)/1023.f-y,dz=k+c+((h>>20)&1023)/1023.f-z,d=dx*dx+dy*dy+dz*dz;if(d<m)m=d;}return 1-lim(sqrtf(m),0,1);}
static float COB,DEN,BASE,TECHO,TI;
static float nube(V p,int fino){
  float h=(p.y-BASE)/(TECHO-BASE);if(h<=0||h>=1)return 0;
  float vx=p.x+TI*9,vz=p.z+TI*4;                          // viento
  // Mapa de cúmulos: dónde nacen y hasta dónde suben.
  float mx=vx/5200,mz=vz/5200;float w=perlin(mx,3.3f,mz)*.62f+perlin(mx*2.1f,7.7f,mz*2.1f)*.3f+perlin(mx*4.3f,1.1f,mz*4.3f)*.16f;
  float cu=suave(1-COB-.28f,1-COB+.34f,w*.5f+.5f+.02f);if(cu<=.01f)return 0;
  float alto=.25f+.75f*cu,perfil=suave(0,.07f,h)*(1-suave(alto*.55f,alto,h));if(perfil<=0)return 0;
  float x=vx/1150,y=(p.y-TI*2.2f)/950,z=vz/1150;
  float b=worley(x,y,z)*.58f+worley(x*2.03f+5,y*2.03f,z*2.03f)*.28f+worley(x*4.1f,y*4.1f+9,z*4.1f)*.14f;
  float d=perfil*cu*1.25f-(1-b)*.92f+.06f;if(d<=0)return 0;
  if(fino){ // coliflor: bordes duros arriba, deshilachados abajo
    float e=worley(x*8.7f,y*8.7f-TI*.01f,z*8.7f)*.6f+worley(x*18.f+3,y*18.f,z*18.f)*.28f+worley(x*37.f,y*37.f+3,z*37.f)*.12f;
    float q=L(1-e,e,1-suave(.05f,.35f,h)*1.f);d-=(1-e)*.2f*(1-suave(.1f,.6f,d))*(h>.12f?1:.6f)+0*q;if(d<=0)return 0;}
  return lim(d*5.5f,0,1)*DEN*(.55f+.45f*suave(0,.5f,h));}
static float cirros(V d,float*c){ // velo alto y fino
  if(d.y<.03f)return 0;float t=9500/d.y;float x=(d.x*t+TI*14)/9000,z=(d.z*t+TI*6)/9000;float q=0,a=.5f,f=1;for(int i=0;i<5;i++){q+=a*perlin(x*f+q*.6f,2.f*i,z*f*2.6f);a*=.55f;f*=2.1f;}
  *c=t;return suave(.06f,.5f,q+.03f)*.35f*suave(.03f,.2f,d.y);}
static V rayo(V o,V d,unsigned rn){
  V base=aire(d,1e9f,0,28);float mu=pto(d,SOL);
  // Cirros
  float cd=0;float ci=cirros(d,&cd);if(ci>0){V S=trans(9500,SOL.y);float f=hg(mu,.6f)*2.2f+.05f;base=mas(por(base,1-ci*.6f),por(mas(por(S,f),v(.03f,.035f,.045f)),ci*.62f));}
  if(d.y<=.012f)return base;
  float t0=(BASE-o.y)/d.y,t1=(TECHO-o.y)/d.y;if(t0>42000)return base;if(t1>t0+16000)t1=t0+16000;
  int N=d.y>.25f?110:170;float s=(t1-t0)/N,T=1,dist=0,wd=0;V l=v(0,0,0);float j=(rn&0xffff)/65536.f;
  V amb0=v(.050f,.066f,.092f),amb1=v(.10f,.13f,.175f);float es=suave(-.05f,.45f,SOL.y);amb0=por(amb0,.35f+.65f*es);amb1=por(amb1,.35f+.65f*es);
  // Tres órdenes de dispersión con menos extinción y fase más suave en cada una.
  float f[3];for(int k=0;k<3;k++){float g=powf(.55f,k);f[k]=.72f*hg(mu,.82f*g)+.28f*hg(mu,-.22f*g);}
  float t=t0+j*s;int vac=0;
  for(;t<t1;){V p=mas(o,por(d,t));float q=nube(p,0);if(q<=0){t+=s*(vac>3?1.6f:1);vac++;continue;}
    if(vac>3){t-=s*.8f;vac=0;continue;}vac=0;
    q=nube(p,1);float ss=s*.5f;if(q>0){float od=0,st=35,u=st*.5f;for(int k=0;k<7;k++){od+=nube(mas(p,por(SOL,u)),k<4)*st;u+=st*.5f;st*=1.75f;u+=st*.5f;}
      V S=trans(p.y,SOL.y);float h=lim((p.y-BASE)/(TECHO-BASE),0,1);float ld=0,a=1,b=1;for(int k=0;k<3;k++){ld+=a*f[k]*expf(-od*b);a*=.62f;b*=.28f;}
      float polvo=1-.55f*expf(-q*160);V li=mas(por(S,ld*3.6f*polvo),mas(por(amb0,1-h),por(amb1,h)));
      float e=expf(-q*ss);float w=T*(1-e);l=mas(l,por(li,w));dist+=w*t;wd+=w;T*=e;if(T<.004f){T=0;break;}}
    t+=ss;}
  if(wd<=0)return base;dist/=wd;V Ta;V a=aire(d,dist,&Ta,10);
  // La nube se ve a través del aire que la separa de la cámara; detrás queda el cielo.
  return mas(por(base,T),mas(por(a,1-T),mul(l,Ta)));}
int main(int n,char**a){
  if(n<14)return 1;int W=atoi(a[2]),H=atoi(a[3]);TI=atof(a[5]);float el=atof(a[6])*.0174533f,az=atof(a[7])*.0174533f;COB=atof(a[8]);DEN=atof(a[9]);BASE=atof(a[10]);TECHO=atof(a[11]);SEM=atoi(a[12]);BM=6e-6f*atof(a[13]);
  SOL=v(-sinf(az)*cosf(el),sinf(el),cosf(az)*cosf(el));tabla();
  int pano=!strcmp(a[1],"pano");V o=v(0,20,0),F=v(0,0,1),U=v(0,1,0),R=v(1,0,0);float k=1;
  if(!pano){o=v(atof(a[14]),atof(a[15])+20,atof(a[16]));F=nor(v(atof(a[17]),atof(a[18]),atof(a[19])));U=nor(v(atof(a[20]),atof(a[21]),atof(a[22])));R=nor(v(F.y*U.z-F.z*U.y,F.z*U.x-F.x*U.z,F.x*U.y-F.y*U.x));U=v(R.y*F.z-R.z*F.y,R.z*F.x-R.x*F.z,R.x*F.y-R.y*F.x);k=tanf(atof(a[23])*.0087266f);}
  float*q=malloc(12ul*W*H);
  #pragma omp parallel for schedule(dynamic,4)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){V d;if(pano){float th=3.14159f*(y+.5f)/H,ph=6.2831853f*((x+.5f)/W);d=v(sinf(ph)*sinf(th),cosf(th),cosf(ph)*sinf(th));}
    else d=nor(mas(F,mas(por(R,(2*(x+.5f)/W-1)*k*W/H),por(U,(1-2*(y+.5f)/H)*k))));
    unsigned rn=hs(x*7+1,y*13+5,77);V c;
    if(d.y<0&&pano){V e=v(d.x,.004f,d.z);c=por(aire(nor(e),1e9f,0,20),.45f);}else c=rayo(o,d,rn);
    float*r=q+3ul*(y*(size_t)W+x);r[0]=c.x;r[1]=c.y;r[2]=c.z;}
  FILE*f=fopen(a[4],"wb");fwrite(q,12,(size_t)W*H,f);fclose(f);V S=trans(20,SOL.y);printf("%g %g %g\n",S.x,S.y,S.z);return 0;}
