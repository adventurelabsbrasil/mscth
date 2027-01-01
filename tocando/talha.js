// Talha: um bloco de barro gira e o som é a ferramenta. Só tira matéria, nunca põe.
// A cada volta procura-se o som fundamental que melhor explica tudo que está soando (como o ouvido junta um acorde).
// Cada nota corta k ondas em volta do bloco, k = o harmônico mais próximo dela. O que falta para ser exato vira giro:
// afinada, a onda se alinha com a da volta anterior e sobe lisa; desafinada, cada volta erra a anterior e o barro quebra.
// Erro pequeno quase não gira (o ouvido também perdoa o temperamento do piano). A ferramenta tem espessura: LAMINA voltas.
// Não há regra de bonito ou feio aqui dentro.
const TAU = Math.PI * 2, K = 30, LAMINA = 2.2;
export const FILAS = 300, COLS = 420, PE = 0.09, TOPO = 0.97;
export const bloco = a => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return 0.74 / (c ** 7 + s ** 7) ** (1 / 7); };   // bloco quadrado de quina gasta
const envelope = (n, t) => t < n.t0 ? 0 : Math.min(1, (t - n.t0) / 0.03) * Math.exp(-(t - n.t0) / 2) * (t > n.t1 ? Math.exp(-(t - n.t1) / 0.2) : 1), hz = m => 440 * 2 ** ((m - 69) / 12);
const alisa = (v, s) => { const r = Math.ceil(s * 2.5), g = []; for(let k = -r; k <= r; k++) g.push(Math.exp(-k * k / (2 * s * s))); return v.map((_, i) => { let a = 0, w = 0; for(let k = -r; k <= r; k++){ const q = v[i + k]; if(q !== undefined){ a += q * g[k + r]; w += g[k + r]; } } return a / w; }); };

// melhor fundamental para {f, w}: uma oitava de candidatos (49 a 98 Hz), depois ajuste fino
export function fundamental(sons, antes){ let m = 1e9, b = 65.4; const tot = sons.reduce((a, x) => a + x.w, 0) || 1;
  for(let c = 0; c < 1200; c += 10){ const f0 = 49 * 2 ** (c / 1200); let e = 0; for(const {f, w} of sons){ const r = f / f0, d = r - Math.round(r); e += w * (d * d + 0.004 * Math.log2(r)); } e /= tot; if(antes && Math.abs(Math.log2(f0 / antes)) < 0.012) e -= 0.008; if(e < m){ m = e; b = f0; } }
  let n = 0, d = 0; for(const {f, w} of sons){ const k = Math.max(1, Math.round(f / b)); n += w * k * f; d += w * k * k; } return d ? n / d : b; }

// nome do acorde (dá a cor): das notas que soam, a que melhor serve de base para as outras. Terça menor conta como terça.
export function baixoDoAcorde(sons, antes){ const PESO = [0, 0.9, 0.5, 0.22, 0.15, 0.55, 0.8, 0.08, 0.7, 0.6, 0.3, 0.6], pc = f => ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12, tot = sons.reduce((a, x) => a + x.w, 0), grave = sons.reduce((a, x) => x.w > 0.06 * tot && x.f < a ? x.f : a, 1e9); let m = 1e9, b = -1;
  for(const q of new Set(sons.map(x => pc(x.f)))){ let e = q === pc(grave) ? -0.08 : 0; if(q === antes) e -= 0.05; for(const x of sons) e += x.w / tot * PESO[(pc(x.f) - q + 12) % 12]; if(e < m){ m = e; b = q; } } return b; }

export function talha(ns, fim, ruido = null){
  const volta = fim / FILAS, alturas = [...new Set(ns.map(n => n.midi))], W = alturas.map(m => { const v = new Array(FILAS).fill(0); for(const n of ns) if(n.midi === m) for(let i = Math.max(0, Math.floor(n.t0 / volta)); i < Math.min(FILAS, (n.t1 + 1) / volta); i++) for(let q = 0; q < 6; q++) v[i] += n.vel * envelope(n, (i + (q + 0.5) / 6) * volta) / 6; return alisa(v, 7); });
  const forca = Array.from({length: FILAS}, (_, i) => W.reduce((a, v) => a + v[i], 0)), mx = Math.max(...forca), lenta = alisa(forca, 9), fase = alturas.map(() => 0), R = new Float32Array(FILAS * COLS), RE = [], IM = [], erros = new Array(FILAS).fill(0), fund = new Array(FILAS).fill(0), voltas = []; let f0 = 0, nomeF = -1;
  for(let i = 0; i < FILAS; i++){ const re = new Float32Array(K + 1), im = new Float32Array(K + 1), sons = []; alturas.forEach((m, a) => { if(W[a][i] > 0.004 * mx) sons.push({f: hz(m), w: W[a][i], a}); });
    if(sons.length) f0 = fundamental(sons, f0); const notas = []; voltas.push({f0: sons.length ? f0 : 0, forca: forca[i] / mx, notas});
    for(const {f, w, a} of sons){ const r = f / f0, k = Math.max(1, Math.min(K, Math.round(r))); const erro = r - k; erros[i] += w / forca[i] * Math.min(1, Math.abs(erro) / 0.25); const giro = Math.sign(erro) * Math.min(0.5, (Math.abs(erro) / 0.25) ** 2 * 0.3); fase[a] += TAU * giro; const A = w / forca[i] * (4 / k) ** 0.5; notas.push({midi: alturas[a], hz: f, razao: r, k, erro, giro, peso: w / forca[i], corte: A * 0.21 * (0.45 + 0.55 * forca[i] / mx) * (1 - Math.tanh((0.02 + 0.2 * (lenta[i] / mx) ** 1.5 + 0.21 * (0.45 + 0.55 * forca[i] / mx)) / 0.56) ** 2)}); re[k] += A * Math.cos(fase[a]); im[k] += A * Math.sin(fase[a]); }   // grave corta fundo e largo; agudo, raso e fino
    if(ruido) for(let k = 1; k <= K; k++){ const A = 1.5 * ruido() / Math.sqrt(K), q = TAU * ruido(); re[k] = A * Math.cos(q); im[k] = A * Math.sin(q); }   // chiado: todas as ondas, sorteadas a cada volta
    if(ruido) erros[i] = 1; fund[i] = ruido || !sons.length ? -1 : nomeF = baixoDoAcorde(sons, nomeF); RE.push(re); IM.push(im); }
  const passa = Z => { const out = Z.map(() => new Float32Array(K + 1)); for(let k = 1; k <= K; k++) alisa(Z.map(v => v[k]), LAMINA).forEach((x, i) => { out[i][k] = x; }); return out; }, ZR = passa(RE), ZI = passa(IM);
  for(let i = 0; i < FILAS; i++){ const re = ZR[i], im = ZI[i], fo = forca[i] / mx, toca = 1 - Math.exp(-fo * 30);
    for(let j = 0; j < COLS; j++){ const a = j / COLS * TAU; let d = 0; for(let k = 1; k <= K; k++) if(re[k] || im[k]) d += re[k] * Math.cos(k * a) + im[k] * Math.sin(k * a);
      const fundo = 0.02 + 0.2 * (lenta[i] / mx) ** 1.5 + 0.21 * (0.45 + 0.55 * fo) * (1 + d), b = bloco(a); R[i * COLS + j] = b + (Math.min(b, 0.74 - 0.56 * Math.tanh(Math.max(0, fundo) / 0.56)) - b) * toca; } }
  R.erro = alisa(erros, 4); R.fund = fund; R.toca = forca.map(f => 1 - Math.exp(-f / mx * 30));   // para a pintura: 0 = harmonia exata, 1 = nada combina
  R.voltas = voltas;   // os números de cada volta, para os gráficos
  return R;
}
// quanto um corte erra o da volta anterior, relativo ao tamanho dos cortes (0 = tudo alinhado)
export function desencontro(R){ let d = 0, s = 0; for(let i = 1; i < FILAS; i++){ let m = 0; for(let j = 0; j < COLS; j++) m += R[i * COLS + j] / COLS; for(let j = 0; j < COLS; j++){ d += (R[i * COLS + j] - R[(i - 1) * COLS + j]) ** 2; s += (R[i * COLS + j] - m) ** 2; } } return Math.sqrt(d / s); }
