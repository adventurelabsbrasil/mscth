// análise do modo áudio (FFT + 36 faixas microtonais + PCA + ataques), sem DOM nem Web Audio:
// roda igual na página (script clássico), no Worker (importScripts) e no Node (testes).
const AUD_N = 4096, AUD_HOP = 2048, AUD_BINS = 36;

// FFT radix-2 no lugar (re, im de tamanho potência de 2)
function audFFT(re, im){
  const n = re.length;
  for(let i = 1, j = 0; i < n; i++){ let b = n >> 1; for(; j & b; b >>= 1) j ^= b; j ^= b; if(i < j){ [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for(let len = 2; len <= n; len <<= 1){ const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for(let i = 0; i < n; i += len){ let cr = 1, ci = 0;
      for(let k = 0; k < len / 2; k++){ const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } }
}

// análise completa da gravação: devolve tudo por quadro (frame)
// núcleo puro: x = sinal mono (Float32Array), sr = taxa de amostragem; onProgress(0–1) opcional, chamado de tempos em tempos
function analyzeSignal(x, sr, onProgress){
  const n = x.length;
  const F = Math.max(1, Math.floor((n - AUD_N) / AUD_HOP) + 1), hopS = AUD_HOP / sr;
  const win = new Float32Array(AUD_N); for(let i = 0; i < AUD_N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (AUD_N - 1));
  // cada faixa de frequência (80 Hz–5 kHz) vai pra uma das 36 faixas microtonais (1/3 de semitom, dobrado nas oitavas)
  const half = AUD_N / 2, bmap = new Int16Array(half).fill(-1), bpc = new Int8Array(half).fill(-1);
  for(let k = 1; k < half; k++){ const f = k * sr / AUD_N; if(f < 80 || f > 5000) continue; const m = 69 + 12 * Math.log2(f / 440);
    bmap[k] = ((Math.round(m * 3) % AUD_BINS) + AUD_BINS) % AUD_BINS; bpc[k] = ((Math.round(m) % 12) + 12) % 12; }
  const mic = new Float32Array(F * AUD_BINS), rms = new Float32Array(F), cent = new Float32Array(F), flux = new Float32Array(F), pc = new Int8Array(F);
  const re = new Float32Array(AUD_N), im = new Float32Array(AUD_N); let prev = new Float32Array(half), mag = new Float32Array(half);
  for(let f = 0; f < F; f++){
    if(onProgress && f % 256 === 0) onProgress(f / F * 0.9);   // o laço de FFT é ~90% do trabalho
    const o = f * AUD_HOP; let e = 0;
    for(let i = 0; i < AUD_N; i++){ const v = x[o + i] || 0; e += v * v; re[i] = v * win[i]; im[i] = 0; }
    rms[f] = Math.sqrt(e / AUD_N); audFFT(re, im);
    let sm = 0, sfm = 0, fl = 0; const c12 = new Float32Array(12), row = f * AUD_BINS;
    for(let k = 1; k < half; k++){ const mg = Math.hypot(re[k], im[k]); mag[k] = mg; sm += mg; sfm += mg * k * sr / AUD_N; const d = mg - prev[k]; if(d > 0) fl += d;
      if(bmap[k] >= 0){ mic[row + bmap[k]] += mg; c12[bpc[k]] += mg; } }
    cent[f] = sm > 0 ? sfm / sm : 0; flux[f] = fl;
    let l2 = 0; for(let b = 0; b < AUD_BINS; b++){ const v = Math.log1p(mic[row + b] * 0.5); mic[row + b] = v; l2 += v * v; }
    l2 = Math.sqrt(l2) || 1; for(let b = 0; b < AUD_BINS; b++) mic[row + b] /= l2;
    let best = 0; for(let p = 1; p < 12; p++) if(c12[p] > c12[best]) best = p; pc[f] = rms[f] > 0.004 ? best : -1;
    [prev, mag] = [mag, prev];
  }
  // PCA das 36 faixas: média, covariância 36×36, 3 componentes por iteração de potência com deflação
  const B = AUD_BINS, mean = new Float64Array(B), cov = new Float64Array(B * B); let used = 0;
  for(let f = 0; f < F; f++){ if(rms[f] < 0.004) continue; used++; for(let b = 0; b < B; b++) mean[b] += mic[f * B + b]; }
  for(let b = 0; b < B; b++) mean[b] /= Math.max(1, used);
  for(let f = 0; f < F; f++){ if(rms[f] < 0.004) continue; const r = f * B;
    for(let a = 0; a < B; a++){ const da = mic[r + a] - mean[a]; for(let b = a; b < B; b++) cov[a * B + b] += da * (mic[r + b] - mean[b]); } }
  for(let a = 0; a < B; a++) for(let b = 0; b < a; b++) cov[a * B + b] = cov[b * B + a];
  let trace = 0; for(let a = 0; a < B; a++) trace += cov[a * B + a];   // variação total das 36 faixas
  const comps = [], vars = [];
  for(let c = 0; c < 3; c++){ let v = new Float64Array(B).map((_, i) => Math.sin(i * 1.7 + c * 2.3) + 0.1);
    for(let it = 0; it < 200; it++){ const w = new Float64Array(B); for(let a = 0; a < B; a++){ let s = 0; for(let b = 0; b < B; b++) s += cov[a * B + b] * v[b]; w[a] = s; }
      const nr = Math.hypot(...w) || 1; v = w.map(z => z / nr); }
    let lam = 0; for(let a = 0; a < B; a++){ let s = 0; for(let b = 0; b < B; b++) s += cov[a * B + b] * v[b]; lam += v[a] * s; }
    comps.push(v); vars.push(lam); for(let a = 0; a < B; a++) for(let b = 0; b < B; b++) cov[a * B + b] -= lam * v[a] * v[b]; }
  const pca = new Float32Array(F * 3), sd = vars.map(l => Math.sqrt(Math.max(1e-9, l / Math.max(1, used))));
  const sm3 = [0, 0, 0];
  for(let f = 0; f < F; f++){ for(let c = 0; c < 3; c++){ let s = 0; for(let b = 0; b < B; b++) s += (mic[f * B + b] - mean[b]) * comps[c][b];
      const z = rms[f] < 0.004 ? sm3[c] : s / sd[0] * 2.2; sm3[c] += (z - sm3[c]) * 0.18; pca[f * 3 + c] = sm3[c]; } }   // suaviza o caminho (média móvel ~0,25 s); silêncio fica parado
  // ataques: picos do fluxo espectral acima da média local
  const on = []; const fm = flux.reduce((a, b) => a + b, 0) / F;
  for(let f = 2; f < F - 2; f++){ let lo = Math.max(0, f - 10), hi = Math.min(F, f + 11), s = 0; for(let i = lo; i < hi; i++) s += flux[i]; s /= (hi - lo);
    if(flux[f] > s * 1.35 && flux[f] > fm * 0.6 && flux[f] >= flux[f - 1] && flux[f] >= flux[f + 1] && (!on.length || f - on[on.length - 1] > 3) && rms[f] > 0.006) on.push(f); }
  const rmax = rms.reduce((a, b) => Math.max(a, b), 1e-6);
  const varTot = trace;   // quanto da variação total cada eixo explica
  return {F, hopS, mic, rms, rmax, cent, flux, pc, pca, on, dur: n / sr, explained: vars.map(v => v / Math.max(1e-9, varTot)), comps};
}

// mistura os canais de um AudioBuffer em mono
function audMono(buf){
  const n = buf.length, ch = buf.numberOfChannels, x = new Float32Array(n);
  for(let c = 0; c < ch; c++){ const d = buf.getChannelData(c); for(let i = 0; i < n; i++) x[i] += d[i] / ch; }
  return x;
}
function analyzeAudio(buf){ return analyzeSignal(audMono(buf), buf.sampleRate); }
if(typeof module !== 'undefined') module.exports = { analyzeSignal, analyzeAudio, audMono, AUD_N, AUD_HOP, AUD_BINS };
