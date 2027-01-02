// A conta de uma camada, aberta nota por nota. Refaz a parede só com os números das notas, sem olhar o vaso pronto: serve de nota de apoio e de conferência.
//   parede(ângulo) = vaso sem música + soma das ondas + acabamento
//   onda de uma nota = k voltas completas em torno do vaso, k = nota ÷ som fundamental, arredondado. Só k inteiro fecha o círculo sem emenda.
//   acabamento = a dobra de crista redonda e vão estreito (escolha minha, igual para todas as músicas)
import { FILAS } from './talha.js';
import { COLS, FINO } from './vaso.js';
const TAU = Math.PI * 2, MM = 100;   // 1 unidade da peça = 10 cm
export function conta(V, i){ const m = new Map(), r = Math.ceil(FINO * 2.5); let w = 0;
  for(let q = -r; q <= r; q++){ const e = Math.exp(-q * q / (2 * FINO * FINO)); w += e; for(const n of V.voltas[Math.max(0, Math.min(FILAS - 1, i + q))].notas){ const c = n.midi + ':' + n.k, o = m.get(c) || {midi: n.midi, k: n.k, a: 0, b: 0}; o.a += n.onda * Math.cos(n.fase) * e; o.b += n.onda * Math.sin(n.fase) * e; m.set(c, o); } }   // cada camada mistura as vizinhas, como barro mole
  const A = V.fundo[i], t = V.torcao[i], ondas = [...m.values()].map(o => { const a = o.a / w, b = o.b / w; return {midi: o.midi, k: o.k, fase: Math.atan2(b, a) + o.k * t, amp: Math.hypot(a, b) * 0.62 * A * MM, em: g => (a * Math.cos(o.k * (g - t)) + b * Math.sin(o.k * (g - t))) * 0.62 * A * MM}; }).sort((x, y) => y.amp - x.amp), liso = V.liso[i] * MM;
  const em = g => { let soma = 0; for(const o of ondas) soma += o.em(g); const c = Math.max(0.0001, Math.min(1, 0.5 + (A ? soma / MM / A : 0))) ** 0.62, parede = liso + A * MM * (c - 0.66); return {liso, soma, acabamento: parede - liso - soma, parede}; };   // tudo em mm
  return {ondas, liso, em}; }
// maior diferença, em mm, entre a conta e o raio desenhado. Nas gotas a parede é moldada à parte, então elas ficam de fora.
export function confere(V, i, raio, C = conta(V, i)){ let d = 0, n = 0; for(let j = 0; j < COLS; j++){ if(V.pingo[i * COLS + j]) continue; d = Math.max(d, Math.abs(C.em(j / COLS * TAU).parede - raio(j) * MM)); n++; } return {d, n}; }
