/* eslint-disable */
/* Live ring: builds the metal and stones in millimetres and draws them with WebGL2.
   Diamonds are traced through their real facets, so they sparkle as the ring turns. */
export const Ring3D=(()=>{
const {sin,cos,PI,sqrt,abs,asin,max,min,atan2,hypot,sign}=Math,V=(a,b,c)=>[a,b,c],
sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nor=a=>mul(a,1/(hypot(...a)||1));
/* ---------- stone outlines, half width = 1, long side along y ---------- */
const arcs=(L,k)=>{const r=(L*L+1)/2;return{r,al:asin(L/r)}};
const O={
Round:{w:3.25,at:s=>{const a=s*2*PI;return[cos(a),sin(a),a]}},
Oval:{w:2.85,at:s=>{const t=s*2*PI,x=cos(t),y=1.36*sin(t);return[x,y,atan2(sin(t)/1.36,cos(t))]}},
Cushion:{w:2.85,at:s=>{const a=s*2*PI,q=1.45,c=cos(a),n=sin(a),h=(abs(c)**q+abs(n)**q)**(1/q),k=h**(1-q);return[sign(c)*abs(c)**(q-1)*k,sign(n)*abs(n)**(q-1)*k,a]}},
Marquise:{w:2.35,at:s=>{const {r,al}=arcs(2);s=(s+.25)%1;const right=s<.5,a=-al+2*al*(right?s*2:s*2-1);return right?[r*cos(a)-r+1,r*sin(a),a]:[-(r*cos(a)-r+1),-r*sin(a),a+PI]}},
Pear:{w:2.75,at:s=>{const T=1.85,{r,al}=arcs(T),o=-.42;s=(s+.25)%1;/* starts at the round end, goes right, to the tip */if(s<.22){const a=-PI/2+s/.22*PI/2;return[cos(a),sin(a)+o,a]}if(s<.5){const a=(s-.22)/.28*al;return[r*cos(a)-r+1,r*sin(a)+o,a]}if(s<.78){const a=(.78-s)/.28*al;return[-(r*cos(a)-r+1),r*sin(a)+o,PI-a]}const a=PI+(s-.78)/.22*PI/2;return[cos(a),sin(a)+o,a]}},
Emerald:{w:2.5}};
const EM=[[1,.98],[.58,1.4],[-.58,1.4],[-1,.98],[-1,-.98],[-.58,-1.4],[.58,-1.4],[1,-.98]];
O.Emerald.at=s=>{const L=EM.map((p,i)=>{const q=EM[(i+1)%8];return hypot(q[0]-p[0],q[1]-p[1])}),T=L.reduce((a,b)=>a+b);let d=((s%1+1)%1)*T,i=0;while(d>L[i]&&i<7)d-=L[i++];const p=EM[i],q=EM[(i+1)%8],k=d/L[i];return[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k,atan2(-(q[0]-p[0]),q[1]-p[1])]};
const PR={Round:[1/12,3/12,5/12,7/12,9/12,11/12],Oval:[.12,.38,.62,.88],Cushion:[.125,.375,.625,.875],Marquise:[.25,.75,.08,.42,.58,.92],Pear:[.25,.02,.48,.64,.86]};
/* ---------- facets: every stone is the space inside a list of planes ---------- */
const facet=(p,r0,z0,r1,z1)=>{const h=p[0]*cos(p[2])+p[1]*sin(p[2]),up=z1>z0?1:-1,a=abs(z1-z0),b=(r0-r1)*h*up,l=hypot(a,b),n=[cos(p[2])*a/l,sin(p[2])*a/l,b/l];return[...n,h*r0*a/l+z0*b/l]};
function planes(k,small){const at=O[k].at,H=.31,G=.022,D=.86,f=[[0,0,1,H+G]],odd=k==="Marquise"||k==="Pear"?1/16:0;
if(k==="Emerald"){const m=EM.map((p,i)=>{const q=EM[(i+1)%8];return[(p[0]+q[0])/2,(p[1]+q[1])/2,atan2(-(q[0]-p[0]),q[1]-p[1])]});for(const p of m){f.push(facet(p,1,G,.86,G+.15),facet(p,.86,G+.15,.75,G+.245),facet(p,.75,G+.245,.64,G+H),facet(p,1,-G,.74,-.36),facet(p,.74,-.36,.42,-.66),facet(p,.42,-.66,0,-D),[cos(p[2]),sin(p[2]),0,p[0]*cos(p[2])+p[1]*sin(p[2])])}return f}
for(let i=0;i<8;i++){const p=at(i/8+odd);f.push(facet(p,1,G,.56,G+H),facet(p,1,-G,0,-D));if(!small)f.push(facet(at((i+.5)/8+odd),.525,G+H,.76,G+H-.095))}
const n=small?0:16;for(let i=0;i<n;i++){const p=at((i+.5)/16);f.push(facet(p,.99,G,.72,G+.245),facet(p,.99,-G,.2,-G-.735))}
const g=small?16:32;for(let i=0;i<g;i++){const p=at((i+.5)/g);f.push([cos(p[2]),sin(p[2]),0,(p[0]*cos(p[2])+p[1]*sin(p[2]))])}
return f}
function solid(f){const o=[];f.forEach((p,i)=>{const n=p.slice(0,3),u=nor(cross(abs(n[2])<.9?[0,0,1]:[1,0,0],n)),v=cross(n,u),c=mul(n,p[3]);let g=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>plus(plus(c,u,a*9),v,b*9));f.forEach((q,j)=>{if(j===i||!g.length)return;const s=g.map(x=>dot(q,x)-q[3]),r=[];g.forEach((x,m)=>{const e=(m+1)%g.length;if(s[m]<=1e-7)r.push(x);if((s[m]<-1e-7&&s[e]>1e-7)||(s[m]>1e-7&&s[e]<-1e-7))r.push(plus(x,sub(g[e],x),s[m]/(s[m]-s[e])))});g=r});for(let m=1;m<g.length-1;m++)for(const x of [g[0],g[m],g[m+1]])o.push(...x,...n)});return new Float32Array(o)}
/* ---------- metal ---------- */
function Metal(){const P=[],X=[];let vol=0;const grid=(rows,cols,at,cr,cc)=>{const b=P.length/3,x0=X.length;for(let i=0;i<rows;i++)for(let j=0;j<cols;j++)P.push(...at(i,j));for(let i=0;i<(cr?rows:rows-1);i++)for(let j=0;j<(cc?cols:cols-1);j++){const a=b+i*cols+j,c=b+(i+1)%rows*cols+j,d=b+i*cols+(j+1)%cols,e=b+(i+1)%rows*cols+(j+1)%cols;X.push(a,c,d,d,c,e)}let v=0;for(let i=x0;i<X.length;i+=3){const g=k=>[P[X[i+k]*3],P[X[i+k]*3+1],P[X[i+k]*3+2]];v+=dot(g(0),cross(g(1),g(2)))/6}vol+=abs(v)};
const tube=(pts,rad,closed,flat=1,ref)=>{const n=pts.length;grid(n,10,(i,j)=>{const a=pts[closed?(i+n-1)%n:max(i-1,0)],b=pts[closed?(i+1)%n:min(i+1,n-1)],t=nor(sub(b,a));const s=nor(ref?sub(ref,mul(t,dot(ref,t))):cross(t,closed?[0,1,0]:[.3,.1,1]));const u=cross(s,t),f=j/10*2*PI,r=typeof rad==="function"?rad(i/(n-1)):rad;return plus(plus(pts[i],s,cos(f)*r),u,sin(f)*r*flat)},closed,true)};
const ball=(c,r)=>grid(7,8,(i,j)=>{const a=i/6*PI,b=j/8*2*PI;return[c[0]+r*sin(a)*cos(b),c[1]+r*cos(a),c[2]+r*sin(a)*sin(b)]},false,true);
const done=()=>{const N=new Float32Array(P.length);for(let i=0;i<X.length;i+=3){const g=k=>[P[X[i+k]*3],P[X[i+k]*3+1],P[X[i+k]*3+2]],n=cross(sub(g(1),g(0)),sub(g(2),g(0)));for(let k=0;k<3;k++)for(let m=0;m<3;m++)N[X[i+k]*3+m]+=n[m]}const o=new Float32Array(P.length*2);for(let i=0;i<P.length;i+=3){const n=nor([N[i],N[i+1],N[i+2]]);o.set([P[i],P[i+1],P[i+2],...n],i*2)}return{v:o,i:new Uint32Array(X),vol}};
return{grid,tube,ball,done}}
/* smooth curve through points */
const curve=(p,n)=>{const o=[],m=p.length-1;for(let i=0;i<=n;i++){const t=i/n*m,k=min(t|0,m-1),f=t-k,g=j=>p[min(max(j,0),m)],a=g(k-1),b=g(k),c=g(k+1),d=g(k+2);o.push([0,1,2].map(x=>.5*(2*b[x]+(c[x]-a[x])*f+(2*a[x]-5*b[x]+4*c[x]-d[x])*f*f+(3*b[x]-a[x]-3*c[x]+d[x])*f*f*f)))}return o};
const inner=size=>(40+ +size)/PI/2;
/* ---------- put a ring together ---------- */
function model(S){const m=Metal(),gems=[],Ri=inner(S.size),pave=S.band==="Pave",tw=S.band==="Twist",th=1.7,Ro=Ri+th,w=O[S.shape].w*S.ct**(1/3);let melee=0;
const lay=(x,y,z)=>[x,z,-y];
/* band */
if(tw)for(const j of [0,1]){const n=220,p=[];for(let i=0;i<n;i++){const a=i/n*2*PI,f=a*9+j*PI,r=Ri+.98+.36*cos(f);p.push([r*cos(a),r*sin(a),.72*sin(f)])}m.grid(n,12,(i,k)=>{const a=p[(i+n-1)%n],b=p[(i+1)%n],t=nor(sub(b,a)),u=nor([p[i][0],p[i][1],0]),s=nor(cross(t,u)),q=cross(s,t),f=k/12*2*PI;return plus(plus(p[i],s,cos(f)*.6),q,sin(f)*.6)},true,true)}
else m.grid(160,28,(i,j)=>{const a=i/160*2*PI,f=j/28*2*PI,top=max(0,sin(a)),W=pave?1.02:1.12-.16*top,c=cos(f),s=sin(f),u=c>0?c**.75*th*.62:-(abs(c)**.6)*th*.38,v=sign(s)*abs(s)**.7*W;const r=Ri+th*.38+u;return[r*cos(a),r*sin(a),v]},true,true);
/* one held stone: centre c (girdle), up direction tilt t */
const place=(k,s,x,y,tilt,prongR,deep)=>{const ct=cos(tilt),st=sin(tilt),L=(px,py,pz)=>{const q=lay(px,py,pz);return[x+q[0]*ct+q[1]*st,y-q[0]*st+q[1]*ct,q[2]]};
gems.push({k,s,t:[x,y,0],r:[ct,-st,0, 0,0,-1, st,ct,0]});const at=O[k].at,ps=k==="Emerald"?[[.8,1.2],[-.8,1.2],[-.8,-1.2],[.8,-1.2]]:PR[k].map(u=>k==="Marquise"&&abs(u*2-.5)%1<.01?[0,u<.5?2:-2]:k==="Pear"&&u===.25?[0,1.43]:at(u));
for(const p of ps){const h=hypot(p[0],p[1]),e=prongR/s*.55,g=q=>[p[0]*q+p[0]/h*e,p[1]*q+p[1]/h*e],pt=(q,z)=>{const a=g(q);return L(a[0]*s,a[1]*s,z)},big=h>1.5?.72:1;m.tube(curve([pt(.2*big,-deep),pt(.5*big,-.52*s),pt(.9,-.12*s),pt(1.0,.08*s),pt(.93,.27*s),pt(.8,.33*s)],22),u=>prongR*(u>.9?sqrt(max(0,1-((u-.9)/.1)**2))+.001:.86+.14*u),false,1,sub(L(-p[1],p[0],0),L(0,0,0)))}
const rail=(q,z,r)=>{const o=[];for(let i=0;i<72;i++){const p=at((i+.5)/72);o.push(L(p[0]*q*s,p[1]*q*s,z))}m.tube(o,r,true)};rail(.6,-.47*s,.3)};
const yG=Ro+.8*w-.15+(tw?.25:0),pr=min(.52,.34+.05*S.ct);
place(S.shape,w,0,yG,0,pr,yG-Ro+.7);
/* melee helper */
const small=(c,x,up,r)=>{const z=nor(up),a=nor(x),b=cross(z,a);gems.push({k:"melee",s:r,t:c,r:[...a,...b,...z]});melee+=(r/3.25)**3};
let reach=w;
if(S.style==="Halo"){const off=.98+pr*.25,at=O[S.shape].at,D=[],n=240;for(let i=0;i<n;i++)D.push(at((i+.5)/n));const q=D.map((_,i)=>{let a=0,b=0;for(let j=-5;j<=5;j++){const g=D[(i+j+n)%n][2];a+=cos(g);b+=sin(g)}const l=hypot(a,b);return[D[i][0]*w+a/l*off,D[i][1]*w+b/l*off]});let len=0;const acc=q.map((p,i)=>{const e=q[(i+1)%n],d=len;len+=hypot(e[0]-p[0],e[1]-p[1]);return d});const y=yG-.1*w,N=Math.round(len/1.5);
m.tube(q.filter((_,i)=>i%2===0).map(p=>[p[0],y-.42,-p[1]]),.72,true,.62);m.tube(q.filter((_,i)=>i%2===0).map(p=>[p[0]*.72,y-1.35,-p[1]*.72]),.28,true);
const get=d=>{d=(d+len)%len;let i=acc.findIndex((a,j)=>(j===n-1?len:acc[j+1])>=d);const e=q[(i+1)%n],g=((j=>j===n-1?len:acc[j+1])(i)-acc[i])||1,f=(d-acc[i])/g;return[q[i][0]+(e[0]-q[i][0])*f,q[i][1]+(e[1]-q[i][1])*f]};
for(let i=0;i<N;i++){const d=len*i/N,a=get(d),b=get(d+.2),t=nor([b[0]-a[0],0,-(b[1]-a[1])]);small([a[0],y+.06,-a[1]],t,[0,1,0],.66);const c=get(d+len/N/2),e=get(d+len/N/2+.2),o=nor([-(e[1]-c[1]),0,-(e[0]-c[0])]);for(const s of [-1,1])m.ball([c[0]+o[0]*.5*s,y+.08,-c[1]+o[2]*.5*s],.17)}
for(let i=0;i<4;i++){const p=q[(i*60+30)%n];m.tube(curve([[p[0]*.3,Ro-.5,-p[1]*.2],[p[0]*.62,y-1.7,-p[1]*.62],[p[0]*.98,y-.5,-p[1]*.98]],12),.27,false)}reach=w+1.8}
if(S.style==="Three Stone"){const s2=w*.66,wide=O[S.shape].at(0)[0]||1;for(const d of [-1,1]){const x=d*(w+s2+.1),a=d*.34,by=sqrt(max(4,Ro*Ro-x*x)),y=max(by+.7*s2,(by+.8*s2+yG)/2);place(S.shape,s2,x,y,a,pr*.85,(y-by)/cos(a)+.75);melee+=S.ct*.66**3/1}reach=w+s2*2.1}
if(pave){const a0=asin(min(.8,(S.style==="Three Stone"?w*.9:S.style==="Halo"?w*.55:w*.42)/Ro))+.08,st=1.5/Ro;for(const d of [-1,1])for(let i=0;i<14;i++){const a=PI/2+d*(a0+i*st);if(abs(a-PI/2)>1.75)break;const u=[cos(a),sin(a),0],t=[-sin(a),cos(a),0];small(mul(u,Ro+.0),t,u,.64);const b=a+d*st/2,v=[cos(b),sin(b),0];for(const z of [-1,1])m.ball(plus(mul(v,Ro-.02),[0,0,1],.58*z),.16)}}
const g=m.done(),top=yG+.33*w;return{g,gems,Ri,Ro,w,yG,top,reach,melee,len:O[S.shape],grams:v=>g.vol*v/1000}}
/* ---------- drawing ---------- */
const ENV=`
float bx(vec3 d,vec3 l,float a,float b){return smoothstep(a,b,dot(d,normalize(l)));}
vec3 studio(vec3 d){float v=mix(.13,.74,smoothstep(-.7,.8,d.y));
v+=1.5*bx(d,vec3(.1,1.,.25),.72,.90);
v+=1.25*smoothstep(.16,.05,abs(d.x-.62))*smoothstep(-.35,.1,d.y)*smoothstep(.0,.2,d.z);
v+=.95*smoothstep(.13,.04,abs(d.x+.70))*smoothstep(-.5,.1,d.y);
v+=.8*bx(d,vec3(-.3,.25,1.),.93,.97);
v*=1.-.62*smoothstep(.16,.03,abs(d.y-.02+.12*d.x));
return vec3(v)*mix(vec3(1.,.965,.92),vec3(.97,.985,1.),smoothstep(-.2,.9,d.y));}
vec3 spark(vec3 d){float h=length(cross(d,vec3(0,1,0)));float v=mix(.16,1.15,smoothstep(-.3,.6,d.y));
v+=4.*bx(d,vec3(.55,.8,.35),.955,.975)+3.6*bx(d,vec3(-.6,.65,.45),.96,.98)+3.2*bx(d,vec3(.1,.75,-.7),.95,.975)+3.*bx(d,vec3(-.35,.9,-.2),.97,.985)+1.7*bx(d,vec3(.8,.35,-.4),.96,.98)+1.6*bx(d,vec3(-.85,.3,-.35),.96,.98)+1.7*bx(d,vec3(.35,.35,.95),.965,.985);
v*=mix(.38,1.,smoothstep(-.15,.15,sin(atan(d.x,d.z)*6.+d.y*3.)));return vec3(v)*mix(vec3(1.,.95,.88),vec3(.95,.98,1.04),smoothstep(-.2,.8,d.y));}
vec3 tone(vec3 c){c=c*(1.+c*.12)/(1.+c*.42);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
const HD="#version 300 es\nprecision highp float;precision highp int;\n";
const SRC={
metal:[`in vec3 p,n;uniform mat4 M;out vec3 w,v;void main(){w=p;v=n;gl_Position=M*vec4(p,1.);}`,
`in vec3 w,v;out vec4 o;uniform vec3 E,C;uniform float Ri,yG,gw,L;${ENV}
void main(){vec3 d=normalize(w-E),n=normalize(v);if(dot(d,n)>0.)n=-n;vec3 r=reflect(d,n);float f=pow(1.-max(0.,-dot(d,n)),5.);vec3 e=studio(r)*.72+studio(normalize(r+n*.7))*.28;
float R=length(w.xy);float in_=smoothstep(Ri+.45,Ri+.05,R)*step(w.y,Ri);float q=clamp(e.g*.95,0.,1.);vec3 c=e*mix(mix(C*C*1.05,C,q),vec3(1.),f*.55+.18*smoothstep(1.1,2.,e.g));c*=mix(1.,.62+.25*n.y,in_);
float under=smoothstep(gw*1.1,gw*.3,length(w.xz))*smoothstep(yG,yG-gw*.7,w.y)*step(Ri+1.,w.y);c*=1.-.45*under;
o=vec4(tone(c*1.55)*L,1.);}`],
gem:[`in vec3 p,n;uniform mat4 M;uniform mat3 Q;uniform vec3 T;uniform float s;out vec3 l;flat out vec3 fn;void main(){l=p;fn=n;gl_Position=M*vec4(Q*(p*s)+T,1.);}`,
`in vec3 l;flat in vec3 fn;out vec4 o;uniform mat3 Q;uniform vec3 T,E,C;uniform float s,L;uniform vec4 F[82];uniform int nf,nb;${ENV}
float fr(float c){float x=1.-clamp(c,0.,1.);return .172+.828*x*x*x*x*x;}
vec3 look(vec3 d){vec3 w=Q*d;vec3 c=spark(w);float sh=smoothstep(.965,.99,dot(w,normalize(E-T)));c*=1.-.75*sh;float dn=smoothstep(.0,-.5,w.y);return mix(c,C*(.30+.6*c),dn*.6);}
void main(){vec3 e=transpose(Q)*(E-T)/s,d=normalize(l-e),n=fn;float c=-dot(d,n);if(c<=0.)discard;float f=fr(c);vec3 col=f*look(reflect(d,n))*1.1;vec3 r=refract(d,n,1./2.42),p=l,w=vec3(1.-f);
for(int b=0;b<nb;b++){float t=1e9;int k=0;for(int i=0;i<nf;i++){float a=dot(F[i].xyz,r);if(a>1e-4){float q=(F[i].w-dot(F[i].xyz,p))/a;if(q<t){t=q;k=i;}}}
p+=r*max(t,0.);vec3 m=F[k].xyz;vec3 g=refract(r,-m,2.42);if(dot(g,g)>.5){float x=fr(dot(g,m));vec3 a1=refract(r,-m,2.385),a3=refract(r,-m,2.465);if(dot(a1,a1)<.5)a1=g;if(dot(a3,a3)<.5)a3=g;col+=w*(1.-x)*vec3(look(a1).r,look(g).g,look(a3).b);w*=x;if(w.r<.03)break;}r=reflect(r,m);}
col+=w*.45;o=vec4(tone(col*1.45)*L,1.);}`],
text:[`in vec3 p,n;uniform mat4 M;out vec2 u;void main(){u=n.xy;gl_Position=M*vec4(p,1.);}`,`in vec2 u;out vec4 o;uniform sampler2D X;uniform vec3 C;void main(){float a=texture(X,u).a*.82;o=vec4(C*C*.16*a,a);}`],
shade:[`in vec3 p,n;uniform mat4 M;out vec2 u;void main(){u=n.xy;gl_Position=M*vec4(p,1.);}`,`in vec2 u;out vec4 o;void main(){float a=.34*exp(-dot(u*u,vec2(9.,30.)))+.13*exp(-dot(u*u,vec2(3.2,5.)));a*=smoothstep(1.,.6,max(abs(u.x),abs(u.y)));o=vec4(vec3(.24,.10,.05)*a,a);}`]};
/* the finger inside a worn ring: it hides the back of the band and takes its shadow */
SRC.skin=[`in vec3 p,n;uniform mat4 M;out vec3 w;void main(){w=p;gl_Position=M*vec4(p,1.);}`,`in vec3 w;out vec4 o;uniform float gw,L;void main(){float z=max(0.,abs(w.z)-.9),a=.42*exp(-z*z/1.6)+.12*exp(-z*z/14.);a=max(a,.34*smoothstep(gw*1.5,gw*.55,length(w.xz))*step(0.,w.y));o=vec4(vec3(.22,.08,.04)*a*L,a);}`];
const COL={Yellow:[1,.72,.36],Rose:[1,.66,.52],White:[.90,.895,.88]};
function create(cv){const gl=cv.getContext("webgl2",{antialias:true,alpha:true,premultipliedAlpha:true});if(!gl)return null;
const pg={};for(const k in SRC){const p=gl.createProgram();[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].forEach((t,i)=>{const s=gl.createShader(t);gl.shaderSource(s,HD+SRC[k][i]);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(k+": "+gl.getShaderInfoLog(s));gl.attachShader(p,s)});gl.bindAttribLocation(p,0,"p");gl.bindAttribLocation(p,1,"n");gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};pg[k]={p,u:n=>u[n]??(u[n]=gl.getUniformLocation(p,n))}}
const mesh=(v,i)=>{const a=gl.createVertexArray();gl.bindVertexArray(a);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);for(const k of [0,1]){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,24,k*12)}let e;if(i){e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,i,gl.STATIC_DRAW)}gl.bindVertexArray(null);return{a,n:i?i.length:v.length/6,i:!!i,del(){gl.deleteVertexArray(a);gl.deleteBuffer(b);e&&gl.deleteBuffer(e)}}};
const draw=m=>{gl.bindVertexArray(m.a);m.i?gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0):gl.drawArrays(gl.TRIANGLES,0,m.n)};
const stones={},stone=k=>stones[k]||(stones[k]=(()=>{const f=k==="melee"?planes("Round",true):planes(k);return{m:mesh(solid(f)),f:new Float32Array(f.flat()),n:f.length}})());
const tx=gl.createTexture(),tc=document.createElement("canvas");tc.width=1024;tc.height=96;
let S,D,metal,txt,floor,skin;
function set(s){S=s;D=model(s);metal?.del();metal=mesh(D.g.v,D.g.i);txt?.del();txt=null;floor?.del();skin?.del();skin=null;const y=-D.Ro-.1,a=13,b=9;floor=mesh(new Float32Array([[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]].flatMap(([x,z])=>[x*a,y,z*b,x,z,0])));
if(s.text&&s.band!=="Twist"){const c=tc.getContext("2d");c.clearRect(0,0,1024,96);c.font=`italic 62px ${getComputedStyle(document.documentElement).getPropertyValue("--f-bodoni")||"Bodoni Moda"},serif`;c.textAlign="center";c.textBaseline="middle";c.fillText(s.text,512,50);gl.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tc);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
const h=1.75,sp=h*1024/96/D.Ri,o=[],n=48,q=(i,t)=>{const a=-PI/2+(i/n-.5)*sp,r=D.Ri-.02;return[r*cos(a),r*sin(a),(t-.5)*h,i/n,t,0]};for(let i=0;i<n;i++)o.push(...q(i,0),...q(i+1,0),...q(i+1,1),...q(i,0),...q(i+1,1),...q(i,1));txt=mesh(new Float32Array(o))}return D}
function render(cam,W=cv.width,H=cv.height,shadow=true){if(!D)return;const as=W/H,fv=.42,mid=(D.top-D.Ro)/2,half=(D.top+D.Ro)/2*1.13,hw=max(D.Ro,D.reach)*1.18,fit=max(half,hw/as)/Math.tan(fv/2),ds=fit/(cam.zoom||1)+D.Ro*.35,ty=mid+(cam.ty||0),cp=cos(cam.pitch),E=[ds*cp*sin(cam.yaw),ty+ds*sin(cam.pitch),ds*cp*cos(cam.yaw)],z=nor(sub(E,[0,ty,0])),x=nor(cross([0,1,0],z)),y=cross(z,x),t=1/Math.tan(fv/2),n=ds*.2,f=ds*3;
const pr=[t/as,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0],vw=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,E),-dot(y,E),-dot(z,E),1],M=[];for(let c=0;c<4;c++)for(let r=0;r<4;r++)M.push([0,1,2,3].reduce((s,k)=>s+pr[k*4+r]*vw[c*4+k],0));
paint(M,E,W,H,1,shadow&&cam.pitch>.02?()=>{use("shade",M);over(()=>draw(floor))}:null)}
const use=(k,M)=>{const g=pg[k];gl.useProgram(g.p);gl.uniformMatrix4fv(g.u("M"),false,M);return g.u},over=f=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);f();gl.depthMask(true);gl.disable(gl.BLEND)};
function paint(M,E,W,H,L,under){gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);const C=COL[S.col];let u;under?.();
u=use("metal",M);gl.uniform3fv(u("E"),E);gl.uniform3fv(u("C"),C);gl.uniform1f(u("L"),L);gl.uniform1f(u("Ri"),D.Ri);gl.uniform1f(u("yG"),D.yG);gl.uniform1f(u("gw"),D.w);draw(metal);
if(txt){u=use("text",M);gl.uniform3fv(u("C"),C);over(()=>draw(txt))}
u=use("gem",M);gl.uniform1f(u("L"),L);gl.uniform3fv(u("E"),E);gl.uniform3fv(u("C"),C);let last;for(const g of D.gems){const s=stone(g.k);if(last!==g.k){gl.uniform4fv(u("F"),s.f);gl.uniform1i(u("nf"),s.n);gl.uniform1i(u("nb"),g.k==="melee"?4:7);last=g.k}gl.uniformMatrix3fv(u("Q"),false,g.r);gl.uniform3fv(u("T"),g.t);gl.uniform1f(u("s"),g.s);draw(s.m)}}
/* A ring on a finger in a photo. x, y: middle of the finger in pixels; r: half its width; X, Y, Z: the ring's own directions as the camera sees them (Z along the finger, Y towards the stone); L: light. */
function wear(p,W=cv.width,H=cv.height){if(!D)return;const {X,Y,Z}=p,f=1.4*max(W,H),s=p.r/D.Ri,d=f/s,t=[(p.x-W/2)/s,(H/2-p.y)/s,-d],n=d*.15,q=d*3,E=[-dot(X,t),-dot(Y,t),-dot(Z,t)],a=2*f/W,b=2*f/H,c=(q+n)/(n-q),e=2*q*n/(n-q),M=[X,Y,Z,t].flatMap((v,i)=>[a*v[0],b*v[1],c*v[2]+(i===3?e:0),-v[2]]);
if(!skin){const o=[],N=48,R=D.Ri*.985,l=26,g=(i,z)=>[R*cos(i/N*2*PI),R*sin(i/N*2*PI),z,0,0,0];for(let i=0;i<N;i++)for(let j=0;j<8;j++){const z=-l+j*l/4,y=z+l/4;o.push(...g(i,z),...g(i+1,z),...g(i+1,y),...g(i,z),...g(i+1,y),...g(i,y))}skin=mesh(new Float32Array(o))}
paint(M,E,W,H,p.L??1,()=>{const u=use("skin",M);gl.uniform1f(u("gw"),D.w);gl.uniform1f(u("L"),p.L??1);gl.colorMask(false,false,false,false);draw(skin);gl.colorMask(true,true,true,true);gl.depthFunc(gl.LEQUAL);over(()=>draw(skin));gl.depthFunc(gl.LESS)})}
/* small still picture of any ring, for buttons and the bag */
function still(s,cam,size=240){const keep=S,w=cv.width,h=cv.height;cv.width=cv.height=size*2;set(s);render(cam,size*2,size*2,false);const u=cv.toDataURL("image/webp",.9);cv.width=w;cv.height=h;if(keep)set(keep);return u}
return{set,render,wear,still,get d(){return D},gl}}
return{create,O,inner}})();
