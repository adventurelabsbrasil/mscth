// desenho sonoro · coreografia: o caminho inverso. Pega uma música (MIDI) e calcula os gestos que a tocariam pela câmera:
//   cabeça  num leque lateral = a gravitação tonal. Centro = tônica (casa); inclinar à esquerda = subdominante (IV, ii);
//           à direita = dominante (V, V7, vii°). Quanto mais tenso o acorde, mais longe do centro. O baixo e o acorde
//           soam sozinhos quando a cabeça chega na região.
//   mãos    as duas livres na melodia, num teclado de piano horizontal (tecla preta = mão mais alta), tocando por golpe.
//           Quem toca cada nota sai de uma busca do caminho mais barato (distância, velocidade, golpes por segundo,
//           mãos cruzadas), e as métricas dizem se o gesto é viável.
// Sem DOM: roda na página e no Node (testes).

const modC = (n, m) => ((n % m) + m) % m;
const NOME_SUST = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const NOME_BEMOL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

// ---------- acordes a partir das notas ----------
// agrupa notas da harmonia em "golpes": nova célula quando há pausa (> gap) ou a célula passa de `span` tempos
function celulas(notas, gap, span){
  gap = gap || 0.3; span = span || 1.5;
  const ns = notas.slice().sort((a, b) => a.s - b.s), out = [];
  let cur = null, fimAnt = -1e9;
  for(const n of ns){
    if(!cur || n.s - cur.s0 >= span || n.s - fimAnt > gap){ cur = {s0: n.s, notas: []}; out.push(cur); }
    cur.notas.push(n); fimAnt = Math.max(n.s, fimAnt);
  }
  return out;
}

const MOLDES = [
  {q: 'maj', iv: [0, 4, 7]}, {q: 'min', iv: [0, 3, 7]}, {q: 'dim', iv: [0, 3, 6]}, {q: 'dom', iv: [0, 4, 7, 10]},
];
// escolhe o acorde que melhor explica as notas: harmonia pesa 1, o baixo mais 1 se for a fundamental, a melodia 0.35;
// nota fora do acorde desconta. Empate: o que é do tom.
function reconhece(harm, mel, key){
  const peso = new Array(12).fill(0);
  harm.forEach(n => { peso[modC(n.m, 12)] += 1; });
  (mel || []).forEach(n => { peso[modC(n.m, 12)] += 0.35; });
  const graveM = harm.length ? Math.min(...harm.map(n => n.m)) : null;
  const escala = new Set(escalaDoTom(key));
  let melhor = null;
  for(let r = 0; r < 12; r++) for(const md of MOLDES){
    const pcs = md.iv.map(i => modC(r + i, 12));
    let sc = 0;
    for(let pc = 0; pc < 12; pc++) sc += pcs.includes(pc) ? peso[pc] : -0.5 * peso[pc];
    if(graveM !== null && modC(graveM, 12) === r) sc += 1;
    if(md.q === 'dom') sc -= 0.3 + (peso[modC(r + 10, 12)] < 0.6 ? 2 : 0);   // sétima só se ela soa de verdade
    if(pcs.every(pc => escala.has(pc))) sc += 0.2;
    if(!escala.has(r)) sc -= 0.8;   // fundamental fora do tom só quando as notas insistem
    if(!melhor || sc > melhor.sc + 1e-9) melhor = {root: r, q: md.q, pcs, sc};
  }
  return melhor;
}

function escalaDoTom(key){
  const iv = key.mode === 'menor' ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11];   // menor: natural + sensível
  return iv.map(i => modC(key.tonic + i, 12));
}

function nomeAcorde(a, key){
  const tab = key && key.bemol ? NOME_BEMOL : NOME_SUST;
  return tab[a.root] + ({maj: '', min: 'm', dim: '°', dom: '7'}[a.q] || '');
}

// linha do tempo dos acordes (em tempos): [{s0, s1, root, q, pcs, nome}], acordes iguais seguidos se juntam
function acordes(harmonia, melodia, key, fim){
  const cs = celulas(harmonia);
  const lin = [];
  cs.forEach((c, i) => {
    const s1 = i + 1 < cs.length ? cs[i + 1].s0 : (fim || c.s0 + 2);
    const mel = (melodia || []).filter(n => n.s >= c.s0 - 0.01 && n.s < s1);
    const a = reconhece(c.notas, mel, key);
    const ant = lin[lin.length - 1];
    if(ant && ant.root === a.root && ant.q === a.q) ant.s1 = s1;
    else lin.push({s0: c.s0, s1, root: a.root, q: a.q, pcs: a.pcs, nome: nomeAcorde(a, key)});
  });
  return lin;
}

// ---------- cabeça: leque da gravitação tonal ----------
// lado pela função (−1 subdominante, 0 tônica, +1 dominante); família da tônica (vi, III) fica perto do centro, à esquerda
const LADO_MAIOR = {0: 0, 2: -1, 4: 0.6, 5: -1, 7: 1, 9: -0.4, 11: 1};
const LADO_MENOR = {0: 0, 2: -1, 3: -0.4, 5: -1, 7: 1, 8: -0.8, 10: 0.7, 11: 1};
function ladoFuncao(root, key, q){
  const rel = modC(root - key.tonic, 12), tab = key.mode === 'menor' ? LADO_MENOR : LADO_MAIOR;
  // dominante secundária (D7 em dó): é a dominante da dominante, mais longe pela direita
  if(q === 'dom' && rel !== 7 && rel !== 0){ const f = modC(rel * 7, 12); const ff = f > 6 ? f - 12 : f; if(ff > 0) return Math.min(1.3, 0.8 + 0.25 * ff); }
  if(rel in tab) return tab[rel];
  const q5 = modC(rel * 7, 12), f = q5 > 6 ? q5 - 12 : q5;   // fora do tom: o lado do círculo das quintas
  return Math.sign(f) || 1;
}

// ângulo da cabeça (graus; + = inclina pra direita). `tensao(ci, key)` vem do tunel/tensao.js
function anguloCabeca(a, key, tensao, max){
  max = max || 24;
  const rel = modC(a.root - key.tonic, 12);
  if(rel === 0 && (a.q === (key.mode === 'menor' ? 'min' : 'maj'))) return 0;
  const t = tensao ? tensao({root: a.root, q: a.q, pcs: a.pcs}, {tonic: key.tonic, mode: key.mode}) : 0.5;
  return Math.max(-1.25, Math.min(1.25, ladoFuncao(a.root, key, a.q) * (0.3 + 0.7 * t))) * max;
}

// roteiro da cabeça: chega no ângulo do acorde `lead` segundos antes do tempo dele (o baixo sai na chegada)
// a cabeça segue a FUNÇÃO, não a cor: acordes de mesma fundamental seguidos viram uma região só (vale o mais tenso), e
// trocas mais curtas que `minDur` segundos não movem a cabeça (ela segura a região de antes)
function roteiroCabeca(lin, key, tensao, seg, max, minDur){
  minDur = minDur === undefined ? 0.7 : minDur;
  const bruto = lin.map(a => ({t: seg(a.s0), t1: seg(a.s1), ang: anguloCabeca(a, key, tensao, max), nome: a.nome, root: a.root, q: a.q}));
  const junto = [];
  for(const r of bruto){
    const ant = junto[junto.length - 1];
    if(ant && ant.root === r.root){ ant.t1 = r.t1; if(Math.abs(r.ang) > Math.abs(ant.ang)){ ant.ang = r.ang; ant.nome = r.nome; ant.q = r.q; } }
    else junto.push(Object.assign({}, r));
  }
  const out = [];
  for(const r of junto){
    if(out.length && r.t1 - r.t < minDur){ out[out.length - 1].t1 = r.t1; continue; }
    const ant = out[out.length - 1];
    if(ant && ant.root === r.root){ ant.t1 = r.t1; continue; }
    out.push(r);
  }
  // antecipação proporcional ao salto: 0,25 s para um passo curto, até 0,7 s para atravessar o leque
  for(let i = 0; i < out.length; i++){ const d = i ? Math.abs(out[i].ang - out[i - 1].ang) : 0; out[i].lead = Math.min(0.7, 0.25 + 0.012 * d); }
  return out;
}
function suave(u){ u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
function cabecaEm(rot, t, lead){
  lead = lead === undefined ? 0.35 : lead;
  if(!rot.length) return 0;
  let ang = rot[0].ang;
  for(let i = 1; i < rot.length; i++){
    const r = rot[i];
    if(t >= r.t) { ang = r.ang; continue; }
    const ini = r.t - Math.min(r.lead || lead, (r.t - rot[i - 1].t) * 0.8);
    if(t > ini) ang = ang + (r.ang - ang) * suave((t - ini) / (r.t - ini));
    break;
  }
  return ang;
}

// ---------- teclado de piano horizontal ----------
const PRETA = [false, true, false, true, false, false, true, false, true, false, true, false];
// teclas brancas lado a lado em 0..1; preta fica entre as vizinhas, na parte de cima (mão mais alta)
function teclado(lo, hi){
  while(PRETA[modC(lo, 12)]) lo--;
  while(PRETA[modC(hi, 12)]) hi++;
  let nb = 0; for(let m = lo; m <= hi; m++) if(!PRETA[modC(m, 12)]) nb++;
  const w = 1 / nb, teclas = [];
  let i = 0;
  for(let m = lo; m <= hi; m++){
    if(PRETA[modC(m, 12)]) teclas.push({m, preta: true, x: i * w, w: w * 0.6, y: 0.3});
    else { teclas.push({m, preta: false, x: (i + 0.5) * w, w, y: 0.72}); i++; }
  }
  return {lo, hi, w, teclas, pos: m => teclas.find(t => t.m === m) || null};
}

// ---------- quem toca cada nota ----------
// notas: [{t, x, y}] em ordem de tempo (t em s, x/y em fração da tela). Devolve ['E'|'D', ...]
// custo de uma mão ir de a para b: distância + velocidade acima do confortável + golpes rápidos demais na mesma mão
const LIM = {vel: 1.1, golpe: 0.2, junto: 0.03};   // tela/s, s entre golpes da mesma mão, notas "ao mesmo tempo"
function custoMov(a, b){
  const dt = b.t - a.t, d = Math.abs(b.x - a.x) + 0.4 * Math.abs(b.y - a.y);
  if(dt < LIM.junto) return d < 1e-6 ? 0 : 60;   // duas notas juntas na mesma mão: impossível com golpe
  const v = d / dt;
  let c = d;
  if(v > LIM.vel) c += 2 * (v - LIM.vel) * (v - LIM.vel);
  if(dt < LIM.golpe) c += 4 * (LIM.golpe - dt) / LIM.golpe;
  return c;
}
function distribuiMaos(notas, opts){
  opts = opts || {};
  const n = notas.length;
  if(!n) return [];
  const iniE = {t: -1, x: opts.iniE === undefined ? 0.3 : opts.iniE, y: 0.72}, iniD = {t: -1, x: opts.iniD === undefined ? 0.7 : opts.iniD, y: 0.72};
  const cruz = (xe, xd) => xe > xd + 0.015 ? 6 : 0;
  const pref = (h, nt) => 0.15 * (h === 0 ? nt.x : 1 - nt.x);   // leve preferência: grave à esquerda
  // estado após a nota i: h = mão que tocou i; j = última nota da outra mão (-1 = ainda na posição inicial)
  const W = n + 1, INF = 1e18;
  const custo = [new Float64Array(n * W).fill(INF), new Float64Array(n * W).fill(INF)];
  const volta = [new Int32Array(n * W).fill(-2), new Int32Array(n * W).fill(-2)];   // codifica estado anterior (h*W + j+1)
  const notaDe = (h, j) => j < 0 ? (h === 0 ? iniE : iniD) : notas[j];
  const ix = j => j + 1;
  for(const h of [0, 1]){
    const outra = 1 - h, a = notaDe(h, -1), b = notas[0];
    const xe = h === 0 ? b.x : iniE.x, xd = h === 1 ? b.x : iniD.x;
    custo[h][0 * W + ix(-1)] = custoMov(a, b) + cruz(xe, xd) + pref(h, b);
    volta[h][0 * W + ix(-1)] = -1;
    void outra;
  }
  for(let i = 0; i + 1 < n; i++){
    const b = notas[i + 1];
    for(const h of [0, 1]) for(let j = -1; j < i; j++){
      const c0 = custo[h][i * W + ix(j)];
      if(c0 >= INF) continue;
      const cod = h * W + ix(j);
      // a mesma mão toca i+1
      { const c = c0 + custoMov(notas[i], b) + pref(h, b);
        const xh = b.x, xo = notaDe(1 - h, j).x, xe = h === 0 ? xh : xo, xd = h === 0 ? xo : xh;
        const cc = c + cruz(xe, xd), k = (i + 1) * W + ix(j);
        if(cc < custo[h][k]){ custo[h][k] = cc; volta[h][k] = cod; } }
      // a outra mão toca i+1 (ela vinha da nota j)
      { const o = 1 - h, c = c0 + custoMov(notaDe(o, j), b) + pref(o, b);
        const xh = notas[i].x, xe = o === 0 ? b.x : xh, xd = o === 0 ? xh : b.x;
        const cc = c + cruz(xe, xd), k = (i + 1) * W + ix(i);
        if(cc < custo[o][k]){ custo[o][k] = cc; volta[o][k] = cod; } }
    }
  }
  // melhor fim
  let bh = 0, bj = -1, bc = INF;
  for(const h of [0, 1]) for(let j = -1; j < n - 1; j++){ const c = custo[h][(n - 1) * W + ix(j)]; if(c < bc){ bc = c; bh = h; bj = j; } }
  const res = new Array(n);
  let h = bh, j = bj;
  for(let i = n - 1; i >= 0; i--){
    res[i] = h === 0 ? 'E' : 'D';
    const cod = volta[h][i * W + ix(j)];
    if(cod < 0) break;
    h = Math.floor(cod / W); j = (cod % W) - 1;
  }
  res.custo = bc;
  return res;
}

// ---------- métricas de viabilidade ----------
function metricas(notas, maos){
  const por = {E: [], D: []};
  notas.forEach((nt, i) => por[maos[i]].push(nt));
  const m = {};
  for(const k of ['E', 'D']){
    const ns = por[k];
    let viagem = 0, vMax = 0, rapidos = 0, golpesMax = 0;
    for(let i = 1; i < ns.length; i++){
      const d = Math.abs(ns[i].x - ns[i - 1].x) + 0.4 * Math.abs(ns[i].y - ns[i - 1].y), dt = Math.max(1e-3, ns[i].t - ns[i - 1].t);
      viagem += d; vMax = Math.max(vMax, d / dt);
      if(dt < LIM.golpe) rapidos++;
    }
    // golpes por segundo: maior contagem numa janela de 1 s
    for(let i = 0, j = 0; i < ns.length; i++){ while(ns[i].t - ns[j].t > 1) j++; golpesMax = Math.max(golpesMax, i - j + 1); }
    const dur = ns.length > 1 ? ns[ns.length - 1].t - ns[0].t : 0;
    m[k] = {notas: ns.length, viagem, vMax, rapidos, golpesMax, golpesMedio: dur > 0 ? (ns.length - 1) / dur : 0};
  }
  let cruzamentos = 0, ult = {E: null, D: null};
  notas.forEach((nt, i) => { ult[maos[i]] = nt; if(ult.E && ult.D && ult.E.x > ult.D.x + 0.015) cruzamentos++; });
  m.cruzamentos = cruzamentos;
  return m;
}

// métricas da cabeça: trocas, maior ângulo e maior velocidade (graus/s) com a antecipação usada
function metricasCabeca(rot, lead){
  lead = lead === undefined ? 0.35 : lead;
  let vMax = 0, total = 0, angMax = 0;
  for(let i = 1; i < rot.length; i++){
    const d = Math.abs(rot[i].ang - rot[i - 1].ang), dt = Math.min(rot[i].lead || lead, (rot[i].t - rot[i - 1].t) * 0.8);
    total += d; angMax = Math.max(angMax, Math.abs(rot[i].ang));
    if(dt > 0) vMax = Math.max(vMax, 1.5 * d / dt);   // pico da curva suave ≈ 1,5 × a média
  }
  const dur = rot.length > 1 ? rot[rot.length - 1].t - rot[0].t : 0;
  return {trocas: Math.max(0, rot.length - 1), angMax, vMax, grausPorMin: dur > 0 ? total / dur * 60 : 0};
}

// posição de uma mão no tempo t: viaja entre as notas dela e dá o golpe (mergulho) na hora da nota
function maoEm(seq, t, ini){
  if(!seq.length) return ini ? {x: ini.x, y: ini.y, mergulho: 0} : null;
  if(t <= seq[0].t - 0.6) return {x: (ini || seq[0]).x, y: (ini || seq[0]).y, mergulho: 0};
  let k = 0;
  while(k + 1 < seq.length && seq[k + 1].t <= t) k++;
  const a = seq[k];
  if(t < a.t){   // antes da primeira nota: chega nela
    const u = suave(1 - (a.t - t) / 0.6); const o = ini || a;
    return {x: o.x + (a.x - o.x) * u, y: o.y + (a.y - o.y) * u, mergulho: golpe(a.t - t)};
  }
  const b = seq[k + 1];
  if(!b) return {x: a.x, y: a.y, mergulho: golpe(a.t - t)};
  const dt = b.t - a.t, sai = a.t + Math.min(0.08, dt * 0.3), chega = b.t - Math.min(0.1, dt * 0.35);
  const u = t <= sai ? 0 : t >= chega ? 1 : suave((t - sai) / (chega - sai));
  return {x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, mergulho: Math.max(golpe(t - a.t), golpe(b.t - t))};
}
// perfil do golpe: desce nos 90 ms antes da nota, volta em 120 ms depois
function golpe(dtAte){ if(dtAte >= 0 && dtAte < 0.09) return 1 - dtAte / 0.09; if(dtAte < 0 && dtAte > -0.12) return 1 + dtAte / 0.12; return 0; }

const COREO = {celulas, reconhece, escalaDoTom, nomeAcorde, acordes, ladoFuncao, anguloCabeca, roteiroCabeca, cabecaEm,
  teclado, custoMov, distribuiMaos, metricas, metricasCabeca, maoEm, golpe, LIM};
if(typeof module !== 'undefined') module.exports = COREO;
if(typeof window !== 'undefined') window.COREO = COREO;
