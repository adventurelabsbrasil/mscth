// O som esculpindo: a parede é o próprio espectro da gravação, sem notas nem acordes no meio. Sem DOM.
//   altura no vaso = tempo     ângulo = frequência     quanto a parede sai = energia naquela frequência, em decibéis
// Dois jeitos de dar a volta:
//   'oitava'  uma volta = uma oitava. Dó encosta no Dó de cima, então o círculo fecha sozinho; oitavas da mesma nota caem no mesmo lugar.
//   'inteiro' grave na frente, agudo atrás, espelhado dos dois lados. Cada harmônico aparece no seu lugar: é o timbre à mostra.
import { FILAS } from './talha.js';
import { COLS, perfil, subida } from './vaso.js';
export const GRAVE = 55, OITAVAS = 7, POR = 120, Q = OITAVAS * POR, DIN = 48;   // 55 a 7040 Hz, 120 passos por oitava; DIN = faixa de dB que vira relevo
const TAU = Math.PI * 2, suave = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const freq = q => GRAVE * 2 ** (q / POR), pcDe = q => ((9 + q / POR * 12) % 12);   // 55 Hz = Lá
const alisa = (v, n, passo, desl, s, roda) => { const r = Math.ceil(s * 2.5), g = [], o = new Float32Array(n); for(let k = -r; k <= r; k++) g.push(roda ? Math.exp(-k * k / (2 * s * s)) : k > 0 ? 0 : (k * k + 0.15) * Math.exp(k / (s * 0.45)));   // no tempo só olha para trás: nada aparece antes de soar
  for(let i = 0; i < n; i++){ let a = 0, w = 0; for(let k = -r; k <= r; k++){ const q = roda ? (i + k + n) % n : Math.max(0, Math.min(n - 1, i + k)); a += v[desl + q * passo] * g[k + r]; w += g[k + r]; } o[i] = a / w; } for(let i = 0; i < n; i++) v[desl + i * passo] = o[i]; };

export function fft(re, im){ const n = re.length; for(let i = 1, j = 0; i < n; i++){ let b = n >> 1; for(; j & b; b >>= 1) j ^= b; j ^= b; if(i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for(let L = 2; L <= n; L <<= 1){ const h = L >> 1, c = Math.cos(TAU / L), s = -Math.sin(TAU / L); for(let i = 0; i < n; i += L){ let a = 1, b = 0; for(let k = i; k < i + h; k++){ const x = re[k + h] * a - im[k + h] * b, y = re[k + h] * b + im[k + h] * a; re[k + h] = re[k] - x; im[k + h] = im[k] - y; re[k] += x; im[k] += y; const t = a * c - b * s; b = a * s + b * c; a = t; } } } }
function potencia(x, c, n){ const re = new Float64Array(n), im = new Float64Array(n); for(let i = 0; i < n; i++) re[i] = (x[c - (n >> 1) + i] || 0) * (0.5 - 0.5 * Math.cos(TAU * i / n)); fft(re, im); const p = new Float32Array(n >> 1); for(let i = 0; i < n >> 1; i++) p[i] = (re[i] * re[i] + im[i] * im[i]) / (n * n); return p; }
// espectro de um instante: janela longa para o grave (precisa para separar as notas), curta para o agudo (precisa para seguir o tempo)
export function instante(x, c, sr, out, o = 0){ const A = 32768, B = 8192, pa = potencia(x, c, A), pb = potencia(x, c, B); for(let q = 0; q < Q; q++){ const f = freq(q), curto = f >= 880, p = curto ? pb : pa, b = f / sr * (curto ? B : A), i = Math.floor(b), e = b - i, m = b * (2 ** (0.5 / POR) - 1); let v = (p[i] || 0) * (1 - e) + (p[i + 1] || 0) * e; for(let k = Math.ceil(b - m); k <= b + m; k++) v = Math.max(v, p[k] || 0); out[o + q] = v * (f / 440); } }   // pega o maior da faixa, para um pico fino não cair entre dois passos; f/440: o agudo tem menos energia por natureza; isto equilibra
// cada camada ouve só o que já tocou: a janela termina no fim da camada
export async function analisa(x, sr, anda = async () => {}){ const S = new Float32Array(FILAS * Q); for(let i = 0; i < FILAS; i++){ instante(x, Math.round((i + 1) / FILAS * x.length) - 16384, sr, S, i * Q); if(i % 25 === 24) await anda((i + 1) / FILAS); } return S; }

// passos do espectro em cada ângulo. j = 0…COLS−1; na oitava, j/COLS = classe da nota ÷ 12, com Dó em 0 (o mesmo lugar das gotas)
export function onde(modo, j){ if(modo === 'oitava'){ const r = []; for(let q = ((j / COLS * 12 - 9 + 12) % 12) / 12 * POR; q < Q - 1; q += POR) r.push(q); return r; } const d = Math.abs(((j / COLS - 0.25 + 1.5) % 1) - 0.5) * 2; const q = d * (Q - 4) + 1, v = (Q - 4) / COLS * 2 / 3; return [q, Math.max(0, q - v), q + v]; }
export function niveis(S, i, modo, teto, out = new Float32Array(COLS), o = 0){ for(let j = 0; j < COLS; j++){ let p = 0; for(const q of onde(modo, j)){ const a = Math.floor(q), e = q - a; p += S[i * Q + a] * (1 - e) + S[i * Q + a + 1] * e; } out[o + j] = Math.max(0, Math.min(1, 1 + 10 * Math.log10(p / teto + 1e-12) / DIN)); } return out; }
export function tetoDe(S, modo){ const m = []; for(let i = 0; i < FILAS; i += 2){ let x = 0; for(let j = 0; j < COLS; j += 4){ let p = 0; for(const q of onde(modo, j)) p += S[i * Q + Math.round(q)]; x = Math.max(x, p); } m.push(x); } return m.sort((a, b) => a - b)[Math.floor(m.length * 0.95)] || 1e-9; }

export function vasoEspectro(S, modo){ const n = FILAS * COLS, teto = tetoDe(S, modo), niv = new Float32Array(n); for(let i = 0; i < FILAS; i++) niveis(S, i, modo, teto, niv, i * COLS);
  for(let i = 0; i < FILAS; i++) alisa(niv, COLS, 1, i * COLS, modo === 'oitava' ? 3.2 : 1.4, true); for(let j = 0; j < COLS; j++) alisa(niv, FILAS, COLS, j, 1.6, false);
  const vol = new Float32Array(FILAS); for(let i = 0; i < FILAS; i++){ let s = 0; for(let j = 0; j < COLS; j++) s += niv[i * COLS + j]; vol[i] = s / COLS; } alisa(vol, FILAS, 1, 0, 26, false); const mv = Math.max(...vol) || 1;
  const forma = [[0, 0.3], [0.03, 0.33], [0.24, 0.45], [0.5, 0.52], [0.72, 0.49], [0.85, 0.36], [0.92, 0.25], [0.96, 0.25], [1, 0.33]], raio = new Float32Array(n), crista = new Float32Array(n), cai = new Float32Array(FILAS), liso = new Float32Array(FILAS);
  for(let i = 0; i < FILAS; i++){ const u = subida(i), d = (0.4 + 0.6 * suave(u, 0, 0.12)) * (1 - 0.6 * suave(u, 0.84, 0.93)) * (1 - suave(u, 0.975, 1)); liso[i] = perfil(u, forma) * (1 + 0.3 * (vol[i] / mv - 0.75) * (1 - suave(u, 0.76, 0.9)) * suave(u, 0, 0.1)); cai[i] = 0.02 * d; for(let j = 0; j < COLS; j++){ const o = i * COLS + j, c = niv[o] ** 1.7; crista[o] = c; raio[o] = liso[i] + 0.27 * d * c; } }
  return {raio, crista, cai, liso, niv, teto, modo, fund: new Array(FILAS).fill(-1), erro: new Float32Array(FILAS), pingo: new Float32Array(n), pingoPc: new Int8Array(n), pc: Float32Array.from({length: COLS}, (_, j) => pcDe(onde(modo, j)[0]))}; }
