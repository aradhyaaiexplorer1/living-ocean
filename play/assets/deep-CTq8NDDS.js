import{B as e,D as t,F as n,N as r,O as i,P as a,S as o,T as s,_ as c,b as l,c as u,g as d,h as f,j as p,k as m,m as h,o as g,p as _,x as v}from"./index-6_dy76ZS.js";var y=new e(0,1,0),b=new e,x=new e;new e;var S=new a,C=new a,w=Math.PI*2;function T(e){let t=new o;for(let n in e.attributes)t.setAttribute(n,e.attributes[n]);return t.setIndex(e.index),t.boundingSphere=e.boundingSphere,t}var E=150,D=3,O=16,k=9,A=12,j=.065,M=.4,N=.11,P=null;function F(){if(P)return P;let r=d(7719),i=new n(new e,1e4),a=[[0,0],[.2,.015],[.36,.1],[.46,.25],[.5,.45],[.47,.66],[.4,.86],[.34,.97],[.3,1],[.27,.975],[.33,.82],[.38,.6],[.37,.4],[.28,.24],[.14,.16],[0,.14]],s=(()=>{let e=[],n=[],r=[],s=[],c=[];for(let t=0;t<a.length;t++){let i=a[Math.max(t-1,0)],o=a[Math.min(t+1,a.length-1)],c=o[1]-i[1],l=-(o[0]-i[0]),u=Math.hypot(c,l)||1;c/=u,l/=u;for(let i=0;i<=14;i++){let o=i/14*w,u=Math.cos(o),d=Math.sin(o);e.push(a[t][0]*u,a[t][1],a[t][0]*d),n.push(c*u,l,c*d),r.push(i/14,t/(a.length-1)),s.push(+(t>8))}}for(let e=0;e<a.length-1;e++)for(let t=0;t<14;t++){let n=e*15+t,r=n+1,i=n+14+1,a=i+1;c.push(n,i,r,r,i,a)}let l=new o;return l.setAttribute(`position`,new t(e,3)),l.setAttribute(`normal`,new t(n,3)),l.setAttribute(`uv`,new t(r,2)),l.setAttribute(`aIn`,new t(s,1)),l.setIndex(c),l.boundingSphere=i,l})(),c=[],l=[],u=[],p=[],m=[],h=[],g=[],_=[],v=[],y=[],b=[[0,.26],[.14,.42],[.36,1],[.62,.9],[.86,.46],[1,.58]];for(let e=0;e<k;e++){let t=(e+r()*.8)/k*w,n=-.4+r()*.9,i=f(.045,.09,r()),a=i*f(.15,.21,r()),o=Math.cos(t)*.011,s=Math.sin(t)*.011,d=(r()-.5)*.07,x=Math.cos(t)*Math.cos(n),S=Math.sin(t)*Math.cos(n),C=-Math.sin(n),T=-Math.sin(t),E=Math.cos(t),D=S*0-C*E,O=C*T-x*0,j=x*E-S*T,M=r(),N=c.length/3;for(let e=0;e<b.length;e++){let t=b[Math.max(e-1,0)],n=b[Math.min(e+1,b.length-1)],r=(n[0]-t[0])*i,f=(n[1]-t[1])*a;for(let t=0;t<=8;t++){let n=t/8*w,h=Math.cos(n),g=Math.sin(n),_=T*h+D*g,v=E*h+O*g,y=0*h+j*g,k=b[e][1]*a,A=b[e][0]*i;c.push(o+x*A+_*k,s+S*A+v*k,d+C*A+y*k);let N=_*r-x*f,P=v*r-S*f,F=y*r-C*f,I=Math.hypot(N,P,F)||1;l.push(N/I,P/I,F/I),u.push(t/8,b[e][0]),p.push(o,s,d),m.push(M)}}for(let e=0;e<b.length-1;e++)for(let t=0;t<8;t++){let n=N+e*9+t,r=n+1,i=n+8+1,a=i+1;h.push(n,r,i,r,a,i)}let P=g.length/3,F=r(),I=r();for(let e=0;e<=A;e++)for(let t=0;t<2;t++)g.push(o,s,d),_.push(t,e/A),v.push(F,I);for(let e=0;e<A;e++){let t=P+e*2;y.push(t,t+1,t+2,t+1,t+3,t+2)}}let x=new o;x.setAttribute(`position`,new t(c,3)),x.setAttribute(`normal`,new t(l,3)),x.setAttribute(`uv`,new t(u,2)),x.setAttribute(`aBase`,new t(p,3)),x.setAttribute(`aRand`,new t(m,1)),x.setIndex(h),x.boundingSphere=i;let S=new o;return S.setAttribute(`position`,new t(g,3)),S.setAttribute(`normal`,new t(new Float32Array(g.length),3)),S.setAttribute(`uv`,new t(_,2)),S.setAttribute(`aRand`,new t(v,2)),S.setIndex(y),S.boundingSphere=i,P={bell:s,polyps:x,tentacles:S,far:i}}var I=`
uniform vec3 uCamObj;   // camera relative to the colony's anchor, world axes
`;function L(e){let t={premult:!0,side:2,uniforms:e},n={};n.stem=l({...t,name:`siph-stem`,vertexPars:I+`
      attribute vec4 aTan;   // xyz: direction along the stem; w: radius (m)
      varying vec3 vSide;
      varying float vThin;`,vertexDeform:`
      vec3 toCam = uCamObj - position;
      vec3 sideV = normalize(cross(aTan.xyz, toCam));
      // Never thinner than about a pixel and a half: a distant stem dims instead of breaking up.
      float wUse = max(aTan.w, uPxAngle * length(toCam) * 0.75);
      vThin = aTan.w / wUse;
      transformed = position + sideV * (uv.x * 2.0 - 1.0) * wUse;
      objectNormal = normalize(toCam);
      vSide = sideV;
    `,fragPars:`varying vec3 vSide; varying float vThin;`,fragSurface:`
      // Clamped: multisampling can sample a little past the ribbon's edge.
      float x = clamp(vUv.x * 2.0 - 1.0, -1.0, 1.0);
      // The ribbon faces the camera; shade it as the round cord it stands for.
      N = normalize(normalize(vNrm) * sqrt(1.0 - x * x) + normalize(vSide) * x);
      float x2 = x * x;
      albedo = vec3(0.82, 0.85, 0.92);
      transCol = vec3(0.94, 0.97, 1.0);
      alpha = (0.5 + 0.35 * x2) * (1.0 - x2 * x2 * x2) * mix(0.4, 1.0, clamp(vThin, 0.0, 1.0));
      trans = 0.8; spec = 0.2; gloss = 40.0;
      lit = alpha * (0.24 + 0.1 * x2);
    `}),n.bells=l({...t,name:`siph-bells`,vertexPars:I+`
      attribute float aIn;    // 1 on the wall of the swimming cavity
      attribute vec2 aBell;   // place in the firing order, random
      uniform float uBeat;
      uniform float uStroke;
      varying float vIn;
      varying float vC;
      float pulseB(float ph){ return smoothstep(0.0, 0.25, ph) * (1.0 - smoothstep(0.3, 0.8, ph)); }`,vertexDeform:`
      // The cavity wall squeezes; the outer jelly barely moves.
      vC = pulseB(fract(uBeat - aBell.x)) * uStroke;
      transformed.xz *= 1.0 - vC * mix(0.08, 0.34, aIn) * smoothstep(0.05, 0.6, position.y);
      vIn = aIn;
    `,fragPars:`varying float vIn; varying float vC;`,fragSurface:`
      float nv = abs(dot(N, V));
      float fres = pow(1.0 - nv, 2.2);
      // Muscle runs round the cavity wall.
      float f = vObj.y * 210.0;
      float fib = mix(0.5, 0.5 + 0.5 * sin(f), 1.0 - smoothstep(0.7, 2.6, fwidth(f)));
      albedo = vec3(0.8, 0.86, 0.96);
      transCol = vec3(0.9, 0.95, 1.0);
      alpha = mix(0.03 + 0.45 * fres, 0.09 + 0.22 * fres + 0.07 * fib, vIn);
      trans = 1.0; spec = 0.35; gloss = 80.0;
      lit = mix(0.015 + 0.2 * fres, 0.025 + 0.08 * fres + 0.03 * fib * (0.4 + vC), vIn);
    `});let r=I+`
      attribute vec4 aFlow;   // per group: water moving past (m/s, world axes), contraction
      attribute vec2 aInst;   // per group: seed, size`;return n.polyps=l({...t,name:`siph-polyps`,vertexPars:r+`
      attribute vec3 aBase;
      attribute float aRand;
      varying float vAlong;`,vertexDeform:`
      mat3 gm = mat3(instanceMatrix);
      vec3 flowL = (aFlow.xyz * gm) / length(gm[0]);
      vec3 rel = position - aBase;
      float v = uv.y;
      // A contracted stretch of stem draws its polyps in.
      rel *= 1.0 - 0.42 * aFlow.w;
      float ph = uTime * 0.45 + aRand * 37.0 + aInst.x;
      vec3 across = normalize(vec3(-aBase.y, aBase.x, 0.0));
      rel += (across * sin(ph) + vec3(0.0, 0.0, 1.0) * cos(ph * 0.7)) * (0.007 * v * v);
      rel += flowL * (0.22 * v * v);
      transformed = aBase + rel;
      vAlong = v;
    `,fragPars:`varying float vAlong;`,fragSurface:`
      float nv = abs(dot(N, V));
      float fres = pow(1.0 - nv, 1.6);
      albedo = vec3(0.84, 0.87, 0.94);
      transCol = vec3(0.95, 0.97, 1.0);
      float lip = smoothstep(0.84, 1.0, vAlong);
      // Clear sacs: the walls catch the light edge-on, the middle lets the dark through.
      alpha = 0.14 + 0.55 * fres + 0.12 * lip;
      trans = 0.9; spec = 0.2; gloss = 40.0;
      lit = 0.03 + 0.34 * fres + 0.05 * lip;
    `}),n.tentacles=l({...t,name:`siph-tentacles`,vertexPars:r+`
      attribute vec2 aRand;
      uniform float uTentL;
      varying float vThin;
      // Illustrative pose: the fact sheet gives one tentacle per feeding polyp, not how it hangs.
      vec3 tentPoint(float u){
        mat3 gm = mat3(instanceMatrix);
        vec3 rootW = instanceMatrix[3].xyz + gm * position;
        vec3 outw = normalize(gm * vec3(position.xy, 0.0) + vec3(0.0, 1e-4, 0.0));
        float L = uTentL * (0.5 + 0.7 * aRand.x) * aInst.y * (1.0 - 0.72 * aFlow.w);
        float ph = aRand.y * 40.0 + aInst.x;
        vec3 p = rootW + outw * (L * (0.2 + 0.4 * aRand.y) * (1.0 - (1.0 - u) * (1.0 - u)));
        p.y -= L * 0.8 * u * sqrt(u);
        p += aFlow.xyz * (3.5 * L * u * u);
        vec3 w1 = normalize(cross(outw, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
        p += w1 * (sin(6.2832 * (u * 1.3 - uTime * 0.11) + ph) * 0.045 * L * u);
        p += outw * (sin(6.2832 * (u * 0.9 - uTime * 0.08) + ph * 1.7) * 0.035 * L * u);
        return p;
      }`,vertexDeform:`
      vec3 T0 = tentPoint(uv.y);
      vec3 T1 = tentPoint(uv.y + 0.05);
      vec3 toCam = uCamObj - T0;
      vec3 sideV = normalize(cross(T1 - T0, toCam));
      float wTrue = 0.0011 * (1.0 - 0.5 * uv.y);
      float wUse = max(wTrue, uPxAngle * length(toCam) * 0.75);
      vThin = clamp(wTrue / wUse, 0.0, 1.0);
      vec3 Pw = T0 + sideV * (uv.x * 2.0 - 1.0) * wUse;
      // Back into the group's own frame, which the instance matrix then undoes.
      mat3 gm3 = mat3(instanceMatrix);
      transformed = ((Pw - instanceMatrix[3].xyz) * gm3) / dot(gm3[0], gm3[0]);
      objectNormal = normalize(toCam) * gm3;
    `,fragPars:`varying float vThin;`,fragSurface:`
      albedo = vec3(0.82, 0.86, 0.95);
      transCol = vec3(1.0);
      // Clamped: multisampling can sample a little past the strip's edge.
      float across = 1.0 - pow(min(abs(vUv.x * 2.0 - 1.0), 1.0), 3.0);
      alpha = 0.6 * mix(0.3, 1.0, sqrt(clamp(vThin, 0.0, 1.0))) * across * (1.0 - 0.5 * smoothstep(0.5, 1.0, vUv.y));
      trans = 0.7;
      lit = alpha * 0.4;
    `}),n}var R=new Float64Array(6),z=class extends g{constructor(t,n,a,l={}){super(t,u.siphonophore);let h=this.rand=d(n),g=this.n=E;this.length=l.length??28,this.seg=this.length/(g-1),this.range=l.range??35,this.P=new Float64Array(g*3),this.c=new Float32Array(g),this.flow=new Float32Array(g*3),this.R=new Float32Array(g*3),this.F=new Float32Array(g*6),this.dir=new e,this.home=new e(a[0],a[1],a[2]),this.yaw=h()*w,this.pitch=0,this.kappa=0,this.ph1=h()*30,this.ph2=h()*30,this.ph3=h()*30,this.odo=0,this.t=h()*100,this.beat=h(),this.turn=1,this.spiralR=2.6,this.climb=.1,this.mode=`swim`,this.modeT=60+h()*120,this.speed=N,this.stir=0,this.n0=new e(.3,1,.2).normalize(),this.coilPh=h()*w,this.activeRange=this.length+45,this.drawRange=this.length+30,this.pickRange=32,this._farT=0,this._frame=0,this._cam=new e,this._camDir=new e(0,0,-1),this._hasCam=!1,this._focusT=-1,this._pickT=0,this._pickFrame=-1e9,this._hitStride=Math.max(1,Math.round(.95/this.seg)),this._layOut(a,l.pose===`spiral`,l.heading);let _=F(),y=this.us={uCamObj:{value:new e},uBeat:{value:0},uStroke:{value:1},uTentL:{value:.75}},b=this.materials=L(y),x=this.object=new i,S=(e,t)=>(e.frustumCulled=!1,e.renderOrder=t,x.add(e),e),C=(g-1)*D+1,k=new o,A=new Float32Array(C*4),j=[];for(let e=0;e<C;e++)A[e*4]=0,A[e*4+1]=e/(C-1),A[e*4+2]=1,A[e*4+3]=e/(C-1);for(let e=0;e<C-1;e++){let t=e*2;j.push(t,t+1,t+2,t+1,t+3,t+2)}this.stemPos=new v(new Float32Array(C*6),3).setUsage(s),this.stemTan=new v(new Float32Array(C*8),4).setUsage(s),k.setAttribute(`position`,this.stemPos),k.setAttribute(`aTan`,this.stemTan),k.setAttribute(`uv`,new v(A,2)),k.setAttribute(`normal`,new v(new Float32Array(C*6),3)),k.setIndex(j),k.boundingSphere=_.far,this.stemRows=C;let M=T(_.bell),P=new Float32Array(32);this.bellSize=new Float32Array(O);for(let e=0;e<O;e++){let t=e>>1;P[e*2]=t*.085+(e&1)*.04,P[e*2+1]=h(),this.bellSize[e]=.056*f(.6,1,c(-.5,3,t))*f(.92,1.08,h())}M.setAttribute(`aBell`,new m(P,2)),this.bells=new p(M,b.bells,O),this.bells.instanceMatrix.setUsage(s);let I=Math.max(1,Math.round(.19/this.seg)),R=Math.ceil(.64/this.seg),z=this.nGroup=Math.max(1,Math.floor((g-2-R)/I)+1);this.groupAt=new Float32Array(z),this.groupSpin=new Float32Array(z),this.groupSize=new Float32Array(z);let B=new Float32Array(z*2);for(let e=0;e<z;e++){this.groupAt[e]=Math.min(R+e*I+h()*.6,g-1.001),this.groupSpin[e]=h()*w;let t=c(0,.06,1-this.groupAt[e]/(g-1));this.groupSize[e]=f(.85,1.25,h())*f(.45,1,t),B[e*2]=h()*60,B[e*2+1]=this.groupSize[e]}this.aFlow=new m(new Float32Array(z*4),4).setUsage(s);let V=new m(B,2),H=T(_.polyps),U=T(_.tentacles);for(let e of[H,U])e.setAttribute(`aFlow`,this.aFlow),e.setAttribute(`aInst`,V);this.polyps=new p(H,b.polyps,z),this.polyps.instanceMatrix.setUsage(s),this.tentacles=new p(U,b.tentacles,z),this.tentacles.instanceMatrix=this.polyps.instanceMatrix,this.stem=S(new r(k,b.stem),0),S(this.tentacles,1),S(this.polyps,2),S(this.bells,3)}_layOut(e,t,n){let r=this.n,i=this.P;this._laying=!0;let a=0,o=0,s=0;for(let e=0;e<r;e++){t&&e===Math.floor(r*.3)&&(this.mode=`spiral`);let n=(r-1-e)*3;i[n]=a,i[n+1]=o,i[n+2]=s,e<r-1&&(this._steer(this.seg),a+=this.dir.x*this.seg,o+=this.dir.y*this.seg,s+=this.dir.z*this.seg)}this._laying=!1,t&&(this.mode=`hang`,this.modeT=60+this.rand()*90,this.speed=.005);let c=n===void 0?0:n-this.yaw,l=Math.cos(c),u=Math.sin(c),d=i[0],f=i[1],p=i[2];for(let t=0;t<r;t++){let n=t*3,r=i[n]-d,a=i[n+2]-p;i[n]=e[0]+r*l+a*u,i[n+1]=e[1]+i[n+1]-f,i[n+2]=e[2]-r*u+a*l}this.yaw+=c,this._setDir(),this.pos.set(e[0],e[1],e[2])}_setDir(){let e=Math.cos(this.pitch);this.dir.set(Math.sin(this.yaw)*e,Math.sin(this.pitch),Math.cos(this.yaw)*e)}_steer(e){this.odo+=e;let t=this.odo,n,r;if(this.mode===`swim`){if(n=.07*(.6*Math.sin(t/7+this.ph1)+.4*Math.sin(t/3.1+this.ph2)),r=.2*Math.sin(t/11+this.ph3),!this._laying){let e=this.home.x-this.P[0],t=this.home.z-this.P[2],i=Math.hypot(e,t);if(i>this.range){let r=Math.atan2(e,t)-this.yaw;r-=Math.round(r/w)*w,n+=_(r,-1,1)*.1*c(this.range,this.range*1.4,i)}let a=this.home.y-this.P[1];r+=_(a/8,-1,1)*.25*c(4,10,Math.abs(a))}}else n=this.turn/this.spiralR,r=this.climb;this.kappa+=(n-this.kappa)*(1-Math.exp(-e/1.5)),this.yaw+=this.kappa*e,this.pitch+=(r-this.pitch)*(1-Math.exp(-e/2.5)),this._setDir()}_behave(e){let t=this.rand;this.modeT-=e,this.modeT<=0&&(this.mode===`swim`?(this.mode=`spiral`,this.turn=t()<.5?-1:1,this.spiralR=f(2,3.2,t()),this.climb=(t()-.5)*.3,this.modeT=this.length*f(.55,.9,t())/(N*.85)):this.mode===`spiral`?(this.mode=`hang`,this.modeT=50+t()*100):(this.mode=`swim`,this.modeT=90+t()*160));let n=this.mode===`swim`?N:this.mode===`spiral`?N*.85:.005;this.speed=h(this.speed,n,.3,e),this.beat+=e*f(.12,.55,_(this.speed/N,0,1))}_advance(e){this._behave(e);let t=this.speed*(1+.14*Math.sin(this.beat*w))*e;this._steer(t);let n=this.P;n[0]+=this.dir.x*t,n[1]+=this.dir.y*t,n[2]+=this.dir.z*t,this.pos.set(n[0],n[1],n[2]),this.vel.copy(this.dir).multiplyScalar(this.speed),this.t+=e}_follow(e){let t=this.P,n=e*3,r=n-3,i=t[n]-t[r],a=t[n+1]-t[r+1],o=t[n+2]-t[r+2],s=this.seg*(1-M*this.c[e])/(Math.hypot(i,a,o)||1e-6);t[n]=t[r]+i*s,t[n+1]=t[r+1]+a*s,t[n+2]=t[r+2]+o*s}_step(e,t){this._advance(e);let n=this.n,r=this.P,i=this.c,a=this.flow,o=this.t,s=t.visitor,c=s&&!s.quiet,l=c?_((s.speed-.8)/2.2,0,1):0,u=s?s.pos.x:0,d=s?s.pos.y:0,f=s?s.pos.z:0,p=1-Math.exp(-e*7),m=Math.exp(-e*.3),h=1-Math.exp(-e*1.5),g=1/e,v=1-Math.exp(-e*.08),y=.012,b=0;for(let t=0;t<n;t++){let s=t*3,x=r[s],S=r[s+1],C=r[s+2];if(r[s]+=y*Math.sin(.37*S+.21*o+1.3)*Math.cos(.29*C-.13*o)*e,r[s+1]+=y*.6*Math.sin(.31*x-.17*o)*Math.cos(.4*C+.11*o+2.1)*e,r[s+2]+=y*Math.sin(.34*x+.19*o+4)*Math.cos(.3*S-.15*o)*e,t===0)continue;t<n-1&&(r[s]+=(.5*(r[s-3]+r[s+3])-r[s])*v,r[s+1]+=(.5*(r[s-2]+r[s+4])-r[s+1])*v,r[s+2]+=(.5*(r[s-1]+r[s+5])-r[s+2])*v);let w=0;if(c){let t=x-u,n=S-d,i=C-f,a=t*t+n*n+i*i;if(a<5.76){let o=Math.sqrt(a),c=1-o/2.4;if(w=c*c*l,o<.45){w=Math.max(w,.45+.5*(1-o/.45));let a=(.45-o)*Math.min(1,e*6)/Math.max(o,.02);r[s]+=t*a,r[s+1]+=n*a,r[s+2]+=i*a}}}i[t]=w>i[t]?i[t]+(w-i[t])*p:i[t]*m,i[t]>b&&(b=i[t]),this._follow(t);let T=_(-(r[s]-x)*g,-.2,.2),E=_(-(r[s+1]-S)*g,-.2,.2),D=_(-(r[s+2]-C)*g,-.2,.2);a[s]+=(T-a[s])*h,a[s+1]+=(E-a[s+1])*h,a[s+2]+=(D-a[s+2])*h}this.stir=b}_coarse(e){if(this._farT+=e,this._farT<.5)return;let t=this._farT;this._farT=0,this._advance(t);let n=Math.exp(-t*.3);for(let e=1;e<this.n;e++)this.c[e]*=n,this._follow(e);this.stir*=n}_nearest2(e){let t=this.P,n=1/0;for(let r=0;r<this.n;r+=6){let i=r*3,a=t[i]-e.x,o=t[i+1]-e.y,s=t[i+2]-e.z,c=a*a+o*o+s*s;c<n&&(n=c)}return n}update(e,t){if(this._mgr=t.animals,t.visitor&&this._nearest2(t.visitor.pos)>1600){this._coarse(e);return}let n=e>.3?Math.min(4,Math.ceil(e/.3)):1;for(let r=0;r<n;r++)this._step(e/n,t)}updateFar(e){this._coarse(e)}doing(){return this.stir>.15?`drawing in a stretch of its stem`:this.mode===`hang`?`hanging nearly still in a loose spiral`:this.mode===`spiral`?`winding itself into a spiral`:`swimming slowly, towed by its bells`}pointAt(e,t){let n=_(e,0,1)*(this.n-1),r=Math.min(Math.floor(n),this.n-2),i=n-r,a=this.P,o=r*3;return t.set(f(a[o],a[o+3],i),f(a[o+1],a[o+4],i),f(a[o+2],a[o+5],i))}_lookT(){if(this._frame-this._pickFrame<90)return this._pickT;if(!this._hasCam)return 0;let e=this.P,t=this._cam,n=this._camDir,r=1/0,i=0;for(let a=0;a<this.n;a++){let o=a*3,s=e[o]-t.x,c=e[o+1]-t.y,l=e[o+2]-t.z,u=s*n.x+c*n.y+l*n.z,d=u<.3?Math.hypot(s,c,l)+6:Math.hypot(s-n.x*u,c-n.y*u,l-n.z*u)+.03*u;d<r&&(r=d,i=a)}return i/(this.n-1)}focusPoint(e){return this.watched?(this._focusT<0&&(this._focusT=this._lookT()),this.pointAt(this._focusT,e)):(this._focusT=-1,this.pointAt(this._lookT(),e))}setFocus(e){this._focusT=_(e,0,1)}heading(){let e=this.P,t=_(Math.round((this._focusT<0?0:this._focusT)*(this.n-1)),1,this.n-1)*3,n=e[t-3]-e[t],r=e[t-1]-e[t+2];return n*n+r*r>1e-8&&(this._yaw=Math.atan2(n,r)),this._yaw}hitPoints(e){let t=this._mgr&&Array.isArray(this._mgr.hits)?this._mgr.hits:null,n=this.P,r=this.n-1,i=1/0,a=-1;for(let o=0;o<=r;o+=this._hitStride){let s=t?t.length:0;if(e(b.set(n[o*3],n[o*3+1],n[o*3+2]),.45),t&&t.length>s){let e=t[t.length-1].off;e<i&&(i=e,a=o/r)}}a>=0&&(this._pickT=a,this._pickFrame=this._frame)}_stemAt(e){let t=this.R,n=this.n-1,r=Math.min(Math.floor(e),n-1),i=e-r,a=i*i,o=a*i,s=Math.max(r-1,0)*3,c=r*3,l=c+3,u=Math.min(r+2,n)*3;for(let e=0;e<3;e++){let n=t[s+e],r=t[c+e],d=t[l+e],f=t[u+e];R[e]=.5*(2*r+(d-n)*i+(2*n-5*r+4*d-f)*a+(3*r-n-3*d+f)*o),R[3+e]=.5*(d-n+2*(2*n-5*r+4*d-f)*i+3*(3*r-n-3*d+f)*a)}let d=1/(Math.hypot(R[3],R[4],R[5])||1);R[3]*=d,R[4]*=d,R[5]*=d}render(e,t){this._mgr=e.animals,this._frame++;let n=t.position;this._cam.copy(n),t.getWorldDirection(this._camDir),this._hasCam=!0,this.watched||(this._focusT=-1);let r=this.n,i=this.P,a=this.R,o=this.F,s=this.c,l=i[0],u=i[1],d=i[2];this.object.position.set(l,u,d),this.us.uCamObj.value.set(n.x-l,n.y-u,n.z-d),this.us.uBeat.value=this.beat%1024,this.us.uStroke.value=_(this.speed/N,.3,1);let p=this.n0.x,m=this.n0.y,h=this.n0.z;for(let e=0;e<r;e++){let t=Math.max(e-1,0)*3,n=Math.min(e+1,r-1)*3,c=e*3,f=i[n]-i[t],g=i[n+1]-i[t+1],_=i[n+2]-i[t+2],v=1/(Math.hypot(f,g,_)||1);f*=v,g*=v,_*=v;let y=p*f+m*g+h*_;p-=y*f,m-=y*g,h-=y*_;let b=Math.hypot(p,m,h);b<1e-4&&(p=g,m=-f,h=0,b=Math.hypot(p,m)||1),p/=b,m/=b,h/=b;let x=g*h-_*m,S=_*p-f*h,C=f*m-g*p,w=e*6;if(o[w]=p,o[w+1]=m,o[w+2]=h,o[w+3]=x,o[w+4]=S,o[w+5]=C,e===0&&this.n0.set(p,m,h),a[c]=i[c]-l,a[c+1]=i[c+1]-u,a[c+2]=i[c+2]-d,s[e]>.002){let t=e*1.35+this.coilPh,n=Math.cos(t)*s[e]*j,r=Math.sin(t)*s[e]*j;a[c]+=p*n+x*r,a[c+1]+=m*n+S*r,a[c+2]+=h*n+C*r}}let g=this.stemPos.array,v=this.stemTan.array,y=this.stemRows;for(let e=0;e<y;e++){let t=e/D,n=Math.min(Math.floor(t),r-2),i=t-n;this._stemAt(t);let a=t/(r-1),o=f(.006,.011,c(0,.05,1-a))*(1+.6*f(s[n],s[n+1],i)),l=e*6,u=e*8;g[l]=g[l+3]=R[0],g[l+1]=g[l+4]=R[1],g[l+2]=g[l+5]=R[2],v[u]=v[u+4]=R[3],v[u+1]=v[u+5]=R[4],v[u+2]=v[u+6]=R[5],v[u+3]=v[u+7]=o}this.stemPos.needsUpdate=!0,this.stemTan.needsUpdate=!0;let b=this.bells.instanceMatrix.array;for(let e=0;e<O;e++){let t=e>>1,n=e&1?1:-1,i=this.bellSize[e],a=.03+(t+.5*(e&1))*.45/(O/2),s=Math.min(a/this.seg,r-1.001);this._stemAt(s);let c=Math.round(s)*6,l=-R[3],u=-R[4],d=-R[5],f=.95*n,p=.3,m=o[c]*f+o[c+3]*p,h=o[c+1]*f+o[c+4]*p,g=o[c+2]*f+o[c+5]*p,_=m*l+h*u+g*d;m-=_*l,h-=_*u,g-=_*d;let v=1/(Math.hypot(m,h,g)||1);m*=v,h*=v,g*=v;let y=m*.8-l*.6,x=h*.8-u*.6,S=g*.8-d*.6,C=u*S-d*x,w=d*y-l*S,T=l*x-u*y,E=1/(Math.hypot(C,w,T)||1);C*=E,w*=E,T*=E;let D=w*S-T*x,k=T*y-C*S,A=C*x-w*y,j=e*16,M=.004+i*.06;b[j]=C*i,b[j+1]=w*i,b[j+2]=T*i,b[j+3]=0,b[j+4]=y*i,b[j+5]=x*i,b[j+6]=S*i,b[j+7]=0,b[j+8]=D*i,b[j+9]=k*i,b[j+10]=A*i,b[j+11]=0,b[j+12]=R[0]+m*M,b[j+13]=R[1]+h*M,b[j+14]=R[2]+g*M,b[j+15]=1}this.bells.instanceMatrix.needsUpdate=!0;let x=this.polyps.instanceMatrix.array,S=this.aFlow.array,C=this.flow;for(let e=0;e<this.nGroup;e++){let t=this.groupAt[e],n=Math.floor(t),r=n*6,i=this.groupSize[e];this._stemAt(t);let a=-R[3],c=-R[4],l=-R[5],u=Math.cos(this.groupSpin[e]),d=Math.sin(this.groupSpin[e]),f=o[r]*u+o[r+3]*d,p=o[r+1]*u+o[r+4]*d,m=o[r+2]*u+o[r+5]*d,h=f*a+p*c+m*l;f-=h*a,p-=h*c,m-=h*l;let g=1/(Math.hypot(f,p,m)||1);f*=g,p*=g,m*=g;let _=c*m-l*p,v=l*f-a*m,y=a*p-c*f,b=e*16;x[b]=f*i,x[b+1]=p*i,x[b+2]=m*i,x[b+3]=0,x[b+4]=_*i,x[b+5]=v*i,x[b+6]=y*i,x[b+7]=0,x[b+8]=a*i,x[b+9]=c*i,x[b+10]=l*i,x[b+11]=0,x[b+12]=R[0],x[b+13]=R[1],x[b+14]=R[2],x[b+15]=1;let w=n*3,T=e*4;S[T]=C[w],S[T+1]=C[w+1],S[T+2]=C[w+2],S[T+3]=s[n]}this.polyps.instanceMatrix.needsUpdate=!0,this.aFlow.needsUpdate=!0}save(){let e=this.P,t=this.n,n=[1,t,e[0],e[1],e[2],this.yaw,this.pitch,this.kappa,this.speed,this.mode===`swim`?0:this.mode===`spiral`?1:2,this.modeT,this.odo,this.beat%1024,this.t,this.turn,this.spiralR,this.climb];for(let r=3;r<t*3;r++)n.push(Math.round((e[r]-e[r%3])*1e3)/1e3);return n}load(e){let t=this.n;if(!Array.isArray(e)||e.length!==17+(t-1)*3||!e.every(Number.isFinite)||e[0]!==1||e[1]!==t)return;let n=this.P;n[0]=e[2],n[1]=e[3],n[2]=e[4];for(let r=3;r<t*3;r++)n[r]=n[r%3]+e[17+r-3];this.yaw=e[5],this.pitch=_(e[6],-1.2,1.2),this.kappa=_(e[7],-1,1),this.speed=_(e[8],0,.3),this.mode=e[9]===1?`spiral`:e[9]===2?`hang`:`swim`,this.modeT=e[10],this.odo=e[11],this.beat=e[12],this.t=e[13],this.turn=e[14]<0?-1:1,this.spiralR=_(e[15],1.5,6),this.climb=_(e[16],-.3,.3),this.c.fill(0),this.flow.fill(0),this.stir=0;for(let e=1;e<t;e++)this._follow(e);this._setDir(),this.pos.set(n[0],n[1],n[2]),this.vel.copy(this.dir).multiplyScalar(this.speed)}},B=20,V=10,H=8,U=.66,W=.23,G=2.3,K=e=>c(0,.2,e)*(1-c(.28,.85,e)),q=`
uniform float uPhase;   // 0..1 through one pulse; 1 = at rest
uniform vec3 uVelObj;   // water moving past the body, in its own frame (bell radii per second)
uniform vec3 uCamObj;   // camera in the body's frame
uniform float uSeed;
varying float vC;
const float NT = ${B}.0;
float pulseA(float ph){ return smoothstep(0.0, 0.2, ph) * (1.0 - smoothstep(0.28, 0.85, ph)); }
float yTop(float r){
  float q = r / 0.5;
  float disc = 0.17 * pow(max(1.0 - q * q, 0.0), 0.7);
  float base = mix(0.30, 0.19, smoothstep(0.52, 0.80, r));
  base = mix(base, 0.07, smoothstep(0.80, 1.0, r));
  float d = (r - 0.545) / 0.032;
  return base + disc - 0.13 * exp(-d * d);
}
// Illustrative stroke: the crown and lappets fold down about the coronal groove while the
// central disc stays stiff. Anything rooted on the crown swings with it; the far ends lag.
vec3 crownWarp(vec3 p){
  float rho = length(p.xz);
  vec2 d = p.xz / max(rho, 1e-5);
  float c = pulseA(uPhase - 0.16 * max(rho - 0.54, 0.0));
  float a = 0.72 * c * smoothstep(0.50, 0.62, rho);
  vec2 q = vec2(rho - 0.54, p.y - 0.17);
  float cs = cos(a), sn = sin(a);
  q = vec2(q.x * cs + q.y * sn, q.y * cs - q.x * sn);
  float th = atan(p.z, p.x + 1e-6);
  q.y += 0.012 * sin(th * 3.0 + uTime * 0.8 + uSeed) * smoothstep(0.8, 1.0, rho) * (1.0 - c);
  q.y += 0.03 * c * (1.0 - smoothstep(0.3, 0.54, rho));
  return vec3(d.x * (0.54 + q.x), 0.17 + q.y, d.y * (0.54 + q.x));
}
`,J=q+`
// s runs from the top of the disc out to the margin (0.62) and back under the bell to its centre.
vec3 bellPoint(float s, float th){
  bool top = s <= 0.62;
  float a = top ? s / 0.62 : 1.0 - (s - 0.62) / 0.38;
  float r = a;
  // A scalloped margin: twice as many lappets as tentacles.
  float edge = 1.0 - 0.17 * (1.0 - pow(abs(sin(th * NT)), 0.5));
  if (a > 0.8) r = 0.8 + (a - 0.8) * (edge - 0.8) / 0.2;
  float y = yTop(r);
  if (top) {
    // The crown is a ring of thick pads with furrows between them.
    float pad = pow(abs(cos(th * NT * 0.5)), 0.35);
    y += 0.045 * (pad - 0.6) * smoothstep(0.57, 0.63, a) * (1.0 - smoothstep(0.74, 0.84, a));
  } else {
    y = mix(0.115, y - 0.012, smoothstep(0.66, 0.9, a)) - 0.1 * (1.0 - smoothstep(0.0, 0.32, a));
  }
  return crownWarp(vec3(r * cos(th), y, r * sin(th)));
}
`,Y=null;function X(){if(Y)return Y;let r=[0,.1,.2,.3,.38,.44,.475,.492,.5,.512,.527,.545,.563,.58,.6,.63,.67,.72,.77,.8,.84,.88,.92,.96,1],i=[.999,.95,.88,.8,.7,.6,.5,.4,.32,.24,.16,.08,0],a=(a,s)=>{let c=[];r.forEach((e,t)=>{(t%a===0||t===r.length-1)&&c.push(e*.62)}),i.forEach((e,t)=>{(t%a===0||t===i.length-1)&&c.push(.62+(1-e)*.38)});let l=[],u=[],d=[];for(let e of c)for(let t=0;t<=s;t++)l.push(e,t/s*w,0),u.push(e,t/s);let f=s+1;for(let e=0;e<c.length-1;e++)for(let t=0;t<s;t++){let n=e*f+t,r=n+1,i=n+f,a=i+1;d.push(n,r,i,r,a,i)}let p=new o;return p.setAttribute(`position`,new t(l,3)),p.setAttribute(`uv`,new t(u,2)),p.setAttribute(`normal`,new t(new Float32Array(l.length),3)),p.setIndex(d),p.boundingSphere=new n(new e,11),p},s=[],c=[],l=[],u=[],f=d(2207);for(let e=0;e<B;e++){let t=e===0,n=t?40:6,r=f(),i=s.length/3;for(let i=0;i<=n;i++)for(let a of[-1,1])s.push(e/B*w,i/n,a),c.push(a*.5+.5,i/n),l.push(r,+!!t);for(let e=0;e<n;e++){let t=i+e*2;u.push(t,t+1,t+2,t+1,t+3,t+2)}}let p=new o;return p.setAttribute(`position`,new t(s,3)),p.setAttribute(`uv`,new t(c,2)),p.setAttribute(`aRand`,new t(l,2)),p.setAttribute(`normal`,new t(new Float32Array(s.length),3)),p.setIndex(u),p.boundingSphere=new n(new e,11),Y={bell:a(1,160),bellLow:a(2,80),tentacles:p}}function Z(e){let t={};return t.bell=l({name:`atolla-bell`,uniforms:e,vertexPars:J,vertexDeform:`
      float s_ = clamp(position.x, 0.004, 0.996), th_ = position.y;
      // Step back instead of forward where the next sample would cross the margin or the pole.
      float e_ = ((s_ > 0.612 && s_ <= 0.62) || s_ > 0.99) ? -0.004 : 0.004;
      vec3 P0 = bellPoint(s_, th_);
      vec3 Ps = (bellPoint(s_ + e_, th_) - P0) * sign(e_);
      vec3 Pt = bellPoint(s_, th_ + 0.012) - P0;
      transformed = P0;
      objectNormal = normalize(cross(Pt, Ps));
      vC = pulseA(uPhase);
    `,fragPars:`
      uniform float uSeed;
      uniform float uAlarm;   // seconds into the alarm, negative while dark
      varying float vC;`,fragSurface:`
      float s = vUv.x, th = vUv.y * 6.2831853;
      bool top = s <= 0.62;
      float a = top ? s / 0.62 : 1.0 - (s - 0.62) / 0.38;
      float nv = max(dot(N, V), 0.0);
      // Deep red pigment, darkest where the stomach lies under the disc.
      float mott = vnoise(vec2(th * 9.0, a * 14.0) + uSeed);
      vec3 red = vec3(0.34, 0.006, 0.01), dark = vec3(0.1, 0.002, 0.005);
      albedo = mix(red, dark, 0.4 * mott);
      albedo = mix(albedo, dark, 0.75 * (1.0 - smoothstep(0.1, 0.38, a)));
      albedo *= 1.0 - 0.45 * exp(-pow((a - 0.545) / 0.03, 2.0));
      float thin = smoothstep(0.78, 1.0, a);
      transCol = vec3(0.6, 0.012, 0.012);
      trans = 0.12 + 0.6 * thin;
      spec = 0.12; gloss = 55.0;
      if (uAlarm >= 0.0) {
        // The alarm: two arms of blue light sweep round the crown and margin, each a sharp
        // front with a fading wake.
        float env = smoothstep(0.0, 0.12, uAlarm) * (1.0 - smoothstep(1.5, 2.3, uAlarm));
        float f = fract((7.0 * uAlarm - 2.4 * a - th) / 3.14159265);
        float ring = smoothstep(0.5, 0.6, a) * (top ? 1.0 : 0.45);
        float grain = 0.5 + 0.5 * vnoise(vec2(th * 40.0, a * 30.0) + uSeed);
        emissive = vec3(0.07, 0.42, 1.0) * (3.6 * env * exp(-f * 9.0) * ring * grain);
      }
    `}),t.tentacles=l({name:`atolla-tentacles`,uniforms:e,premult:!0,side:2,vertexPars:q+`
      attribute vec2 aRand;   // random; 1 for the long trailing tentacle
      uniform vec3 uTrail[${V}];
      varying vec3 vSide;
      varying float vThin;
      vec3 trailAt(float u){
        float f = clamp(u, 0.0, 1.0) * 9.0;
        int i = int(min(floor(f), 8.0));
        float t = f - float(i);
        vec3 p0 = uTrail[max(i - 1, 0)], p1 = uTrail[i], p2 = uTrail[i + 1], p3 = uTrail[min(i + 2, 9)];
        return 0.5 * (2.0 * p1 + (p2 - p0) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t * t + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t * t * t);
      }
      vec3 tentPoint(float th, float u, vec2 rnd){
        vec3 radial = vec3(cos(th), 0.0, sin(th));
        vec3 root = vec3(radial.x * ${U}, ${W}, radial.z * ${U});
        if (rnd.y > 0.5) return crownWarp(root) + trailAt(u) - uTrail[0];
        // Stiff: a straight rod held out and a little up, swung by the crown it stands on.
        float L = 1.25 + 0.75 * rnd.x;
        float el = 0.42 + 0.25 * (rnd.x - 0.5);
        vec3 p = root + (radial * cos(el) + vec3(0.0, sin(el), 0.0)) * (L * u);
        p.y -= 0.1 * L * u * u;
        p = crownWarp(p);
        return p + uVelObj * (0.22 * L * u * u);
      }`,vertexDeform:`
      float du_ = position.y > 0.95 ? -0.04 : 0.04;
      vec3 T0 = tentPoint(position.x, position.y, aRand);
      vec3 Td = (tentPoint(position.x, position.y + du_, aRand) - T0) * sign(du_);
      vec3 toCam = uCamObj - T0;
      vec3 sideV = normalize(cross(Td, toCam));
      float wTrue = mix(mix(0.03, 0.007, position.y), mix(0.042, 0.012, position.y), aRand.y);
      float wUse = max(wTrue, uPxAngle * length(toCam) * 0.75);
      vThin = clamp(wTrue / wUse, 0.0, 1.0);
      transformed = T0 + sideV * position.z * wUse;
      objectNormal = normalize(toCam);
      vC = pulseA(uPhase);
    `,vertexPost:`vSide = normalize((normalMatrix * sideV) * mat3(viewMatrix));`,fragPars:`varying vec3 vSide; varying float vThin; varying float vC;`,fragSurface:`
      float x = clamp(vUv.x * 2.0 - 1.0, -1.0, 1.0);
      N = normalize(normalize(vNrm) * sqrt(1.0 - x * x) + normalize(vSide) * x);
      albedo = vec3(0.3, 0.006, 0.01);
      transCol = vec3(0.6, 0.012, 0.012);
      alpha = 0.95 * (1.0 - x * x * x * x) * mix(0.45, 1.0, clamp(vThin, 0.0, 1.0));
      trans = 0.3; spec = 0.08; gloss = 40.0;
      lit = alpha;
    `}),t}var Q=class extends g{constructor(t,n,a,o={}){super(t,u.atolla);let s=this.rand=d(n);this.scale=o.size??f(.04,.07,s()),this.radius=this.scale*1.3,this.pos.set(a[0],a[1],a[2]),this.home=new e(a[0],a[1],a[2]),this.homeR=o.range??5,this.axis=new e(s()-.5,1.3,s()-.5).normalize(),this.wantAxis=this.axis.clone(),this.quat.setFromUnitVectors(y,this.axis),this.phase=1,this.pulseDur=1.2,this.pulseStrength=1,this.gap=s()*2,this.mode=`swim`,this.modeT=8+s()*30,this.disturbed=0,this.wander=s()*100,this.kick=.045*(this.scale/.06),this.recharge=o.recharge??40,this.charge=1,this.alarmT=-1,this._sparks=0,this.activeRange=60,this.drawRange=45,this.pickRange=25,this.velObj=new e,this.trail=new Float64Array(30),this.trailSeg=H*this.scale/9,this._layTrail();let c=X();this.ua={uPhase:{value:1},uVelObj:{value:this.velObj},uCamObj:{value:new e(0,0,5)},uSeed:{value:s()*50},uAlarm:{value:-1},uTrail:{value:Array.from({length:V},()=>new e)}};let l=this.materials=Z(this.ua),p=this.object=new i;this.bell=new r(c.bell,l.bell),this.tentacles=new r(c.tentacles,l.tentacles),this.tentacles.renderOrder=1,p.add(this.bell,this.tentacles),p.scale.setScalar(this.scale)}_root(e){return e.set(U,W,0).multiplyScalar(this.scale).applyQuaternion(this.quat).add(this.pos)}_layTrail(){let e=this.trail;this._root(b),x.set(.35,-1,0).applyQuaternion(this.quat).normalize();for(let t=0;t<V;t++)e[t*3]=b.x+x.x*this.trailSeg*t,e[t*3+1]=b.y+x.y*this.trailSeg*t,e[t*3+2]=b.z+x.z*this.trailSeg*t}focusPoint(e){return e.copy(this.pos).addScaledVector(this.axis,.2*this.scale)}heading(){return Math.hypot(this.axis.x,this.axis.z)>.35&&(this._yaw=Math.atan2(this.axis.x,this.axis.z)),this._yaw}doing(){return this.alarmT>=0?`sounding its alarm`:this.controlled?this.phase<1?`pulsing`:`coasting`:this.disturbed>0?`pulsing away from a disturbance`:this.charge<1?`dark, its alarm spent`:this.mode===`rest`?`drifting`:`swimming`}startPulse(e=1){this.phase=0,this.pulseStrength=e,this.pulseDur=f(1.35,1.05,_(e-.6,0,1))}alarm(){return this.charge<1||this.alarmT>=0?!1:(this.alarmT=0,this.charge=0,this._sparks=0,!0)}update(e,t){this._sim(e,t,!0)}updateFar(e,t){this._sim(e,t,!1)}_sim(e,t,n){if(!this.controlled){this.modeT-=e,this.modeT<=0&&(this.mode=this.mode===`swim`?`rest`:`swim`,this.modeT=this.mode===`swim`?20+this.rand()*40:10+this.rand()*25);let n=t.visitor;if(n&&!n.quiet){let t=b.subVectors(this.pos,n.pos),r=t.length();if(n.speed>1&&r<1.5||n.speed>.15&&r<this.scale+.12){let i=(1-r/1.5)*Math.min(n.speed,6)*.04;t.multiplyScalar(1/Math.max(r,.05)),this.vel.addScaledVector(t,i*e*6),this.wantAxis.addScaledVector(t,.7).normalize(),this.disturbed=5,this.alarm()}}this.disturbed>0&&(this.disturbed-=e),this.wander+=e*.05;let r=this.ua.uSeed.value;x.set(Math.sin(this.wander*2.3+r)*.5,.8,Math.cos(this.wander*1.7+r*1.3)*.5);let i=this.home.x-this.pos.x,a=this.home.z-this.pos.z,o=Math.hypot(i,a);o>this.homeR&&(x.x+=i/o*.9,x.z+=a/o*.9);let s=this.home.y-this.pos.y;Math.abs(s)>2.5?x.y=Math.sign(s)*1.2:this.pos.y>this.home.y&&(x.y=-.3),this.disturbed<=0&&this.wantAxis.lerp(x.normalize(),1-Math.exp(-e*.5)).normalize(),this.gap-=e,this.phase>=1&&this.gap<=0&&(this.startPulse(this.disturbed>0?1.2:this.mode===`rest`?.7:.9+this.rand()*.2),this.gap=this.pulseDur+(this.disturbed>0?.1:this.mode===`rest`?2.5+this.rand()*5:.3+this.rand()*.8))}let r=this.axis.angleTo(this.wantAxis);if(r>.001){let t=(this.controlled?1.1:.3)*(.4+.6*K(this.phase));S.setFromUnitVectors(this.axis,this.wantAxis),this.axis.applyQuaternion(C.identity().slerp(S,Math.min(1,t*e/r))).normalize()}if(this.phase<1){let t=this.phase;this.phase=Math.min(1,this.phase+e/this.pulseDur);let n=K(this.phase-.04)-K(t-.04);n>0&&this.vel.addScaledVector(this.axis,n*this.kick*this.pulseStrength*(this.controlled?1.5:1))}if(this.vel.multiplyScalar(Math.exp(-e*.9)),this.pos.addScaledVector(this.vel,e),this.quat.setFromUnitVectors(y,this.axis),b.copy(this.vel).multiplyScalar(-1/this.scale).applyQuaternion(S.copy(this.quat).invert()),b.lengthSq()>1.44&&b.setLength(1.2),this.velObj.lerp(b,1-Math.exp(-e*1.6)),this.alarmT>=0){let n=this.alarmT;for(this.alarmT+=e;this._sparks<4&&n<=this._sparks*.42&&this.alarmT>this._sparks*.42-1e-9;){let e=7*this._sparks*.42+this._sparks*2.1;b.set(Math.cos(e)*.8,.2,Math.sin(e)*.8).multiplyScalar(this.scale).applyQuaternion(this.quat).add(this.pos),t.flash&&t.flash(b.x,b.y,b.z,{duration:.5+.12*this._sparks,size:this.scale*(this._sparks?.55:1.6),hue:.04,strength:this._sparks?3.2:1.6}),this._sparks++}this.alarmT>G&&(this.alarmT=-1)}else this.charge<1&&(this.charge=Math.min(1,this.charge+e/this.recharge));if(n){let e=this.trail,t=this.trailSeg;this._root(b),e[0]=b.x,e[1]=b.y,e[2]=b.z;for(let n=1;n<V;n++){let r=n*3,i=r-3,a=e[r]-e[i],o=e[r+1]-e[i+1],s=e[r+2]-e[i+2],c=t/(Math.hypot(a,o,s)||1e-6);e[r]=e[i]+a*c,e[r+1]=e[i+1]+o*c,e[r+2]=e[i+2]+s*c}this._trailStale=!1}else this._trailStale=!0}render(e,t){this._trailStale&&=(this._layTrail(),!1);let n=this.object;n.position.copy(this.pos),n.quaternion.copy(this.quat),this.ua.uPhase.value=this.phase,this.ua.uAlarm.value=this.alarmT;let r=S.copy(this.quat).invert(),i=1/this.scale;b.copy(t.position).sub(this.pos).applyQuaternion(r).multiplyScalar(i),this.ua.uCamObj.value.copy(b);let a=this.trail,o=this.ua.uTrail.value;for(let e=0;e<V;e++)o[e].set(a[e*3]-this.pos.x,a[e*3+1]-this.pos.y,a[e*3+2]-this.pos.z).applyQuaternion(r).multiplyScalar(i);let s=b.length()*this.scale>5&&!this.watched?Y.bellLow:Y.bell;this.bell.geometry!==s&&(this.bell.geometry=s)}actions(){return[{id:`pulse`,label:`Pulse`,key:`action1`,hold:!0},{id:`alarm`,label:`Sound the alarm`,key:`action2`,disabled:this.charge<1||this.alarmT>=0}]}controlHint(){return`Tilt the bell with the movement keys. Stop pulsing to coast.`}act(e){e===`pulse`&&this.phase>.82&&this.startPulse(1.1),e===`alarm`&&this.alarm()}control(e,t,n,r){let i=e.move(b);if(i.lengthSq()>0){let e=Math.cos(r),t=Math.sin(r);x.set(-t*i.z+e*i.x,i.y,-e*i.z-t*i.x),this.wantAxis.copy(x.normalize()).lerp(this.axis,.25).normalize()}else this.wantAxis.copy(this.axis);e.held(`action1`)&&this.phase>=1&&this.startPulse(1.1)}onInhabit(){this.gap=1/0,this.disturbed=0}onRelease(){this.gap=.6+this.rand(),this.wantAxis.copy(this.axis)}save(){return[this.pos.x,this.pos.y,this.pos.z,this.vel.x,this.vel.y,this.vel.z,this.axis.x,this.axis.y,this.axis.z,this.phase,Math.min(this.gap,9),+(this.mode===`rest`),this.modeT,this.charge,this.alarmT]}load(e){!Array.isArray(e)||e.length<15||!e.every(Number.isFinite)||(this.pos.set(e[0],e[1],e[2]),this.vel.set(e[3],e[4],e[5]),this.axis.set(e[6],e[7],e[8]).normalize(),this.wantAxis.copy(this.axis),this.phase=_(e[9],0,1),this.gap=e[10],this.mode=e[11]?`rest`:`swim`,this.modeT=e[12],this.charge=_(e[13],0,1),this.alarmT=e[14]>=0&&e[14]<G?e[14]:-1,this._sparks=4,this.quat.setFromUnitVectors(y,this.axis),this._layTrail())}};export{Q as Atolla,z as Siphonophore};