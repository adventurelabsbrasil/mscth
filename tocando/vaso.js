// Vaso: os números da talha (ondas, erro, giro, força, acorde) moldam uma parede fina de porcelana que sobe camada por camada, como numa impressora 3D.
// Meu, igual para todas as músicas: a silhueta (pé, barriga, ombro, gargalo), o lado da torção e a dobra de crista redonda.
// Da música: quantas dobras, quão fundas, quanto torcem, onde se juntam ou se dividem, a cor e o brilho.
import { talha, FILAS } from './talha.js';
const TAU = Math.PI * 2, K = 30;
export const COLS = 480, GOLA = 70, N = FILAS + GOLA, CORPO = 0.85, ALTURA = 2.1, TORCE = 1 / 24;
const PONTOS = [[0, 0.37], [0.03, 0.41], [0.22, 0.56], [0.48, 0.655], [0.7, 0.62], [0.82, 0.48], [0.885, 0.235], [0.925, 0.15], [0.96, 0.16], [1, 0.285]];
const suave = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export function perfil(u){ let i = 0; while(i < PONTOS.length - 2 && u > PONTOS[i + 1][0]) i++; const at = j => PONTOS[Math.max(0, Math.min(PONTOS.length - 1, j))], [x1, y1] = at(i), [x2, y2] = at(i + 1), inc = j => { const a = at(j - 1), b = at(j + 1); return (b[1] - a[1]) / (b[0] - a[0]); }, h = x2 - x1, s = (u - x1) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * y1 + (s3 - 2 * s2 + s) * h * inc(i) + (3 * s2 - 2 * s3) * y2 + (s3 - s2) * h * inc(i + 1); }
export const subida = i => i <= FILAS ? i / FILAS * CORPO : CORPO + (i - FILAS) / GOLA * (1 - CORPO);   // fila → altura (0 a 1)
const alisa = (v, s) => { const r = Math.ceil(s * 2.5); return v.map((_, i) => { let a = 0, w = 0; for(let k = -r; k <= r; k++){ const q = v[Math.max(0, Math.min(v.length - 1, i + k))], e = Math.exp(-k * k / (2 * s * s)); a += q * e; w += e; } return a / w; }); };

export function vaso(ns, fim){ const T = talha(ns, fim), V = T.voltas, fase = new Map(), RE = [], IM = [], torcao = []; let tau = 0;
  const forca = V.map(v => v.forca), lenta = alisa(forca, 16), giroM = alisa(V.map(v => v.notas.reduce((s, n) => s + n.peso * Math.abs(n.giro), 0)), 6);
  V.forEach((v, i) => { const re = new Float32Array(K + 1), im = new Float32Array(K + 1); tau += giroM[i] * TORCE * TAU; torcao.push(tau);
    for(const n of v.notas){ const f = (fase.get(n.midi) || 0) + TAU * n.giro * 0.12; fase.set(n.midi, f); n.onda = n.peso * (4 / Math.max(3, n.k)) ** 0.75; re[n.k] += n.onda * Math.cos(f); im[n.k] += n.onda * Math.sin(f); }   // o giro próprio de cada nota faz as dobras se juntarem e se dividirem
    RE.push(re); IM.push(im); });
  const passa = Z => { const o = Z.map(() => new Float32Array(K + 1)); for(let k = 1; k <= K; k++) alisa(Z.map(v => v[k]), 6).forEach((x, i) => { o[i][k] = x; }); return o; }, ZR = passa(RE), ZI = passa(IM);
  const raio = new Float32Array(N * COLS), crista = new Float32Array(N * COLS), liso = new Float32Array(N), cai = new Float32Array(N), fundo = new Float32Array(N);
  for(let i = 0; i < N; i++){ const q = Math.min(FILAS - 1, i), u = subida(i), dobra = (0.45 + 0.55 * suave(u, 0, 0.18)) * (1 - suave(u, 0.76, 0.885)), p = perfil(u), cheio = 1 + 0.2 * (lenta[q] - 0.7) * (1 - suave(u, 0.72, 0.88)), A = 0.36 * (0.5 + 0.5 * forca[q]) * dobra * p / 0.65; let t = torcao[q]; if(i > q) t += (i - q) * giroM[q] * TORCE * TAU; liso[i] = p * cheio; cai[i] = 0.06 * dobra; fundo[i] = A;
    for(let j = 0; j < COLS; j++){ const a = j / COLS * TAU - t; let d = 0; for(let k = 1; k <= K; k++) if(ZR[q][k] || ZI[q][k]) d += ZR[q][k] * Math.cos(k * a) + ZI[q][k] * Math.sin(k * a); const c = Math.max(0.0001, Math.min(1, 0.5 + 0.62 * d)) ** 0.62; crista[i * COLS + j] = c; raio[i * COLS + j] = liso[i] + A * (c - 0.66); } }   // ** 0.62: crista larga e redonda, vão estreito
  V.forEach((v, i) => { for(const n of v.notas) n.mm = n.onda * 0.62 * 0.62 * fundo[i] * 100; });
  return {raio, crista, liso, cai, voltas: V, erro: T.erro, fund: T.fund, torcao, giro: giroM}; }
