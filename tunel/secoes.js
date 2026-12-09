// seções e repetição: onde a música muda de caráter (estrofe → refrão → ponte) e quais trechos voltam.
// entra: os quadros do trajeto de cada parte (X: 23 números por quadro, act: tocando ou não), per = quadros por tempo.
// 1) cada tempo vira um vetor (todas as partes lado a lado) · 2) matriz de auto-similaridade tempo × tempo ·
// 3) novidade de Foote (núcleo xadrez na diagonal): picos = cortes, encostados no compasso · 4) trechos que se parecem
// (média da diagonal entre eles) ganham a mesma letra; cada repetição aponta para a vez anterior.
// sem DOM: roda na página e no Node (testes).

function secoesAnalisa(parts, F, opts){
  opts = opts || {}; const per = opts.per || 8, bpb = opts.bpb || 4, nb = Math.floor(F / per);
  if(nb < 4 * bpb || !parts.length) return {seg: [{a: 0, b: F, lab: 0, prev: -1}]};
  // 1) um vetor por tempo
  const D = parts.reduce((s, q) => s + (q.X[0] ? q.X[0].length : 0), 0), V = [];
  for(let k = 0; k < nb; k++){ const v = new Float64Array(D); let o = 0;
    parts.forEach(q => { const d = q.X[0].length; let a = 0;
      for(let f = k * per; f < (k + 1) * per; f++){ const x = q.X[f], w = q.act ? q.act[f] : 1; a += w; for(let i = 0; i < d; i++) v[o + i] += x[i] * w; }
      if(a > 0) for(let i = 0; i < d; i++) v[o + i] /= per; o += d; });
    V.push(v); }
  const mu = new Float64Array(D); V.forEach(v => { for(let i = 0; i < D; i++) mu[i] += v[i] / nb; });
  V.forEach(v => { let n = 0; for(let i = 0; i < D; i++){ v[i] -= mu[i]; n += v[i] * v[i]; } n = Math.sqrt(n) || 1; for(let i = 0; i < D; i++) v[i] /= n; });
  // 2) auto-similaridade
  const S = Array.from({length: nb}, () => new Float32Array(nb));
  for(let a = 0; a < nb; a++) for(let b = a; b < nb; b++){ let s = 0; const x = V[a], y = V[b]; for(let i = 0; i < D; i++) s += x[i] * y[i]; S[a][b] = S[b][a] = s; }
  // 3) novidade: núcleo xadrez com 2 compassos de cada lado, amortecido nas pontas
  const h = 2 * bpb, nov = new Float64Array(nb);
  for(let c = 1; c < nb; c++){ let s = 0, w = 0;
    for(let u = -h; u < h; u++) for(let v = -h; v < h; v++){ const i = c + u, j = c + v; if(i < 0 || j < 0 || i >= nb || j >= nb) continue;
      const g = Math.exp(-((u + 0.5) ** 2 + (v + 0.5) ** 2) / (2 * (h / 2) ** 2)), sg = (u < 0) === (v < 0) ? 1 : -1; s += sg * g * S[i][j]; w += g; }
    nov[c] = w ? s / w : 0; }
  let m = 0, sd = 0; for(let c = 1; c < nb; c++) m += nov[c] / (nb - 1); for(let c = 1; c < nb; c++) sd += (nov[c] - m) ** 2 / (nb - 1); sd = Math.sqrt(sd);
  const gap = 2 * bpb, cand = [];
  for(let c = gap; c <= nb - gap; c++){ if(nov[c] < m + 0.5 * sd) continue; let pico = true;
    for(let d = -gap; d <= gap; d++) if(d && nov[c + d] > nov[c]) pico = false;
    if(pico) cand.push(c); }
  // encosta no compasso mais perto (se a grade veio) e respeita o tamanho mínimo
  const bars = opts.bars && opts.bars.length ? opts.bars : null, cortes = [];
  cand.forEach(c => { let x = c;
    if(bars){ let best = null; bars.forEach(t => { const bt = Math.round(t); if(best == null || Math.abs(bt - c) < Math.abs(best - c)) best = bt; }); if(best != null && Math.abs(best - c) <= bpb) x = best; }
    if(x >= gap && x <= nb - gap && (!cortes.length || x - cortes[cortes.length - 1] >= gap)) cortes.push(x); });
  // 4) letras: um trecho novo herda a letra do trecho anterior mais parecido (se for parecido o bastante)
  const lim = [0, ...cortes, nb], segs = [];
  for(let s = 0; s + 1 < lim.length; s++) segs.push({a: lim[s], b: lim[s + 1]});
  const sim = (p, q) => { const n = Math.min(p.b - p.a, q.b - q.a); let s = 0; for(let d = 0; d < n; d++) s += S[p.a + d][q.a + d]; return n ? s / n : 0; };
  const TH = opts.limiar || 0.5; let nl = 0;
  segs.forEach((s, k) => { let best = -1, bs = TH; for(let j = 0; j < k; j++){ const v = sim(s, segs[j]); if(v > bs){ bs = v; best = j; } } s.lab = best >= 0 ? segs[best].lab : nl++; });
  // vizinhos com a mesma letra viram um trecho só
  const out = []; segs.forEach(s => { const p = out[out.length - 1]; if(p && p.lab === s.lab) p.b = s.b; else out.push({a: s.a, b: s.b, lab: s.lab}); });
  out.forEach((s, k) => { s.prev = -1; for(let j = k - 1; j >= 0; j--) if(out[j].lab === s.lab){ s.prev = j; break; } });
  out.forEach(s => { s.a *= per; s.b *= per; }); out[out.length - 1].b = F;
  return {seg: out, nov};
}

// quadro i → em que trecho está (k), a letra, quanto do trecho já passou (t, 0–1) e o quadro equivalente da vez anterior (j, -1 se é a 1ª)
function secaoEm(r, i){
  const S = r.seg; let k = 0; while(k + 1 < S.length && i >= S[k + 1].a) k++;
  const s = S[k], p = s.prev >= 0 ? S[s.prev] : null;
  return {k, lab: s.lab, j: p ? Math.min(p.a + (i - s.a), p.b - 1) : -1, t: (i - s.a) / Math.max(1, s.b - s.a)};
}

if(typeof module !== 'undefined') module.exports = {secoesAnalisa, secaoEm};
