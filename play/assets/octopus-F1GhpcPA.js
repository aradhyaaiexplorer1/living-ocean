import{B as e,C as t,D as n,F as r,I as i,L as a,M as o,N as s,O as c,P as l,R as u,S as d,V as f,_ as p,b as m,c as h,d as g,f as ee,g as _,h as v,m as y,o as b,p as x,t as S,w as C,x as w,y as T}from"./index-6_dy76ZS.js";var E=Math.PI*2,D=new e,O=new e,te=new e,ne=new e,k=new l,re=new o,ie=new e(0,1,0),A=e=>e.toFixed(5),j=(e,t)=>{let n=(t-e)%E;return n>Math.PI?n-=E:n<-Math.PI&&(n+=E),n},M=3,ae=class{constructor(){this.ix=NaN,this.iz=NaN,this.a=0,this.b=0,this.c=0,this.d=0,this.nx=0,this.ny=1,this.nz=0}at(e,t){let n=Math.floor(e/M),r=Math.floor(t/M);if(n!==this.ix||r!==this.iz){this.ix=n,this.iz=r;let e=n*M,t=r*M;this.a=g(e,t),this.b=g(e+M,t),this.c=g(e,t+M),this.d=g(e+M,t+M)}let i=e/M-n,a=t/M-r,o,s,c;i+a<=1?(o=this.b-this.a,s=this.c-this.a,c=this.a+o*i+s*a):(o=this.d-this.c,s=this.d-this.b,c=this.d-o*(1-i)-s*(1-a));let l=1/Math.hypot(o,M,s);return this.nx=-o*l,this.ny=M*l,this.nz=-s*l,c}},oe=new ae,N=3.3,se=.088,ce=.004,le=.17,P=.14,ue=.3,F=1.62,de=1.19,fe=.92,pe=.085,me=.1,I=.07,he=1.455,ge=1.52,_e=.1,ve=.0036,ye=e=>se*Math.max(1-e,0)**.8+ce,be=[[.42,.33],[.72,.305],[1,.205],[1.17,.24],[1.33,.225],[1.52,.31],[F,.325]];function L(e){if(e<=.42){let t=1-e/.42;return .33*Math.sqrt(Math.max(0,1-t*t))}let t=be,n=0;for(;n<t.length-2&&e>t[n+1][0];)n++;let r=t[Math.max(0,n-1)],i=t[n],a=t[n+1],o=t[Math.min(t.length-1,n+2)],s=x((e-i[0])/(a[0]-i[0]),0,1),c=n===0?0:(a[1]-r[1])/(a[0]-r[0])*(a[0]-i[0]),l=(o[1]-i[1])/Math.max(o[0]-i[0],1e-6)*(a[0]-i[0]),u=s*s,d=u*s;return(2*d-3*u+1)*i[1]+(d-2*u+s)*c+(-2*d+3*u)*a[1]+(d-u)*l}var xe=e=>-.1+1.45*p(.92,1.5,e),Se=324,R=new Float32Array(650);{let e=.11,t=0,n=F/Se;R[Se*2]=e,R[649]=t;for(let r=323;r>=0;r--){let i=xe((r+.5)*n);e+=Math.sin(i)*n,t-=Math.cos(i)*n,R[r*2]=e,R[r*2+1]=t}}function z(e,t){let n=x(e/F,0,1)*Se,r=Math.min(323,Math.floor(n)),i=n-r;return t.set(0,v(R[r*2],R[r*2+2],i),v(R[r*2+1],R[r*2+3],i))}var Ce=e=>1-p(.86,1.08,e),we=e=>p(1.2,1.48,e);function B(e,t,n,r=0){let i=xe(e),a=L(e),o=a;for(let n=-1;n<=1;n+=2){let r=j(n*fe,t),i=e-de;a+=pe*Math.exp(-(i*i+o*r*o*r)/(me*me))}a=Math.max(a-r,0);let s=Ce(e),c=Math.exp(-((e-1.22)*(e-1.22))/.035),l=Math.sin(t),u=Math.cos(t),d=1+.07*s,f=u>=0?1-.07*s:(1-.3*s)*(1-.5*c);return z(e,n),n.x=l*a*d,n.y+=u*a*f*Math.cos(i),n.z+=u*a*f*Math.sin(i),n}var Te=z(1,new e),Ee=z(1.24,new e),V=new e(0,Te.y-.06,Te.z+.06);function De(t,n){let r=B(t,n,new e),i=B(t+.004,n,new e).sub(r).normalize(),a=B(t,n+.01,new e).sub(r).normalize();return{p:r,pa:i,pt:a,n:new e().crossVectors(i,a).normalize()}}var H=De(de,fe),U=De(he,ge),Oe=new e(0,1,0).cross(H.n).normalize(),ke=new e().crossVectors(H.n,Oe).normalize(),Ae=new e(0,1,0).cross(U.n).normalize(),je=new e().crossVectors(U.n,Ae).normalize(),W=e=>`vec3(${A(e.x)}, ${A(e.y)}, ${A(e.z)})`,Me=32,Ne=new Float32Array(33),G=0,Pe=(()=>{let e=new Float32Array(401);for(let t=1;t<=400;t++){let n=(t-1)/400*F,r=t/400*F;e[t]=e[t-1]+Math.hypot(r-n,L(r)-L(n))}G=e[400];for(let t=0;t<=Me;t++){let n=t/Me*G,r=0;for(;r<400&&e[r+1]<n;)r++;Ne[t]=Math.max(L((r+(n-e[r])/Math.max(e[r+1]-e[r],1e-9))/400*F),.004)}return t=>{let n=x(t/F,0,1)*400,r=Math.min(399,Math.floor(n));return v(e[r],e[r+1],n-r)}})(),K=class{constructor(){this.pos=[],this.nor=[],this.uv=[],this.part=[],this.warp=[],this.idx=[]}get count(){return this.pos.length/3}vert(e,t,n,r,i,a,o,s,c,l=0,u=0){return this.pos.push(e,t,n),this.nor.push(r,i,a),this.uv.push(o,s),this.part.push(c),this.warp.push(l,u),this.pos.length/3-1}add(e,t,n,r=0){let i=this.count,a=e.attributes.position,o=e.attributes.normal,s=e.attributes.uv;for(let e=0;e<a.count;e++){D.fromBufferAttribute(a,e);let i=n(D);this.vert(D.x,D.y,D.z,o.getX(e),o.getY(e),o.getZ(e),t,s?s.getY(e):0,r,i[0],i[1])}if(e.index)for(let t=0;t<e.index.count;t++)this.idx.push(i+e.index.getX(t));else for(let e=0;e<a.count;e++)this.idx.push(i+e);return e.dispose(),this}build(t=4.4){let i=new d;return i.setAttribute(`position`,new n(this.pos,3)),i.setAttribute(`normal`,new n(this.nor,3)),i.setAttribute(`uv`,new n(this.uv,2)),i.setAttribute(`aPart`,new n(this.part,1)),i.setAttribute(`aWarp`,new n(this.warp,2)),i.setIndex(this.idx),i.boundingSphere=new r(new e(0,.3,0),t),i}};function Fe(t,n,r){let i=t.count,a=r+1,o=new e,s=new e,c=new e,l=new e;for(let e=0;e<=n;e++){let i=Math.max(F*(e/n)**1.35,.0015);for(let e=0;e<=r;e++){let n=-Math.PI+e/r*E;B(i,n,c),B(i+.004,n,o).sub(c),B(i,n+.012,s).sub(c),l.crossVectors(o,s).normalize(),t.vert(c.x,c.y,c.z,l.x,l.y,l.z,Pe(i),e/r,0,Ce(i),we(i))}}for(let e=0;e<n;e++)for(let n=0;n<r;n++){let r=i+e*a+n,o=r+a,s=r+1,c=o+1;t.idx.push(r,o,s,s,o,c)}}function Ie(e,t,n,r=1){for(let i=0;i<8;i++){let a=e.count,o=n+1;for(let a=0;a<=t;a++){let o=1-(1-a/t)**1.5;for(let t=0;t<=n;t++)e.vert(o,t/n*E,i,0,1,0,o,t/n,r)}for(let r=0;r<t;r++)for(let t=0;t<n;t++){let n=a+r*o+t,i=n+1,s=n+o,c=s+1;e.idx.push(n,i,s,i,c,s)}}}function Le(e,t,n){for(let r=0;r<8;r++){let i=e.count,a=n+1;for(let i=0;i<=t;i++)for(let a=0;a<=n;a++)e.vert(i/t,a/n,r,0,1,0,i/t,a/n,2);for(let r=0;r<t;r++)for(let t=0;t<n;t++){let n=i+r*a+t,o=n+a,s=n+1,c=o+1;e.idx.push(n,o,s,o,c,s)}}}var Re=[[.44,.3,-.55,.83],[.76,.62,.25,.97],[1,0,.8,.6]];function ze(e,t){let n=0;for(let r=0;r<8;r++){let i=.05,a=1;for(;i<.93;){let o=e.count;e.vert(i,a,r,.14,0,1,0,0,3);for(let[n,o,s,c]of Re)for(let l=0;l<t;l++)e.vert(i,a,r,o,s,c,n,l/t*E,3);for(let n=0;n<t;n++){let r=(n+1)%t;e.idx.push(o,o+1+n,o+1+r);for(let i=0;i<Re.length-1;i++){let a=o+1+i*t,s=a+t;e.idx.push(a+n,s+n,s+r,a+n,s+r,a+r)}}i+=.42*ye(i)*1.22/N,a=-a,n++}}return n}var q=(e,t,n,r,a,o,s=14,c=10)=>{let l=new i(1,s,c);return l.scale(e,t,n),l.translate(r,a,o),l},J=(n,r,i=20,a=8)=>new u(new t(n.map(t=>new e(t[0],t[1],t[2]))),i,r,a,!1),Y=()=>[1,0],Be=()=>[0,0],Ve=()=>[0,1],X=null;function He(){if(X)return X;let n={},r=new K;Fe(r,46,44),Ie(r,46,10),Le(r,9,10),n.skin=r.build(),r=new K,Fe(r,16,16),Ie(r,14,5),Le(r,3,3),n.skinLow=r.build(),r=new K,Fe(r,36,36),n.bag=r.build(1.8),r=new K,Ie(r,30,8),n.suckerCount=ze(r,8),n.arms=r.build();let i=t=>z(t,new e);{let i=B(.97,-2.2,new e,.1),a=B(1.02,-2.05,new e,0),o=B(1.1,-1.95,new e,-.08);o.z+=.05,o.y-=.02;let s=J([[i.x,i.y,i.z],[a.x,a.y,a.z],[o.x,o.y,o.z]],1,14,12),c=s.attributes.position,l=s.attributes.uv,u=s.attributes.normal,d=new t([i,a,o]);for(let e=0;e<c.count;e++){let t=l.getX(e);d.getPointAt(x(t,0,1),D);let n=v(.085,.05,t);c.setXYZ(e,D.x+u.getX(e)*n,D.y+u.getY(e)*n,D.z+u.getZ(e)*n),l.setXY(e,0,t)}r=new K,r.add(s,0,()=>[.45,0]),n.funnel=r.build(1.2),n.funnelTip=o.clone()}r=new K;for(let e=-1;e<=1;e+=2){let t=H.p.clone().addScaledVector(H.n,-.052);t.x*=e,r.add(q(I,I,I,t.x,t.y,t.z,20,14),e,Be)}n.eyes=r.build(1.2);{r=new K;let a=i(.5);for(let n=-1;n<=1;n+=2){let o=i(.42),s=i(.68),c=i(.9),l=J([[n*.1,o.y-.1,o.z],[n*.17,s.y-.11,s.z],[n*.13,c.y-.1,c.z]],1,24,10),u=l.attributes.position,d=l.attributes.uv,f=l.attributes.normal,p=new t([new e(n*.1,o.y-.1,o.z),new e(n*.17,s.y-.11,s.z),new e(n*.13,c.y-.1,c.z)]);for(let e=0;e<u.count;e++){let t=d.getX(e);p.getPointAt(x(t,0,1),D);let n=.062*Math.sin(Math.PI*x(.08+t*.9,0,1))**.6*(1+.22*Math.sin(t*95));u.setXYZ(e,D.x+f.getX(e)*n*.7,D.y+f.getY(e)*n*1.15,D.z+f.getZ(e)*n),d.setXY(e,0,t)}l.computeVertexNormals(),r.add(l,0,Y),r.add(q(.045,.045,.05,n*.085,o.y-.1,o.z-.035),1,Y),r.add(J([[n*.085,o.y-.1,o.z-.03],[n*.045,a.y-.085,a.z-.02],[0,a.y-.07,a.z]],.012,8,6),2,Y)}r.add(q(.05,.045,.075,0,a.y-.07,a.z),2,Y),n.gills=r.build(1.6),n.gillFocus=new e(.15,i(.66).y-.1,i(.66).z),n.heartFocus=new e(0,a.y-.07,a.z)}{r=new K;let t=i(.66),a=i(.86),o=i(.98);r.add(q(.15,.12,.2,0,t.y+.035,t.z,18,12),0,Y),r.add(q(.042,.036,.1,0,t.y-.115,t.z+.03),1,Y),r.add(J([[0,t.y-.115,t.z+.11],[-.02,a.y-.13,a.z],[-.07,o.y-.13,o.z+.02]],.011,10,6),1,Y),n.ink=r.build(1.6),n.inkFocus=new e(0,t.y-.115,t.z+.03)}{r=new K;let e=i(1.2),t=xe(1.2),o=i(.95),s=i(1.42),c=i(F),l=new a(.05,.03,10,20);l.rotateX(-t),l.translate(e.x,e.y,e.z),r.add(l,0,Be);for(let t=-1;t<=1;t+=2){let n=H.p.clone().addScaledVector(H.n,-.16);r.add(q(.05,.04,.045,t*n.x*.9,n.y,n.z),0,Be),r.add(J([[t*.05,e.y,e.z],[t*n.x*.6,(e.y+n.y)/2,(e.z+n.z)/2],[t*n.x*.9,n.y,n.z]],.014,6,6),0,Be)}r.add(J([[0,o.y-.02,o.z],[e.x,e.y,e.z],[0,s.y,s.z],[0,c.y+.02,c.z]],.012,16,6),1,t=>[0,p(e.y-.02,c.y,t.y)]);for(let t=0;t<8;t++){let n=(t+.5)*(Math.PI/4),i=Math.sin(n)*le,a=Math.cos(n)*le;r.add(J([[i*.25,e.y-.03,e.z+a*.2],[i*.75,(e.y+P)/2,a*.75+e.z*.4],[i,P,a]],se*.16,8,5),0,t=>[0,p(e.y-.03,P,t.y)])}Ie(r,24,5),n.brain=r.build(),n.brainFocus=e.clone()}{r=new K;let t=i(F);for(let e=-1;e<=1;e+=2){let n=new C(.048,.1,12,4),i=n.attributes.position;for(let t=0;t<i.count;t++){let n=(.05-i.getY(t))/.1;i.setZ(t,i.getZ(t)*(e>0?1:.8)-e*.035*n*n),i.setX(t,i.getX(t)*.8)}n.computeVertexNormals(),n.rotateX(Math.PI),n.translate(0,t.y-.045,t.z+e*.03),r.add(n,e,Ve)}r.add(q(.07,.05,.07,0,t.y+.01,t.z),2,Ve),n.beak=r.build(1.2),n.beakFocus=new e(0,t.y-.05,t.z)}return X=n,n}var Ue=`
const float ARM_L = ${A(N)};
const float ARM_R = ${A(se)};
const float ARM_TIP = ${A(ce)};
const float CROWN_R = ${A(le)};
const float CROWN_Y = ${A(P)};
const float WEB_X = ${A(ue)};
const float BODY_M = ${A(G)};
const float PITCH = ${A(ve)};
const vec3 NECK = ${W(Te)};
const vec3 HEAD_PIVOT = ${W(Ee)};
`,We=`
uniform vec4 uArmA[8];  // per arm: swing, lift at the base, bend, extra bend toward the tip (radians)
uniform vec4 uArmB[8];  // per arm: curl upward, extra curl at the tip, stretch, how far the base lift carries
uniform float uArmT;
uniform float uWig;
uniform float uGroundY; // the seabed in body units; far below while swimming
uniform vec4 uPose;     // breath, flatten, jet stretch, swing of the arm crown
uniform vec4 uPose2;    // mantle pitch, mantle yaw, jet squeeze
uniform float uRadK;    // 1 for the skin; smaller for what runs inside the arms
uniform float uInset;   // depth of this layer beneath the skin
uniform float uDetail;
attribute float aPart;
attribute vec2 aWarp;   // how far a rest-pose point follows the mantle (x) and the arm crown (y)
varying vec4 vSkin;     // along, around, part, distance along the whole animal
varying vec3 vRest;
varying float vOral;
${Ue}
float armRad(float x){ return ARM_R * pow(max(1.0 - x, 0.0), 0.8) + ARM_TIP; }
// When jetting the arm crown swings up behind the head so the arms can trail.
vec3 crownSwing(vec3 p, float w){
  float a = -uPose.w * w, c = cos(a), s = sin(a);
  vec3 q = p - HEAD_PIVOT;
  q.yz = vec2(q.y * c - q.z * s, q.y * s + q.z * c);
  return HEAD_PIVOT + q;
}
float groundLift(float y, float g){ float d = y - g; return g + 0.5 * (d + sqrt(d * d + 0.0012)); }
// Everything built in the rest pose (skin of the body, eyes, organs) moves through this.
vec3 bodyWarp(vec3 p, vec2 w){
  vec3 q = p - NECK;
  q.xy *= 1.0 + w.x * (0.05 * uPose.x - 0.2 * uPose2.z);
  q.z *= 1.0 + w.x * 0.24 * uPose.z;
  float a = uPose2.x * w.x, c = cos(a), s = sin(a);
  q.yz = vec2(q.y * c - q.z * s, q.y * s + q.z * c);
  a = uPose2.y * w.x; c = cos(a); s = sin(a);
  q.xz = vec2(q.x * c + q.z * s, -q.x * s + q.z * c);
  p = crownSwing(NECK + q, w.y);
  p.y *= 1.0 - 0.36 * uPose.y;
  p.x *= 1.0 + 0.16 * uPose.y * w.x;
  p.y = groundLift(p.y, uGroundY + 0.004);
  return p;
}
vec3 armDir(vec4 A, vec4 B, float phi, float k, float x){
  float wig = uWig * x;
  float az = phi + A.x + A.z * x + A.w * x * x * x + wig * sin(x * 7.0 - uArmT * 1.1 + k * 2.4);
  float el = A.y * mix(exp(-7.0 * x), 1.0, B.w) + B.x * x + B.y * x * x * x + wig * 0.6 * sin(x * 5.0 - uArmT * 0.8 + k * 1.3);
  float ce = cos(el);
  return vec3(sin(az) * ce, sin(el), cos(az) * ce);
}
// Centre line of an arm: integrate its direction from the crown out to x (0 base .. 1 tip).
void armFrame(float k, float x, out vec3 P, out vec3 T, out float rad){
  int ik = int(k + 0.5);
  vec4 A = uArmA[ik], B = uArmB[ik];
  float phi = (k + 0.5) * 0.7853982;
  float L = ARM_L * B.z, thin = inversesqrt(max(B.z, 0.2));
  vec3 p = crownSwing(vec3(sin(phi) * CROWN_R, CROWN_Y, cos(phi) * CROWN_R), 1.0);
  p.y *= 1.0 - 0.36 * uPose.y;
  float cs = cos(-uPose.w), sn = sin(-uPose.w);
  float h = x / 14.0;
  for (int j = 0; j < 14; j++){
    float xi = (float(j) + 0.5) * h;
    vec3 d = armDir(A, B, phi, k, xi);
    d.yz = vec2(d.y * cs - d.z * sn, d.y * sn + d.z * cs);
    p += d * (h * L);
    p.y = max(p.y, uGroundY + armRad(xi) * thin * 0.8);
  }
  vec3 d = armDir(A, B, phi, k, x);
  d.yz = vec2(d.y * cs - d.z * sn, d.y * sn + d.z * cs);
  P = p; T = d; rad = armRad(x) * thin;
}
void armBasis(float k, vec3 T, out vec3 side, out vec3 up){
  side = cross(vec3(0.0, 1.0, 0.0), T);
  float sl = length(side);
  float phi = (k + 0.5) * 0.7853982;
  side = sl > 0.05 ? side / sl : vec3(cos(phi), 0.0, -sin(phi));
  up = cross(T, side);
}
float webReach(float w){ return WEB_X * (1.0 - 0.55 * pow(max(sin(3.14159265 * clamp(w, 0.0, 1.0)), 0.0), 0.7)); }
vec3 webPoint(float k, float xw, float w){
  float x = xw * webReach(w);
  vec3 Pa, Ta, Pb, Tb; float ra, rb;
  armFrame(k, x, Pa, Ta, ra);
  armFrame(mod(k + 1.0, 8.0), x, Pb, Tb, rb);
  return mix(Pa, Pb, w);
}
`,Ge=`
  if (aPart < 0.5) {
    vec3 P0 = bodyWarp(position, aWarp);
    vec3 t1 = normalize(cross(normal, abs(normal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 t2 = cross(normal, t1);
    objectNormal = normalize(cross(bodyWarp(position + t1 * 0.01, aWarp) - P0, bodyWarp(position + t2 * 0.01, aWarp) - P0));
    transformed = P0 - objectNormal * uInset;
    vSkin = vec4(uv.x, uv.y, 0.0, uv.x);
    vRest = position; vOral = 0.0;
  } else if (aPart < 1.5) {
    float k = position.z, th = position.y;
    vec3 P, T, side, up; float r;
    armFrame(k, position.x, P, T, r);
    armBasis(k, T, side, up);
    objectNormal = cos(th) * side + sin(th) * up;
    transformed = P + objectNormal * (r * uRadK);
    float m = position.x * ARM_L, phi = (k + 0.5) * 0.7853982;
    vec3 rd = vec3(sin(phi), 0.0, cos(phi));
    vSkin = vec4(m, uv.y, 1.0, BODY_M + m);
    vRest = rd * (CROWN_R + m * 0.6) + vec3(0.0, CROWN_Y, 0.0) + (cos(th) * vec3(rd.z, 0.0, -rd.x) + sin(th) * vec3(0.0, 1.0, 0.0)) * armRad(position.x);
    vOral = smoothstep(0.15, 0.85, -sin(th));
  } else if (aPart < 2.5) {
    float k = position.z;
    vec3 W0 = webPoint(k, position.x, position.y);
    vec3 Wx = webPoint(k, position.x + 0.04, position.y) - W0;
    vec3 Ww = webPoint(k, position.x, position.y + 0.04) - W0;
    objectNormal = normalize(cross(Wx, Ww));
    transformed = W0 - objectNormal * uInset;
    float m = position.x * webReach(position.y) * ARM_L, phi = (k + 0.5 + position.y) * 0.7853982;
    vSkin = vec4(m, position.y, 2.0, BODY_M + m);
    vRest = vec3(sin(phi), 0.0, cos(phi)) * (CROWN_R + m * 0.6) + vec3(0.0, CROWN_Y, 0.0);
    vOral = 0.0;
  } else {
    float k = position.z;
    vec3 P, T, side, up; float r;
    armFrame(k, position.x, P, T, r);
    armBasis(k, T, side, up);
    float th = -1.5707963 + position.y * 0.52;
    vec3 n = cos(th) * side + sin(th) * up;
    vec3 radial = T * cos(uv.y) + cross(n, T) * sin(uv.y);
    // Suckers grow in as the camera comes close enough to resolve them.
    float R = 0.42 * r * smoothstep(0.0, 0.6, uDetail);
    transformed = P + n * (r * 0.9 + R * normal.x) + radial * (R * uv.x);
    objectNormal = normalize(n * normal.z + radial * normal.y);
    vSkin = vec4(position.x * ARM_L, uv.x, 3.0, 0.0);
    vRest = vec3(0.0); vOral = 1.0;
  }
`,Ke=`
vec3 bumpN(vec3 N, vec3 p, float h, float strength){
  vec3 dpdx = dFdx(p), dpdy = dFdy(p);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * N - strength * g);
}
`,qe=`
varying vec4 vSkin;
varying vec3 vRest;
varying float vOral;
uniform float uProf[33];
uniform vec4 uPat;    // overall expansion, blotches, bands, fine patches
uniform vec4 uPat2;   // drive to the yellow, red and brown sacs; papillae
uniform vec4 uWave;   // a wave of drive: where it is along the animal, strength, width; w: how much each sac wanders
uniform float uSkinT;
uniform float uPupil;
uniform float uSeed;
uniform float uMetres;
${Ue}
const vec3 EYE_P = ${W(H.p)};
const vec3 EYE_N = ${W(H.n)};
const vec3 EYE_HZ = ${W(Oe)};
const vec3 EYE_UP = ${W(ke)};
const vec3 OCE_P = ${W(U.p)};
const vec3 OCE_N = ${W(U.n)};
const vec3 OCE_HZ = ${W(Ae)};
const vec3 OCE_UP = ${W(je)};
const float EYE_R = ${A(I)};
const float OCE_R = ${A(_e)};
// Light passed by each class of pigment, and the share of skin a sac covers when shut and when open.
const vec3 T_YEL = vec3(0.93, 0.70, 0.22);
const vec3 T_RED = vec3(0.78, 0.27, 0.13);
const vec3 T_BRN = vec3(0.21, 0.12, 0.08);
const float A0 = 0.02;
const float A1 = 0.78;
${Ke}
float profR(float m){
  float x = clamp(m / BODY_M, 0.0, 1.0) * ${A(Me)};
  int i = int(min(x, ${A(31)}));
  return mix(uProf[i], uProf[i + 1], x - float(i));
}
float rowCirc(float m, float part){
  if (part < 0.5) return 6.2831853 * profR(m);
  if (part < 1.5) return 6.2831853 * (ARM_R * pow(max(1.0 - m / ARM_L, 0.0), 0.8) + ARM_TIP);
  return 0.7654 * (CROWN_R + m);
}
// One row of sacs round the body. Each sac takes the drive at this spot, plus a little of its own.
float sacRow(float row, float mf, float c, float part, float pitch, float cls, float drive, float aa, inout float strands){
  float circ = rowCirc((row + 0.5) * pitch, part);
  float n = max(floor(circ / pitch + 0.5), 1.0);
  float cc = c * n + hash12(vec2(row, cls * 7.3 + uSeed));
  float j = floor(cc), fj = cc - j;
  float cw = circ / (n * pitch);
  float sum = 0.0;
  for (int s = 0; s < 2; s++){
    float jj = s == 0 ? j : j + (fj > 0.5 ? 1.0 : -1.0);
    float id = mod(jj, n);
    vec2 h = hash22(vec2(row * 1.37 + cls * 31.0, id * 1.91 + uSeed));
    float h2 = hash12(vec2(id * 3.7 + 11.0, row * 2.3 + cls * 5.0));
    vec2 d = vec2(mf - (row + 0.5 + (h.y - 0.5) * 0.4), (cc - (jj + 0.5 + (h.x - 0.5) * 0.4)) * cw);
    float e = clamp(drive + uWave.w * (0.2 * (h2 - 0.5) + 0.09 * sin(uSkinT * (1.2 + 2.6 * h.x) + h.y * 6.2831853)), 0.02, 1.0);
    float rho = sqrt((A0 + (A1 - A0) * e) / 3.14159265);
    float re = max(rho, aa), dist = length(d);
    // Blurred edges keep the sac's area, so a patch of skin averages to the same tone at any zoom.
    float mk = (rho * rho / (re * re + 0.2 * aa * aa)) * (1.0 - smoothstep(re - aa, re + aa, dist));
    sum += mk * mix(0.97, 0.74, e) * (0.86 + 0.14 * (1.0 - smoothstep(0.0, rho, dist)));
    // The radial muscles that pull the sac open, as faint strands; only at the closest views.
    float sp = pow(abs(cos(atan(d.y, d.x) * 8.0 + h.x * 6.0)), 24.0);
    strands = max(strands, sp * smoothstep(rho, rho + 0.03, dist) * (1.0 - smoothstep(rho + 0.1, rho + 0.42, dist)));
  }
  return sum;
}
float sacs(vec2 sk, float part, float pitch, float cls, float drive, out float wNear, inout float strands){
  float mf = sk.x / pitch + cls * 0.37;
  float fw = max(fwidth(sk.x), fwidth(sk.y) * rowCirc(sk.x, part)) / pitch;
  float e = clamp(drive, 0.02, 1.0);
  float far = (A0 + (A1 - A0) * e) * mix(0.97, 0.74, e) * 0.902;
  wNear = 1.0 - smoothstep(0.2, 0.55, fw);
  if (wNear <= 0.0) return far;
  float row = floor(mf);
  float aa = max(0.7 * fw, 0.03);
  float st = 0.0;
  float near = sacRow(row, mf, sk.y, part, pitch, cls, drive, aa, st) + sacRow(row + (mf - row > 0.5 ? 1.0 : -1.0), mf, sk.y, part, pitch, cls, drive, aa, st);
  strands = max(strands, st * (1.0 - smoothstep(0.02, 0.07, fw)));
  return mix(far, min(near, 1.0), wNear);
}
// Pale reflecting cells under the pigment.
vec3 reflectBase(vec3 rp, float nv, float close){
  float leuco = vnoise3(rp * 22.0 + 9.0);
  vec3 base = mix(vec3(0.64, 0.64, 0.61), vec3(0.9, 0.89, 0.85), leuco);
  vec3 irid = 0.5 + 0.5 * cos(6.2831853 * (nv * 1.3 + vnoise3(rp * 900.0) * 0.8 + vec3(0.0, 0.33, 0.67)));
  return mix(base, base * (0.7 + 0.6 * irid), 0.24 * close);
}
`,Je=`
  float part = vSkin.z;
  vec3 rp = vRest;
  float along = vSkin.w;
  float onBody = 1.0 - step(0.5, part);
  // The field of drive to the pigment sacs: how far open they are told to be, everywhere on the skin.
  float big = fbm3(rp * 2.6 + uSeed);
  float mid = vnoise3(rp * 9.0 + uSeed * 1.3 + 5.0);
  float fine = vnoise3(rp * 60.0 + 3.0);
  float band = sin(along * 8.5 + (big - 0.5) * 5.0);
  float cloud = sin(dot(rp, vec3(2.1, 1.3, 3.4)) - uSkinT * 0.6 + 4.0 * mid);
  float wv = (along - uWave.x) / uWave.z;
  float raw = uPat.x + uPat.y * ((big - 0.5) * 2.4 + (mid - 0.5) * 0.9) + uPat.z * 0.42 * band + uPat.w * (fine - 0.5) * 0.9
    + 0.04 * cloud + uWave.y * exp(-wv * wv) - 0.4 * vOral;
  vec3 dr = (vec3(raw) + vec3(0.08, 0.0, -0.08) + uPat.y * 0.22 * vec3(sin(big * 19.0), sin(big * 19.0 + 2.1), sin(mid * 13.0 + 4.2))) * uPat2.xyz;
  // False eyespot below each eye: a dark spot holding a blue ring with a spiked outline.
  vec3 rm = vec3(abs(rp.x), rp.y, rp.z);
  vec3 qo = rm - OCE_P;
  vec2 po = vec2(dot(qo, OCE_HZ), dot(qo, OCE_UP)) / OCE_R;
  float dO = length(po);
  float spot = (1.0 - smoothstep(0.84, 1.0, dO)) * onBody * (1.0 - smoothstep(0.07, 0.11, abs(dot(qo, OCE_N))));
  float tooth = pow(abs(cos(atan(po.y, po.x) * 5.5 + 0.4)), 3.0);
  float ring = smoothstep(0.33, 0.4, dO) * (1.0 - smoothstep(0.5 + 0.25 * tooth, 0.57 + 0.25 * tooth, dO)) * spot;
  dr = mix(dr, vec3(0.5, 0.9, 1.0), spot);
  dr = clamp(mix(dr, vec3(0.03), ring), 0.0, 1.0);
  float wN, wN2, strands = 0.0;
  float cY = sacs(vSkin.xy, part, PITCH * 0.62, 1.0, dr.x, wN2, strands);
  float cR = sacs(vSkin.xy, part, PITCH * 0.8, 2.0, dr.y, wN2, strands);
  float cB = sacs(vSkin.xy, part, PITCH, 3.0, dr.z, wN, strands);
  float nv = max(dot(N, V), 0.0);
  vec3 base = reflectBase(rp, nv, wN);
  base = mix(base, vec3(0.1, 0.34, 0.95), ring);
  base += strands * 0.1 * uDetail;
  vec3 skinC = base * mix(vec3(1.0), T_YEL, cY) * mix(vec3(1.0), T_RED, cR) * mix(vec3(1.0), T_BRN, cB);
  // The eye: an iris coloured like the skin round a level slit of a pupil.
  vec3 qe = rm - EYE_P;
  vec2 pe = vec2(dot(qe, EYE_HZ), dot(qe, EYE_UP)) / EYE_R;
  float dE = length(pe);
  float aaE = max(fwidth(dE) * 1.2, 0.01);
  float eyeM = (1.0 - smoothstep(0.9, 1.06, dE)) * onBody * (1.0 - smoothstep(0.06, 0.1, abs(dot(qe, EYE_N))));
  float hs = mix(0.17, 0.6, uPupil);
  float sd = length(max(abs(pe) - vec2(0.62 - hs, 0.0), 0.0)) - hs;
  float streak = vnoise(vec2(atan(pe.y, pe.x) * 9.0, dE * 5.0) + uSeed);
  vec3 iris = mix(vec3(0.5, 0.36, 0.16), vec3(0.88, 0.76, 0.46), streak) * (1.0 - 0.45 * smoothstep(0.6, 1.0, dE));
  eyeM *= 1.0 - smoothstep(0.6, 0.9, abs(pe.y)); // skin closes over the top and bottom of the globe
  skinC = mix(skinC, mix(iris, vec3(0.012), 1.0 - smoothstep(-aaE, aaE, sd)), eyeM);
  // Papillae: the skin can raise itself into bumps.
  float pf = 1.0 - smoothstep(0.3, 1.0, length(fwidth(rp)) * 40.0);
  float hgt = (vnoise3(rp * 38.0 + 2.0) * 0.65 + fine * 0.35) * uPat2.w * pf * (1.0 - eyeM);
  N = bumpN(N, vRel, hgt * 0.014 * uMetres, 1.0);
  albedo = skinC;
  spec = mix(0.2, 0.8, eyeM); gloss = mix(34.0, 150.0, eyeM);
  trans = 0.1 * (1.0 - eyeM); transCol = vec3(0.9, 0.45, 0.3);
`,Ye=`
  float nvr = max(dot(N, V), 0.0);
  float fwr = max(fwidth(vSkin.x), fwidth(vSkin.y) * rowCirc(vSkin.x, vSkin.z)) / PITCH;
  albedo = reflectBase(vRest, nvr, 1.0 - smoothstep(0.2, 0.55, fwr)) * mix(vec3(1.0), 0.6 + 0.6 * cos(6.2831853 * (nvr * 1.2 + vec3(0.0, 0.33, 0.67))), 0.12);
  spec = 0.5; gloss = 60.0; trans = 0.15;
`,Xe=`
  // Fibres run round the mantle.
  float fm = vSkin.x * 240.0 + vnoise(vec2(vSkin.y * 40.0, vSkin.x * 30.0)) * 3.0;
  float fibm = mix(0.5, 0.5 + 0.5 * sin(fm), 1.0 - smoothstep(0.7, 2.6, fwidth(fm)));
  albedo = mix(vec3(0.74, 0.5, 0.5), vec3(0.95, 0.8, 0.78), fibm);
  alpha = 1.0 - smoothstep(${A(Pe(1))}, ${A(Pe(1.07))}, vSkin.x);
  spec = 0.2; gloss = 30.0; trans = 0.2; transCol = vec3(1.0, 0.6, 0.55);
`,Ze=`
  if (vSkin.z > 2.5) {
    float rho = vSkin.y;
    albedo = mix(vec3(0.72, 0.52, 0.5), vec3(0.95, 0.89, 0.83), smoothstep(0.2, 0.7, rho));
    albedo = mix(albedo, vec3(0.82, 0.72, 0.64), smoothstep(0.85, 1.0, rho));
    spec = 0.35; gloss = 60.0; trans = 0.2; transCol = vec3(1.0, 0.7, 0.6);
  } else {
    float fa = vSkin.y * 163.0 + vnoise(vec2(vSkin.x * 14.0, vSkin.y * 20.0)) * 3.0;
    float fiba = mix(0.5, 0.5 + 0.5 * sin(fa), 1.0 - smoothstep(0.7, 2.6, fwidth(fa)));
    albedo = mix(vec3(0.78, 0.58, 0.57), vec3(0.95, 0.84, 0.8), fiba);
    spec = 0.15; trans = 0.15; transCol = vec3(1.0, 0.6, 0.55);
  }
`,Qe=`
  float nf = fbm3(vRest * 9.0 + uSeed);
  vec3 outer = mix(vec3(0.7, 0.62, 0.52), vec3(0.3, 0.17, 0.11), clamp(uPat.x * 0.9 + (nf - 0.5) * uPat.y, 0.0, 1.0));
  albedo = gl_FrontFacing ? outer : vec3(0.42, 0.2, 0.2);
  albedo *= 1.0 - 0.25 * smoothstep(0.85, 1.0, vUv.y);
  spec = 0.3; gloss = 40.0; trans = 0.2; transCol = vec3(1.0, 0.55, 0.45);
`,$e=`
  vec3 ce = EYE_P - EYE_N * 0.052;
  vec3 de3 = normalize(vec3(abs(vRest.x), vRest.y, vRest.z) - ce);
  vec2 pg = vec2(dot(de3, EYE_HZ), dot(de3, EYE_UP)) / 0.8;
  float dg = length(pg), front = smoothstep(0.1, 0.3, dot(de3, EYE_N));
  float hg = mix(0.17, 0.6, uPupil);
  float sg = length(max(abs(pg) - vec2(0.62 - hg, 0.0), 0.0)) - hg;
  vec3 irisg = mix(vec3(0.5, 0.36, 0.16), vec3(0.88, 0.76, 0.46), vnoise(vec2(atan(pg.y, pg.x) * 9.0, dg * 5.0)));
  vec3 globe = mix(vec3(0.86, 0.84, 0.8), irisg, (1.0 - smoothstep(0.9, 1.0, dg)) * front);
  albedo = mix(globe, vec3(0.012), (1.0 - smoothstep(-0.02, 0.02, sg)) * front);
  spec = 0.8; gloss = 150.0;
`,et=`
  if (vUv.x < 0.5) {
    float leaf = 0.5 + 0.5 * sin(vUv.y * 95.0);
    albedo = mix(vec3(0.7, 0.42, 0.44), vec3(0.96, 0.84, 0.8), leaf);
    trans = 0.4; transCol = vec3(1.0, 0.6, 0.6);
  } else albedo = vUv.x < 1.5 ? vec3(0.58, 0.3, 0.42) : vec3(0.66, 0.22, 0.3);
  spec = 0.3; gloss = 40.0;
`,tt=`
  if (vUv.x < 0.5) { albedo = mix(vec3(0.5, 0.34, 0.2), vec3(0.72, 0.56, 0.34), fbm3(vRest * 14.0)); spec = 0.2; }
  else { albedo = vec3(0.02, 0.02, 0.03); spec = 0.6; gloss = 80.0; }
`,nt=`
  albedo = vSkin.z < 0.5 && vUv.x > 0.5 ? vec3(0.8, 0.5, 0.5) : vec3(0.95, 0.88, 0.62);
  spec = 0.25; gloss = 40.0; trans = 0.3; transCol = vec3(1.0, 0.9, 0.6);
`,rt=`
  if (vUv.x > 1.5) { albedo = vec3(0.78, 0.5, 0.48); spec = 0.2; }
  else { albedo = mix(vec3(0.05, 0.03, 0.02), vec3(0.3, 0.17, 0.08), smoothstep(-0.02, 0.06, vRest.y - ${A(z(F,new e).y-.045)})); spec = 0.7; gloss = 90.0; }
`;function it(e,t){let n=(n,r,i=1,a=0)=>{let o=m({name:`octopus-`+n,anatomy:!0,transparent:!0,depthWrite:!0,side:2,vertexPars:We,vertexDeform:Ge,fragPars:qe,fragSurface:r,uniforms:{...e,uRadK:{value:i},uInset:{value:a},...t.uniformsFor(n)}});return o.transparent=!1,o};return{skin:n(`skin`,Je),reflective:n(`reflective`,Ye,.97,.006),muscle:n(`muscle`,Xe,1,.022),funnel:n(`funnel`,Qe),arms:n(`arms`,Ze,.86),eyes:n(`eyes`,$e),gills:n(`gills`,et),ink:n(`ink`,tt),brain:n(`brain`,nt,.16),beak:n(`beak`,rt)}}function at(e,t,n){let r=_(e),a=0,o=0,s=[];for(let[e,c,l,u,d,f]of t){let t=new i(1,30,18),m=t.attributes.position,h=t.attributes.uv,g=[];for(let e=0;e<6;e++)g.push([(r()-.5)*9,(r()-.5)*9,(r()-.5)*9,r()*E]);for(let t=0;t<m.count;t++){D.fromBufferAttribute(m,t);let r=0;for(let e of g)r+=Math.sin(D.x*e[0]+D.y*e[1]+D.z*e[2]+e[3]);let i=1+.085*r;D.set(e+D.x*u*i,c+D.y*d*i,l+D.z*f*i);let a=0;if(n){O.set(D.x-n[0],D.y-n[1],D.z-n[2]);let e=O.length();e<n[3]&&D.set(n[0],n[1],n[2]).addScaledVector(O,n[3]/Math.max(e,1e-4)),a=1-p(n[3]*.95,n[3]*1.7,e)}m.setXYZ(t,D.x,D.y,D.z),h.setXY(t,a,0)}t.computeVertexNormals(),s.push(t),a+=m.count,o+=t.index.count}let c=new Float32Array(a*3),l=new Float32Array(a*3),u=new Float32Array(a*2),f=new Uint32Array(o),m=0,h=0;for(let e of s){c.set(e.attributes.position.array,m*3),l.set(e.attributes.normal.array,m*3),u.set(e.attributes.uv.array,m*2);for(let t=0;t<e.index.count;t++)f[h+t]=e.index.getX(t)+m;m+=e.attributes.position.count,h+=e.index.count,e.dispose()}let g=new d;return g.setAttribute(`position`,new w(c,3)),g.setAttribute(`normal`,new w(l,3)),g.setAttribute(`uv`,new w(u,2)),g.setIndex(new w(f,1)),g.computeBoundingSphere(),g}var ot=null;function st(){return ot||={den:at(71,[[0,.06,-.43,.42,.25,.3],[-.37,.02,-.17,.2,.14,.24],[.38,.01,-.14,.19,.12,.22],[.13,-.02,-.78,.3,.16,.25]],[0,.05,-.13,.215]),crevice:[at(5,[[0,.02,-.17,.2,.12,.17],[.18,-.01,-.05,.1,.07,.1]],[0,0,0,.085]),at(9,[[-.04,.02,-.19,.17,.14,.18],[-.19,-.01,-.03,.11,.06,.09],[.16,-.02,-.1,.1,.06,.12]],[0,0,0,.085])],material:m({name:`reef-rock`,fragPars:`
        float h13m(vec3 i){ return hash13(mod(i, 1024.0)); }
        float vn3o(vec3 p, vec3 o){
          vec3 i = floor(p) + o, f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h13m(i), h13m(i + vec3(1,0,0)), f.x), mix(h13m(i + vec3(0,1,0)), h13m(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h13m(i + vec3(0,0,1)), h13m(i + vec3(1,0,1)), f.x), mix(h13m(i + vec3(0,1,1)), h13m(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float n3(vec3 q, float s){ return vn3o(q * s, uOrigin * s); }
        float fb3(vec3 q, float s){ return 0.5 * n3(q, s) + 0.25 * n3(q, s * 2.0) + 0.125 * n3(q, s * 4.0) + 0.0625 * n3(q, s * 8.0); }
        ${Ke}`,fragSurface:`
        vec3 q = uCamRel + vRel;
        float m1 = fb3(q, 0.25), m2 = n3(q, 0.0625), lump = fb3(q, 1.0), fine = fb3(q, 2.0);
        float nearFade = 1.0 - smoothstep(18.0, 60.0, length(vRel));
        N = bumpN(N, vRel, lump * 0.9 + fine * 0.2 * nearFade + fb3(q, 9.0) * 0.03 * nearFade, 1.0);
        vec3 rock = mix(vec3(0.26, 0.23, 0.2), vec3(0.4, 0.36, 0.3), lump);
        float crust = smoothstep(0.52, 0.66, n3(q, 1.0) * 0.6 + m1 * 0.5);
        rock = mix(rock, vec3(0.62, 0.34, 0.44), crust * 0.75);
        float turf = smoothstep(0.55, 0.7, n3(q + 7.0, 2.0) * 0.5 + m2 * 0.55) * (1.0 - crust);
        rock = mix(rock, vec3(0.3, 0.09, 0.07), turf * 0.7);
        albedo = rock * (0.8 + 0.4 * fine) * (1.0 - 0.72 * vUv.x);
        spec = 0.06; gloss = 14.0;
      `})}}var ct=null;function lt(){if(ct)return ct;let a=[],o=[],s=[],c=[],l=[],f=[],m=(e,t,n,r,i)=>{let u=a.length/3,d=e.attributes.position,p=e.attributes.normal;for(let e=0;e<d.count;e++)a.push(d.getX(e),d.getY(e),d.getZ(e)),o.push(p.getX(e),p.getY(e),p.getZ(e)),s.push(t,0),c.push(n[0],n[1],n[2]),l.push(r,i);for(let t=0;t<e.index.count;t++)f.push(u+e.index.getX(t));e.dispose()},h=(n,r,i,a)=>{let o=new t(n.map(t=>new e(t[0],t[1],t[2])),!1,`catmullrom`,.2),s=new u(o,a,1,6,!1),c=s.attributes.position,l=s.attributes.normal,d=s.attributes.uv;for(let e=0;e<c.count;e++){let t=d.getX(e);o.getPointAt(x(t,0,1),D);let n=v(r,i,t);c.setXYZ(e,D.x+l.getX(e)*n,D.y+l.getY(e)*n,D.z+l.getZ(e)*n)}return s};{let e=new i(1,20,12),t=e.attributes.position;for(let e=0;e<t.count;e++){D.fromBufferAttribute(t,e);let n=1-.32*p(.1,-1,D.z);t.setXYZ(e,D.x*.5*n,(D.y>0?D.y*.17:D.y*.09)+.02,D.z*.36)}e.computeVertexNormals(),m(e,0,[0,0,0],0,0)}for(let e=-1;e<=1;e+=2){m(h([[e*.17,.08,.3],[e*.19,.17,.35]],.022,.02,2),0,[0,0,0],0,0),m(q(.04,.04,.04,e*.19,.19,.355,8,6),3,[0,0,0],0,0);let t=[e*.4,.02,.2],n=e>0?0:Math.PI;m(h([t,[e*.66,.05,.4],[e*.6,.03,.55]],.07,.075,6),2,t,2,n),m(q(.14,.095,.12,e*.5,.02,.63,10,8),2,t,2,n),m(h([[e*.42,.05,.68],[e*.26,.04,.72],[e*.17,.02,.7]],.05,.012,4),4,t,2,n),m(h([[e*.42,-.02,.66],[e*.27,-.03,.69],[e*.18,-.01,.69]],.04,.012,4),4,t,2,n);for(let t=0;t<4;t++){let n=.18-t*.15,r=(t-1.3)*-.16,i=[e*.4,0,n];m(h([i,[e*.68,.2,n+r*.5],[e*.88,.03,n+r*.85],[e*.97,-.3,n+r]],.07,.018,9),1,i,1,(t%2?Math.PI:0)+(e>0?0:Math.PI))}}let g=new d;return g.setAttribute(`position`,new n(a,3)),g.setAttribute(`normal`,new n(o,3)),g.setAttribute(`uv`,new n(s,2)),g.setAttribute(`aPivot`,new n(c,3)),g.setAttribute(`aLeg`,new n(l,2)),g.setIndex(f),g.boundingSphere=new r(new e(0,0,.1),1.6),ct=g,g}function ut(e){return m({name:`crab`,uniforms:e,vertexPars:`
      attribute vec3 aPivot;
      attribute vec2 aLeg;   // 0 body, 1 walking leg, 2 claw; phase
      uniform vec4 uGait;    // step phase, stride, picking phase, tuck
    `,vertexDeform:`
      if (aLeg.x > 0.5) {
        vec3 q = position - aPivot;
        float sd = sign(aPivot.x);
        float a = 0.0;
        if (aLeg.x < 1.5) {
          float ph = uGait.x + aLeg.y;
          // Sideways walking: each leg lifts, reaches out, plants and pulls.
          a = sd * (0.32 * max(sin(ph), 0.0) * uGait.y - 0.5 * uGait.w);
          q.x *= 1.0 + 0.2 * cos(ph) * uGait.y - 0.3 * uGait.w;
          float c = cos(a), s = sin(a);
          q.xy = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
        } else {
          // Claws take turns dipping to the rock and lifting to the mouth.
          a = 0.5 * max(sin(uGait.z + aLeg.y), 0.0) * (1.0 - uGait.w) + 0.25 * uGait.w;
          float c = cos(a), s = sin(a);
          q.yz = vec2(q.y * c + q.z * s, -q.y * s + q.z * c);
          q.x *= 1.0 - 0.25 * uGait.w;
        }
        transformed = aPivot + q;
      }
    `,fragPars:`uniform vec4 uTint;`,fragSurface:`
      float nc = fbm3(vObj * 7.0 + uTint.w);
      vec3 shell = uTint.rgb * mix(0.5, 1.15, nc);
      if (vUv.x > 3.5) shell = vec3(0.06, 0.04, 0.04);                       // claw fingers
      else if (vUv.x > 2.5) shell = vec3(0.02);                               // eyes
      else if (vUv.x > 0.5) shell = mix(shell, vec3(0.8, 0.62, 0.5), 0.25 + 0.2 * sin(vObj.y * 30.0));
      albedo = shell * mix(0.75, 1.0, smoothstep(-0.05, 0.1, vObj.y));
      spec = 0.35; gloss = 50.0;
    `})}var dt=[.62,.5,.2,.5,1,.9,.82,.25],ft=[.7,.55,.12,.55,1,.95,.9,.45],pt=[.02,.04,0,.15,.6,.5,.4,.05],mt=[.97,.12,0,.25,1,1.05,1.15,.35],ht=[pt,[.5,.9,.1,.7,1,.9,.75,.8],mt,[.45,.2,1,.4,1,.9,.75,.3],[.33,.06,0,.3,1.05,.7,.4,.1],dt],gt=[.6,.85,.05,.8,.95,.95,.8,1],_t=[.2,.14,.05,.6,1.1,.35,.18,.2],vt=[`den`,`forage`,`probe`,`home`,`stalk`,`pounce`,`grope`,`carry`,`eat`,`jet`,`settle`,`flat`,`idle`],yt=.5,bt=Array.from({length:8},(e,t)=>{let n=(t+.5)*(Math.PI/4);return n>Math.PI?n-E:n}),Z=[],Q=[],xt=-1;function St(e){let t=e-xt;if(xt=e,!(!(t>0)||t>60))for(let e=0;e<Q.length;e++){let n=Q[e];!n.alive&&n.respawnT>0&&(n.respawnT-=t)<=0&&n.respawn()}}var $={reach:{id:`reach`,label:`Reach`,key:`action1`,hold:!0},camoOn:{id:`camo`,label:`Camouflage`,key:`action2`},camoOff:{id:`camo`,label:`Drop camouflage`,key:`action2`},hunt:{id:`hunt`,label:`Hunt`,key:`action3`},huntNone:{id:`hunt`,label:`Hunt (no crab in sight)`,key:`action3`,disabled:!0},cancel:{id:`cancel`,label:`Call off the hunt`,key:`action3`},pounce:{id:`pounce`,label:`Pounce`,key:`action4`}};function Ct(t){let n=e=>[e.x-V.x,e.y-V.y,e.z-V.z],r=B(.56,.5,new e),i=`Position and shape are schematic.`,a=[[`skin`,{name:`Skin and pigment sacs`,focus:n(r),view:.5,el:.7,note:`Thousands of chromatophores: elastic sacs of yellow, orange, red, brown or black pigment, each pulled open by its own radial muscles under direct nerve control. Zoom in until the pattern breaks up into single sacs growing and shrinking.`,illustrative:`The size and spacing of the sacs and the muscle strands drawn round them are schematic.`}],[`reflective`,{name:`Reflecting layer`,focus:n(r),view:.5,el:.7,note:`Under the pigment sacs lie reflecting cells, iridophores and leucophores, that send light back out through the skin. Where the sacs above shrink to dots, this paler layer shows.`}],[`muscle`,{name:`Mantle muscle`,focus:n(B(.5,1.2,new e)),view:.9,note:`The muscular wall of the mantle. It fills the cavity inside with water and squeezes it out through the funnel: gently over the gills to breathe, hard to jet away.`}],[`funnel`,{name:`Funnel`,focus:n(t.funnelTip),view:.6,note:`The mantle cavity opens to the sea through this tube, also called the siphon. Water for breathing and jetting leaves through it, and so does ink.`}],[`arms`,{name:`Arms and suckers`,focus:[0,P-V.y,.75-V.z],view:1.5,note:`Eight arms, each with two rows of suckers. About two-thirds of the roughly 500 million nerve cells in an octopus are in its arms.`}],[`eyes`,{name:`Eyes`,focus:n(H.p),view:.55,note:`The pupil is a level slit in bright light and opens wide in the dark. The blue-ringed spot below each eye is a false eyespot, not an eye.`}],[`gills`,{name:`Gills and three hearts`,focus:n(t.gillFocus),view:.7,note:`A pair of gills sits in the mantle cavity. Two branchial hearts push blood through the gills, and a third, systemic heart sends it on round the body.`,illustrative:i}],[`ink`,{name:`Ink sac`,focus:n(t.inkFocus),view:.7,note:`The dark sac lies beneath the digestive gland, the larger mass above it, and empties through the funnel.`,illustrative:i}],[`brain`,{name:`Brain and arm nerves`,focus:n(t.brainFocus),view:.7,note:`A doughnut-shaped brain wraps round the gullet, flanked by two large optic lobes. A nerve cord runs down the middle of every arm.`,illustrative:i}],[`beak`,{name:`Beak`,focus:n(t.beakFocus),view:.6,el:-.2,note:`A hard beak sits at the mouth, in the middle of the ring of arms.`,illustrative:i}]];return a.forEach(([,e],t)=>{e.layer=.14+t*.108}),a}var wt=class extends b{constructor(t,n,r,i={}){super(t,h.octopus);let a=this.rand=_(n);this.scale=i.size??v(.12,.18,a()),this.radius=this.scale*1.7,this.anatomyZoomMin=.012,this.ground=new ae,this.home=new e(r[0],0,r[2]),this.home.y=this.ground.at(r[0],r[2]),this.gn=new e(this.ground.nx,this.ground.ny,this.ground.nz),this.denYaw=i.denYaw??a()*E,this.homeR=i.range??6,this.pos.copy(this.home),this.yaw=this._yaw=this.denYaw,this.mode=`den`,this.modeT=i.restFor??25+a()*60,this.forageT=0,this.hungerT=40+a()*120,this.eatT=0,this.goX=this.home.x,this.goZ=this.home.z,this.goSpeed=0,this.speed=0,this.gait=0,this.height=0,this.air=!1,this.jetT=0,this.jetAge=0,this.jetPh=0,this.jetCool=0,this.thrust=0,this.jetDir=new e,this.p0=new e,this.p1=new e,this.pounceT=0,this.caught=!1,this.escapes=!1,this.odds=0,this.alarm=0,this.calmT=99,this.visD=99,this.visDir=new e(1,0,0),this.camo=!1,this.camoLevel=0,this.dark=0,this.reachT=0,this.reachHeld=!1,this.prey=null,this.preyD=99,this.lastPreyD=99,this.approach=0,this.lost=0,this.demoSkin=!1,this.demoT=0,this.demoI=0,this.waveX=99,this.pupilT=0,this.inX=0,this.inZ=0,this.inUp=0,this.breath=a()*E,this.probeI=0,this.pose=new Float32Array(7),this.pat=new Float32Array(ft),this.patT=new Float32Array(ft),this.armA=new Float32Array(32),this.armB=new Float32Array(32),this.tA=new Float32Array(32),this.tB=new Float32Array(32),this.armRnd=new Float32Array(24);for(let e=0;e<24;e++)this.armRnd[e]=a();this.threat={pos:this.pos,radius:1.2,power:3},this.activeRange=60,this.drawRange=55,this.pickRange=30,this._acts=[],this._cands=[],this._choice={prompt:`Choose a crab`,candidates:this._cands},this._demos=[{id:`skin`,label:`Watch the skin change`,on:!1},{id:`wave`,label:`Send a wave across the skin`},{id:`pupil`,label:`Dim the light on the eye`}];let o=He();this.anatomy=new S;for(let[e,t]of Ct(o))this.anatomy.add(e,t);this.anatomy.setCutNormal(1,0,0,0),this.uo={uArmA:{value:this.armA},uArmB:{value:this.armB},uArmT:{value:a()*100},uWig:{value:.05},uGroundY:{value:0},uPose:{value:new f},uPose2:{value:new f},uProf:{value:Ne},uPat:{value:new f},uPat2:{value:new f},uWave:{value:new f(99,0,.4,1)},uSkinT:{value:a()*100},uPupil:{value:0},uSeed:{value:a()*40},uMetres:{value:this.scale}};let l=this.materials=it(this.uo,this.anatomy),u=st(),d=this.object=new c,p=this.den=new s(u.den,u.material);p.scale.setScalar(this.scale/.15),this._placeDen(),d.add(p);let m=this.body=new c;m.scale.setScalar(this.scale),d.add(m);let g=(e,t,n,r)=>{let i=new s(t,l[e]);return i.renderOrder=n,i.userData.inner=r,i.userData.st=this.anatomy.get(e),m.add(i),i};this.parts={beak:g(`beak`,o.beak,1,!0),brain:g(`brain`,o.brain,2,!0),ink:g(`ink`,o.ink,3,!0),gills:g(`gills`,o.gills,4,!0),eyes:g(`eyes`,o.eyes,5,!0),arms:g(`arms`,o.arms,6,!1),funnel:g(`funnel`,o.funnel,7,!1),muscle:g(`muscle`,o.bag,8,!0),reflective:g(`reflective`,o.skin,9,!0),skin:g(`skin`,o.skin,10,!1)},this.fine=0,Z.push(this),this._posture(0,0),this.armA.set(this.tA),this.armB.set(this.tB),this._orient(1e3),d.position.copy(this.home)}_placeDen(){let e=this.scale/.15;this.den.rotation.y=this.denYaw,this.den.position.set(Math.sin(this.denYaw)*.14*e,0,Math.cos(this.denYaw)*.14*e)}_avoid(e,t,n,r){let i=this.pos,a=i.x-e,o=i.z-t,s=Math.hypot(a,o);if(s>=n||s<1e-4)return;a/=s,o/=s;let c=-o*(this.goX-i.x)+a*(this.goZ-i.z)>=0?1:-1;i.x=e+a*n-o*c*r,i.z=t+o*n+a*c*r}focusPoint(e){return e.copy(V).multiplyScalar(this.scale).applyQuaternion(this.quat).add(this.pos)}heading(){return this._yaw=this.air&&this.vel.x*this.vel.x+this.vel.z*this.vel.z>.01?Math.atan2(this.vel.x,this.vel.z):this.yaw,this._yaw}doing(){let e=this.mode;return this.targetChoice?`choosing a crab`:e===`pounce`?`pouncing`:e===`grope`?this.caught?`holding a crab under its web`:`missed: feeling under its web`:e===`jet`?`jetting away`:e===`carry`?`carrying a crab to its den`:e===`eat`?`eating a crab`:e===`flat`||e===`settle`?`flattened against the rock`:this.alarm>.15&&!this.controlled?`gone pale, watching you`:e===`stalk`?this.camoLevel>.5?`stalking a crab, camouflaged`:`stalking a crab`:this.lost>0?`lost the crab`:e===`den`?`resting in its den`:e===`probe`?`feeling under the rock with its arms`:e===`home`?`heading back to its den`:e===`forage`?`crawling over the reef`:this.reachHeld||this.reachT>0?`reaching out an arm`:this.speed>.01?`crawling`:this.camo?`camouflaged`:`waiting`}_setMode(e,t=0){this.mode=e,this.modeT=t}_homeDist(){return Math.hypot(this.pos.x-this.home.x,this.pos.z-this.home.z)}_waypoint(){let e=this.rand()*E,t=this.homeR*(.3+.7*Math.sqrt(this.rand()));this.goX=this.home.x+Math.sin(e)*t,this.goZ=this.home.z+Math.cos(e)*t}_crabsNear(e,t,n){let r=e.animals?.list,i=0;if(n&&(n.length=0),!r)return 0;for(let e=0;e<r.length;e++){let a=r[e];if(a.species!==h.crab||!a.alive||a.state===`hide`||a.state===`held`)continue;let o=a.pos.x-this.pos.x,s=a.pos.z-this.pos.z;o*o+s*s>t*t||(n&&n.push(a),i++)}return i}_startJet(e,t){this.air=!0,this.jetT=t,this.jetAge=0,this.jetPh=0,this.jetCool=6,this.jetDir.copy(e).normalize(),this.vel.copy(this.jetDir).multiplyScalar(.5),this.pos.y+=.02,this.prey=null,this.targetChoice=null,this._setMode(`jet`)}_pounce(){let e=this.prey;this.p0.copy(this.pos),this.p1.set(e.pos.x,oe.at(e.pos.x,e.pos.z),e.pos.z);let t=.14+.4*x(this.preyD/yt,0,1)**2+.3*p(.05,.16,this.approach)+.35*e.wary+(e.state===`flee`?.3:0)+.2*Math.min(e.alarm,1)-(this.camoLevel>.5?.22:0);this.odds=x(t,.04,.96),this.escapes=this.rand()<this.odds,this.escapes?e.bolt():e.freezeT=.6,this.yaw=Math.atan2(this.p1.x-this.p0.x,this.p1.z-this.p0.z),this.pounceT=0,this.caught=!1,this._setMode(`pounce`)}_land(){let e=this.prey;this.caught=!this.escapes&&!!e&&e.alive&&e.state!==`hide`,this.caught?(e.seize(this),this.hungerT=300+this.rand()*300):(this.dark=8,e&&e.alive&&(e.wary=1),this.prey=null),this.speed=0,this.height=0,this.vel.set(0,0,0),this._setMode(`grope`,this.caught?1.8:3.4)}_finishMeal(){this.prey&&this.prey.consumed(),this.prey=null,this.caught=!1,this.eatT=0,this._setMode(this.controlled?`idle`:`den`,40+this.rand()*80)}update(e,t){St(t.clock.time),this.hungerT-=e,this.jetCool-=e,this.dark-=e,this.lost-=e,this.reachT-=e,this.pupilT-=e;let n=t.visitor,r=0;if(this.visD=99,n&&!n.quiet&&!this.controlled){let e=D.subVectors(this.pos,n.pos).length();this.visD=e,e>.001&&this.visDir.copy(D).multiplyScalar(1/e),r=p(3.2,.9,e)*p(.25,1.4,n.speed)+.6*p(.8,.35,e)}this.alarm=x(this.alarm+(r*1.6-.22)*e,0,2),this.calmT=r>.05?0:this.calmT+e;let i=this.prey;if(i){if(this.caught)i.pos.set(this.pos.x+Math.sin(this.yaw)*.34*this.scale,this.pos.y+.02*this.scale,this.pos.z+Math.cos(this.yaw)*.34*this.scale),i.yaw=this.yaw;else if(!i.alive||i.state===`hide`||i.state===`held`)this.prey=null,this.lost=5,this.mode===`stalk`&&(this._setMode(this.controlled?`idle`:`forage`),this._waypoint());else{let t=Math.hypot(i.pos.x-this.pos.x,i.pos.z-this.pos.z);e>0&&(this.approach=y(this.approach,Math.max(0,(this.lastPreyD-t)/e),1.5,e)),this.lastPreyD=this.preyD=t}}else this.preyD=99;this.mode===`grope`&&(this.modeT-=e)<=0&&(this.caught?this._setMode(`carry`):(this._setMode(this.controlled?`idle`:`forage`),this._waypoint(),this.forageT=Math.max(this.forageT,40))),this.mode===`carry`&&this._homeDist()<.06&&(this._setMode(`eat`),this.eatT=70+this.rand()*50),this.mode===`eat`&&(this.eatT-=e)<=0&&this._finishMeal(),(this.mode===`pounce`||this.mode===`jet`)&&t.threats?.push(this.threat),this.controlled?this._drive(e,t):this._decide(e,t),this._move(e),this._orient(e),this._posture(e,t.clock.time),this.anatomy.update(e)}_decide(e,t){let n=this.mode,r=this.home;this.goSpeed=0;let i=n===`den`||n===`forage`||n===`probe`||n===`home`||n===`stalk`||n===`settle`,a=this._homeDist()<.4;if(i&&this.alarm>.75){this.prey=null,!a&&this.jetCool<=0&&t.visitor.speed>.9&&this.visD<2.2?(D.copy(this.visDir),D.y=.3,this._startJet(D,1.4+this.rand()*.8)):this._setMode(`flat`);return}if(i&&n!==`settle`&&this.alarm>.15)return;let o=this.scale/.15;switch(n){case`flat`:this.alarm>1.6&&!a&&this.jetCool<=0&&this.visD<1.1?(D.copy(this.visDir),D.y=.3,this._startJet(D,1.6)):this.alarm<.1&&this.calmT>4&&this._setMode(a?`den`:`home`,20+this.rand()*30);break;case`den`:this.goX=r.x,this.goZ=r.z,this.goSpeed=.05,(this.modeT-=e)<=0&&(this._setMode(`forage`),this.forageT=80+this.rand()*140,this._waypoint());break;case`forage`:this.forageT-=e,this.goSpeed=.075*o,Math.hypot(this.goX-this.pos.x,this.goZ-this.pos.z)<.08&&(this._setMode(`probe`,5+this.rand()*9),this.probeI=Math.floor(this.rand()*8));break;case`probe`:if((this.modeT-=e)<=0){if(this.hungerT<=0&&this._crabsNear(t,5,this._cands)){let e=null,t=1e9;for(let n=0;n<this._cands.length;n++){let r=this._cands[n],i=r.pos.distanceToSquared(this.pos);i<t&&(t=i,e=r)}this.prey=e,this.lastPreyD=this.preyD=Math.sqrt(t),this.approach=0,this.caught=!1,this._setMode(`stalk`)}else this.forageT<=0?this._setMode(`home`):(this._setMode(`forage`),this._waypoint())}break;case`idle`:this._setMode(`probe`,3);break;case`home`:this.goX=r.x,this.goZ=r.z,this.goSpeed=.09*o,this._homeDist()<.05&&this._setMode(`den`,50+this.rand()*110);break;case`stalk`:if(!this.prey)break;this.goX=this.prey.pos.x,this.goZ=this.prey.pos.z,this.goSpeed=this.preyD>1.1?.06*o:.022,this.preyD<.28+.1*this.armRnd[3]&&this._pounce();break;case`carry`:this.goX=r.x,this.goZ=r.z,this.goSpeed=.06*o;break;case`eat`:this.goX=r.x,this.goZ=r.z,this.goSpeed=.05;break;case`settle`:(this.modeT-=e)<=0&&this.alarm<.3&&this._setMode(a?`den`:`home`,30)}}_drive(e){let t=this.mode,n=Math.hypot(this.inX,this.inZ);this.goSpeed=0,t!==`pounce`&&t!==`grope`&&(t===`jet`?(this.inUp>.5&&(this.jetT=Math.max(this.jetT,.3)),n>.1&&(D.set(this.inX/n,.12,this.inZ/n).normalize(),this.jetDir.lerp(D,1-Math.exp(-3*e)).normalize())):(t!==`stalk`&&t!==`carry`&&t!==`eat`&&t!==`idle`&&this._setMode(`idle`),this.inUp>.5&&this.jetCool<=0&&this.mode===`idle`?(n>.1?D.set(this.inX/n,.45,this.inZ/n):D.set(-Math.sin(this.yaw),.45,-Math.cos(this.yaw)),this._startJet(D,.5),this.jetCool=.4):n>.1?(this.goX=this.pos.x+this.inX/n*2,this.goZ=this.pos.z+this.inZ/n*2,this.goSpeed=.2*(this.scale/.15)*Math.min(n,1)*(this.camo?.5:1)*(this.mode===`idle`?1:.6)):this.mode===`carry`&&(this.goX=this.home.x,this.goZ=this.home.z,this.goSpeed=.06)))}_move(e){let t=this.pos,n=this.ground;if(!(e<=0)){if(this.mode===`pounce`){let r=t.x,i=t.y,a=t.z,o=this.pounceT=Math.min(1,this.pounceT+e/.42);t.lerpVectors(this.p0,this.p1,o*o*(3-2*o));let s=n.at(t.x,t.z);t.y=Math.max(t.y,s)+.36*o*(1-o),this.height=t.y-s,this.vel.set((t.x-r)/e,(t.y-i)/e,(t.z-a)/e),o>=1&&this._land()}else if(this.air){this.jetAge+=e,this.jetT-=e,this.jetPh+=e/.62;let r=+(this.jetT>0&&this.jetPh%1<.38);this.thrust=y(this.thrust,r,14,e),this.vel.addScaledVector(this.jetDir,this.thrust*3.6*e),this.vel.multiplyScalar(Math.exp(-1.4*e)),this.vel.y-=(this.jetT>0?.05:.5)*e,t.addScaledVector(this.vel,e),t.y>-1.5&&(t.y=-1.5,this.vel.y=Math.min(this.vel.y,0));let i=n.at(t.x,t.z);t.y<=i&&(t.y=i,this.jetT<=0||this.jetAge>.5&&this.vel.y<-.05?(this.air=!1,this.thrust=0,this.speed=0,this.vel.set(0,0,0),this._setMode(this.controlled?`idle`:`settle`,5+this.rand()*4)):(this.vel.y=Math.max(this.vel.y,0),this.jetDir.y=Math.max(this.jetDir.y,.25),this.jetDir.normalize())),this.height=t.y-i,Math.hypot(this.vel.x,this.vel.z)>.05&&(this.yaw+=j(this.yaw,Math.atan2(-this.vel.x,-this.vel.z))*(1-Math.exp(-8*e)))}else{let r=0,i=this.yaw,a=this.goX-t.x,o=this.goZ-t.z,s=Math.hypot(a,o);this.goSpeed>0&&s>.02?(i=Math.atan2(a,o),r=Math.min(this.goSpeed,s*2.5)):(this.mode===`den`||this.mode===`eat`)&&(i=this.denYaw);let c=j(this.yaw,i);this.yaw+=x(c,-1.5*e,1.5*e),r*=Math.max(0,Math.cos(Math.min(Math.abs(c)*1.2,Math.PI/2))),this.speed=y(this.speed,r,4,e);let l=t.y;t.x+=Math.sin(this.yaw)*this.speed*e,t.z+=Math.cos(this.yaw)*this.speed*e;let u=this.scale/.15,d=this.speed*e;this._avoid(this.home.x-Math.sin(this.denYaw)*.36*u,this.home.z-Math.cos(this.denYaw)*.36*u,.33*u,d);for(let e=0;e<Q.length;e++){let t=Q[e];this._avoid(t.home.x-Math.sin(t.rockYaw)*.15,t.home.z-Math.cos(t.rockYaw)*.15,.2,d)}t.y=n.at(t.x,t.z),this.vel.set(Math.sin(this.yaw)*this.speed,(t.y-l)/e,Math.cos(this.yaw)*this.speed),this.gait+=this.speed*e/(.8*this.scale),this.height=0,D.set(n.nx,n.ny,n.nz),this.gn.lerp(D,1-Math.exp(-6*e)).normalize()}}}_orient(e){let t=O,n=D,r=te;if(this.mode===`pounce`){let e=.6*Math.sin(Math.PI*this.pounceT);n.set(Math.sin(this.yaw)*Math.cos(e),-Math.sin(e),Math.cos(this.yaw)*Math.cos(e)),r.crossVectors(ie,n).normalize(),t.crossVectors(n,r)}else if(this.air){let e=this.vel.length();e>.08?n.copy(this.vel).multiplyScalar(-1/e):n.set(Math.sin(this.yaw),0,Math.cos(this.yaw)),Math.abs(n.y)>.95&&n.set(Math.sin(this.yaw)*.3,n.y,Math.cos(this.yaw)*.3).normalize(),r.crossVectors(ie,n).normalize(),t.crossVectors(n,r)}else t.copy(this.gn),n.set(Math.sin(this.yaw),0,Math.cos(this.yaw)),r.crossVectors(t,n).normalize(),n.crossVectors(r,t);k.setFromRotationMatrix(re.makeBasis(r,t,n)),this.quat.slerp(k,1-Math.exp(-10*e))}_posture(e,t){let n=this.mode,r=this.pose,i=this.uo,a=this.air&&n!==`pounce`,o=p(.004,.03,this.speed),s=this.gait*E,c=n===`flat`||n===`settle`,l=Math.max(+!!c,p(.75,1.1,this.alarm)),u=this.reachHeld||this.reachT>0,d=a||n===`pounce`?10:3.5,f=Math.max(l,n===`den`?.3:n===`eat`||n===`grope`?.25:n===`stalk`?.4:this.camo?.3:0);r[0]=y(r[0],a||n===`pounce`?0:f,d,e),r[1]=y(r[1],+!!a,d,e),r[2]=y(r[2],a?1.1:n===`pounce`?.45:0,d,e),r[3]=y(r[3],a?.08:(n===`den`||n===`eat`||c?-.42:-.22)+.3*o+.04*o*Math.sin(s*2),d,e),r[4]=y(r[4],o*.13*Math.sin(s),d,e),r[5]=y(r[5],this.thrust,12,e),r[6]=y(r[6],a?.1:n===`probe`||n===`grope`?.2:u?.14:.05+.12*o,3,e),this.breath+=e*(.9+1.6*o+1.2*Math.min(this.alarm,1))*!a,i.uPose.value.set(a?0:Math.sin(this.breath),r[0],r[1],r[2]),i.uPose2.value.set(r[3],r[4],r[5],0),i.uWig.value=r[6],i.uArmT.value+=e*(n===`probe`||n===`grope`?2.2:1),i.uGroundY.value=-this.height/this.scale,this.materials.funnel.uniforms.uInset.value=-.012*(a?this.thrust*2:Math.max(0,-Math.sin(this.breath)));let m=this.tA,h=this.tB,g=this.armRnd;for(let e=0;e<8;e++){let r=bt[e],i=r>0?1:-1,c=Math.max(Math.cos(r),0),d=Math.max(-Math.cos(r),0),f=g[e],p=g[e+8],ee=g[e+16],_=i*(.9+1.2*p)*(ee>.2?1:-1),y=i*(.18-.36*f),b=-.6,x=Math.sign(_)*(4.5+3.5*f),S=0,C=p>.8?1.3:-.15,w=.74+.1*p,T=0;if(a)y=-r,b=-1.1+.14*(1-this.thrust),T=1,_=0,x=i*.25,C=0,w=1.08;else if(n===`pounce`)y=0,b=.35,T=1,_=0,x=0,S=-1.4*this.pounceT-.3,C=-.7,w=1.05;else if(n===`grope`||this.caught&&c>.5)y=.25*Math.sin(t*1.3+e*2.1)*(n===`grope`?1:.2),b=-.3,_=i*.5,x=i*(3.2+1.5*Math.sin(t*1.7+e)),C=0,w=n===`grope`?.66:.55;else if(l>.5||n===`den`||n===`eat`){let e=l>.5?1:.7;_*=1+.8*e,x*=1+.35*e,w-=.16*e,C*=1-.6*e}else n===`probe`&&(e+this.probeI)%3==0&&(y=.45*Math.sin(t*.7+e),_=i*.3*Math.sin(t*.5+e*2),x=1.5*Math.sin(t*.9+e),C=-.4,w=1.05+.08*Math.sin(t*1.3+e));if(o>0&&!a&&n!==`pounce`&&n!==`grope`){let t=Math.sin(s+(e%2?Math.PI:0)+i*.6),n=this.caught&&c>.5?.25:1,a=-r*.36*c+i*.3*d+i*.2*t*c,l=i*(.7-1.1*t)*c+i*(.9+.5*p)*d,u=o*n;y=v(y,a,u),b=v(b,-.55+.3*Math.max(t,0)*c,u),_=v(_,l,u),x=v(x,i*(c>0?3.4-2.2*t:3.2+2*f),u),C=v(C,.2+.7*Math.max(t,0)*c,u),w=v(w,.64+.14*t*c+.06*d,u)}u&&e===0&&!a&&n!==`pounce`&&(y=-r+.12*Math.sin(t*1.7),b=.22,T=.55,_=.15*Math.sin(t*1.1),x=.8*Math.sin(t*2.3),S=.1,C=-.5+.5*Math.sin(t*1.9),w=1.22);let E=e*4;m[E]=y,m[E+1]=b,m[E+2]=_,m[E+3]=x,h[E]=S,h[E+1]=C,h[E+2]=w,h[E+3]=T}let _=1-Math.exp(-(a?9:n===`pounce`?14:n===`grope`?7:3.5)*e);for(let e=0;e<32;e++)this.armA[e]+=(m[e]-this.armA[e])*_,this.armB[e]+=(h[e]-this.armB[e])*_;let b=this.patT,x=this.camo||c||n===`stalk`&&!this.controlled;this.camoLevel=y(this.camoLevel,+!!x,3,e);let S=n===`den`||n===`eat`?ft:dt,C=3;if(this.demoSkin?((this.demoT+=e)>2.6&&(this.demoT=0,this.demoI=(this.demoI+1)%ht.length),S=ht[this.demoI]):this.dark>0?(S=mt,C=7):(a||this.alarm>.15&&!c&&!this.controlled)&&(S=pt,C=10),S===dt||S===ft){let e=ee(this.pos.x,this.pos.z),t=this.camoLevel;for(let n=0;n<8;n++)b[n]=v(S[n],v(_t[n],gt[n],e),t);(n===`forage`||n===`home`)&&(b[2]=v(.35,b[2],t))}else for(let e=0;e<8;e++)b[e]=S[e];let w=1-Math.exp(-C*e);for(let e=0;e<8;e++)this.pat[e]+=(b[e]-this.pat[e])*w;i.uPat.value.set(this.pat[0],this.pat[1],this.pat[2],this.pat[3]),i.uPat2.value.set(this.pat[4],this.pat[5],this.pat[6],this.pat[7]),i.uSkinT.value+=e,this.waveX<G+N&&(this.waveX+=e*.55),i.uWave.value.set(this.waveX,this.waveX<G+N?.6:0,.4,1),i.uPupil.value=y(i.uPupil.value,this.pupilT>0?1:1-T.uDay.value,1.5,e)}updateFar(e,t){this.update(e,t)}render(e,t){let n=this.body,r=this.anatomy,i=this.parts;this.object.position.copy(this.home),n.position.copy(this.pos).sub(this.home),n.quaternion.copy(this.quat);let a=t.position.distanceTo(this.pos);this.fine=y(this.fine,this.watched?1:1-p(4,8,a),5,e.realDt??.016),r.detail=this.fine,e.realDt&&e.clock.paused&&r.update(e.realDt);let o=!r.resting;for(let e=0;e<r.structures.length;e++)r.structures[e].uIso.value<.995&&(o=!0);let s=a>10&&!this.watched,c=this.fine>.01&&!s;for(let e in i){let t=i[e],n=t.material,r=e===`skin`||c&&(o||!t.userData.inner);t.visible!==r&&(t.visible=r),n.transparent!==o&&(n.transparent=o);let a=!o||t.userData.st.uIso.value>.5;n.depthWrite!==a&&(n.depthWrite=a)}let l=s?X.skinLow:X.skin;i.skin.geometry!==l&&(i.skin.geometry=l)}actions(e){let t=this._acts,n=this.mode;return t.length=0,n===`pounce`||n===`grope`||n===`jet`||(n!==`carry`&&n!==`eat`&&t.push($.reach),t.push(this.camo?$.camoOff:$.camoOn),n===`carry`||n===`eat`)||(this.targetChoice||n===`stalk`?(t.push($.cancel),n===`stalk`&&this.preyD<yt&&t.push($.pounce)):t.push(this._crabsNear(e,7,null)?$.hunt:$.huntNone)),t}controlHint(){return this.mode===`stalk`?`Creep up on the crab: camouflage and a slow approach keep it from seeing you. Pounce when close.`:this.mode===`carry`||this.mode===`eat`?`It has its crab. Leave the keys alone and it carries it home to eat.`:`Crawl with the movement keys; the arms lead. Rise to jet a short way, mantle first.`}act(e,t){e===`reach`?this.reachT=.8:e===`camo`?this.camo=!this.camo:e===`hunt`?this._crabsNear(t,7,this._cands)&&(this.targetChoice=this._choice):e===`cancel`?(this.targetChoice=null,this.prey=null,this.mode===`stalk`&&this._setMode(`idle`)):e===`pounce`&&this.mode===`stalk`&&this.prey&&this.preyD<yt&&this._pounce()}chooseTarget(e){e&&e.species===h.crab&&e.alive&&e.state!==`held`&&(this.prey=e,this.targetChoice=null,this.caught=!1,this.approach=0,this.lastPreyD=this.preyD=Math.hypot(e.pos.x-this.pos.x,e.pos.z-this.pos.z),this._setMode(`stalk`))}control(e,t,n,r){let i=e.move(ne),a=Math.cos(r),o=Math.sin(r);this.inX=-o*i.z+a*i.x,this.inZ=-a*i.z-o*i.x,this.inUp=i.y,this.reachHeld=e.held(`action1`)&&this.mode!==`carry`&&this.mode!==`eat`}onInhabit(){this.alarm=0,this.inX=this.inZ=this.inUp=0}onRelease(){this.inX=this.inZ=this.inUp=0,this.reachHeld=!1,this.targetChoice=null}demos(){return this._demos[0].on=this.demoSkin,this._demos}demo(e){e===`skin`?(this.demoSkin=!this.demoSkin,this.demoT=0,this.demoI=0):e===`wave`?this.waveX=-.5:e===`pupil`&&(this.pupilT=6)}save(){let e=this.pos,t=this.vel,n=this.home;return[e.x,e.y,e.z,this.yaw,vt.indexOf(this.mode),this.modeT,this.forageT,this.hungerT,this.eatT,this.alarm,+!!this.camo,+!!this.air,t.x,t.y,t.z,Math.max(this.jetT,0),n.x,n.z,this.denYaw,this.goX,this.goZ]}load(e){if(!Array.isArray(e)||e.length<21||!e.every(Number.isFinite))return;this.pos.set(e[0],e[1],e[2]),this.yaw=e[3];let t=vt[e[4]|0]??`den`;(t===`stalk`||t===`pounce`||t===`grope`||t===`carry`||t===`eat`&&!this.prey)&&(t=`forage`),t===`jet`&&!e[11]&&(t=`settle`),this.mode=t,this.modeT=e[5],this.forageT=e[6],this.hungerT=e[7],this.eatT=e[8],this.alarm=x(e[9],0,2),this.camo=!!e[10],this.air=!!e[11]&&t===`jet`,this.vel.set(e[12],e[13],e[14]),this.jetT=e[15],this.home.set(e[16],this.ground.at(e[16],e[17]),e[17]),this.denYaw=e[18],this.goX=e[19],this.goZ=e[20],this._placeDen();let n=this.ground.at(this.pos.x,this.pos.z);(!this.air||this.pos.y<n)&&(this.pos.y=n),this.air||this.gn.set(this.ground.nx,this.ground.ny,this.ground.nz),this.prey=null,this.caught=!1,this.targetChoice=null,this._orient(1e3)}},Tt=[`graze`,`walk`,`flee`,`hide`,`peek`,`held`,`gone`],Et={graze:`picking at the rock`,walk:`scuttling sideways`,flee:`bolting for its crevice`,hide:`hiding in its crevice`,peek:`peering out of its crevice`,held:`caught by the octopus`,gone:`gone`},Dt=class extends b{constructor(t,n,r,i={}){super(t,h.crab);let a=this.rand=_(n);this.scale=i.size??v(.045,.065,a()),this.radius=Math.max(.06,this.scale*1.4),this.ground=new ae,this.rockYaw=i.rockYaw??a()*E,this.home=new e(r[0],0,r[2]);for(let e=0;e<Z.length;e++){let t=Z[e],n=this.home.x-t.home.x,r=this.home.z-t.home.z,i=Math.hypot(n,r),a=1.3*(t.scale/.15);if(i>=a)continue;let o=i>.001?Math.atan2(n,r):this.rockYaw;this.home.x=t.home.x+Math.sin(o)*a,this.home.z=t.home.z+Math.cos(o)*a}this.home.y=this.ground.at(this.home.x,this.home.z),this.gn=new e(this.ground.nx,this.ground.ny,this.ground.nz),this.roam=i.range??1.1,this.pos.copy(this.home),this.yaw=this.rockYaw,this.state=`hide`,this.stateT=2+a()*10,this.wary=0,this.alarm=0,this.freezeT=0,this.respawnT=0,this.goX=this.home.x,this.goZ=this.home.z,this.speed=0,this.step=a()*E,this.pick=a()*E,this.tuck=1,this.stride=0,this.activeRange=40,this.drawRange=35,this.pickRange=14;let o=st(),l=new e(.5,.2,.12).lerp(D.set(.36,.3,.16),a());this.ug={uGait:{value:new f(0,0,0,1)},uTint:{value:new f(l.x,l.y,l.z,a()*30)}};let u=this.object=new c;this.rock=new s(o.crevice[n%2?1:0],o.material),this.rock.rotation.y=this.rockYaw,u.add(this.rock),this.mesh=new s(lt(),ut(this.ug)),this.mesh.scale.setScalar(this.scale),u.add(this.mesh),u.position.copy(this.home),Q.push(this),this._orient(1e3)}focusPoint(e){return e.set(this.pos.x,this.pos.y+.3*this.scale,this.pos.z)}heading(){return this.yaw}doing(){return Et[this.state]??this.state}bolt(){this.alive&&this.state!==`held`&&this.state!==`hide`&&(this.state=`flee`,this.alarm=1,this.wary=Math.max(this.wary,.6),this.goX=this.home.x,this.goZ=this.home.z)}seize(e){this.state=`held`,this.holder=e,this.speed=0}consumed(){this.alive=!1,this.state=`gone`,this.holder=null,this.mesh.visible=!1,this.respawnT=240+this.rand()*180}respawn(){let e=this.ground;for(let t=0;t<8;t++){let n=this.rand()*E,r=3+this.rand()*5,i=this.home.x+Math.sin(n)*r,a=this.home.z+Math.cos(n)*r,o=ee(i,a)>=.35;for(let e=0;e<Z.length;e++)Math.hypot(i-Z[e].home.x,a-Z[e].home.z)<1.5&&(o=!1);if(!(t<7&&!o)){this.home.set(i,e.at(i,a),a);break}}this.rockYaw=this.rand()*E,this.rock.rotation.y=this.rockYaw,this.pos.copy(this.home),this.yaw=this.rockYaw,this.alive=!0,this.mesh.visible=!0,this.respawnT=0,this.state=`hide`,this.stateT=10+this.rand()*20,this.wary=0,this.alarm=0,this.tuck=1,this.gn.set(e.nx,e.ny,e.nz),this._orient(1e3)}_startle(e){let t=0;for(let e=0;e<Z.length;e++){let n=Z[e],r=n.pos.x-this.pos.x,i=n.pos.z-this.pos.z,a=r*r+i*i;if(a>4)continue;let o=Math.hypot(n.vel.x,n.vel.z),s=.3*(1+1.3*this.wary)*(1-.5*n.camoLevel)*(.6+Math.min(o/.1,1.6));a<s*s&&(t=1)}let n=e.visitor;n&&!n.quiet&&n.speed>.6&&n.pos.distanceToSquared(this.pos)<1.44&&(t=2);let r=e.threats;if(r)for(let e=0;e<r.length;e++){let n=r[e],i=n.radius??1;n.pos.distanceToSquared(this.pos)<i*i&&(t=2)}return t}update(e,t){let n=this.state,r=this.pos,i=this.ground;if(this.wary=Math.max(0,this.wary-e/150),n===`held`||n===`gone`){this.tuck=y(this.tuck,1,8,e),this.stride=0,this._orient(e);return}if((this.freezeT-=e)>0)return;if(n!==`hide`&&n!==`flee`){let n=this._startle(t);this.alarm=x(this.alarm+(n?2.5*n:-.6)*e,0,1),this.alarm>=1&&this.bolt()}let a=0;switch(this.state){case`hide`:this.alarm=Math.max(0,this.alarm-e*.2),(this.stateT-=e)<=0&&this.wary<.75&&(this.state=`peek`,this.stateT=3+this.rand()*5+20*this.wary);break;case`peek`:this.goX=this.home.x+Math.sin(this.rockYaw)*.07,this.goZ=this.home.z+Math.cos(this.rockYaw)*.07,a=.03,(this.stateT-=e)<=0&&(this.state=`graze`,this.stateT=2+this.rand()*6);break;case`graze`:if(this.pick+=e*3.2,(this.stateT-=e)<=0){if(this.rand()<.12)this.state=`flee`,this.alarm=0,this.goX=this.home.x,this.goZ=this.home.z;else{let e=this.rockYaw+(this.rand()-.5)*2.6,t=.2+this.rand()*this.roam;this.goX=this.home.x+Math.sin(e)*t,this.goZ=this.home.z+Math.cos(e)*t,this.state=`walk`}}break;case`walk`:a=.09,Math.hypot(this.goX-r.x,this.goZ-r.z)<.03&&(this.state=`graze`,this.stateT=4+this.rand()*12);break;case`flee`:a=this.alarm>.5?.55:.12,Math.hypot(this.home.x-r.x,this.home.z-r.z)<.03&&(this.state=`hide`,this.stateT=8+this.rand()*14+90*this.wary)}let o=this.goX-r.x,s=this.goZ-r.z,c=Math.hypot(o,s),l=this.yaw;if(a>0&&c>.001){let t=Math.atan2(o,s),n=t-Math.PI/2,i=t+Math.PI/2;l=Math.abs(j(this.yaw,n))<Math.abs(j(this.yaw,i))?n:i,a=Math.min(a,c*8),r.x+=o/c*a*e,r.z+=s/c*a*e}else this.state===`hide`&&(l=this.rockYaw);this.yaw+=x(j(this.yaw,l),-6*e,6*e),r.y=i.at(r.x,r.z),this.speed=y(this.speed,a,10,e),a>0&&c>.001?this.vel.set(o/c*a,0,s/c*a):this.vel.set(0,0,0),this.step+=this.speed*e/(.5*this.scale)*E*.5,this.stride=y(this.stride,p(.005,.05,this.speed),10,e),this.tuck=y(this.tuck,this.state===`hide`?1:this.state===`peek`?.5:0,6,e),D.set(i.nx,i.ny,i.nz),this.gn.lerp(D,1-Math.exp(-8*e)).normalize(),this._orient(e)}_orient(e){let t=O.copy(this.gn),n=D.set(Math.sin(this.yaw),0,Math.cos(this.yaw)),r=te;r.crossVectors(t,n).normalize(),n.crossVectors(r,t),k.setFromRotationMatrix(re.makeBasis(r,t,n)),this.quat.slerp(k,1-Math.exp(-14*e))}render(){let e=this.mesh;this.object.position.copy(this.home),e.position.copy(this.pos).sub(this.home).addScaledVector(this.gn,this.scale*(.3-.14*this.tuck)),e.quaternion.copy(this.quat),this.ug.uGait.value.set(this.step,this.stride,this.pick,this.tuck)}save(){let e=this.pos,t=this.home;return[e.x,e.y,e.z,this.yaw,Tt.indexOf(this.state),this.stateT,this.wary,+!!this.alive,this.respawnT,t.x,t.z,this.rockYaw,this.goX,this.goZ]}load(e){if(!Array.isArray(e)||e.length<14||!e.every(Number.isFinite))return;let t=this.ground;this.home.set(e[9],t.at(e[9],e[10]),e[10]),this.rockYaw=e[11],this.rock.rotation.y=this.rockYaw,this.pos.set(e[0],t.at(e[0],e[2]),e[2]),this.yaw=e[3],this.gn.set(t.nx,t.ny,t.nz);let n=Tt[e[4]|0]??`hide`;this.alive=!!e[7],this.respawnT=e[8],this.alive&&(n===`held`||n===`gone`)&&(n=`hide`,this.pos.copy(this.home)),this.alive||(n=`gone`,this.respawnT>0||(this.respawnT=60)),this.state=n,this.stateT=e[5],this.wary=x(e[6],0,1),this.goX=e[12],this.goZ=e[13],this.holder=null,this.mesh.visible=this.alive,this._orient(1e3)}};export{Dt as Crab,wt as Octopus};