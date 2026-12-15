import{A as e,B as t,D as n,E as r,F as i,M as a,N as o,O as s,P as c,S as l,_ as u,b as d,c as f,d as p,g as m,h,k as g,l as _,m as v,o as y,p as b,s as x,u as S,v as C,z as w}from"./index-DeZhFS8f.js";var T=t,E=14.6,D=_.find(e=>e.id===`ossuary`)?.pos??[S.x-28,0,S.z+6],O=(()=>{let e=Math.atan2(S.z-D[2],S.x-D[0])-.17;return new T(Math.cos(e),0,Math.sin(e))})(),k=new T(-O.z,0,O.x),A=new T(.92,0,.39).normalize(),j=new T,M=new T,N=new T,P=new c,F=3;function I(e,t){let n=Math.floor(e/F),r=Math.floor(t/F),i=e/F-n,a=t/F-r,o=n*F,s=r*F,c=p(o+F,s),l=p(o,s+F);if(i+a<=1){let e=p(o,s);return e+(c-e)*i+(l-e)*a}let u=p(o+F,s+F);return u+(l-u)*(1-i)+(c-u)*(1-a)}function L(e,t,n){let r=Math.floor(e/F),i=Math.floor(t/F),a=e/F-r,o=t/F-i,s=r*F,c=i*F,l=p(s+F,c),u=p(s,c+F),d,f;if(a+o<=1){let e=p(s,c);d=l-e,f=u-e}else{let e=p(s+F,c+F);d=e-u,f=e-l}return n.set(-d/F,1,-f/F).normalize()}function R(){let e=new Map,t=(t,n)=>{let r=t*1048576+n,i=e.get(r);return i===void 0&&(i=p(t*F,n*F),e.set(r,i)),i};return(e,n)=>{let r=Math.floor(e/F),i=Math.floor(n/F),a=e/F-r,o=n/F-i;if(a+o<=1){let e=t(r,i);return e+(t(r+1,i)-e)*a+(t(r,i+1)-e)*o}let s=t(r+1,i+1);return s+(t(r,i+1)-s)*(1-a)+(t(r+1,i)-s)*(1-o)}}var z=(e,t,n,r)=>1+e.lump*2*(C(n*1.3+t*e.lumpF+e.seed,r*1.3+e.seed*.37,3)-.5),B=class{constructor(){this.pos=[],this.nrm=[],this.uv=[],this.info=[],this.idx=[],this.feet=[]}get count(){return this.pos.length/3}sweep(e,t,n={}){let{segs:r=8,id:i=0,kind:a=0,lump:o=.05,lumpF:s=3,cap:c=-1,capEnd:l=c,shape:u=null,foot:d=!0,jag:f=0}=n,p=e.length,m=r+1,h=this.count,g={c:[],T:[],S:[],B:[],a:[],b:[],u:[],lump:o,lumpF:s,seed:i},_=t.clone(),v=0;for(let t=0;t<p;t++){let n=e[Math.max(t-1,0)],r=e[Math.min(t+1,p-1)],i=e[t],a=new T(r[0]-n[0],r[1]-n[1],r[2]-n[2]).normalize();_.addScaledVector(a,-_.dot(a)).normalize(),t>0&&(v+=Math.hypot(i[0]-e[t-1][0],i[1]-e[t-1][1],i[2]-e[t-1][2])),g.c.push(new T(i[0],i[1],i[2])),g.T.push(a),g.S.push(_.clone()),g.B.push(new T().crossVectors(a,_)),g.a.push(i[3]),g.b.push(i[4]),g.u.push(v)}let y=new Float32Array(p*m*3);for(let e=0;e<p;e++){let t=g.c[e],n=g.S[e],a=g.B[e],o=g.T[e],s=e/(p-1);for(let c=0;c<m;c++){let l=c%r/r*Math.PI*2,d=Math.cos(l),h=Math.sin(l),_=z(g,g.u[e],d,h),v=g.a[e]*_,b=g.b[e]*_;if(u){let e=u(l,s);v*=e[0],b*=e[1]}let x=f&&e===p-1?(C(c%r*7.3+i,i*1.7,9)-.5)*f:0,S=(e*m+c)*3;y[S]=t.x+n.x*v*d+a.x*b*h+o.x*x,y[S+1]=t.y+n.y*v*d+a.y*b*h+o.y*x,y[S+2]=t.z+n.z*v*d+a.z*b*h+o.z*x}}for(let e=0;e<p;e++){let t=Math.max(e-1,0)*m,n=Math.min(e+1,p-1)*m;for(let o=0;o<m;o++){let s=o%r,c=(s+r-1)%r,l=(s+1)%r,u=(t+s)*3,d=(n+s)*3,f=(e*m+c)*3,h=(e*m+l)*3;j.set(y[d]-y[u],y[d+1]-y[u+1],y[d+2]-y[u+2]),M.set(y[h]-y[f],y[h+1]-y[f+1],y[h+2]-y[f+2]),N.crossVectors(M,j),N.lengthSq()<1e-16?N.copy(g.T[e]).multiplyScalar(e===0?-1:1):N.normalize();let _=(e*m+o)*3;this.pos.push(y[_],y[_+1],y[_+2]),this.nrm.push(N.x,N.y,N.z),this.uv.push(g.u[e],o/r),this.info.push(i,a,e/(p-1))}}for(let e=0;e<p-1;e++)for(let t=0;t<r;t++){let n=h+e*m+t,r=n+1,i=n+m,a=i+1;this.idx.push(n,r,i,r,a,i)}let b=(e,t,n)=>{let a=this.count,o=g.T[e],s=0,c=0,l=0;for(let a=0;a<r;a++){let u=(e*m+a)*3;this.pos.push(y[u],y[u+1],y[u+2]),this.nrm.push(o.x*t,o.y*t,o.z*t),this.uv.push(g.u[e],a/r),this.info.push(i,n,e/(p-1)),s+=y[u],c+=y[u+1],l+=y[u+2]}this.pos.push(s/r,c/r,l/r),this.nrm.push(o.x*t,o.y*t,o.z*t),this.uv.push(g.u[e]+.03,.5),this.info.push(i,n,e/(p-1));for(let e=0;e<r;e++){let n=a+e,i=a+(e+1)%r;t>0?this.idx.push(a+r,n,i):this.idx.push(a+r,i,n)}};if(c>=0&&b(0,-1,c),l>=0&&b(p-1,1,l),d)for(let e=0;e<p;e++){let t=g.c[e];if(t.y-Math.max(g.a[e],g.b[e])>.08)continue;let n=g.S[e],r=g.B[e];this.feet.push(t.x,t.z,Math.hypot(g.a[e]*Math.hypot(n.x,n.z),g.b[e]*Math.hypot(r.x,r.z)))}return g}geometry(e=`aInfo`){let t=new l;return t.setAttribute(`position`,new n(this.pos,3)),t.setAttribute(`normal`,new n(this.nrm,3)),t.setAttribute(`uv`,new n(this.uv,2)),t.setAttribute(e,new n(this.info,3)),t.setIndex(this.idx),t.computeBoundingSphere(),t}};function V(e,t,n,r,i){let a=e.c.length,o=b(t,0,1)*(a-1),s=Math.min(Math.floor(o),a-2),c=o-s,l=s+1,u=Math.cos(n),d=Math.sin(n),f=z(e,h(e.u[s],e.u[l],c),u,d),p=h(e.a[s],e.a[l],c),m=h(e.b[s],e.b[l],c);j.copy(e.S[s]).lerp(e.S[l],c).normalize(),M.copy(e.B[s]).lerp(e.B[l],c).normalize(),r.copy(e.c[s]).lerp(e.c[l],c).addScaledVector(j,p*f*u).addScaledVector(M,m*f*d),i.set(0,0,0).addScaledVector(j,u/Math.max(p,1e-4)).addScaledVector(M,d/Math.max(m,1e-4)).normalize()}function H(e,t,n){let r=new T,i=new T,a=0,o=-2;for(let s=0;s<24;s++){let c=s/24*Math.PI*2;V(e,t,c,r,i);let l=i.dot(n);l>o&&(o=l,a=c)}return a}var U=[1,1.42,1.76,1.95,2.05,2.1,2.1,2.05,1.95,1.85,1.7,1.56,1.38,1.15];function W(e,t,n,r,i){let a=[[0,0]],o=0,s=0;for(let c=1;c<=i;c++){let l=t+n*(1-(1-(c-.5)/i)**r);o+=Math.cos(l)*e/i,s+=Math.sin(l)*e/i,a.push([o,s])}return a}function G(){let e=m(3400),t=(t,n)=>t+(n-t)*e(),n=new B,i=new a,o=new c,s=new r,l=new T,d=new T(1,1,1),f=new T(1,0,0),p=new T(0,1,0),g=new T(0,0,1),_=(e,t)=>{for(let n of e)l.set(n[0],n[1],n[2]).applyMatrix4(t),n[0]=l.x,n[1]=l.y,n[2]=l.z;return e},v=(e,t)=>e.clone().transformDirection(t),y=(e,r,i={})=>n.sweep(e,r,{id:t(1,99),...i}),b=(e,t,n,r,i,a,o,s=8)=>{let c=[];for(let e=0;e<=5;e++){let s=e/5,l=Math.max(Math.sin(Math.PI*s),.12);c.push([t-i+2*i*s,n,r,o*l,a*l])}return y(_(c,e),v(g,e),{segs:s,lump:.12,lumpF:9,cap:0})},x={},S=[],C=[];for(let e=0;e<7;e++)C.push({k:`C`,i:e,len:.05,r:.15,tp:.1,ns:.1,gap:.014});for(let e=0;e<14;e++){let t=e/13;C.push({k:`T`,i:e,len:h(.165,.205,t),r:h(.15,.168,t),tp:h(.17,.26,t),ns:h(.26,.38,t),gap:.05})}for(let e=0;e<12;e++){let t=e/11;C.push({k:`L`,i:e,len:h(.21,.25,t),r:h(.17,.18,t),tp:h(.4,.3,t),ns:h(.4,.36,t),gap:.055})}for(let e=0;e<21;e++){let t=e/20;C.push({k:`A`,i:e,len:h(.25,.06,t**.9),r:h(.18,.035,t**.8),tp:h(.26,0,Math.min(1,t*1.8)),ns:h(.32,0,Math.min(1,t*1.5)),gap:h(.05,.03,t)})}let w=3.62,E=0,D=0;for(let e of C)E+=e.len,D+=e.gap;let O=(10.57-E)/D,k=e=>.13*Math.sin(e*.5+.8)+.04*Math.sin(e*1.9),A=[],j=(e,t)=>{let n=t.len/2,r=t.r,i=y(_([[-n,0,0,r*.9,r*.84],[-n*.7,0,0,r*1.04,r*.97],[0,0,0,r*.95,r*.9],[n*.7,0,0,r*1.04,r*.97],[n,0,0,r*.9,r*.84]],e),v(g,e),{segs:12,cap:1,lump:.05,lumpF:7});if(t.tp>.04)for(let n of[-1,1]){let i=-r*.25;y(_([[0,i*.4,n*r*.6,t.len*.34,.036],[-.01,i,n*(r+t.tp*.45),t.len*.42,.024],[-.02,i,n*(r+t.tp*.9),t.len*.38,.018],[-.02,i,n*(r+t.tp),t.len*.2,.012]],e),v(f,e),{segs:6,cap:0,lump:.1,lumpF:6})}return t.ns>.04&&y(_([[0,r*.7,0,t.len*.34,.05],[-t.len*.1,r+t.ns*.45,0,t.len*.32,.03],[-t.len*.25,r+t.ns*.9,0,t.len*.26,.016],[-t.len*.3,r+t.ns,0,t.len*.14,.01]],e),v(f,e),{segs:6,cap:0,lump:.08}),i},M=w;for(let n of C){M-=n.gap*O*.5+n.len*.5;let r=n.k===`A`?u(10,17,n.i):0,a=M+r*t(-.3,.3),c=k(M)+t(-.03,.03)+r*t(-1,1)*(.5+.9*e()),f=n.r*t(.25,.45),p=Math.atan(.065*Math.cos(M*.5+.8)+.076*Math.cos(M*1.9))*-1+t(-.07,.07),m=Math.PI+t(-.12,.12),h=t(-.05,.05);r>.3&&(p=t(-Math.PI,Math.PI),e()<.4?(h=Math.PI/2+t(-.2,.2),f=n.len*t(.2,.5)):(m=t(-Math.PI,Math.PI),f=n.r*t(.3,.8))),i.compose(l.set(a,f,c),o.setFromEuler(s.set(m,p,h,`YZX`)),d);let g=j(i,n);n.k===`T`&&(A[n.i]={x:a,y:f,z:c,r:n.r}),n.k===`L`&&n.i===5&&(x.lumbar=g),n.k===`A`&&n.i===9&&(x.caudal=g),M-=n.len*.5+n.gap*O*.5}let N=[];for(let e=0;e<14;e++)for(let t of[-1,1])N.push({i:e,s:t,state:`stand`});let P=N.map((e,t)=>t);for(let t=P.length-1;t>0;t--){let n=Math.floor(e()*(t+1));[P[t],P[n]]=[P[n],P[t]]}let F={fallen:6,broken:4,lean:4};for(let e of P){let t=N[e],n=N[e^1],r=F.fallen?`fallen`:F.broken?`broken`:F.lean?`lean`:null;if(!r)break;(r===`lean`||t.i!==0&&n.state!==`fallen`&&n.state!==`broken`)&&(t.state=r,F[r]--)}let I=(e,t,n,r,a,c,u,f,m,h)=>{let g=0,b=0;for(let t of e)g+=t[0],b+=t[1];g/=e.length,b/=e.length,i.compose(l.set(n,r,a),o.setFromEuler(s.set(f,c,m,`YXZ`)),d);let x=e.map((e,n)=>[e[0]-g,0,u*(e[1]-b),t[n][0],t[n][1]]);return y(_(x,i),v(p,i),h)};for(let n of N){let{i:r,s:i,state:a}=n,s=A[r],c=U[r]*t(.93,1.06),l=W(c,t(.05,.3),t(1.45,1.95),t(1.15,1.6),22),u=.046*(.85+c/2.1*.25)*(r===0?1.5:1)*t(.92,1.1),d=.031*(.85+c/2.1*.25)*t(.92,1.1),m=l.map((e,t)=>{let n=t/22,r=1+.3*Math.exp(-((n/.05)**2)),i=t===22?.55:1;return[u*h(1,.62,n)*r*i,d*h(1,.6,n)*r*i]}),g={segs:8,lump:.07,lumpF:5,cap:0},_={index:r,side:i,state:a,tip:new T,base:new T(s.x,s.y,s.z+i*s.r)};if(a===`fallen`){let n=s.z+i*(s.r+t(.5,1.05)),r=I(l,m,s.x+t(-.35,.35),t(0,.035),n,-i*Math.PI/2+t(-.6,.6),e()<.5?1:-1,t(-.05,.05),t(-.06,.06),g);_.tip.copy(r.c[22]),_.base.copy(r.c[0]),x.fallen||=r}else{let e=h(.12,.72,r/13)+t(-.1,.1),n=a===`lean`?t(.5,.85):t(-.05,.3),c=new T(0,0,i),u=new T(-Math.sin(e),Math.cos(e),0);o.setFromAxisAngle(f,i*n),c.applyQuaternion(o),u.applyQuaternion(o),o.setFromAxisAngle(p,t(-.09,.09)),c.applyQuaternion(o),u.applyQuaternion(o);let d=s.x,v=s.y+t(-.04,.05),b=s.z+i*s.r*.95,x=a===`broken`?Math.round(22*t(.3,.55)):22,S=[];for(let e=0;e<=x;e++)S.push([d+c.x*l[e][0]+u.x*l[e][1],v+c.y*l[e][0]+u.y*l[e][1],b+c.z*l[e][0]+u.z*l[e][1],m[e][0],m[e][1]]);let C=y(S,new T().crossVectors(c,u),a===`broken`?{...g,capEnd:1,jag:.035}:g);if(_.tip.copy(C.c[x]),_.base.copy(C.c[0]),_.rec=C,a===`broken`){let e=l.slice(x+1),n=m.slice(x+1);e.length>3&&I(e,n,d+t(-.5,.2),t(0,.03),b+i*t(.75,1.5),t(-Math.PI,Math.PI),1,t(-.05,.05),t(-.08,.08),{...g,cap:1,jag:.03})}}S.push(_)}i.compose(l.set(3.66,0,k(w)+.02),o.setFromEuler(s.set(.05,-.09,0,`YZX`)),d);let L=i.clone();y(_([[0,.2,0,.16,.1],[.1,.2,0,.36,.24],[.3,.21,0,.5,.32],[.55,.21,0,.54,.33],[.8,.19,0,.5,.28],[1,.17,0,.42,.2],[1.1,.16,0,.3,.12]],L),v(g,L),{segs:14,lump:.1,lumpF:4,cap:0});for(let e of[-1,1])b(L,-.03,.2,e*.11,.1,.085,.085),y(_([[.55,.2,e*.42,.24,.11],[.75,.17,e*.75,.2,.09],[.98,.13,e*.98,.14,.07],[1.12,.11,e*1.02,.06,.045]],L),v(f,L),{segs:8,lump:.12,cap:0}),y(_([[1.25,.14,e*.3,.26,.05],[1.32,.11,e*.62,.24,.04],[1.38,.09,e*.9,.17,.035],[1.4,.08,e*.98,.08,.025]],L),v(f,L),{segs:8,lump:.1,cap:0});let R=[];for(let e of[0,.1,.25,.45,.65,.82,.94,1])R.push([1.05+2.57*e,h(.17,.07,e)+.02*Math.sin(Math.PI*e),0,(e===1?.04:.07)+.52*(1-e)**.85,h(.12,.04,e)]);y(_(R,L),v(g,L),{segs:12,lump:.06,lumpF:2,cap:0}),x.skull=y(_([[.9,.36,0,.06,.07],[1.6,.27,0,.05,.06],[2.4,.19,0,.035,.045],[3.1,.12,0,.02,.03]],L),v(g,L),{segs:8,lump:.1,cap:0});let z=(e,t)=>{let n=[];for(let e=0;e<=16;e++){let r=e/16,i=e===0?.7:1;n.push([r*3.45,.05*Math.sin(Math.PI*r),t*.36*Math.sin(Math.PI*r**.85)**.9,.07*(1-.45*r)*(1+.5*Math.exp(-((r/.06)**2)))*i,.105*(1-.5*r)*(1+.35*Math.exp(-(((r-.14)/.05)**2)))*i])}return y(_(n,e),v(g,e),{segs:10,lump:.06,lumpF:2.5,cap:0})};i.compose(l.set(.72,.06,1.27),o.setFromEuler(s.set(.1,.2,-.012,`YZX`)),d).premultiply(L),x.jaw=z(i,1),i.compose(l.set(.3,.07,-1.5),o.setFromEuler(s.set(-.2,.12,-.03,`YZX`)),d).premultiply(L),z(i,-1),i.compose(l.set(2.45,.09,1.95),o.setFromEuler(s.set(0,-2,0,`YZX`)),d);let V=i.clone();y(_([[-.05,.03,0,.09,.04],[-.25,.022,0,.25,.02],[-.5,.012,0,.4,.014],[-.62,.006,0,.42,.012],[-.66,0,0,.3,.008]],V),v(g,V),{segs:10,lump:.08,cap:0}),y(_([[.02,.045,0,.1,.085],[.12,.045,0,.075,.062],[.28,.04,0,.07,.058],[.4,.04,0,.095,.065]],V),v(g,V),{segs:9,lump:.08,cap:0}),y(_([[.45,.03,-.06,.055,.03],[.7,.025,-.09,.06,.027],[1.02,.02,-.12,.072,.026]],V),v(g,V),{segs:8,lump:.08,cap:0}),y(_([[.45,.03,.07,.05,.03],[.7,.025,.12,.046,.026],[.98,.02,.17,.06,.024]],V),v(g,V),{segs:8,lump:.08,cap:0});for(let e=0;e<5;e++)b(V,1.1+t(-.02,.05),.014,h(-.15,.2,e/4)+t(-.02,.02),t(.032,.045),.02,t(.03,.042),6);return[4,7,6,3].forEach((e,n)=>{let r=h(-.22,.3,n/3),i=1.2,a=h(-.14,.2,n/3),o=.11;for(let n=0;n<e;n++){let e=r+t(-.12,.12),s=h(.022,.012,n/6),c=i+Math.cos(e)*o*.5+t(-.015,.015),l=a+Math.sin(e)*o*.5+t(-.015,.015),u=Math.cos(e)*o*.42,d=Math.sin(e)*o*.42;y(_([[c-u,.01,l-d,s*1.25,s],[c,.01,l,s*.85,s*.8],[c+u,.01,l+d,s*1.2,s]],V),v(g,V),{segs:6,lump:.06,cap:0}),i+=Math.cos(r)*(o+.012),a+=Math.sin(r)*(o+.012),o*=.87}}),{skin:n,ribs:S,sites:x}}var K=`
vec3 bumpN(vec3 N, vec3 p, float h, float strength){
  vec3 dpdx = dFdx(p), dpdy = dFdy(p);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * N - strength * g);
}
`,q=`
float lampKeep(vec3 wp){
  vec3 L;
  float hot = dot(lampAt(wp, L), vec3(0.3333));
  return 1.0 / (1.0 + 0.7 * max(hot - 0.8, 0.0));
}
`,J=`
varying vec3 vInfo; // per-bone seed, 1 on spongy end faces, height above the sediment (m)
${K}
${q}
// Distance to the nearest point of a jittered lattice: pores.
float pitDist(vec3 p){
  vec3 i = floor(p - 0.5), f = p - i;
  float d = 1.0;
  for (int x = 0; x <= 1; x++) for (int y = 0; y <= 1; y++) for (int z = 0; z <= 1; z++){
    vec3 g = vec3(float(x), float(y), float(z));
    d = min(d, length(f - g - 0.2 - 0.6 * hash33(i + g)));
  }
  return d;
}
`,Y=`
float dist = length(vRel);
float seed = vInfo.x, spongy = vInfo.y, hgt = vInfo.z;
vec3 p = vObj;
float big = fbm3(p * 2.3 + seed);
float mid = vnoise3(p * 12.0 + seed * 1.7);
// Fine structure fades out before it would shimmer.
float fine = 1.0 - smoothstep(2.5, 7.0, dist);
float coarse = 1.0 - smoothstep(7.0, 16.0, dist);
float pore = 0.0, hole = 0.0;
if (coarse > 0.0) {
  float d2 = pitDist(p * mix(34.0, 60.0, spongy) + seed * 2.3);
  // Larger openings come in clusters, not everywhere.
  hole = (1.0 - smoothstep(mix(0.1, 0.26, spongy), mix(0.2, 0.4, spongy), d2)) * coarse * max(spongy, smoothstep(0.5, 0.64, vnoise3(p * 7.0 + seed * 4.1)));
  if (fine > 0.0) {
    float d1 = pitDist(p * mix(170.0, 110.0, spongy) + seed);
    pore = (1.0 - smoothstep(0.14, 0.3, d1)) * fine;
  }
}
// Weathering runs along the length of a bone.
float grain = vnoise(vec2(vUv.x * 7.0 + seed, vUv.y * 40.0));
float crack = (1.0 - smoothstep(0.0, 0.03, abs(vnoise(vec2(vUv.x * 2.2 + seed * 3.0, vUv.y * 11.0)) - 0.5))) * coarse * (1.0 - spongy);
float h = (mid - 0.5) * 0.004 + (grain - 0.5) * 0.0012 * fine - pore * 0.0011 - hole * 0.0035 - crack * 0.002;
vec3 bone = mix(vec3(0.50, 0.46, 0.36), vec3(0.80, 0.77, 0.68), smoothstep(0.3, 0.72, big));
bone *= 0.88 + 0.24 * mid;
bone = mix(bone, vec3(0.52, 0.44, 0.31), spongy * 0.55);
// Pits stay dark however hard the lamp hits, so the surface still reads when it is overexposed.
bone *= (1.0 - 0.85 * pore) * (1.0 - 0.93 * hole) * (1.0 - 0.6 * crack);
// Stained dark where it meets the sediment.
float st = 1.0 - smoothstep(-0.01, 0.06 + 0.2 * big, hgt + (mid - 0.5) * 0.05);
bone = mix(bone, mix(vec3(0.09, 0.08, 0.07), vec3(0.22, 0.18, 0.13), mid), st * 0.88);
// A thin drape of sediment settles on faces that look upward.
float patchy = smoothstep(0.35, 0.65, vnoise3(p * 31.0 + seed));
float drape = smoothstep(0.5, 0.95, N.y + (big - 0.5) * 0.6) * (0.3 + 0.45 * patchy);
drape = max(drape, (1.0 - smoothstep(0.0, 0.2, hgt)) * smoothstep(0.0, 0.5, N.y) * 0.6);
vec3 sed = mix(vec3(0.40, 0.37, 0.31), vec3(0.52, 0.49, 0.42), mid);
albedo = mix(bone, sed * (0.85 + 0.2 * grain), drape);
N = bumpN(N, vRel, h * (1.0 - 0.75 * drape), 1.0);
float keep = lampKeep(wp);
albedo *= keep;
spec = 0.09 * (1.0 - drape) * (1.0 - st) * keep;
gloss = 16.0;
`,X=`
vec2 q = vObj.xz;
float dist = length(vRel);
float n1 = fbm(q * 0.9 + 11.0);
float n2 = fbm(q * 5.0 + 3.0);
float n3 = vnoise(q * 31.0);
float fine = 1.0 - smoothstep(4.0, 12.0, dist);
alpha = smoothstep(0.06, 0.7, vSk.x * (0.7 + 0.6 * n1));
// Churned and lumpy: the current ripples do not survive round the bones.
float h = n2 * 0.03 + n3 * 0.005 * fine;
N = bumpN(N, vRel, h, 1.0);
vec3 ooze = mix(vec3(0.42, 0.39, 0.33), vec3(0.56, 0.53, 0.46), n1);
float dark = clamp(vSk.y * (0.75 + 0.5 * n2), 0.0, 1.0);
albedo = ooze * (0.82 + 0.3 * n3) * (1.0 - 0.5 * dark);
albedo = mix(albedo, vec3(0.13, 0.12, 0.11), smoothstep(0.55, 1.0, dark) * 0.5);
spec = 0.02; gloss = 14.0;
`,Z=`
attribute vec3 aBase;   // root on the bone, relative to the patch centre
attribute vec3 aDir;    // which way the bone faces there
attribute vec4 aRnd;    // phase, size, order of re-emergence, how wide the palps spread
uniform vec3 uCamObj;
uniform float uRetract;
uniform vec3 uFlow;
varying vec3 vW;        // part (0 tube, 1..4 palps), fraction along it, how much thinner than drawn
float wormHide(){ return smoothstep(aRnd.z * 0.6, aRnd.z * 0.6 + 0.4, uRetract); }
vec3 wormPoint(float part, float t){
  float hide = wormHide();
  float size = 0.75 + 0.6 * aRnd.y;
  float Lt = 0.009 * size * (1.0 - 0.75 * hide);
  float Lp = 0.018 * size * (1.0 - hide);
  vec3 d = aDir;
  vec3 e1 = normalize(cross(d, abs(d.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 e2 = cross(d, e1);
  float isPalp = step(0.5, part);
  float ang = (part - 1.0) * 1.5708 + aRnd.x * 6.2832;
  vec3 rad = e1 * cos(ang) + e2 * sin(ang);
  float hgt = mix(Lt * t, Lt + Lp * t, isPalp);
  vec3 P = aBase + d * hgt;
  float splay = (0.25 + 0.5 * aRnd.w) * (1.0 - hide);
  P += rad * isPalp * (0.0012 * size + Lp * (0.12 * t + splay * t * t));
  // The bottom current leans every plume the same way; slow gusts travel across the patch.
  float h01 = hgt / 0.03;
  float along = dot(aBase, uFlow);
  float wave = sin(uTime * (0.55 + 0.25 * aRnd.w) + aRnd.x * 6.2832 - along * 14.0);
  float gust = 0.5 + 0.5 * sin(uTime * 0.21 - along * 5.0 + 1.3);
  vec3 across = uFlow - d * dot(uFlow, d);
  vec3 swirl = cross(d, uFlow) * sin(uTime * 0.8 + aRnd.x * 17.0 + part * 1.9);
  P += (across * (0.006 + 0.005 * gust + 0.003 * wave) + swirl * 0.002) * (h01 * h01 * (1.0 - hide));
  return P;
}
`,ee=`
float part_ = position.z, t_ = position.y;
vec3 W0 = wormPoint(part_, t_);
vec3 W1 = wormPoint(part_, t_ + 0.08);
vec3 toCam = uCamObj - W0;
vec3 sideV = normalize(cross(W1 - W0 + aDir * 1e-5, toCam));
float size_ = 0.75 + 0.6 * aRnd.y;
float isPalp_ = step(0.5, part_);
float wTrue = mix(0.0017, 0.0030 * (0.45 + 0.55 * sin(3.1416 * min(t_ * 1.15, 1.0))), isPalp_) * size_ * (1.0 - 0.6 * wormHide() * isPalp_);
// Never thinner than most of a pixel: from a distance the patch dims to a red haze instead of flickering.
float wUse = max(wTrue, uPxAngle * length(toCam) * 0.7);
vW = vec3(part_, t_, clamp(wTrue / wUse, 0.0, 1.0));
transformed = W0 + sideV * position.x * wUse;
objectNormal = normalize(normalize(toCam) + sideV * position.x * 0.9);
`,te=`
float t = vW.y;
float across = abs(vUv.x * 2.0 - 1.0);
float pin = t * 13.0 - across * 1.2;
float resolved = 1.0 - smoothstep(0.3, 1.1, fwidth(pin));
if (vW.x < 0.5) {
  // The tube the worm draws back into.
  albedo = mix(vec3(0.74, 0.56, 0.5), vec3(0.92, 0.78, 0.72), t);
  transCol = vec3(1.0, 0.7, 0.62);
  alpha = 1.0 - smoothstep(0.75, 1.0, across);
  trans = 0.6;
} else {
  // A palp: a red shaft fringed with fine pinnules.
  float shaft = 1.0 - smoothstep(0.22, 0.42, across);
  float comb = mix(0.55, smoothstep(0.25, 0.6, 0.5 + 0.5 * sin(pin * 6.2832)), resolved);
  float fringe = (1.0 - smoothstep(0.75, 1.0, across)) * comb;
  albedo = mix(vec3(0.50, 0.03, 0.02), vec3(0.80, 0.06, 0.035), shaft);
  transCol = vec3(0.85, 0.08, 0.05);
  alpha = max(shaft, fringe) * (1.0 - smoothstep(0.93, 1.0, t));
  trans = 0.7;
}
alpha *= mix(0.4, 1.0, vW.z);
float keep = lampKeep(wp);
albedo *= keep; transCol *= keep;
spec = 0.25 * keep; gloss = 40.0;
`,ne=`
attribute vec3 aInfo;     // part (0 body, 1 sail, 2 feeding tentacle), tentacle number, fraction along the part
uniform float uGait;      // advances with distance crept
uniform float uFeed;      // 0..1 how busily it is feeding
uniform float uFeedT;
uniform vec3 uSail;       // sway of the sail tip, body frame
uniform float uSailH;
varying vec3 vInfo;
`,re=`
vInfo = aInfo;
if (aInfo.x < 0.5) {
  // A slow wave of contraction runs along the body as it creeps.
  float w_ = sin(position.z * 9.0 + uGait);
  transformed.y *= 1.0 + 0.06 * w_ * smoothstep(0.0, 0.05, position.y);
  transformed.x *= 1.0 - 0.03 * w_;
} else if (aInfo.x < 1.5) {
  float f_ = aInfo.z;
  transformed.y = 0.08 + (position.y - 0.08) * uSailH;
  transformed += uSail * (f_ * f_);
} else {
  // Feeding tentacles press sediment toward the mouth one after another.
  float dab_ = smoothstep(0.1, 1.0, sin(uFeedT * 1.4 + aInfo.y * 2.4)) * uFeed * aInfo.z;
  transformed = mix(transformed, vec3(0.0, 0.02, 0.38), dab_ * 0.5);
  transformed.y += 0.025 * dab_ * (1.0 - dab_);
}
`,ie=`
float part = vInfo.x;
float isBody = 1.0 - step(0.5, part), isSail = step(0.5, part) * (1.0 - step(1.5, part)), isTent = step(1.5, part);
float nv = max(dot(N, V), 0.0);
float mott = fbm3(vObj * 9.0 + uSeed);
float spots = smoothstep(0.6, 0.8, vnoise3(vObj * 60.0 + uSeed * 3.0));
vec3 pale = vec3(0.70, 0.56, 0.84), deep = vec3(0.42, 0.27, 0.56);
albedo = mix(deep, pale, 0.3 + 0.7 * mott);
albedo *= 1.0 - 0.12 * spots;
// The gut, packed with sediment, shows as a darker core through the body wall.
albedo = mix(albedo, vec3(0.27, 0.21, 0.24), pow(nv, 2.5) * 0.4 * isBody);
// Sediment clings to the sole and to the tentacle tips.
float low = (1.0 - smoothstep(0.0, 0.035, vObj.y)) * isBody + smoothstep(0.5, 1.0, vInfo.z) * isTent;
albedo = mix(albedo, vec3(0.46, 0.43, 0.37), low * 0.6);
albedo = mix(albedo, vec3(0.86, 0.78, 0.84), isTent * 0.4);
albedo += pale * 0.2 * pow(1.0 - nv, 3.0);
transCol = vec3(0.82, 0.62, 1.0);
trans = mix(0.5, 0.95, isSail * smoothstep(0.1, 0.6, vInfo.z));
float keep = lampKeep(wp);
albedo *= keep; transCol *= keep;
spec = 0.5 * keep; gloss = 70.0;
`,ae=class{constructor(e){let t=R(),n=S.x,r=S.z;this.center=new T(n,t(n,r),r),this.axis=O.clone(),this.length=E,this.group=new s,this.group.name=`whalefall`;let i=0,a=0,c=0,l=0,u=0,f=0;for(let e=-8;e<=8;e++)for(let o=-3;o<=3;o++){let s=t(n+O.x*e+k.x*o,r+O.z*e+k.z*o);i+=s,a+=e*e,c+=o*o,l+=e*s,u+=o*s,f++}let p=i/f,m=l/a,h=u/c,g=m*O.x+h*k.x,_=m*O.z+h*k.z,v=new T(O.x,m,O.z).normalize(),y=new T(-g,1,-_).normalize(),b=new T().crossVectors(v,y),x=this.origin=new T(n,p,r),C=(e,i,a,o)=>(o.set(v.x*e+y.x*i+b.x*a,v.y*e+y.y*i+b.y*a,v.z*e+y.z*i+b.z*a),o.y+=t(n+o.x,r+o.z)-(p+g*o.x+_*o.z),o),w=e=>e.set(v.x*e.x+y.x*e.y+b.x*e.z,v.y*e.x+y.y*e.y+b.y*e.z,v.z*e.x+y.z*e.y+b.z*e.z),{skin:D,ribs:A,sites:j}=G(),M=D.pos,N=D.nrm,P=D.info,F=new T;for(let e=0;e<M.length;e+=3)P[e+2]=M[e+1],C(M[e],M[e+1],M[e+2],F),M[e]=F.x,M[e+1]=F.y,M[e+2]=F.z,w(F.set(N[e],N[e+1],N[e+2])),N[e]=F.x,N[e+1]=F.y,N[e+2]=F.z;let I=new o(D.geometry(),d({name:`whalefall-bone`,fragPars:J,fragSurface:Y,vertexPars:`attribute vec3 aInfo; varying vec3 vInfo;`,vertexDeform:`vInfo = aInfo;`})),L=new o(oe(D.feet,C,w),d({name:`whalefall-sediment`,transparent:!0,fragPars:`varying vec3 vSk;`+K,fragSurface:X,vertexPars:`attribute vec3 aSk; varying vec3 vSk;`,vertexDeform:`vSk = aSk;`}));L.material.polygonOffset=!0,L.material.polygonOffsetFactor=-1,L.material.polygonOffsetUnits=-1,L.renderOrder=-1;for(let e of[I,L])e.position.copy(x),e.matrixAutoUpdate=!1,e.updateMatrix(),this.group.add(e);this.bones=I,this.skirt=L,this.ribs=A.map(e=>({index:e.index,side:e.side,state:e.state,tip:C(e.tip.x,e.tip.y,e.tip.z,new T).add(x),base:C(e.base.x,e.base.y,e.base.z,new T).add(x)}));let z=new T(-.8,.55,0).normalize(),B=new T(0,1,0),V=A.filter(e=>e.state===`stand`&&e.rec),H=(e,t)=>V.reduce((n,r)=>!n||Math.abs(r.index-e)+(r.side===t?0:.5)<Math.abs(n.index-e)+(n.side===t?0:.5)?r:n,null),U=H(11,1),W=H(5,-1),q=[j.caudal&&{rec:j.caudal,f:.5,sf:.3,dir:B,sth:.75,n:170},j.lumbar&&{rec:j.lumbar,f:.5,sf:.28,dir:B,sth:.8,n:240},U&&{rec:U.rec,f:.52,sf:.07,dir:z,sth:1.3,n:260},W&&W!==U&&{rec:W.rec,f:.62,sf:.06,dir:z,sth:1.3,n:230},j.jaw&&{rec:j.jaw,f:.4,sf:.05,dir:B,sth:.7,n:280},j.skull&&{rec:j.skull,f:.3,sf:.07,dir:B,sth:.8,n:250}].filter(Boolean);this.patches=q.map((e,t)=>ce(e,7100+t*13,C,w,x)),e.add(this.group)}update(e){let t=e.position.distanceToSquared(this.center)<9216;this.group.visible!==t&&(this.group.visible=t)}ribTips(){let e=e=>(e.x-this.center.x)*this.axis.x+(e.z-this.center.z)*this.axis.z;return this.ribs.filter(e=>e.state===`stand`||e.state===`lean`).map(e=>e.tip.clone()).sort((t,n)=>e(t)-e(n))}spawnAnimals(e){return this.worms=this.patches.map((t,n)=>e.add(new ue(`osedax-${n}`,t))),this.worms}};function oe(e,t,r){let i=.22,a=1/0,o=-1/0,s=1/0,c=-1/0;for(let t=0;t<e.length;t+=3)a=Math.min(a,e[t]),o=Math.max(o,e[t]),s=Math.min(s,e[t+1]),c=Math.max(c,e[t+1]);a-=2,o+=2,s-=2,c+=2;let d=Math.ceil((o-a)/i),f=Math.ceil((c-s)/i),p=d+1,m=new Map;for(let t=0;t<e.length;t+=3){let n=Math.floor((e[t]-a)/1)*1024+Math.floor((e[t+1]-s)/1),r=m.get(n);r||m.set(n,r=[]),r.push(t)}let h=new Float32Array(p*(f+1)),g=new Float32Array(p*(f+1));for(let t=0;t<=f;t++)for(let n=0;n<=d;n++){let r=a+n*i,o=s+t*i,c=Math.floor((r-a)/1),l=Math.floor((o-s)/1),u=3;for(let t=c-2;t<=c+2;t++)for(let n=l-2;n<=l+2;n++){let i=m.get(t*1024+n);if(i)for(let t of i)u=Math.min(u,Math.hypot(e[t]-r,e[t+1]-o)-e[t+2])}u=Math.max(u,0),h[t*p+n]=u;let d=C(r*2.1,o*2.1,17)-.5;g[t*p+n]=.012+.05*Math.exp(-((u/.2)**2))+(.03+.03*d)*Math.exp(-((u/.75)**2))}let _=[],v=[],y=[],b=[],x=[],S=new T,w=e=>1-u(.45,1.9,e);for(let e=0;e<=f;e++)for(let n=0;n<=d;n++){let o=e*p+n,c=a+n*i,l=s+e*i;t(c,g[o],l,S),_.push(S.x,S.y,S.z);let u=(g[e*p+Math.min(n+1,d)]-g[e*p+Math.max(n-1,0)])/(2*i),m=(g[Math.min(e+1,f)*p+n]-g[Math.max(e-1,0)*p+n])/(2*i);r(S.set(-u,1,-m).normalize()),v.push(S.x,S.y,S.z),y.push(c,l),b.push(w(h[o]),Math.exp(-h[o]/.5),h[o])}for(let e=0;e<f;e++)for(let t=0;t<d;t++){let n=e*p+t,r=n+1,i=n+p,a=i+1;w(Math.min(h[n],h[r],h[i],h[a]))<=0||x.push(n,i,r,r,i,a)}let E=new l;return E.setAttribute(`position`,new n(_,3)),E.setAttribute(`normal`,new n(v,3)),E.setAttribute(`uv`,new n(y,2)),E.setAttribute(`aSk`,new n(b,3)),E.setIndex(x),E.computeBoundingSphere(),E}var Q=null;function se(){if(Q)return Q;let e=[],t=[],r=[],i=(n,i)=>{let a=e.length/3;for(let r=0;r<=i;r++)for(let a of[-1,1])e.push(a,r/i,n),t.push(a*.5+.5,r/i);for(let e=0;e<i;e++){let t=a+e*2;r.push(t,t+2,t+1,t+1,t+2,t+3)}};i(0,2);for(let e=1;e<=4;e++)i(e,5);return Q={position:new n(e,3),uv:new n(t,2),normal:new n(new Float32Array(e.length),3),index:new w(r,1)}}function ce(e,t,n,r,i){let a=m(t),o=()=>(a()+a()+a()+a()-2)*.87,s=H(e.rec,e.f,e.dir),c=new T,l=new T,u=new T,d=[],f=[],p=[],h=new T;for(let t=0;d.length<e.n*3&&t<e.n*6;t++){let t=e.f+o()*e.sf,i=s+o()*e.sth;t<.02||t>.98||(V(e.rec,t,i,c,l),c.y<.05||(c.addScaledVector(l,-.002),n(c.x,c.y,c.z,u),r(l),d.push(u.x,u.y,u.z),f.push(l.x,l.y,l.z),p.push(a(),a(),a(),a()),h.add(u)))}let g=d.length/3;h.multiplyScalar(1/Math.max(g,1));let _=0,v=new T;for(let e=0;e<g;e++)d[e*3]-=h.x,d[e*3+1]-=h.y,d[e*3+2]-=h.z,_=Math.max(_,d[e*3]**2+d[e*3+1]**2+d[e*3+2]**2),v.x+=f[e*3],v.y+=f[e*3+1],v.z+=f[e*3+2];return{pos:h.add(i),face:v.normalize(),radius:Math.sqrt(_)+.04,count:g,base:new Float32Array(d),dir:new Float32Array(f),rnd:new Float32Array(p)}}function le(e){let t=m(e),n=new Float32Array(360),r=new Float32Array(360),i=new Float32Array(480);for(let e=0;e<120;e++){let a=t()*Math.PI*2,o=Math.sqrt(t())*.1;n[e*3]=Math.cos(a)*o,n[e*3+2]=Math.sin(a)*o,r[e*3+1]=1;for(let n=0;n<4;n++)i[e*4+n]=t()}let a=S.x,o=S.z;return{pos:new T(a,I(a,o)+.02,o),face:new T(0,1,0),radius:.14,count:120,base:n,dir:r,rnd:i}}var ue=class extends y{constructor(t,n=le(11)){super(t,f.osedax),this.pos.copy(n.pos),this.face=n.face.clone(),this.radius=Math.max(n.radius,.1),this.count=n.count,this.retract=0,this.hide=0,this.state=`feeding`,this.activeRange=40,this.drawRange=26,this.pickRange=14;let r=se(),a=new e;a.setAttribute(`position`,r.position),a.setAttribute(`uv`,r.uv),a.setAttribute(`normal`,r.normal),a.setIndex(r.index),a.setAttribute(`aBase`,new g(n.base,3)),a.setAttribute(`aDir`,new g(n.dir,3)),a.setAttribute(`aRnd`,new g(n.rnd,4)),a.instanceCount=n.count,a.boundingSphere=new i(new T,n.radius+.06),this.uw={uCamObj:{value:new T(0,0,2)},uRetract:{value:0},uFlow:{value:A}},this.object=new o(a,d({name:`osedax`,side:2,dither:!0,uniforms:this.uw,vertexPars:Z,vertexDeform:ee,fragPars:`varying vec3 vW;`+q,fragSurface:te})),this.object.position.copy(this.pos),this.object.matrixAutoUpdate=!1,this.object.updateMatrix()}focusPoint(e){return e.copy(this.pos).addScaledVector(this.face,.015)}heading(){return Math.atan2(this.face.x,this.face.z)}doing(){return this.retract>.6?`withdrawn into the bone`:this.retract>.03?`easing back out`:`plumes out in the current`}update(e,t){let n=t.visitor;if(n&&!n.quiet&&n.speed>.7){let e=1.1+this.radius;n.pos.distanceToSquared(this.pos)<e*e&&(this.hide=1.6)}this.hide>0?(this.hide-=e,this.retract=Math.min(1,this.retract+e*9)):this.retract=Math.max(0,this.retract-e/4.5),this.state=this.retract>.6?`withdrawn`:`feeding`}render(e,t){this.uw.uCamObj.value.copy(t.position).sub(this.pos),this.uw.uRetract.value=this.retract;let n=this.uw.uCamObj.value.length(),r=this.watched?this.count:Math.max(24,Math.round(this.count*(1-.6*u(5,20,n)))),i=this.object.geometry;i.instanceCount!==r&&(i.instanceCount=r)}save(){return[this.retract,Math.max(this.hide,0)]}load(e){!Array.isArray(e)||e.length<2||!e.every(Number.isFinite)||(this.retract=b(e[0],0,1),this.hide=b(e[1],0,5))}},$=null;function de(){if($)return $;let e=new B,t=[[0,.02,.02],[.04,.09,.07],[.12,.14,.11],[.3,.165,.135],[.55,.16,.13],[.78,.13,.115],[.92,.085,.08],[1,.02,.02]],n=e=>{let n=0;for(;n<t.length-2&&e>t[n+1][0];)n++;let r=t[n],i=t[n+1],a=u(r[0],i[0],e);return[h(r[1],i[1],a),h(r[2],i[2],a)]},r=[];for(let e=0;e<=26;e++){let t=e/26,[i,a]=n(t);r.push([0,a*.2,.5-t,i,a])}e.sweep(r,new T(-1,0,0),{segs:18,id:0,lump:.04,lumpF:5,shape:e=>{let t=Math.sin(e);return[1+.16*Math.exp(-(((t+.05)/.22)**2)),t<0?.22:1]},foot:!1});let a=[];for(let e=0;e<=10;e++){let t=e/10,n=t**1.25,r=e===10?.5:1;a.push([0,.08+.8*(t-.08*t*t),-.33-.22*t**1.6,h(.13,.03,n)*r,h(.08,.02,n)*r])}e.sweep(a,new T(0,0,1),{segs:12,id:1,lump:.03,foot:!1,capEnd:0});for(let t=0;t<12;t++){let n=h(-2,2,t/11),r=Math.sin(n),i=Math.cos(n),a=(e,t,n)=>[r*e,t,.38+i*e,n,n*.8];e.sweep([a(.06,.03,.012),a(.1,.02,.011),a(.135,.006,.02),a(.15,.001,.024)],new T(i,0,-r),{segs:6,id:2,kind:t,lump:0,foot:!1,capEnd:0})}return $=e.geometry(),$.boundingSphere=new i(new T(0,.45,-.1),1.15),$}var fe=class extends y{constructor(e,t,n,r={}){super(e,f.seacucumber);let i=this.rand=m(t);this.scale=r.size??h(.2,.3,i()),this.radius=Math.max(this.scale*.6,.12),this.pos.set(n[0],I(n[0],n[2]),n[2]),this.home=this.pos.clone(),this.homeR=r.range??5,this.yaw=r.yaw??i()*Math.PI*2,this.cruise=h(.004,.007,i()),this.speed=0,this.mode=i()<.75?`creep`:`pause`,this.modeT=this.mode===`creep`?20+i()*80:6+i()*20,this.gait=i()*10,this.feed=this.mode===`creep`?1:.1,this.feedT=i()*10,this.wander=i()*100,this.up=L(this.pos.x,this.pos.z,new T),this.activeRange=70,this.drawRange=45,this.pickRange=30,this.uc={uGait:{value:0},uFeed:{value:0},uFeedT:{value:0},uSail:{value:new T},uSailH:{value:h(.85,1.2,i())},uSeed:{value:i()*50}},this.object=new o(de(),d({name:`seacucumber`,uniforms:this.uc,vertexPars:ne,vertexDeform:re,fragPars:`varying vec3 vInfo; uniform float uSeed;`+q,fragSurface:ie})),this.object.scale.setScalar(this.scale),this._orient(),this.object.position.copy(this.pos),this.object.quaternion.copy(this.quat)}_orient(){j.set(Math.sin(this.yaw),0,Math.cos(this.yaw)),j.addScaledVector(this.up,-j.dot(this.up)).normalize(),x(this.quat,j,this.up)}heading(){return this.yaw}focusPoint(e){return e.copy(this.pos).addScaledVector(this.up,.3*this.scale)}doing(){return this.mode===`creep`?`creeping, feeding on the surface of the sediment`:`pausing`}update(e,t){this.modeT-=e,this.modeT<=0&&(this.mode=this.mode===`creep`?`pause`:`creep`,this.modeT=this.mode===`creep`?40+this.rand()*90:8+this.rand()*22);let n=this.mode===`creep`;this.speed=v(this.speed,n?this.cruise:0,.7,e),this.feed=v(this.feed,n?1:.1,.5,e),this.wander+=e*.03;let r=this.uc.uSeed.value,i=(Math.sin(this.wander*2.3+r)+.6*Math.sin(this.wander*5.1+r*1.7))*.012,a=null,o=this.home.x-this.pos.x,s=this.home.z-this.pos.z;o*o+s*s>this.homeR*this.homeR&&(a=Math.atan2(o,s));let c=this.pos.x-S.x,l=this.pos.z-S.z,u=b(c*O.x+l*O.z,-8.3,8.3),d=c-O.x*u,f=l-O.z*u;if(d*d+f*f<3.2*3.2&&(a=Math.atan2(d,f)),a!==null){let e=a-this.yaw;e-=Math.round(e/(Math.PI*2))*Math.PI*2,i=b(e,-1,1)*.04}let p=this.speed/this.cruise;this.yaw+=i*e*p;let m=Math.sin(this.yaw),h=Math.cos(this.yaw);this.pos.x+=m*this.speed*e,this.pos.z+=h*this.speed*e,this.pos.y=I(this.pos.x,this.pos.z),this.vel.set(m*this.speed,0,h*this.speed),this.up.lerp(L(this.pos.x,this.pos.z,M),1-Math.exp(-e*1.5)).normalize(),this.gait+=this.speed*e*140,this.feedT+=e*this.feed,this._orient()}render(e){let t=this.object,n=this.uc;t.position.copy(this.pos),t.quaternion.copy(this.quat),n.uGait.value=this.gait,n.uFeed.value=this.feed,n.uFeedT.value=this.feedT;let r=e.clock.time,i=n.uSeed.value,a=.05+.03*Math.sin(r*.37+i)+.012*Math.sin(r*.9+i*2.1);j.copy(A).multiplyScalar(a),j.x+=-A.z*.015*Math.sin(r*.6+i*1.3),j.z+=A.x*.015*Math.sin(r*.6+i*1.3),n.uSail.value.copy(j).applyQuaternion(P.copy(this.quat).invert())}save(){return[this.pos.x,this.pos.y,this.pos.z,this.yaw,+(this.mode===`creep`),this.modeT,this.speed,this.gait%1e3,this.feedT%1e3,this.wander%1e3]}load(e){!Array.isArray(e)||e.length<10||!e.every(Number.isFinite)||(this.pos.set(e[0],I(e[0],e[2]),e[2]),this.yaw=e[3],this.mode=e[4]?`creep`:`pause`,this.modeT=e[5],this.speed=b(e[6],0,this.cruise),this.gait=e[7],this.feedT=e[8],this.wander=e[9],L(this.pos.x,this.pos.z,this.up),this._orient())}};export{fe as SeaCucumber,ae as WhaleFall};