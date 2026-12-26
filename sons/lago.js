// Vista "No lago": cada canal é uma luz na água. A altura da água a uma distância r da luz é o som daquele canal
// há r/VEL segundos, então o lago inteiro é a memória dos últimos segundos, e a soma das ondas é a mistura.
const Lago=(()=>{
  const VEL=.42,JAN=7,NS=1024,MAX=16;
  const cv=document.querySelector('#lago'),gl=cv.getContext('webgl2',{antialias:false,alpha:false});
  if(!gl||!gl.getExtension('EXT_color_buffer_float')&&!gl)return{ok:false};
  const VS=`#version 300 es
  in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FS=`#version 300 es
  precision highp float;out vec4 o;
  uniform vec2 R;uniform vec3 C,F,U;uniform float K,T,dia,brisa;uniform int n;
  uniform vec4 P[${MAX}];uniform vec3 L[${MAX}];uniform sampler2D S;
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float ar(vec2 p){return vn(p*vec2(5.,9.)+vec2(T*.5,T*.3))*.6+vn(p*vec2(13.,22.)-vec2(T*.7,-T*.5))*.3+vn(p*vec2(31.,47.)+T*.9)*.12;}
  vec3 ceu(vec3 d){float a=clamp(d.y,0.,1.);
    vec3 noite=mix(vec3(.20,.17,.15),vec3(.012,.05,.066),pow(a,.40)),claro=mix(vec3(1.,.90,.78),vec3(.55,.70,.72),pow(a,.5));
    vec3 lua=normalize(vec3(.32,.62,-.72));float m=max(dot(d,lua),0.);
    return mix(noite,claro,dia)+mix(vec3(1.,.93,.80),vec3(1.),dia)*(pow(m,900.)*1.3+pow(m,60.)*.15+pow(m,9.)*.07);}
  void main(){
    vec2 uv=(gl_FragCoord.xy*2.-R)/R.y;vec3 d=normalize(F+K*(uv.x*vec3(1,0,0)+uv.y*U));
    vec2 p=(C-d*(C.y/d.y)).xz;vec2 g=vec2(0);vec3 luz=vec3(0);float px=length(C-vec3(p.x,0.,p.y));
    for(int i=0;i<n;i++){
      vec2 v=p-P[i].xy;float r=length(v)+1e-4,u=r/${(VEL*JAN).toFixed(3)},y=(float(i)+.5)/${MAX}.;
      float e=max(.006,px*.0011),q=e/${(VEL*JAN).toFixed(3)};
      vec4 a=texture(S,vec2(u,y));float s1=texture(S,vec2(u+q,y)).r,s0=texture(S,vec2(max(u-q,0.),y)).r;
      float at=smoothstep(1.,.25,u)*exp(-r*1.15)/(1.+r*.8);
      g+=(s1-s0)/(2.*e)*at*smoothstep(0.,.05,r)*v/r*P[i].z;
      float agora=texture(S,vec2(.004,y)).g;
      luz+=L[i]*(at*P[i].z*(pow(max(a.r,0.),1.6)*1.15+a.g*.05)+exp(-r*r*1500.)*(.45+1.8*agora)*P[i].w+agora*.055/(r*r*6.+.16)*P[i].w);
    }
    float E=.012,b0=ar(p);g+=vec2(ar(p+vec2(E,0))-b0,ar(p+vec2(0,E))-b0)/E*(.010+.085*brisa);
    vec3 N=normalize(vec3(-g.x*.075,1.,-g.y*.075)),V=-d;float f=.03+.97*pow(1.-max(dot(N,V),0.),5.);
    vec3 r=reflect(d,N);r.y=abs(r.y);
    vec3 fundo=mix(vec3(.010,.040,.052),vec3(.50,.655,.645),dia);
    vec3 c=fundo+ceu(r)*mix(.55+f,.30+f,dia)*mix(1.,.8,dia);
    c=mix(c+luz*1.15,mix(c,luz/(max(max(luz.r,luz.g),luz.b)+1e-3)*.62,clamp(max(max(luz.r,luz.g),luz.b)*1.5,0.,.92)),dia);
    vec2 w=gl_FragCoord.xy/R-.5;c*=1.-dot(w,w)*mix(.55,.12,dia);
    c=mix(c/(1.+max(c-.75,0.)),c,dia*.0);
    o=vec4(pow(max(c,0.),vec3(.92))+(h21(gl_FragCoord.xy)-.5)/255.,1.);
  }`;
  const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  const pr=gl.createProgram();gl.attachShader(pr,mk(gl.VERTEX_SHADER,VS));gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const la=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(la);gl.vertexAttribPointer(la,2,gl.FLOAT,false,0,0);
  const un={};for(const k of ['R','C','F','U','K','T','dia','brisa','n','P','L','S'])un[k]=gl.getUniformLocation(pr,k);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RG16F,NS,MAX,0,gl.RG,gl.FLOAT,null);
  for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  const dado=new Float32Array(NS*MAX*2),pos=new Float32Array(MAX*4),cores=new Float32Array(MAX*3);
  // onda de cada canal, 100 amostras por segundo: tamanho = volume, aperto = altura do som
  function prepara(c,dur){
    const n=Math.floor(dur*100),e=new Float32Array(n),o=new Float32Array(n),W=c.lw,H=c.lh,col=new Float32Array(W);
    for(let y=0;y<H;y++)for(let x=0,i=y*W;x<W;x++,i++){const v=c.lum[i];col[x]+=v*v}
    for(let x=0;x<W;x++)col[x]=Math.sqrt(col[x]/H)/255;
    const ref=Float32Array.from(col).sort()[Math.floor(W*.985)]||1;let ant=0;
    for(let i=0;i<n;i++){const v=Math.min(1,col[Math.min(W-1,Math.floor(i*W/n))]/ref)**1.05;ant=Math.max(v,ant*.955);e[i]=ant}
    let f=Math.sqrt(c.lo*c.hi),fase=0,baixo=true;
    for(let i=0;i<n;i++){const h=Math.abs(c.hz[Math.min(c.hz.length-1,Math.floor(i/10))]||0);if(h)f+=(h-f)*.12;
      if(e[i]<.16)baixo=true;else if(baixo&&e[i]>.3){fase=0;baixo=false} // ataque nasce sempre como crista
      const u=Math.max(0,Math.min(1,Math.log2(f/40)/Math.log2(400)));fase+=(1.1+6.2*u)/100*Math.PI*2;o[i]=Math.cos(fase)*e[i]}
    c.onda=o;c.forca=e;
  }
  let cam={};
  function camera(asp,zoom){const z=zoom*(asp<1.2?1.35:1),C=[0,3.75*z,3.55*z],A=[0,0,-.02],d=[0,A[1]-C[1],A[2]-C[2]],m=Math.hypot(...d),F=d.map(v=>v/m),U=[0,-F[2],F[1]];
    cam={C,F,U:[0,Math.abs(F[2]),F[1]],K:.285,asp}}
  function projeta(x,z){const v=[x-cam.C[0],-cam.C[1],z-cam.C[2]],p=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],w=p(v,cam.F);return[(v[0]/w/cam.K/cam.asp+1)/2,(1-p(v,cam.U)/w/cam.K)/2]}
  // do grave (esquerda) ao agudo (direita), em fileiras de profundidade alternada; o "resto" não tem luz: é a brisa
  function arruma(C,asp){const fz=C.filter(c=>!c.vento).reverse(),n=fz.length,m=Math.min(1.55,asp*.80),pr=n>8?[.50,-.40,.08,-.82]:[.38,-.42,.12,-.62];
    fz.forEach((c,i)=>{const z=pr[i%pr.length];c.lx=(n>1?i/(n-1)*2-1:0)*m*(1-z*.16);c.lz=z});
    C.filter(c=>c.vento).forEach(c=>{c.lx=0;c.lz=-1.22})}
  function desenha(C,t,rel,claro,zoom,liga){
    const w=cv.width,h=cv.height,asp=w/h;camera(asp,zoom);arruma(C,asp);gl.viewport(0,0,w,h);let k=0,brisa=0;
    for(const c of C){if(!c.onda)continue;c.vol=(c.vol??1)+((liga(c)?1:0)-(c.vol??1))*.08;
      const T=c.onda.length;
      if(c.vento){brisa+=(c.forca[Math.max(0,Math.min(T-1,Math.floor(t*100)))]||0)*c.vol;continue}
      for(let j=0;j<NS;j++){const q=(t-j*JAN/NS)*100,i=Math.floor(q),f=q-i,o=(k*NS+j)*2;if(i<0||i+1>=T){dado[o]=dado[o+1]=0;continue}
        dado[o]=c.onda[i]*(1-f)+c.onda[i+1]*f;dado[o+1]=c.forca[i]*(1-f)+c.forca[i+1]*f}
      const [r,g,b]=[1,3,5].map(i=>(parseInt(c.cor.substr(i,2),16)/255)**1.5);cores.set([r,g,b],k*3);pos.set([c.lx,c.lz,(c.camada?.35:1)*c.vol,.25+.75*c.vol],k*4);k++}
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,NS,MAX,gl.RG,gl.FLOAT,dado);
    gl.uniform2f(un.R,w,h);gl.uniform3f(un.C,...cam.C);gl.uniform3f(un.F,...cam.F);gl.uniform3f(un.U,...cam.U);gl.uniform1f(un.K,cam.K);gl.uniform1f(un.T,rel);gl.uniform1f(un.dia,claro);gl.uniform1f(un.brisa,brisa);
    gl.uniform1i(un.n,k);gl.uniform4fv(un.P,pos);gl.uniform3fv(un.L,cores);gl.drawArrays(gl.TRIANGLES,0,3);
    for(const c of C)[c.sx,c.sy]=projeta(c.lx,c.lz);
  }
  return{ok:true,cv,prepara,desenha};
})();
