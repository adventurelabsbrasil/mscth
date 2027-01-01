// desenho do acorde em 3D (WebGL 2): a curva é calculada na placa de vídeo, com brilho somado. a conta mora em acorde3d.js
// uso: const d = acorde3dDesenho(canvas); se não for null, d(acorde, {t, rastro, ligadas, cores, giro, inclina, forca, som}) a cada quadro
// ligadas: 0 a 1 por nota; entre os dois a forma está nascendo (linha, figura plana, objeto)
// som: 0 a 1, quanto o acorde está soando; em 0 o ponto que corre some
const ACORDE3D_LENTO = Acorde3D.LENTO; // o ponto que corre e a forma que escorrega usam o mesmo fator
function acorde3dDesenho(cv){
  const gl = cv.getContext('webgl2', {antialias: false, alpha: false});
  if(!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const V = 2 * Math.PI;
  const LINHA = `#version 300 es
uniform vec4 taxa,fase,lig;uniform vec3 dir[4],cn[4];uniform float U,N,morre,esp,gan,cab,som;uniform vec2 rot,px;out vec3 cor;out float lado;
vec3 P(float u){vec4 v=lig*sin(taxa*u+fase)*exp(-morre*u/U);return dir[0]*v.x+dir[1]*v.y+dir[2]*v.z+dir[3]*v.w;}
vec4 tela(vec3 p){float a=cos(rot.x),b=sin(rot.x),c=cos(rot.y),d=sin(rot.y);p=vec3(a*p.x+b*p.z,p.y,-b*p.x+a*p.z);p=vec3(p.x,c*p.y-d*p.z,d*p.y+c*p.z);return vec4(p.xy*2.3,0.,4.6-p.z);}
void main(){int q=gl_VertexID;float i=float(gl_InstanceID),e=(q==1||q==2||q==4)?1.:0.,l=(q==2||q==4||q==5)?1.:-1.,u=(i+e)/N*U,h=.5*U/N;
 // direção medida no próprio ponto: trechos vizinhos dividem a mesma borda e a curva não serrilha nem fica com furos de um pixel
 vec4 a=tela(P(u-h)),b=tela(P(u+h)),m=tela(P(u));vec2 s=(b.xy/b.w-a.xy/a.w)*px;float L=length(s);s=L>1e-4?s/L:vec2(1,0);
 gl_Position=vec4(m.xy/m.w+vec2(-s.y,s.x)*l*esp*4.6/m.w*5./px,0,1);lado=l*2.5;
 // cor: a nota que mais move o ponto naquele instante
 vec4 v=abs(cos(taxa*u+fase))*lig;v=v*v+1e-4*lig;cor=(cn[0]*v.x+cn[1]*v.y+cn[2]*v.z+cn[3]*v.w)/(v.x+v.y+v.z+v.w+1e-5);
 cor*=gan*pow(4.6/m.w,3.)*(1.+5.*som*exp(-mod(cab-u,U)*taxa.x*.55));}`, // mais perto = mais claro; o clarão é o ponto que corre, e só existe com som
  LUZ = `#version 300 es
precision highp float;in vec3 cor;in float lado;out vec4 o;void main(){o=vec4(cor*exp(-lado*lado*1.1),1);}`,
  QUADRO = `#version 300 es
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0,1);}`,
  BORRA = `#version 300 es
precision highp float;uniform sampler2D T;uniform vec2 d,S;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/S;vec3 c=vec3(0);float w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/18.);c+=g*texture(T,u+d*float(i)).rgb;w+=g;}o=vec4(c/w,1);}`,
  FIM = `#version 300 es
precision highp float;uniform sampler2D T,B1,B2;uniform vec2 S;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/S;vec3 c=1.-exp(-texture(T,u).rgb-.33*texture(B1,u).rgb-.54*texture(B2,u).rgb);o=vec4(pow(c+vec3(.0016,.0016,.002),vec3(1./2.1)),1);}`;
  const prog = (v, f) => { const p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); });
    gl.linkProgram(p); const c = {}; return {p, ok: gl.getProgramParameter(p, gl.LINK_STATUS), u: n => n in c ? c[n] : (c[n] = gl.getUniformLocation(p, n))}; };
  const alvo = n => { const w = cv.width >> n, h = cv.height >> n, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f, w, h}; };
  let PL, PB, PF, al;
  const prepara = () => { PL = prog(LINHA, LUZ); PB = prog(QUADRO, BORRA); PF = prog(QUADRO, FIM); gl.bindVertexArray(gl.createVertexArray()); al = [0, 2, 2, 4, 4].map(alvo); return PL.ok && PB.ok && PF.ok; };
  if(!prepara()) return null;
  // o navegador pode tirar a placa de vídeo da página (muitas abas, economia): refaz tudo quando ela volta
  cv.addEventListener('webglcontextlost', e => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => { gl.getExtension('EXT_color_buffer_float'); prepara(); });
  const borra = (de, a, b) => { gl.useProgram(PB.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(PB.u('T'), 0);
    [[de, a, [1 / a.w, 0]], [a, b, [0, 1 / a.h]]].forEach(([o, d, v]) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.uniform2f(PB.u('S'), d.w, d.h); gl.uniform2f(PB.u('d'), v[0], v[1]); gl.drawArrays(gl.TRIANGLES, 0, 3); }); };
  const q4 = a => a.concat([0, 0, 0, 0]).slice(0, 4);
  return (ac, o) => {
    if(gl.isContextLost()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, al[0].f); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const q = Acorde3D.instante(ac, o.t, o.rastro), U = q.U, taxa = q.taxa, N = Math.ceil(taxa[taxa.length - 1] * U / V * 72), u = PL.u;
    gl.useProgram(PL.p); gl.uniform4fv(u('taxa'), q4(taxa)); gl.uniform4fv(u('fase'), q4(q.fase)); gl.uniform4fv(u('lig'), q4(ac.p.map((_, i) => +o.ligadas[i])));
    gl.uniform3fv(u('dir'), Acorde3D.direcoes(ac.p.length).flat()); gl.uniform3fv(u('cn'), [0, 1, 2, 3].flatMap(i => o.cores[i] ? o.cores[i].map(x => Math.pow(x, 2.1)) : [0, 0, 0]));
    gl.uniform1f(u('U'), U); gl.uniform1f(u('N'), N); gl.uniform1f(u('morre'), q.morre); gl.uniform2f(u('px'), cv.width, cv.height); gl.uniform2f(u('rot'), o.giro, o.inclina);
    gl.uniform1f(u('esp'), cv.width / 720 * (o.rastro ? 1.2 : 1.6)); gl.uniform1f(u('gan'), (o.forca || 1) * (o.rastro ? .5 : ac.voltas > 1 ? .6 : 1.25)); gl.uniform1f(u('cab'), q.u); gl.uniform1f(u('som'), o.som === undefined ? 1 : o.som);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, N); gl.disable(gl.BLEND);
    borra(al[0], al[1], al[2]); borra(al[2], al[3], al[4]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(PF.p);
    [['T', 0], ['B1', 2], ['B2', 4]].forEach(([n, k], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, al[k].t); gl.uniform1i(PF.u(n), i); });
    gl.uniform2f(PF.u('S'), cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// a conta do instante em 2D: a orientação (o empurrão de cada nota, um emendado no outro, até o ponto claro) e a onda de cada nota
// acorde3dPainel(canvas, acorde, {t, rastro, ligadas, cores, nomes, giro, inclina, som})
function acorde3dPainel(cv, ac, o){
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if(!W || !H) return;
  if(cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.fonte = getComputedStyle(cv).fontFamily; }
  const g = cv.getContext('2d'), n = ac.p.length, q = Acorde3D.instante(ac, o.t, o.rastro), lig = o.ligadas, v = Acorde3D.empurra(q, q.u).map((x, i) => x * lig[i]);
  const num = (x, c) => (x < 0 ? '−' : '+') + Math.abs(x).toFixed(c).replace('.', ','), br = (x, c) => x.toFixed(c).replace('.', ',');
  const cor = (i, a) => 'rgba(' + o.cores[i].map(x => Math.round(255 * (.3 + .7 * x))).join() + ',' + a + ')', vivo = .5 + .5 * o.som;
  const txt = (s, x, y, c, al, tam) => { g.font = '600 ' + (tam || 11) + 'px ' + cv.fonte; g.fillStyle = c; g.textAlign = al || 'left'; g.fillText(s, x, y); };
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#050506'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.lineCap = g.lineJoin = 'round';
  const CINZA = '#9a9a94', CLARO = '#e9e8e2', rodape = 40, linha = Math.min(52, (H - rodape) * .13), topo = H - rodape - linha * n, cx = W / 2, cy = 24 + (topo - 24) / 2, R = Math.min(W / 2 - 30, (topo - 24) / 2) * 1.25;
  txt('orientação', 10, 14, CINZA); txt('o empurrão de cada nota', W - 10, 14, CINZA, 'right', 10);
  const D = Acorde3D.direcoes(n), tela = p => { const s = Acorde3D.projeta(p, o.giro, o.inclina); return [cx + s[0] * R, cy - s[1] * R]; }, traco = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  for(let i = 0; i < n; i++){ // o trilho de cada nota
    g.strokeStyle = cor(i, .12 + .25 * lig[i]); g.lineWidth = 1; traco(tela(D[i].map(x => -x)), tela(D[i]));
    const t = tela(D[i].map(x => x * 1.17)); txt(o.nomes[i].split(' ')[0], t[0], t[1], cor(i, .35 + .65 * lig[i]), 'center');
  }
  let p = [0, 0, 0];
  for(let i = 0; i < n; i++) if(lig[i] > .01){ // os empurrões emendados
    const a = tela(p); p = p.map((x, e) => x + v[i] * D[i][e]); const b = tela(p), L = Math.hypot(b[0] - a[0], b[1] - a[1]); g.strokeStyle = g.fillStyle = cor(i, vivo); g.lineWidth = 2.5; traco(a, b);
    if(L > 9){ const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - ux * 8 - uy * 4, b[1] - uy * 8 + ux * 4); g.lineTo(b[0] - ux * 8 + uy * 4, b[1] - uy * 8 - ux * 4); g.fill(); }
  }
  const soou = lig.some(x => x > .01), fim = tela(p);
  if(soou){ g.fillStyle = 'rgba(255,255,255,' + .22 * o.som + ')'; g.beginPath(); g.arc(fim[0], fim[1], 9, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,' + vivo + ')'; g.beginPath(); g.arc(fim[0], fim[1], 3.5, 0, 7); g.fill(); }
  const x0 = 76, x1 = W - 58, janela = 4 * Math.PI / ac.p[0]; // as últimas duas vibrações da nota grave; "agora" é a borda direita
  for(let i = 0; i < n; i++){
    const y = topo + linha * (i + .5), a = linha * .36, quase = .35 + .65 * lig[i];
    g.strokeStyle = '#26262a'; g.lineWidth = 1; traco([x0, y], [x1, y]);
    g.fillStyle = cor(i, quase); g.beginPath(); g.arc(13, y - 7, 4, 0, 7); g.fill(); txt(o.nomes[i].split(' ')[0], 23, y - 7, lig[i] > .5 ? CLARO : CINZA, 'left', 12); txt(br(ac.f[i], 1) + ' Hz', 9, y + 9, CINZA, 'left', 10);
    if(lig[i] > .01){
      g.strokeStyle = cor(i, vivo); g.lineWidth = 1.6; g.beginPath();
      for(let x = x0; x <= x1; x++){ const u = q.u - janela * (x1 - x) / (x1 - x0), s = Acorde3D.empurra(q, u)[i] * lig[i]; g.lineTo(x, y - s * a); }
      g.stroke(); g.fillStyle = 'rgba(255,255,255,' + vivo + ')'; g.beginPath(); g.arc(x1, y - v[i] * a, 3, 0, 7); g.fill();
    }
    txt(lig[i] > .01 ? num(v[i], 2) : '·', W - 9, y, lig[i] > .5 ? CLARO : CINZA, 'right', 12);
  }
  const s = Acorde3D.soma(v), yr = H - rodape; g.strokeStyle = '#26262a'; g.lineWidth = 1; traco([8, yr], [W - 8, yr]);
  txt('soma', 9, yr + 12, CINZA); txt(soou ? s.map((x, e) => 'xyz'[e] + ' ' + num(x, 2)).join('  ') : '·', W - 9, yr + 12, CLARO, 'right');
  txt('instante', 9, yr + 28, CINZA); txt(soou ? br(q.ms, 1) + ' de ' + br(q.voltaMs, 1) + ' ms' : '·', W - 9, yr + 28, CLARO, 'right');
}
