// pulso e compasso: onde caem os tempos e qual é o 1 do compasso.
// MIDI: a grade é exata (um tempo por semínima, compasso BPB, anacruse OFFSET).
// gravação: o andamento vem dos ataques (autocorrelação + programação dinâmica, como Ellis 2007) e o 1 vem dos golpes fortes (bumbo).
// sem DOM: roda na página e no Node (testes).

// tempos inteiros entre from e to (unidade: tempos do túnel); n = posição no compasso (0 = o 1)
function pulsoGrade(from, to, bpb, offset){
  const out = [];
  for(let k = Math.ceil(from - offset - 1e-9); offset + k <= to + 1e-9; k++) out.push({t: offset + k || 0, n: ((k % bpb) + bpb) % bpb});
  return out;
}

// P = {beats: [tempos do túnel], down, bpb} (gravação) ou null (MIDI: grade); devolve [{t, n}] entre from e to
function pulsoEm(P, from, to, bpb, offset){
  if(!P || !P.beats || !P.beats.length) return pulsoGrade(from, to, bpb, offset);
  const B = P.beats, b = P.bpb || bpb, out = [];
  let lo = 0, hi = B.length; while(lo < hi){ const m = (lo + hi) >> 1; if(B[m] < from - 1e-9) lo = m + 1; else hi = m; }
  for(let j = lo; j < B.length && B[j] <= to + 1e-9; j++) out.push({t: B[j], n: (((j - P.down) % b) + b) % b});
  return out;
}

// env: força de ataque por quadro (fluxo espectral), hopS: segundos por quadro.
// opts.bpb (4), opts.fortes: força por quadro que marca o 1 (ex.: golpes de bumbo); opts.min/max bpm (60–180)
// devolve {bpm, beats: [segundos], down: índice do primeiro 1}
function pulsoDetecta(env, hopS, opts){
  opts = opts || {}; const bpb = opts.bpb || 4, F = env.length;
  // normaliza: tira a média local (~1 s), só o que sobe conta, divide pelo desvio
  const W = Math.max(1, Math.round(0.5 / hopS)), e = new Float32Array(F);
  for(let f = 0; f < F; f++){ let s = 0, n = 0; for(let i = Math.max(0, f - W); i <= Math.min(F - 1, f + W); i++){ s += env[i]; n++; } e[f] = Math.max(0, env[f] - s / n); }
  let sd = 0; for(let f = 0; f < F; f++) sd += e[f] * e[f]; sd = Math.sqrt(sd / Math.max(1, F)) || 1;
  for(let f = 0; f < F; f++) e[f] /= sd;
  // andamento: autocorrelação lida com período fracionário (o tempo raramente cai num número inteiro de quadros) e um "pente":
  // cada andamento candidato soma a correlação no período e nos múltiplos dele; o andamento certo acerta todos os dentes,
  // a metade dele perde o primeiro. uma preferência suave em volta de 120 bpm desempata.
  const bmin = opts.min || 60, bmax = opts.max || 180, L = Math.min(F - 1, Math.ceil(4 * 60 / bmin / hopS) + 1), ac = new Float64Array(L + 1);
  const es = new Float32Array(F);   // ataques espalhados (~1 quadro) para a correlação não cair no vão entre dois quadros
  for(let f = 0; f < F; f++){ let s = 0, w = 0; for(let d = -2; d <= 2; d++){ const g = f + d; if(g < 0 || g >= F) continue; const k = Math.exp(-d * d / 2); s += k * e[g]; w += k; } es[f] = s / w; }
  for(let l = 1; l <= L; l++){ let s = 0; for(let f = l; f < F; f++) s += es[f] * es[f - l]; ac[l] = s / (F - l); }
  const acI = x => { const k = Math.floor(x), a = x - k; return k + 1 > L ? 0 : ac[k] * (1 - a) + ac[k + 1] * a; };
  let per = 60 / 120 / hopS, bs = -Infinity;
  for(let bpm = bmin; bpm <= bmax; bpm += 0.25){ const l = 60 / bpm / hopS; let s = 0;
    for(let k = 1; k <= 4; k++) s += acI(k * l) / k;
    s *= Math.exp(-0.5 * (Math.log2(bpm / 120) / 1.2) ** 2);
    if(s > bs){ bs = s; per = l; } }
  // programação dinâmica: cada tempo escolhe o anterior que soma mais força sem fugir do período
  const score = new Float64Array(F), back = new Int32Array(F).fill(-1), alpha = 100;
  for(let f = 0; f < F; f++){ let m = 0, mi = -1;
    for(let p = Math.max(0, Math.round(f - 2 * per)); p <= f - Math.round(per / 2); p++){ const s = score[p] - alpha * Math.log((f - p) / per) ** 2; if(mi < 0 || s > m){ m = s; mi = p; } }
    score[f] = e[f] + (mi >= 0 ? Math.max(0, m) : 0); back[f] = mi >= 0 && m > 0 ? mi : -1; }
  let end = F - 1; for(let f = Math.max(0, F - Math.round(per)); f < F; f++) if(score[f] > score[end]) end = f;
  const idx = []; for(let f = end; f >= 0; f = back[f]){ idx.push(f); if(back[f] < 0) break; }
  idx.reverse();
  const beats = idx.map(f => f * hopS);
  // andamento final: a reta que melhor passa pelos tempos
  let bpm = 60 / (per * hopS);
  if(beats.length > 3){ const n = beats.length, mx = (n - 1) / 2, my = beats.reduce((s, t) => s + t, 0) / n; let sxy = 0, sxx = 0;
    beats.forEach((t, j) => { sxy += (j - mx) * (t - my); sxx += (j - mx) ** 2; }); bpm = 60 / (sxy / sxx); }
  // começo e fim sem ataques claros (introdução calma): a grade continua no mesmo passo, para trás e para frente
  const pq = 60 / bpm; let pre = 0;
  if(beats.length) for(let t = beats[0] - pq; t >= -0.05; t -= pq){ beats.unshift(Math.max(0, t)); idx.unshift(Math.round(Math.max(0, t) / hopS)); pre++; }
  if(beats.length) for(let t = beats[beats.length - 1] + pq; t < F * hopS; t += pq){ beats.push(t); idx.push(Math.round(t / hopS)); }
  // o 1: a fase do compasso onde os golpes fortes mais caem
  const fo = opts.fortes || env, at = f => Math.max(fo[f - 1] || 0, fo[f] || 0, fo[f + 1] || 0), soma = new Float64Array(bpb);
  idx.forEach((f, j) => { soma[j % bpb] += at(f); });
  let down = 0; for(let k = 1; k < bpb; k++) if(soma[k] > soma[down]) down = k;
  return {bpm: Math.round(bpm * 10) / 10, beats, down};
}

if(typeof module !== 'undefined') module.exports = {pulsoGrade, pulsoEm, pulsoDetecta};
