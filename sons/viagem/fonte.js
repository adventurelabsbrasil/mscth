/* Viagem: a gravação vira um caminho. Regra única: a FORMA diz quem toca, a COR diz a nota (mesma cor-luz do mscth).
   Tudo é função do instante t, então pausar, voltar e arrastar funcionam. Gerar: ver README. */
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
const VEL=15,CY=7,CHAO=-4,TAU=Math.PI*2;
// cor da nota = cor da luz, função do mscth (tunel.html)
const nm=pc=>{let f=440*2**((pc-9)/12);while(f<4e14)f*=2;while(f>=8e14)f/=2;return Math.max(380,Math.min(780,299792458/f*1e9))};
const luz=n=>{let r=0,g=0,b=0;if(n<440){r=-(n-440)/60;b=1}else if(n<490){g=(n-440)/50;b=1}else if(n<510){g=1;b=-(n-510)/20}else if(n<580){r=(n-510)/70;g=1}else if(n<645){r=1;g=-(n-645)/65}else r=1;
  let k=1;if(n<420)k=.55+.45*(n-380)/40;else if(n>650)k=.5+.5*(780-n)/130;return [r,g,b].map(x=>Math.max(0,Math.min(1,x*k))**.8)};
const LUZ=[...Array(12)].map((_,p)=>{const c=luz(nm(p)),l=.3*c[0]+.59*c[1]+.11*c[2];return c.map(v=>Math.min(1,v*.84+.1+(l<.35?(.35-l)*.55:0)))}); // tira o neon e clareia as escuras
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255),mix=(a,b,k)=>a+(b-a)*k,mixv=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k)),lim=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sua=x=>{x=lim(x);return x*x*(3-2*x)};
const acaso=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// quem é cada canal: o corpo que ele ganha
const CORPO={bumbo:'cupula',caixa:'pilar',pratos:'prato',chimbal:'pratinho',voz:'fita',baixo:'rio',guitarra:'lamina',guitarra1:'lamina',guitarra2:'lamina',teclado:'balao',
  grave:'martelo',medio:'martelo',agudo:'martelo',brilho:'enxame',
  tucano:'fita',vissia:'fita',descida:'fita',arco:'fita',varredura:'fita',vozes:'fita',apitos:'fita',ponto:'gota',pulsos:'orbe',pios:'orbe',chocalho:'enxame',zumbido:'enxame',parede:'capim',fio:'fio',zunido:'fio',cordas:'cordas',
  fundo:'arvores',resto:'predios',sino:'sino',sinos:'sininho',estalos:'pilar',rumor:'rio'};
// faixa de cada bicho no ar: x, y de baixo, y de cima, largura
const RAIA={voz:[0,3.2,9.6,1],tucano:[-3.5,2,8,1.35],vissia:[5,1,9.5,1],descida:[-7.5,3,12.5,1],arco:[9,4,8,.7],varredura:[1.5,8,15,.8],vozes:[-4,1,7,.8],apitos:[5,6,13,.7]};

const COMUM=`uniform float uT,uClaro,uL;uniform vec3 uH,uZ;
vec3 ceu(vec3 d){return mix(uH,uZ,smoothstep(-.02,.7,d.y))*mix(mix(.55,.86,uClaro),1.,smoothstep(-.35,.03,d.y));}`;
const FIM=`vec3 fim(vec3 c,vec3 P){vec3 v=P-cameraPosition;float d=length(v);vec3 s=ceu(v/d);return mix(mix(s,c,.10+.90*uL),s,1.-exp(-pow(d*.0083,1.7)));}
vec3 pinta(vec3 cor,vec3 N,vec3 P,float g){vec3 V=normalize(cameraPosition-P);if(dot(N,V)<0.)N=-N;float a=.5+.5*dot(N,normalize(vec3(.35,.85,.45))),b=pow(1.-max(dot(N,V),0.),2.5);
 vec3 c=cor*(mix(.10,.34,uClaro)+mix(.42,.62,uClaro)*a*a)+mix(uH*1.3,vec3(1),uClaro*.6)*b*.42;return c+cor*g*mix(.72,.40,uClaro)+vec3(1)*max(0.,g-.6)*mix(.26,.30,uClaro);}`;
const VTX=`varying vec3 vP,vN,vC;varying float vG;`;
const FRAG=(liso)=>`${COMUM}${FIM}${VTX}void main(){vec3 N=${liso?'normalize(vN)':'normalize(cross(dFdx(vP),dFdy(vP)))'};gl_FragColor=vec4(fim(pinta(vC,N,vP,vG),vP),1.);}`;

function faz(cv){
  const R=new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});R.outputColorSpace=T.LinearSRGBColorSpace;R.setPixelRatio(1);
  const cena=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.1,420),
    comp=new EffectComposer(R,new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4})),brilho=new UnrealBloomPass(new T.Vector2(256,256),.5,.55,.72);
  comp.addPass(new RenderPass(cena,cam));comp.addPass(brilho);
  const U={uT:{value:0},uClaro:{value:0},uH:{value:new T.Vector3(.1,.2,.2)},uZ:{value:new T.Vector3(.02,.05,.06)},uRel:{value:0},uCroma:{value:Array(12).fill(0)},uSol:{value:0},uForca:{value:null},uDur:{value:1}},UM={value:1};
  const mat=(vs,fs,l,o={})=>new T.ShaderMaterial({uniforms:{...U,uL:l||UM,...(o.u||{})},vertexShader:`${COMUM}${VTX}uniform float uRel;${vs}`,fragmentShader:fs,side:T.DoubleSide,...(o.m||{})});
  let mundo=null,dados=null;
  const inst=(base,at,m,ord)=>{const g=new T.InstancedBufferGeometry();g.index=base.index;for(const k in base.attributes)g.setAttribute(k,base.attributes[k]);
    for(const k in at)g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(at[k][1]),at[k][0]));const a=Object.values(at)[0];g.instanceCount=a[1].length/a[0];const o=new T.Mesh(g,m);o.frustumCulled=false;if(ord)o.renderOrder=ord;mundo.add(o);return o};

  // ---------- céu: um sol de doze raios, um por nota, na mesma volta do círculo do mscth (Dó em cima)
  const ceu=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{...U,uL:UM,uInv:{value:new T.Matrix4()},uCorN:{value:LUZ.map(c=>new T.Vector3(...c))}},depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`${COMUM}uniform mat4 uInv;uniform float uCroma[12],uSol,uRel;uniform vec3 uCorN[12];varying vec2 q;
    void main(){vec4 a=uInv*vec4(q,1.,1.);vec3 d=normalize(a.xyz/a.w-cameraPosition);vec3 c=ceu(d);
     if(d.z<0.){vec2 p=d.xy/-d.z-vec2(0.,.2);float r=length(p),t=atan(p.x,p.y)/6.2831853*12.;float k=floor(t+.5),f=abs(t-k);int i=int(mod(k+12.,12.));float v=0.;vec3 n=vec3(0);for(int j=0;j<12;j++)if(j==i){v=uCroma[j];n=uCorN[j];}
      float L=.10+.30*v,w=.40*(1.-smoothstep(.09,L,r));float raio=smoothstep(w+.03,w-.03,f)*smoothstep(.088,.094,r)*step(r,L)*uSol;
      c=mix(c,n*mix(.95,.9,uClaro),raio*(.25+.75*v)*.8);
      vec3 s=mix(uH*2.2+vec3(.10),vec3(1.,.98,.93),.22+.5*uClaro);c=mix(c,s,smoothstep(.078,.074,r));c+=uH*.55*exp(-r*r*14.)*(1.-uClaro*.7);}
     gl_FragColor=vec4(c,1.);}`}));ceu.frustumCulled=false;ceu.renderOrder=-10;cena.add(ceu);

  // ---------- chão: as montanhas dos lados são o volume da gravação naquele instante
  const gc=new T.PlaneGeometry(260,300,130,150);gc.rotateX(-Math.PI/2);
  const chao=new T.Mesh(gc,mat(`uniform sampler2D uForca;uniform float uDur;uniform vec2 uO;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 p=position;p.xz+=uO;float t=-p.z/${VEL}.,l=smoothstep(15.,46.,abs(p.x));float v=texture2D(uForca,vec2(t/uDur,.5)).r*step(0.,t)*step(t,uDur);
     p.y=${CHAO}.+l*(2.+v*v*34.*(.35+.65*ru(p.xz*.09))+5.*ru(p.xz*.05));p.y-=.02;vG=0.;vN=vec3(0,1,0);vC=vec3(v,l,ru(p.xz*.3));vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `${COMUM}${FIM}${VTX}void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));if(N.y<0.)N=-N;float a=max(0.,dot(N,normalize(vec3(-.25*sign(vP.x),.55,-.8))));
     vec3 c=mix(uZ*1.25+uH*.10,uH*1.15,a*a*(.25+.6*vC.y));c=mix(c,mix(uZ,vec3(.99),.42)*(.62+.42*a),uClaro);float ja=smoothstep(.0,1.2,uT+vP.z/${VEL}.);c*=1.-.28*ja*(1.-uClaro);gl_FragColor=vec4(fim(c,vP),1.);}`,null,{u:{uO:{value:new T.Vector2()}}}));
  chao.frustumCulled=false;cena.add(chao);

  // ---------- corpos
  const ONDE=`vec3 onde(float m,float t){float a=mod(m,12.)/12.*6.2831853,r=mix(6.4,10.3,clamp((m-34.)/58.,0.,1.));return vec3(sin(a)*r,${CY}.+cos(a)*r,-t*${VEL}.);}`;
  function notas(c,l,tipo){
    const n=dados.notas[c.id]||[];if(!n.length)return;const liso=tipo!=='lamina',b=new T.CylinderGeometry(1,1,1,liso?10:4,18,true);b.rotateX(-Math.PI/2);b.translate(0,0,-.5); // z de 0 a -1
    const cor=[],a=[];for(const [t,d,m,v] of n){a.push(t,Math.max(d,.12),m,v);cor.push(...LUZ[m%12])}
    const perfil={lamina:'r=.34*pow(1.-u,.55)*(.45+vel);amp=.34;',balao:'r=.62*pow(max(sin(3.14159*u),0.),.6)*(.4+vel);amp=.0;',
      martelo:'r=(.12*(1.-u)+.62*exp(-pow(z*1.6-.9,2.)*1.4))*(.45+vel);if(u<.001)r=0.;amp=.05;',arco:'r=.42*pow(max(sin(3.14159*pow(u,.8)),0.),.5)*(.35+vel);amp=.16;'}[tipo];
    inst(b,{aN:[4,a],aC:[3,cor]},mat(`attribute vec4 aN;attribute vec3 aC;${ONDE}void main(){float u=-position.z,dur=aN.y,vel=aN.w,z=u*dur*${VEL}.,r=0.,amp=0.;${perfil}
      vec3 o=onde(aN.z,aN.x+u*dur);float id=uT-aN.x,toca=step(0.,id)*step(id,dur+.12);r*=1.+.7*toca*exp(-id*5.);
      vec2 rad=normalize(o.xy-vec2(0.,${CY}.));float vib=sin(u*dur*22.+aN.z)*sin(uRel*52.)*amp*toca*exp(-max(0.,id)*2.2)*sin(3.14159*min(1.,u*1.02));o.xy+=rad*vib*2.;
      vec3 p=o;p.xy+=position.xy*r${tipo==='arco'?'*vec2(1.5,.55)':''};vN=normalize(vec3(position.xy,${tipo==='martelo'?'clamp((.56-z)*2.2,-.4,2.)':'(.5-u)*.8'}));vC=aC;float aqui=exp(-pow((uT-aN.x-u*dur)*5.,2.));
      vG=toca*(.35+.65*exp(-id*3.))+aqui*toca*.6;vC*=mix(1.,.5,step(dur,id));vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,FRAG(liso),l));
  }
  // fio contínuo com corpo: voz, baixo, bichos
  function fita(c,l,rio){
    const L=dados.linhas[c.id],natural=!dados.batidas,ra=RAIA[c.id]||[0,3,9,1];let m,v;if(L){m=L.m.map(x=>x/10);v=L.v.map(x=>x/99)}else{m=[];v=[];for(let i=0;i<c.env.length*2.5;i++){const e=c.env[Math.floor(i/2.5)]/255;m.push(e>.12?50:0);v.push(e*e)}}
    const N=m.length,ok=m.filter(x=>x>0).sort((a,b)=>a-b),lo=ok[Math.floor(ok.length*.03)]||50,hi=Math.max(lo+7,ok[Math.floor(ok.length*.97)]||60);
    const alt=new Float32Array(N),vo=new Float32Array(N);let u=ok[0]||50;for(let i=0;i<N;i++){if(m[i]>0){const nov=m[i-1]>0;u=nov?mix(u,m[i],.62):m[i]}alt[i]=u;vo[i]=m[i]>0?v[i]:0}
    for(let i=N-2;i>=0;i--)if(!(m[i]>0))alt[i]=alt[i+1];const esp=new Float32Array(N);for(let i=0;i<N;i++)esp[i]=((vo[i-1]||0)+2*vo[i]+(vo[i+1]||0))/4;
    const K=8,pos=new Float32Array(N*K*3),no=new Float32Array(N*K*3),co=new Float32Array(N*K*3),ix=[],eixo=[];const cc=hex(c.cor);
    for(let i=0;i<N;i++){const t=i/25,h=lim((alt[i]-lo)/(hi-lo),-.1,1.1),e=esp[i];let x,y,w,f,g=0;
      if(rio){x=mix(-3.2,3.2,h)+.5*Math.sin(t*.5);y=CHAO+.05;w=e>0?.45+1.35*e:0;f=e>0?.25+.75*e:0}
      else{x=ra[0]+(natural?1.1:1.9)*Math.sin(t*.42+ra[0]);y=mix(ra[1],ra[2],h);w=e>0?(.10+.72*e)*ra[3]:0;f=e>0?(.07+.17*e)*ra[3]:0;g=.7*Math.sin(t*.9+ra[0])}
      eixo.push([x,y,e]);const q=natural?cc:mixv(LUZ[(Math.round(alt[i])%12+12)%12],LUZ[(Math.round(alt[Math.max(0,i-1)])%12+12)%12],.5),cg=Math.cos(g),sg=Math.sin(g);
      for(let k=0;k<K;k++){const a=k/K*TAU,p=Math.cos(a)*w,s=Math.sin(a)*f,j=(i*K+k)*3;pos[j]=x+p*cg-s*sg;pos[j+1]=y+p*sg+s*cg;pos[j+2]=-t*VEL;const nx=Math.cos(a)*(f+.01),ny=Math.sin(a)*(w+.01),nl=Math.hypot(nx,ny);no[j]=(nx*cg-ny*sg)/nl;no[j+1]=(nx*sg+ny*cg)/nl;co.set(q,j);
        if(i<N-1&&(esp[i]>0||esp[i+1]>0)){const A=i*K+k,B=i*K+(k+1)%K;ix.push(A,B,A+K,B,B+K,A+K)}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(no,3));g.setAttribute('color',new T.BufferAttribute(co,3));g.setIndex(ix);
    const o=new T.Mesh(g,mat(`attribute vec3 color;void main(){vec3 p=position;float id=uT+p.z/${VEL}.;vN=normal;vC=color*mix(1.,.6,smoothstep(0.,2.,id));vG=.95*exp(-pow(id*3.2,2.))+.35*smoothstep(1.6,0.,id)*step(0.,id);
      ${rio?'':'p.y+=smoothstep(0.,1.5,id)*.35*sin(p.z*.35+uRel*3.);'}vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,FRAG(true),l));o.frustumCulled=false;mundo.add(o);c._eixo=eixo;c._rio=rio;
    if(!rio){ // a cabeça: quem canta agora
      const cab=new T.Mesh(new T.SphereGeometry(1,20,14),mat(`uniform vec4 uC;uniform vec3 uK;void main(){vec3 p=position*uC.w;p+=uC.xyz;vN=normal;vC=uK;vG=.95;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,FRAG(true),l,{u:{uC:{value:new T.Vector4()},uK:{value:new T.Vector3()}}}));cab.frustumCulled=false;mundo.add(cab);
      c._cab=t=>{const f=t*25,i=Math.min(N-2,Math.max(0,Math.floor(f))),k=lim(f-i),e=mix(esp[i],esp[i+1],k),j=i*K*3;cab.material.uniforms.uC.value.set(mix(eixo[i][0],eixo[i+1][0],k),mix(eixo[i][1],eixo[i+1][1],k),-t*VEL,e>0?(.18+.62*e)*(.6+.4*ra[3]):0);cab.material.uniforms.uK.value.set(co[j],co[j+1],co[j+2])}}
  }
  const ani=(l,vs,liso,extra)=>mat(`attribute vec4 aN;attribute vec3 aC;attribute vec4 aX;void main(){vec3 p=position;float id=uT-aN.x,vel=aN.y;vec3 n=normal;vC=aC;vG=0.;${vs}vN=n;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,FRAG(liso),l,extra);
  const anel=(l,cor,ev,vs)=>{const b=new T.TorusGeometry(1,.02,5,72),a=[],k=[],x=[];for(const e of ev){a.push(e[0],e[1],e[2]||0,e[3]||0);k.push(...cor);x.push(0,0,0,0)}if(a.length)inst(b,{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,vs,true))};
  const batidas=(c)=>dados.ataques[c.id]||[];
  const CORPOS={
    lamina:notas,balao:notas,martelo:(c,l)=>notas(c,l,dados.cordas?'arco':'martelo'),fita:(c,l)=>fita(c,l),rio:(c,l)=>fita(c,l,true),
    cupula(c,l){const ev=batidas(c),a=[],k=[],x=[];for(const [t,v] of ev)for(const s of [-1,1]){a.push(t,v,s,0);k.push(...mixv(hex(c.cor),[1,1,1],.25));x.push(0,0,0,0)} // domos que afundam na batida
      inst(new T.SphereGeometry(1,20,10,0,TAU,0,Math.PI/2),{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`float q=exp(-max(0.,id)*5.),d=step(0.,id);p*=vec3(1.5,1.9,1.5)*(.45+.75*vel);p.y*=mix(1.,.18+.5*q*abs(cos(id*18.)),d);p.xz*=1.+d*.5*(1.-q);vG=d*q*.8;p+=vec3(aN.z*6.6,${CHAO}.,-aN.x*${VEL}.);`,true));
      anel(l,mixv(hex(c.cor),[1,1,1],.35),ev,`float w=clamp(id/.75,0.,1.),viv=step(0.,id)*step(id,.75);vec3 q=normal*.022;p=(p-q)*(3.+w*20.)*viv+q*(4.+12.*vel)*(1.-w)*viv;p=vec3(p.x,p.z+${CHAO}.+.1,p.y-aN.x*${VEL}.);vG=(1.-w)*vel;`)},
    pilar(c,l){const seco=c.id==='estalos',r=acaso(7),a=[],k=[],x=[];for(const [t,v] of batidas(c)){if(seco&&v<.3)continue;for(const s of [-1,1])for(let j=0;j<4;j++){if(seco&&(j>1||s*(r()-.5)>0))continue;a.push(t,v,s,j);k.push(...mixv(hex(c.cor),[1,1,1],.2));x.push(r(),r(),r(),r())}} // lajes que estilhaçam
      inst(new T.BoxGeometry(1,1,1),{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`float d=max(0.,id),h=${seco?'1.5':'2.1'}*(.45+vel),viv=1.-smoothstep(.35,1.1,d);p*=vec3(.55,h*.94,1.1)*viv;float g=d*(3.+6.*aX.x)*aN.z,s1=sin(g),c1=cos(g);p.xy=mat2(c1,s1,-s1,c1)*p.xy;p.yz=mat2(c1,s1,-s1,c1)*p.yz;
        p+=vec3(aN.z*(${seco?'7.+aX.y*3.':'12.6'}),${CHAO}.+h*(aN.w+.5),-aN.x*${VEL}.);p+=vec3(aN.z*(4.+9.*aX.y),(aX.z*13.-2.),(aX.w-.3)*-14.)*d-vec3(0.,14.,0.)*d*d;vG=step(0.,id)*exp(-d*5.)*(.5+vel);`,false))},
    prato(c,l,_,peq){const r=acaso(3),ev=batidas(c),a=[],k=[],x=[],fa=[],fx=[],cor=hex(c.cor);ev.forEach(([t,v],i)=>{const s=i%2?1:-1,px=s*(peq?4.5:6.5+3*r()),py=peq?15.5:15.5+2*r();a.push(t,v,px,py);k.push(...cor);x.push(r(),r(),r(),r());for(let j=0;j<(peq?3:3+Math.round(v*9));j++){fa.push(t+r()*.05,v,px+(r()-.5)*2,py);fx.push(r(),r(),r(),r())}}); // discos que balançam e soltam faísca
      inst(new T.CylinderGeometry(.25,1,.12,22,1),{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`float d=max(0.,id),b=step(0.,id)*sin(d*24.)*exp(-d*3.)*.7+.25*sign(aN.z);p*=vec3(1.,1.,1.)*(.35+${peq?'.5':'1.35'}*vel);p.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xy;p+=vec3(aN.z,aN.w,-aN.x*${VEL}.);vG=step(0.,id)*exp(-d*4.)*(.3+vel);`,false));
      faiscas(l,cor,fa,fx,`p+=vec3((aX.x-.5)*9.,1.+aX.y*4.,(aX.z-.6)*13.)*d-vec3(0.,6.5,0.)*d*d;`,1.5)},
    pratinho(c,l){this.prato(c,l,0,true)},
    enxame(c,l){const r=acaso(11),fa=[],fx=[],br=c.id==='brilho',z=c.id==='zumbido';for(let i=0;i<c.env.length;i++){const e=c.env[i]/255;if(e<.35)continue;const n=Math.round(e*e*(br?5:12));for(let j=0;j<n&&fa.length<48000;j++){const t=(i+r())/10,a=r()*TAU,q=br?11+3*r():z?1.4*r():2.6*Math.sqrt(r());fa.push(t,e,(br?0:z?-6:8)+Math.sin(a)*q,(br?CY:z?3:11)+Math.cos(a)*q);fx.push(r(),r(),r(),r())}}
      faiscas(l,hex(c.cor),fa,fx,`p+=vec3(sin(uRel*7.+aX.x*40.),cos(uRel*6.+aX.y*40.),0.)*.35+vec3((aX.x-.5)*5.,(aX.y-.5)*5.,0.)*d;`,1.1,true)},
    gota(c,l){const ev=batidas(c).map(([t,v])=>[t,v,2.2,0]),a=[],k=[],x=[],cor=hex(c.cor);for(const e of ev){a.push(...e);k.push(...cor);x.push(0,0,0,0)} // cai e chega ao chão exatamente quando soa
      inst(new T.SphereGeometry(.42,14,10),{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`float f=max(0.,-id);p.y*=1.+.35*min(1.,f);p*=step(id,0.);p+=vec3(2.2,${CHAO}.+min(f*9.,17.),-aN.x*${VEL}.);vG=.35*smoothstep(1.5,0.,f);`,true));
      for(const g of [0,.16])anel(l,cor,ev,`float i2=id-${g.toFixed(2)},w=clamp(i2/1.3,0.,1.),viv=step(0.,i2)*step(i2,1.3);vec3 q=normal*.022;p=(p-q)*(.3+w*7.)*viv+q*7.*(1.-w)*viv;p=vec3(p.x+2.2,p.z+${CHAO}.+.1,p.y-aN.x*${VEL}.);vG=(1.-w);`)},
    orbe(c,l){const a=[],k=[],x=[],r=acaso(5),cor=hex(c.cor),pio=c.id==='pios';let u=0;for(const [t,v] of batidas(c)){const h=Math.abs(c.hz[Math.min(c.hz.length-1,Math.round(t*10))]||0);if(h)u=lim(Math.log(h/c.lo)/Math.log(c.hi/c.lo));a.push(t,v,pio?-1+(r()-.5)*7:-9.5+u*3,pio?12+u*3.5:mix(0,7,u));k.push(...cor);x.push(r(),r(),r(),r())}
      inst(new T.SphereGeometry(1,14,10),{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`float d=max(0.,id);p*=${pio?'.28':'.55'}*(.5+.7*vel)*(1.+step(0.,id)*1.3*exp(-d*6.))*(1.-smoothstep(.3,1.4,d));p+=vec3(aN.z,aN.w,-aN.x*${VEL}.);vG=step(0.,id)*exp(-d*4.)*1.2;`,true))},
    capim(c,l){const r=acaso(21),a=[],k=[],x=[],cor=hex(c.cor),n=Math.min(9000,Math.round(dados.dur*70));for(let i=0;i<n;i++){const s=r()<.5?-1:1,t=r()*dados.dur;a.push(t,(c.env[Math.floor(t*10)]||0)/255,s*(7.5+15*r()**1.4),0);k.push(...mixv(cor,[.25,.5,.3],.35*r()));x.push(r(),r(),r(),r())} // parede de insetos: capim que acende e treme
      const b=new T.ConeGeometry(.12,1,3,3,true);b.translate(0,.5,0);inst(b,{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`float y=p.y,perto=exp(-pow(id*.9,2.));p.y*=(1.2+3.4*aX.x)*(.5+.6*vel);p.x+=y*y*(.5*sin(uRel*1.6+aN.x*2.+aX.y*3.)+.12*sin(uRel*34.+aX.z*50.)*perto);p+=vec3(aN.z,${CHAO}.,-aN.x*${VEL}.);n=vec3(0.,.4,1.);vG=y*y*(.10+vel*perto*(.75+.5*sin(uRel*20.+aX.w*60.)));`,true))},
    fio(c,l){linhas(c,l,[[c.id==='fio'?-10:10,13.5]],.10)},cordas(c,l){linhas(c,l,[0,1,2,3,4].map(i=>[10.5+i*.55,1.5+i*1.15]),.11,true)},
    arvores(c,l){const r=acaso(31),a=[],k=[],x=[];for(let i=0;i<620;i++){a.push(r()*(dados.dur+14)-2,1,(r()<.5?-1:1)*(13+34*r()),7+17*r());k.push(...mixv([.10,.30,.22],[.22,.40,.20],r()));x.push(r(),r(),r(),r())} // mata em volta
      const t=new T.CylinderGeometry(.10,.24,1,5,1,true);t.translate(0,.5,0);inst(t,{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`p.y*=aN.w;p.x*=1.+aX.x;p+=vec3(aN.z,${CHAO}.-.3,-aN.x*${VEL}.);`,true));
      const b=new T.IcosahedronGeometry(1,1);inst(b,{aN:[4,a],aC:[3,k.map(v=>v*1.25)],aX:[4,x]},ani(l,`float s=2.2+2.6*aX.y;p*=vec3(s,s*(.45+.3*aX.z),s);p+=vec3(aN.z+.3*sin(uRel*.6+aX.w*9.),${CHAO}.+aN.w,-aN.x*${VEL}.);`,false))},
    predios(c,l){const r=acaso(41),a=[],k=[],x=[];for(let i=0;i<360;i++){a.push(r()*(dados.dur+14)-2,1,(r()<.5?-1:1)*(16+30*r()),6+24*r()*r());k.push(...mixv([.20,.21,.24],[.32,.28,.25],r()));x.push(r(),r(),r(),r())} // o centro de São Paulo
      const m=ani(l,`p.y+=.5;p*=vec3(4.+4.*aX.x,aN.w,4.+5.*aX.y);n=normal;p+=vec3(aN.z,${CHAO}.,-aN.x*${VEL}.);vG=0.;`,false);
      m.fragmentShader=`${COMUM}${FIM}${VTX}float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));vec2 q=vec2(abs(N.x)>.5?vP.z:vP.x,vP.y)/vec2(1.1,1.5),i=floor(q),f=fract(q);float j=step(.25,f.x)*step(f.x,.75)*step(.25,f.y)*step(f.y,.7)*step(abs(N.y),.5)*step(.72,h(i+floor(vC.xy*900.)));gl_FragColor=vec4(fim(pinta(vC,N,vP,0.)+vec3(1.,.72,.38)*j*mix(.55,.0,uClaro)-j*uClaro*.12,vP),1.);}`;
      inst(new T.BoxGeometry(1,1,1),{aN:[4,a],aC:[3,k],aX:[4,x]},m)},
    sino(c,l){const ev=batidas(c).map(([t,v])=>[t,v]);for(const g of [0,.22,.44,.66])anel(l,hex(c.cor),ev,`float i2=id-${g.toFixed(2)},d=max(0.,i2),viv=1.-smoothstep(1.2,2.5,d);float R=${(10.6-g*3).toFixed(1)}+d*7.;vec3 q=normal*.022;p=((p-q)*R+q*(${(18-g*14).toFixed(1)}*viv+.01))*step(d,2.5);p.y+=${CY}.;p.z-=aN.x*${VEL}.;vG=step(0.,i2)*exp(-d*1.6)*1.2;`)},
    sininho(c,l){const ev=batidas(c).map(([t,v],i)=>[t,v,i%2?5:-5]);for(const g of [0,.12])anel(l,hex(c.cor),ev,`float i2=id-${g.toFixed(2)},d=max(0.,i2),viv=1.-smoothstep(.5,1.2,d);vec3 q=normal*.022;p=((p-q)*(${(2-g*6).toFixed(1)}+d*5.)+q*9.*viv)*step(d,1.2);p+=vec3(aN.z,12.,-aN.x*${VEL}.);vG=step(0.,i2)*exp(-d*3.)*1.2;`)}
  };
  function faiscas(l,cor,a,x,mov,vida,antes){if(!a.length)return;const k=[];for(let i=0;i<a.length/4;i++)k.push(...mixv(cor,[1,1,1],.4*x[i*4+3]));
    inst(new T.OctahedronGeometry(.13,0),{aN:[4,a],aC:[3,k],aX:[4,x]},ani(l,`float d=max(0.,id),viv=(1.-smoothstep(${(vida*.4).toFixed(2)},${vida.toFixed(2)},d))*${antes?'1.':'step(0.,id)'};p*=viv*(.6+vel)*(1.+step(0.,id)*exp(-d*8.));p+=vec3(aN.z,aN.w,-aN.x*${VEL}.);${mov}vG=${antes?'.12+':''}step(0.,id)*(.35+.65*exp(-d*3.))*viv;`,false))}
  function linhas(c,l,lug,esp,onda){const N=Math.floor(c.env.length/2),K=5,p=[],no=[],ix=[];lug.forEach(([x,y],q)=>{const b=p.length/3;for(let i=0;i<N;i++){const e=(c.env[i*2]/255)**1.5*esp+.015;for(let k=0;k<K;k++){const a=k/K*TAU;p.push(x+Math.cos(a)*e,y+Math.sin(a)*e,-i*.2*VEL);no.push(Math.cos(a),Math.sin(a),q);if(i<N-1){const A=b+i*K+k,B=b+i*K+(k+1)%K;ix.push(A,B,A+K,B,B+K,A+K)}}}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(no,3));g.setIndex(ix);
    const o=new T.Mesh(g,mat(`uniform vec3 uK;void main(){vec3 p=position;float id=uT+p.z/${VEL}.,q=normal.z;p.y+=${onda?'.55*sin(p.z*.06+q*.5+uRel*.4)+.09*sin(p.z*1.4+uRel*30.+q)*exp(-id*id)':'.05*sin(p.z*2.+uRel*60.)*exp(-id*id)'};vN=vec3(normal.xy,0.);vC=uK;vG=.25+.75*exp(-id*id*2.);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,FRAG(true),l,{u:{uK:{value:new T.Vector3(...hex(c.cor))}}}));o.frustumCulled=false;mundo.add(o)}

  // ---------- harmonia: cada troca de acorde é um portal com a forma do acorde no círculo das notas
  const corAcorde=q=>q<12?LUZ[q]:mixv(LUZ[q-12],LUZ[(q-9)%12],.4).map(v=>v*.82),noAro=(pc,r)=>[Math.sin(pc/12*TAU)*r,CY+Math.cos(pc/12*TAU)*r];
  function portais(){const a=[],b=[],k=[],pa=[],pk=[],px=[];dados.acordes.forEach(([t,q])=>{const men=q>11,r=q%12,ns=[r,(r+(men?3:4))%12,(r+7)%12],cor=corAcorde(q);
      for(let i=0;i<3;i++){const A=noAro(ns[i],11.6),B=noAro(ns[(i+1)%3],11.6),n=men?9:1;for(let j=0;j<n;j++){const u=men?(j+.18)/n:0,w=men?(j+.82)/n:1;a.push(mix(A[0],B[0],u),mix(A[1],B[1],u),mix(A[0],B[0],w),mix(A[1],B[1],w));b.push(t,men?.13:.2);k.push(...cor)}
        pa.push(t,1,...A);pk.push(...LUZ[ns[i]]);px.push(0,0,0,0)}});
    const l={value:1};dados.lPortal=l;
    inst(new T.BoxGeometry(1,1,1),{aS:[4,a],aT:[2,b],aC:[3,k]},mat(`attribute vec4 aS;attribute vec2 aT;attribute vec3 aC;void main(){vec2 d=aS.zw-aS.xy;float L=length(d);d/=L;vec2 e=vec2(-d.y,d.x);float id=uT-aT.x,g=step(0.,id)*exp(-id*2.2),w=aT.y*(1.+1.6*g);vec2 q=mix(aS.xy,aS.zw,position.x+.5)+e*position.y*w*2.;q=(q-vec2(0.,${CY}.))*(1.+.12*step(0.,id)*(1.-exp(-id*4.)))+vec2(0.,${CY}.);vec3 p=vec3(q,-aT.x*${VEL}.+position.z*w*2.);vN=normal;vC=aC;vG=.18+g;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,FRAG(false),l));
    inst(new T.SphereGeometry(.55,14,10),{aN:[4,pa],aC:[3,pk],aX:[4,px]},ani(l,`float g=step(0.,id)*exp(-id*2.2);p*=1.+g;p+=vec3(aN.z,aN.w,-aN.x*${VEL}.);vG=.2+g;`,true));
    const tr=[],tk=[],tx=[];dados.batidas.forEach((t,i)=>{const um=(i-dados.fase)%4===0;tr.push(t,um?1:0,0,0);tk.push(.62,.68,.66);tx.push(0,0,0,0)}); // tempos no chão, o "1" mais largo
    inst(new T.BoxGeometry(1,.05,.12),{aN:[4,tr],aC:[3,tk],aX:[4,tx]},ani(l,`p.x*=mix(6.,10.5,vel);p.z*=mix(1.,2.2,vel);p+=vec3(0.,${CHAO}.+.04,-aN.x*${VEL}.);vG=step(0.,id)*exp(-max(0.,id)*6.)*.6;`,false));
  }
  // o "agora": aro fino com as doze notas, que acendem com a harmonia
  const aro=new T.Group(),UA={value:1};{const m=mat(`void main(){vec4 q=modelMatrix*vec4(position,1.);vN=normal;vC=vec3(.8,.86,.83);vG=.05;vP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,FRAG(true),UA);aro.add(new T.Mesh(new T.TorusGeometry(11.6,.035,6,120),m));
    aro.userData=LUZ.map((c,i)=>{const o=new T.Mesh(new T.SphereGeometry(.2,12,8),mat(`uniform vec3 uK;uniform float uE;void main(){vec4 q=modelMatrix*vec4(position*(1.+uE*1.6),1.);vN=normal;vC=uK;vG=.1+uE;vP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,FRAG(true),UA,{u:{uK:{value:new T.Vector3(...c)},uE:{value:0}}}));const p=noAro(i,11.6);o.position.set(p[0],p[1]-CY,0);aro.add(o);return o});aro.position.y=CY;cena.add(aro)}

  const POSE=[[0,7.4,17,0,6.2,0],[-4.5,-1.6,14,1.5,6.5,-.05],[7.5,13.5,19,-1.5,4.2,.05],[1.5,5.2,11,0,7,0],[-9,8.5,15,3,5,.06],[4,-.8,16,-1,7.5,-.04]];
  let foco=[0,0],suav=[0,0];addEventListener('pointermove',e=>{foco=[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5]});
  const busca=(l,t)=>{let a=0,b=l.length;while(a<b){const m=a+b>>1;(l[m][0]??l[m])<=t?a=m+1:b=m}return a-1},v3=new T.Vector3();
  let hor=[.1,.2,.2],zen=[.02,.05,.06],primeiro=true,antT=0;
  return {ok:true,cv,
    monta(C,dur,mapa,id){
      if(mundo){cena.remove(mundo);mundo.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});U.uForca.value?.dispose()}
      mundo=new T.Group();dados={ataques:{},notas:{},linhas:{},dur,id,cordas:id==='vivaldi',...mapa};U.uDur.value=dur;primeiro=true;
      const n=Math.min(4096,Math.floor(dur*5)),f=new Uint8Array(n);let mx=1;const s=[...Array(n)].map((_,i)=>{let a=0;for(let j=0;j<8;j++)for(const c of C)a+=(c.env[Math.floor((i+j-3)/n*c.env.length)]||0)*(c.camada?.3:1);mx=Math.max(mx,a);return a});for(let i=0;i<n;i++)f[i]=s[i]/mx*255;
      const tx=new T.DataTexture(f,n,1,T.RedFormat);tx.minFilter=tx.magFilter=T.LinearFilter;tx.unpackAlignment=1;tx.needsUpdate=true;U.uForca.value=tx;
      for(const c of C){c._l={value:1};c._cab=c._eixo=null;c._o=null;c.ev=(dados.notas[c.id]||dados.ataques[c.id]||null);const k=CORPO[c.id];if(k)CORPOS[k](c,c._l,k)}
      if(dados.acordes)portais();aro.visible=!!dados.acordes;cena.add(mundo);dados.poses=dados.partes&&dados.partes.length>2?dados.partes:[...Array(Math.ceil(dur/21))].map((_,i)=>[i*21,i]);
    },
    mede(w,h){R.setSize(w,h,false);comp.setSize(w,h);brilho.resolution.set(w/2,h/2);cam.aspect=w/h},
    desenha(C,t,rel,claro,dt,soa,zoom,calmo){
      if(!mundo)return{};U.uT.value=t;U.uRel.value=rel%1000;U.uClaro.value=claro;const salto=Math.abs(t-antT)>.5||primeiro;antT=t;const m=1-Math.exp(-dt*(salto?60:2.6));
      // atmosfera: a cor do ar é a do acorde; na mata, amanhece; na cidade, entardece
      let ac=null,cor;if(dados.acordes){const i=busca(dados.acordes,t+.02);ac=dados.acordes[Math.max(0,i)][1];cor=corAcorde(ac)}else cor=dados.id==='cidade'?mixv([.95,.55,.28],[.45,.35,.6],sua(t/dados.dur)):(x=>x<.5?mixv([.05,.42,.50],[.62,.42,.72],sua(x*2)):mixv([.62,.42,.72],[1.1,.66,.34],sua(x*2-1)))(t/dados.dur);
      const H=claro?mixv([.95,.94,.89],cor,.34):cor.map((v,i)=>v*(dados.acordes?.33:.52)+[.035,.06,.075][i]),Z=claro?mixv([.60,.76,.80],cor,.16):cor.map((v,i)=>v*(dados.acordes?.045:.11)+[.022,.045,.062][i]);
      hor=mixv(hor,H,primeiro?1:m);zen=mixv(zen,Z,primeiro?1:m);U.uH.value.set(...hor);U.uZ.value.set(...zen);U.uSol.value=dados.croma?1:0;
      if(dados.croma){const q=dados.croma[Math.min(dados.croma.length-1,Math.floor(t*dados.cromaHz))],mx=Math.max(...q,1);for(let i=0;i<12;i++)U.uCroma.value[i]=mix(U.uCroma.value[i],(q[i]/mx)**2,Math.min(1,dt*9));aro.userData.forEach((o,i)=>o.material.uniforms.uE.value=U.uCroma.value[i]**2*.8)}
      for(const c of C){if(!c._l)continue;c._l.value=mix(c._l.value,soa(c)?1:0,Math.min(1,dt*7));c._cab?.(t)}
      if(dados.lPortal)dados.lPortal.value=mix(dados.lPortal.value,C.every(soa)?1:.45,Math.min(1,dt*7));
      // câmera: muda de lugar quando a música muda de parte
      const pi=Math.max(0,busca(dados.poses,t)),P=dados.poses,a=POSE[(P[Math.max(0,pi-1)][1])%POSE.length],b=POSE[P[pi][1]%POSE.length],k=pi?sua((t-P[pi][0])/3.2):1,p=mixv(a,b,k);
      suav=mixv(suav,calmo?[0,0]:foco,Math.min(1,dt*3));let soco=0;const bu=C.find(c=>c.id==='bumbo');if(bu&&bu.ev&&soa(bu)&&!calmo){const i=busca(bu.ev,t);if(i>=0)soco=Math.exp(-(t-bu.ev[i][0])*9)*bu.ev[i][1]}
      const z=-t*VEL,s=calmo?0:1,ap=cam.aspect<1.2?1.35:1;cam.position.set(p[0]+suav[0]*9+s*.7*Math.sin(rel*.23),Math.max(CHAO+1.4,p[1]-suav[1]*6+s*.4*Math.sin(rel*.31)),z+p[2]*zoom*ap);
      cam.up.set(Math.sin(p[5]*s+suav[0]*.06),Math.cos(p[5]*s),0);cam.lookAt(p[3],p[4],z-26);cam.fov=62-soco*1.6;cam.updateProjectionMatrix();cam.updateMatrixWorld();
      ceu.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);chao.material.uniforms.uO.value.set(0,Math.round((z-110)/2)*2);aro.position.z=z;
      brilho.strength=claro?.10:.34;brilho.threshold=claro?.97:.72;comp.render(dt);primeiro=false;
      // onde escrever o nome de cada um
      for(const c of C){let q=null,viva=0;const co=CORPO[c.id];
        if(c._eixo){const e=c._eixo[Math.min(c._eixo.length-1,Math.floor(t*25))];q=[e[0],e[1]+(c._rio?.9:1.1),z];viva=e[2]>0?1:0}
        else if(c.ev&&c.ev.length){const i=busca(c.ev,t);if(i>=0){const e=c.ev[i],id=t-e[0];if(dados.notas[c.id]){viva=id<e[1]+.35?1:0;const an=(e[2]%12)/12*TAU,r=mix(6.4,10.3,lim((e[2]-34)/58));q=[Math.sin(an)*r,CY+Math.cos(an)*r+.9,z]}else viva=id<.9?1:0}}
        else viva=(c.env[Math.min(c.env.length-1,Math.floor(t*10))]||0)>70?1:0;
        const fx={cupula:[-6.6,CHAO+2.6],pilar:[c.id==='estalos'?8.5:12.6,CHAO+5],prato:[-7.5,17.2],pratinho:[4.5,16.6],enxame:c.id==='brilho'?[0,18.5]:c.id==='zumbido'?[-6,5]:[8,14],gota:[2.2,CHAO+1.4],orbe:c.id==='pios'?[-1,15.6]:[-9.5,7.6],capim:[-13,1.4],fio:[c.id==='fio'?-10:10,14.4],cordas:[11.6,8],arvores:[-17,9],predios:[17,9],sino:[0,18],sininho:[5,14.6]}[co];
        if(!q)q=fx?[fx[0],fx[1],z]:[0,CY,z];v3.set(...q).project(cam);const f=!c._o||salto?1:Math.min(1,dt*6),n=[lim(v3.x*.5+.5,.04,.96),lim(.5-v3.y*.5,.05,.93)];c._o=c._o?mixv(c._o,n,f):n;c.sx=c._o[0];c.sy=c._o[1];c.viva=mix(c.viva??0,viva,Math.min(1,dt*(viva?12:2.5)))}
      const pt=dados.partes?dados.partes[Math.max(0,busca(dados.partes,t))][1]:null;return{acorde:ac,cor:ac===null?null:corAcorde(ac),parte:pt};
    }};
}
export default cv=>{try{return faz(cv)}catch(e){console.error('viagem',e);return{ok:false}}};
