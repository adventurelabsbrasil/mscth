// Afinador de violão: altura de uma corda só e qual corda é. Sem DOM. Detector: NSDF de McLeod & Wyvill, o mesmo método do túnel, com janela maior para o Mi grave.
(function(raiz){
  const CORDAS = [{n: 6, nome: 'Mi', midi: 40}, {n: 5, nome: 'Lá', midi: 45}, {n: 4, nome: 'Ré', midi: 50}, {n: 3, nome: 'Sol', midi: 55}, {n: 2, nome: 'Si', midi: 59}, {n: 1, nome: 'Mi', midi: 64}];
  const hz = (midi, la = 440) => la * 2 ** ((midi - 69) / 12);
  function altura(buf, sr, min = 60, max = 500){ const W = buf.length >> 1, a = Math.max(2, Math.floor(sr / max)), b = Math.min(W - 2, Math.ceil(sr / min)), d = new Float32Array(b + 2); let rms = 0; for(const x of buf) rms += x * x; rms = Math.sqrt(rms / buf.length); if(rms < 1e-5) return {f: 0, clareza: 0, rms};
    for(let t = a - 1; t <= b + 1; t++){ let s = 0, m = 0; for(let i = 0; i < W; i++){ const p = buf[i], q = buf[i + t]; s += p * q; m += p * p + q * q; } d[t] = m ? 2 * s / m : 0; }
    const picos = []; for(let t = a; t <= b; t++) if(d[t] > 0.3 && d[t] >= d[t - 1] && d[t] > d[t + 1]) picos.push(t); if(!picos.length) return {f: 0, clareza: 0, rms};
    const mx = Math.max(...picos.map(t => d[t])), t = picos.find(t => d[t] >= 0.93 * mx), x = d[t - 1], y = d[t], z = d[t + 1], c = x - 2 * y + z; return {f: sr / (t + (c ? 0.5 * (x - z) / c : 0)), clareza: y, rms}; }
  // corda mais próxima e desvio em cents (100 = 1 semitom); travada = índice escolhido pela pessoa
  function corda(f, la = 440, travada = null){ let melhor = null; CORDAS.forEach((c, i) => { if(travada != null && i !== travada) return; const cents = 1200 * Math.log2(f / hz(c.midi, la)); if(!melhor || Math.abs(cents) < Math.abs(melhor.cents)) melhor = {i, cents}; }); return melhor; }
  const api = {CORDAS, hz, altura, corda}; if(typeof module !== 'undefined') module.exports = api; else raiz.Afinador = api;
})(typeof window !== 'undefined' ? window : globalThis);
