// piano sobre a mesa · núcleo puro (sem DOM). Finge-se tocar numa mesa; a câmera lê cada dedo.
//
// Toque: a ponta do dedo desce em relação ao nó (articulação da base) mais do que na postura de repouso, e desce rápido.
//   O repouso de cada dedo é aprendido devagar enquanto ele não toca (a mão muda de postura sem disparar nada).
// Tecla: a posição da ponta na largura do teclado escolhe a branca; a "frente" (o dedo mais pra dentro da mesa) escolhe a
//   preta. Na câmera de notebook, de frente, ir pra frente = descer na imagem; com o celular por cima, = subir.
// Pedal: baixar a cabeça abaixa o pedal (como o pé), levantar solta; com histerese.

const PONTAS = [4, 8, 12, 16, 20], BASES = [2, 5, 9, 13, 17];
const PRETA = [false, true, false, true, false, false, true, false, true, false, true, false];
const modM = (n, m) => ((n % m) + m) % m;

// teclado de `oitavas` a partir de `inicio` (midi de um dó), em 0..1 na largura
function tecladoMesa(inicio, oitavas){
  const brancas = [], pretas = [];
  for(let m = inicio; m <= inicio + 12 * oitavas; m++) (PRETA[modM(m, 12)] ? pretas : brancas).push(m);
  const w = 1 / brancas.length;
  const xB = m => brancas.indexOf(m) * w;
  const ps = pretas.map(m => ({m, x0: xB(m - 1) + w * 0.68, x1: xB(m - 1) + w * 1.32}));
  return {inicio, oitavas, brancas, pretas: ps, w};
}
// tecla sob u (0..1 na largura); `frente` = o dedo está na zona das pretas
function teclaEm(kb, u, frente){
  if(u < 0 || u > 1) return null;
  if(frente){ const p = kb.pretas.find(q => u >= q.x0 && u <= q.x1); if(p) return p.m; }
  return kb.brancas[Math.min(kb.brancas.length - 1, Math.floor(u / kb.w))];
}

// detector de toque de um dedo. Entra: profundidade relativa (ponta − base, em tamanhos de mão; maior = mais dobrado
// pra baixo) e o tempo em ms. Sai: {toque: força 0..1} no quadro do ataque, {solta: true} quando o dedo volta.
function dedo(opts){
  const o = Object.assign({fundo: 0.11, vel: 0.9, volta: 0.45, aprende: 900}, opts || {});
  let base = null, ant = null, tAnt = null, v = 0, baixo = false;
  const f = function(prof, t){
    if(base === null){ base = prof; ant = prof; tAnt = t; return {}; }
    const dt = Math.max(1, t - tAnt) / 1000;
    const vi = (prof - ant) / dt; v += 0.5 * (vi - v);
    ant = prof; tAnt = t;
    const d = prof - base;
    if(!baixo){
      if(d > o.fundo && v > o.vel){ baixo = true; return {toque: Math.max(0.15, Math.min(1, (v - o.vel) / (o.vel * 3) + 0.35)), d}; }
      // repouso: só aprende parado ou subindo devagar, nunca no meio de uma descida
      if(v < o.vel * 0.5){ const a = Math.min(1, dt * 1000 / o.aprende); base += a * (prof - base); }
      return {d};
    }
    if(d < o.fundo * o.volta){ baixo = false; return {solta: true, d}; }
    return {d, segurando: true};
  };
  f.ajusta = novo => Object.assign(o, novo);
  f.zera = () => { base = null; baixo = false; v = 0; };
  f.estado = () => ({base, baixo, v});
  return f;
}

// num mesmo quadro, dedos vizinhos que descem juntos por arrasto: fica o que desceu mais; acorde de verdade (vários
// fundos) passa. `toques` = [{i, d, forca}] do mesmo quadro e da mesma mão
function filtraArrasto(toques, razao){
  razao = razao || 0.6;
  if(toques.length < 2) return toques;
  const max = Math.max(...toques.map(t => t.d));
  return toques.filter(t => t.d >= razao * max);
}

// o arrasto também chega atrasado: o vizinho cruza o limiar um ou dois quadros depois do dedo que tocou, e no mesmo
// quadro o filtro acima não o vê. Um por mão: guarda os toques recentes; o toque de um dedo ADJACENTE dentro de `janela`
// ms que desceu menos que `razao` × o fundo do recente é arrasto. Recebe [{i, d, forca}] e o tempo; devolve os que ficam.
function vizinhoNoTempo(opts){
  const o = Object.assign({janela: 150, razao: 0.6}, opts || {});
  let recentes = [];
  const f = function(toques, t){
    recentes = recentes.filter(r => t - r.t <= o.janela);
    const fica = toques.filter(tq => !recentes.some(r => r.t < t && Math.abs(r.i - tq.i) === 1 && tq.d < o.razao * r.d));
    for(const tq of fica) recentes.push({i: tq.i, d: tq.d, t});
    return fica;
  };
  f.ajusta = novo => Object.assign(o, novo);
  return f;
}

// profundidade de cada dedo a partir dos 21 pontos da mão (coordenadas de tela): + = ponta abaixo da base na imagem
function profundidades(pts, vista){
  const tam = Math.hypot(pts[9].x - pts[0].x, pts[9].y - pts[0].y) || 1;
  const sinal = vista === 'cima' ? -1 : 1;   // por cima, o dedo que desce na mesa "encurta" pra cima na imagem
  return PONTAS.map((p, k) => sinal * (pts[p].y - pts[BASES[k]].y) / tam);
}

// pedal pela cabeça: razão = (nariz − meio dos olhos) / distância entre os olhos; baixar a cabeça aumenta a razão.
// Aprende o neutro devagar com o pedal solto
function pedalCabeca(opts){
  const o = Object.assign({liga: 0.1, solta: 0.05, aprende: 2500}, opts || {});
  let neutro = null, on = false, tAnt = null;
  const f = function(razao, t){
    if(neutro === null){ neutro = razao; tAnt = t; return {on, d: 0}; }
    const dt = Math.max(1, t - tAnt); tAnt = t;
    const d = razao - neutro;
    if(!on && d > o.liga) on = true;
    else if(on && d < o.solta) on = false;
    // perto do neutro reaprende devagar; com a cabeça ACIMA do neutro (encostou na cadeira, endireitou) reaprende rápido,
    // senão o neutro fica preso lá embaixo e o pedal nunca mais liga
    if(!on && d < 0) neutro += Math.min(1, dt * 4 / o.aprende) * (razao - neutro);
    else if(!on && d < o.liga * 0.8) neutro += Math.min(1, dt / o.aprende) * (razao - neutro);
    return {on, d};
  };
  f.ajusta = novo => Object.assign(o, novo);
  f.zera = () => { neutro = null; on = false; };
  return f;
}
const razaoCabeca = (nariz, olhoE, olhoD) => {
  const meio = {x: (olhoE.x + olhoD.x) / 2, y: (olhoE.y + olhoD.y) / 2};
  return (nariz.y - meio.y) / (Math.hypot(olhoD.x - olhoE.x, olhoD.y - olhoE.y) || 1);
};

// calibração: com as mãos paradas na mesa, o teclado vai da ponta mais à esquerda à mais à direita (com folga de meia
// tecla de cada lado) e a linha da mesa é a mediana das pontas; o tamanho de mão médio dá a escala da zona das pretas
function calibra(amostras, folga){
  folga = folga === undefined ? 0.08 : folga;
  const xs = [], ys = [], tams = [];
  for(const maos of amostras) for(const pts of maos){
    PONTAS.forEach(p => { xs.push(pts[p].x); ys.push(pts[p].y); });
    tams.push(Math.hypot(pts[9].x - pts[0].x, pts[9].y - pts[0].y));
  }
  if(xs.length < 10) return null;
  const med = a => { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
  const x0 = Math.min(...xs), x1 = Math.max(...xs), larg = x1 - x0;
  return {x0: x0 - larg * folga, x1: x1 + larg * folga, linha: med(ys), mao: med(tams)};
}

// mão apoiada × mão no ar. A profundidade acima é só o dedo dobrando em relação ao nó: ela não sabe onde a mesa está,
// e um dedo que dobra rápido no ar dá o mesmo sinal de um toque. Por isso a calibração grava a postura da palma apoiada
// (na câmera crua, em pixels, sem giro) e cada quadro mede o quanto a mão saiu dela.
const PALMA = [0, 5, 9, 13, 17];   // pulso e os quatro nós da base
function palma(pts){
  const y = PALMA.reduce((s, i) => s + pts[i].y, 0) / PALMA.length, x = PALMA.reduce((s, i) => s + pts[i].x, 0) / PALMA.length;
  return {x, y, tam: Math.hypot(pts[9].x - pts[0].x, pts[9].y - pts[0].y) || 1};
}
// `maos` = lista de mãos (21 pontos cada), de vários quadros; mediana da altura e do tamanho da palma
function calibraPalma(maos){
  if(!maos || maos.length < 4) return null;
  const med = a => { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
  const ps = maos.map(palma);
  return {y: med(ps.map(p => p.y)), tam: med(ps.map(p => p.tam))};
}
// quanto a mão está acima da mesa, em tamanhos de mão (0 = apoiada; + = no ar). De frente (notebook), erguer a mão a faz
// subir na imagem; ir pra frente (pretas) a faz descer, e isso não conta como erguer. Por cima (celular), erguer
// aproxima a mão da câmera e ela cresce: o crescimento relativo vale em dobro pra ficar na mesma escala.
function altura(p, ref, vista){
  if(!ref) return 0;
  return vista === 'cima' ? Math.max(0, (p.tam / ref.tam - 1) * 2) : Math.max(0, (ref.y - p.y) / ref.tam);
}

// alguma ponta de dedo fora da imagem (normalizada 0..1)? O modelo inventa a posição do que não vê, e o "toque" vira ruído
function pontasFora(lm, borda){
  const b = borda == null ? 0.02 : borda;
  return PONTAS.some(i => lm[i].x < b || lm[i].x > 1 - b || lm[i].y < b || lm[i].y > 1 - b);
}

// quanto a mão AVANÇOU em direção à tela desde a palma calibrada, em tamanhos de mão (+ = pra frente, pras pretas).
// Mede pela palma, que fica na imagem mesmo quando as pontas chegam na borda. De frente (notebook), ir pra frente
// desce na imagem crua; por cima (celular atrás de você), sobe.
function avanco(p, ref, vista){
  if(!ref) return 0;
  return vista === 'cima' ? (ref.y - p.y) / ref.tam : (p.y - ref.y) / ref.tam;
}
// liga/desliga com folga, pra mão no limite não ficar trocando de fileira a cada quadro
function fileiraPretas(opts){
  const o = Object.assign({liga: 0.3, solta: 0.6}, opts || {});
  let on = false;
  const f = av => { if(!on && av > o.liga) on = true; else if(on && av < o.liga * o.solta) on = false; return on; };
  f.ajusta = novo => Object.assign(o, novo);
  return f;
}

// movimento da mão inteira (pela palma) e quadros com leitura impossível. Toque só vale com a mão PARADA há um tempo:
// levar a mão até a tecla mexe os dedos na imagem e dava toque falso. E um quadro em que a mão muda de tamanho de
// repente ou a palma salta é erro do modelo, não gesto.
// f(palma {x, y, tam}, t ms) → {v (tamanhos de mão por segundo), parado (ms parado), falha (quadro a ignorar)}
function movimento(opts){
  const o = Object.assign({vMax: 0.8, salto: 0.6, tamFaixa: 0.22}, opts || {});
  let ant = null, tam = null, v = 0, desde = null, seguidas = 0;
  const f = function(p, t){
    if(!ant){ ant = {x: p.x, y: p.y, t}; tam = p.tam; desde = t; return {v: 0, parado: 0, falha: false}; }
    const dt = Math.max(1, t - ant.t) / 1000, passo = Math.hypot(p.x - ant.x, p.y - ant.y) / tam;
    if(Math.abs(p.tam / tam - 1) > o.tamFaixa || passo > o.salto){
      // um quadro estranho é erro do modelo; três seguidos é a mão que mudou de lugar mesmo: aceita a posição nova
      if(++seguidas < 3) return {v, parado: 0, falha: true};
      ant = {x: p.x, y: p.y, t}; tam = p.tam; desde = t; seguidas = 0; return {v, parado: 0, falha: false};
    }
    seguidas = 0;
    tam += 0.1 * (p.tam - tam);
    v += 0.4 * (passo / dt - v);
    ant = {x: p.x, y: p.y, t};
    if(v > o.vMax) desde = t;
    return {v, parado: t - desde, falha: false};
  };
  f.ajusta = novo => Object.assign(o, novo);
  return f;
}

const MESA = {movimento, avanco, fileiraPretas, pontasFora, PONTAS, BASES, tecladoMesa, teclaEm, dedo, filtraArrasto, profundidades, pedalCabeca, razaoCabeca, calibra, palma, calibraPalma, altura, vizinhoNoTempo};
if(typeof module !== 'undefined') module.exports = MESA;
if(typeof window !== 'undefined') window.MESA = MESA;
