// espectrograma "complexo" (#49): FFT de curto prazo do áudio que o app sintetiza para cada trilha, em eixo de frequência logarítmico.
// sem DOM: roda na página e no Node. Usa a FFT do túnel (audFFT, de tunel/audio-analysis.js) quando ela existe; senão, a cópia abaixo.

function fftLocal(re, im){   // radix-2 in-place (mesma conta da audFFT)
  const n = re.length;
  for(let i = 1, j = 0; i < n; i++){ let b = n >> 1; for(; j & b; b >>= 1) j ^= b; j ^= b; if(i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for(let len = 2; len <= n; len <<= 1){ const a = -2*Math.PI/len, wr = Math.cos(a), wi = Math.sin(a);
    for(let i = 0; i < n; i += len){ let cr = 1, ci = 0;
      for(let k = 0; k < len/2; k++){ const ur = re[i+k], ui = im[i+k], xr = re[i+k+len/2]*cr - im[i+k+len/2]*ci, xi = re[i+k+len/2]*ci + im[i+k+len/2]*cr;
        re[i+k] = ur + xr; im[i+k] = ui + xi; re[i+k+len/2] = ur - xr; im[i+k+len/2] = ui - xi; const t = cr*wr - ci*wi; ci = cr*wi + ci*wr; cr = t; } } }
}
const FFT = (typeof audFFT === 'function') ? audFFT : fftLocal;

// x: Float32Array mono · sr: taxa · opções: N (janela, potência de 2), hop, fmin, fmax, rows (linhas no eixo log)
// devolve {frames, rows, hop, sr, fmin, fmax, mag: Float32Array(frames*rows)} com a magnitude linear (máximo dos bins de cada linha)
function espectrograma(x, sr, o){
  o = o || {}; const N = o.N || 2048, hop = o.hop || 512, fmin = o.fmin || 27.5, fmax = Math.min(o.fmax || 11000, sr/2), rows = o.rows || 192;
  const frames = Math.max(1, Math.floor((x.length - N)/hop) + 1), mag = new Float32Array(frames*rows);
  const win = new Float32Array(N); for(let i = 0; i < N; i++) win[i] = 0.5 - 0.5*Math.cos(2*Math.PI*i/(N - 1));
  // faixa de bins de cada linha (no mínimo um bin; nas linhas graves, várias linhas caem no mesmo bin)
  const lo = new Int32Array(rows), hi = new Int32Array(rows), binHz = sr/N, L = Math.log(fmax/fmin);
  for(let r = 0; r < rows; r++){ const f0 = fmin*Math.exp(L*r/rows), f1 = fmin*Math.exp(L*(r + 1)/rows);
    lo[r] = Math.max(1, Math.round(f0/binHz)); hi[r] = Math.max(lo[r], Math.min(N/2 - 1, Math.round(f1/binHz))); }
  const re = new Float64Array(N), im = new Float64Array(N);
  for(let f = 0; f < frames; f++){ const off = f*hop;
    for(let i = 0; i < N; i++){ re[i] = x[off + i]*win[i]; im[i] = 0; }
    FFT(re, im);
    for(let r = 0; r < rows; r++){ let m = 0; for(let b = lo[r]; b <= hi[r]; b++){ const v = re[b]*re[b] + im[b]*im[b]; if(v > m) m = v; } mag[f*rows + r] = Math.sqrt(m)*2/N; } }
  return {frames, rows, hop, sr, fmin, fmax, mag};
}
// linha do eixo log onde cai a frequência hz
function linhaDe(E, hz){ return Math.log(hz/E.fmin)/Math.log(E.fmax/E.fmin)*E.rows; }
// espectro médio (magnitude linear) só dos quadros em que a trilha soa: o "onde mora a energia" de cada instrumento
function espectroMedio(E){
  const soma = new Float64Array(E.rows), en = new Float32Array(E.frames); let n = 0, mx = 0;
  for(let f = 0; f < E.frames; f++){ let e = 0; for(let r = 0; r < E.rows; r++) e += E.mag[f*E.rows + r]; en[f] = e; if(e > mx) mx = e; }
  for(let f = 0; f < E.frames; f++){ if(en[f] < mx*0.02) continue; n++; for(let r = 0; r < E.rows; r++) soma[r] += E.mag[f*E.rows + r]; }
  return Array.from(soma, v => n ? v/n : 0);
}

if(typeof module !== 'undefined') module.exports = {espectrograma, espectroMedio, linhaDe, fftLocal};
