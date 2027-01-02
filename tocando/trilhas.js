// Os parâmetros da música ao lado do vaso, na vertical: altura = tempo, a mesma escala da peça. Cada trecho do gráfico está na altura do pedaço de parede que ele criou.
import { FILAS } from './talha.js';
export const NOMES = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];
export const COLUNAS = [['voz', 0.3], ['bateria', 0.2], ['harmonia', 0.28], ['baixo', 0.22]];
export const cor = (pc, l = 62) => `hsl(${(120 + pc * 30) % 360} 60% ${l}%)`;
export function desenha(V, g, w, h){ g.clearRect(0, 0, w, h); const Y = t => h * (1 - t / V.tot), vao = w * 0.035, E = V.esmalte; let x0 = 0;
  for(const [k, f] of COLUNAS){ const x = x0 + vao / 2, l = w * f - vao, alt = h / FILAS + 0.6; x0 += w * f; g.fillStyle = '#ffffff0a'; g.fillRect(x, 0, l, h);
    if(k === 'voz'){ g.strokeStyle = '#f0b64a'; g.lineWidth = Math.max(1, w / 220); g.lineCap = 'round'; for(const q of V.fio){ g.beginPath(); q.forEach((p, i) => { const X = x + l * (0.06 + 0.88 * Math.max(0, Math.min(1, (p.m - V.lo) / (V.hi - V.lo)))); i ? g.lineTo(X, Y(p.t)) : g.moveTo(X, Y(p.t)); }); g.stroke(); } }
    if(k === 'bateria'){ for(const b of V.batidas){ const [a, r] = {bumbo: [0.2, 0.15], caixa: [0.55, 0.11], prato: [0.85, 0.06]}[b.tipo]; g.fillStyle = `rgba(227,211,184,${0.35 + 0.65 * b.forca})`; g.fillRect(x + l * (a - r), Y(b.t) - 0.6, l * r * 2, Math.max(1.2, h / 700)); } }
    if(k === 'harmonia') for(let i = 0; i < FILAS; i++) for(let p = 0; p < 12; p++){ const v = V.doze[i * 12 + p]; if(v < 0.15) continue; g.fillStyle = E.paleta.includes(p) ? cor(p) : '#a39a88'; g.globalAlpha = Math.min(1, v ** 1.6); g.fillRect(x + l * p / 12, h * (1 - (i + 1) / FILAS), l / 12 - 0.5, alt); } g.globalAlpha = 1;
    if(k === 'baixo'){ g.fillStyle = cor(E.tonica, 45); for(let i = 0; i < FILAS; i++) g.fillRect(x, h * (1 - (i + 1) / FILAS), l * Math.min(1, V.grave[i]), alt); } } }
// o que cada som faz neste instante, em palavras curtas. s = instante da música
export function agora(V, s, pts){ const t = s + V.pe, i = Math.max(0, Math.min(FILAS - 1, Math.floor(t / V.tot * FILAS))); let p = null; for(const q of pts){ if(q.t > t) break; p = q; } const b = V.batidas.filter(z => z.t <= t && t - z.t < 0.18).at(-1), d = [...V.doze.subarray(i * 12, i * 12 + 12)], h = d.map((v, k) => [v, k]).filter(z => z[0] > 0.55).sort((a, c) => c[0] - a[0]).slice(0, 3).map(z => NOMES[z[1]]);
  return {voz: !V.quem.voz ? 'não tem' : p && t - p.t < 0.12 ? NOMES[Math.round(p.m) % 12] + (Math.floor(Math.round(p.m) / 12) - 1) : '–', bateria: !V.quem.bateria ? 'não tem' : b ? b.tipo : '–', harmonia: h.join(' ') || '–', baixo: `${Math.round(Math.min(1, V.grave[i]) * 100)}%`}; }
// medidas de oficina, em cm (1 unidade = 10 cm). pendurada: parte da parede que abre para fora mais de 45 graus enquanto sobe, onde o barro mole tende a ceder
export function medidas(V, COLS, altura){ const y = altura / (FILAS - 1), m = V.liso, a = Math.round(FILAS * 0.02), r = (i, j) => V.raio[i * COLS + j] + V.cava[i * COLS + j]; let bojo = 0, fino = 9, mal = 0, tot = 0;
  for(let i = a; i < FILAS - a; i++) for(let j = 0; j < COLS; j += 2){ const q = r(i, j); bojo = Math.max(bojo, q); tot++; if((r(Math.min(FILAS - 1, i + 3), j) - r(Math.max(0, i - 3), j)) / (6 * y) > 1) mal++; } for(let i = a; i < FILAS - a; i++) fino = Math.min(fino, m[i]);
  return {base: m[a] * 20, bojo: bojo * 20, fino: fino * 20, pendurada: mal / tot}; }
