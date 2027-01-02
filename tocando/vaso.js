// Vaso: os números da talha (ondas, erro, giro, força, acorde) moldam uma parede fina de porcelana que sobe camada por camada, como numa impressora 3D.
// Meu, igual para todas as músicas: barriga e ombro, o lado da torção e a dobra de crista redonda.
// Da música: quantas dobras, quão fundas, quanto torcem, onde se juntam ou se dividem, a cor, o brilho, as gotas,
// a largura do pé (força do começo) e a abertura do gargalo e da boca (força do fim).
import { talha, FILAS } from './talha.js';
const TAU = Math.PI * 2, K = 30;
export const COLS = 640, N = FILAS, ALTURA = 2.1, TORCE = 1 / 48, FINO = 8;   // FINO: quantas camadas vizinhas se misturam
const silhueta = (pe, garganta) => [[0, pe], [0.03, pe + 0.04], [0.22, 0.56], [0.48, 0.655], [0.7, 0.62], [0.82, 0.49], [0.895, garganta + 0.09], [0.935, garganta], [0.965, garganta + 0.012], [1, garganta * 1.5 + 0.07]];
const suave = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export function perfil(u, PONTOS){ let i = 0; while(i < PONTOS.length - 2 && u > PONTOS[i + 1][0]) i++; const at = j => PONTOS[Math.max(0, Math.min(PONTOS.length - 1, j))], [x1, y1] = at(i), [x2, y2] = at(i + 1), inc = j => { const a = at(j - 1), b = at(j + 1); return (b[1] - a[1]) / (b[0] - a[0]); }, h = x2 - x1, s = (u - x1) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * y1 + (s3 - 2 * s2 + s) * h * inc(i) + (3 * s2 - 2 * s3) * y2 + (s3 - s2) * h * inc(i + 1); }
export const subida = i => i / (FILAS - 1);   // camada → altura (0 a 1)
const alisa = (v, s) => { const r = Math.ceil(s * 2.5); return v.map((_, i) => { let a = 0, w = 0; for(let k = -r; k <= r; k++){ const q = v[Math.max(0, Math.min(v.length - 1, i + k))], e = Math.exp(-k * k / (2 * s * s)); a += q * e; w += e; } return a / w; }); };

// gota = surpresa: nota 5 semitons ou mais acima de tudo que soa nos 3 s antes e depois, e que não se repete nesse intervalo.
// O agudo de um arpejo repetido não conta: já é esperado.
// Fica na direção da nota (30° por semitom) e é moldada na própria parede.
export const SALTO = 5, VIZINHO = 3;
export function saltos(ns){ return ns.map(n => { let m = 0; for(const q of ns) if(q !== n && q.t0 < n.t0 + VIZINHO && q.t1 > n.t0 - VIZINHO) m = Math.max(m, q.midi); return {...n, salto: m ? n.midi - m : 0}; }).filter(n => n.salto >= SALTO); }

export function vaso(ns, fim){ const T = talha(ns, fim), V = T.voltas, fase = new Map(), RE = [], IM = [], torcao = []; let tau = 0;
  const forca = V.map(v => v.forca), lenta = alisa(forca, 32), giroM = alisa(V.map(v => v.notas.reduce((s, n) => s + n.peso * Math.abs(n.giro), 0)), 12);
  V.forEach((v, i) => { const re = new Float32Array(K + 1), im = new Float32Array(K + 1); tau += giroM[i] * TORCE * TAU; torcao.push(tau);
    for(const n of v.notas){ const f = (fase.get(n.midi) || 0) + TAU * n.giro * 0.06; fase.set(n.midi, f); n.fase = f; n.onda = n.peso * (4 / Math.max(3, n.k)) ** 0.75; re[n.k] += n.onda * Math.cos(f); im[n.k] += n.onda * Math.sin(f); }   // o giro próprio de cada nota faz as dobras se juntarem e se dividirem
    RE.push(re); IM.push(im); });
  const passa = Z => { const o = Z.map(() => new Float32Array(K + 1)); for(let k = 1; k <= K; k++) alisa(Z.map(v => v[k]), FINO).forEach((x, i) => { o[i][k] = x; }); return o; }, ZR = passa(RE), ZI = passa(IM);
  const media = (a, b) => { let x = 0, w = 0; for(let i = Math.floor(a * FILAS); i < b * FILAS; i++){ x += forca[i]; w++; } return x / w; }, tudo = media(0, 1), ini = Math.min(1.5, media(0, 0.04) / tudo), fin = Math.min(1.5, media(0.95, 0.995) / tudo), forma = silhueta(0.28 + 0.12 * ini, 0.07 + 0.13 * fin ** 1.4);
  const raio = new Float32Array(N * COLS), crista = new Float32Array(N * COLS), liso = new Float32Array(N), cai = new Float32Array(N), fundo = new Float32Array(N);
  for(let i = 0; i < N; i++){ const q = Math.min(FILAS - 1, i), u = subida(i), dobra = (0.45 + 0.55 * suave(u, 0, 0.18)) * (1 - 0.55 * suave(u, 0.8, 0.9)) * (1 - suave(u, 0.975, 1)), p = perfil(u, forma), cheio = 1 + 0.2 * (lenta[q] - 0.7) * (1 - suave(u, 0.72, 0.88)), A = 0.36 * (0.5 + 0.5 * forca[q]) * dobra * p / 0.65; const t = torcao[q]; liso[i] = p * cheio; cai[i] = 0.06 * dobra; fundo[i] = A;
    for(let j = 0; j < COLS; j++){ const a = j / COLS * TAU - t; let d = 0; for(let k = 1; k <= K; k++) if(ZR[q][k] || ZI[q][k]) d += ZR[q][k] * Math.cos(k * a) + ZI[q][k] * Math.sin(k * a); const c = Math.max(0.0001, Math.min(1, 0.5 + 0.62 * d)) ** 0.62; crista[i * COLS + j] = c; raio[i * COLS + j] = liso[i] + A * (c - 0.66); } }   // ** 0.62: crista larga e redonda, vão estreito
  V.forEach((v, i) => { for(const n of v.notas) n.mm = n.onda * 0.62 * 0.62 * fundo[i] * 100; });
  const pingo = new Float32Array(N * COLS), pingoPc = new Int8Array(N * COLS), dy = ALTURA / (N - 1);
  const gotas = saltos(ns).map(n => { const tam = 0.05 + 0.0032 * Math.min(12, n.salto - SALTO), i = Math.max(Math.ceil(tam / dy) + 2, Math.min(N - Math.ceil(2.6 * tam / dy) - 14, Math.round(n.t0 / fim * (N - 1)))), j = Math.round((n.midi % 12) / 12 * COLS) % COLS, R = liso[i];
    for(let q = Math.floor(i - tam / dy); q <= i + 2.6 * tam / dy; q++) for(let w = -80; w <= 80; w++){ const y = (q - i) * dy / tam, x = w / COLS * TAU * R / tam, larg = y > 0 ? Math.max(0.05, 1 - y / 2.6) ** 0.8 : 1, ro = Math.hypot(x / larg, y > 0 ? y / 2.6 : y); if(ro >= 1) continue; const o = q * COLS + (j + w + COLS) % COLS, h = (1 - ro * ro) ** 1.3; if(h > pingo[o]){ const e = suave(h, 0, 0.55); raio[o] = raio[o] * (1 - e) + (liso[q] + fundo[q] * 0.2) * e + h * tam * (y > 0 ? larg : 1); crista[o] += (0.86 - crista[o]) * e; pingo[o] = h; pingoPc[o] = n.midi % 12; } }
    return {...n, i, j, tam}; });
  return {fundo, gotas, pingo, pingoPc, ini, fin, raio, crista, liso, cai, voltas: V, erro: T.erro, fund: T.fund, torcao, giro: giroM}; }
