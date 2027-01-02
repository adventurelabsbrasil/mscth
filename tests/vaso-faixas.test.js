const test = require('node:test'), assert = require('node:assert');
const SR = 44100, DUR = 40, N0 = SR * DUR; let s = 7; const acaso = () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1;
const tom = (f, a = 0.3) => Float32Array.from({length: N0}, (_, i) => a * (Math.sin(2 * Math.PI * f * i / SR) + 0.4 * Math.sin(4 * Math.PI * f * i / SR)));
const bate = (x, t, tipo) => { for(let i = 0; i < SR * 0.12; i++){ const q = Math.round(t * SR) + i, e = Math.exp(-i / SR / 0.03); if(q < x.length) x[q] += tipo === 'bumbo' ? 0.8 * e * Math.sin(2 * Math.PI * 60 * i / SR) : 0.5 * e * acaso(); } };
test('bateria: acha cada batida, separa bumbo de caixa e mede o andamento', async () => {
  const {batidas, pulso, reduz} = await import('../tocando/faixas.js'), x = new Float32Array(N0); for(let k = 0; k * 0.5 < DUR - 1; k++) bate(x, 0.25 + k * 0.5, k % 2 ? 'caixa' : 'bumbo');   // 120 por minuto
  const d = batidas(reduz(x, 2), SR / 2), b = d.lista.filter(q => q.tipo === 'bumbo'), c = d.lista.filter(q => q.tipo === 'caixa'); assert.ok(Math.abs(b.length - 39) <= 2, 'bumbo ' + b.length); assert.ok(Math.abs(c.length - 39) <= 2, 'caixa ' + c.length); for(const q of b) assert.ok(Math.abs(((q.t - 0.25 + 0.5) % 1) - 0.5) < 0.04); assert.ok(Math.abs(60 / pulso(d.fluxo, SR / 2) - 120) < 0.5);
});
test('voz: a altura cantada sai certa e o silêncio não vira fio', async () => {
  const {canto, frases, reduz} = await import('../tocando/faixas.js'), x = tom(220); for(let i = SR * 10; i < SR * 20; i++) x[i] = 0; const f = frases(canto(reduz(x, 4), SR / 4)); assert.equal(f.length, 2); for(const p of f.flat()){ assert.ok(Math.abs(p.m - 57) < 0.2); assert.ok(p.t < 10.1 || p.t > 19.9); }
});
test('vaso com sons separados: cada som muda só a sua parte, e a batida regular cai em colunas', async () => {
  const {vasoFaixas} = await import('../tocando/faixas.js'), {COLS, N} = await import('../tocando/vaso.js'), zero = new Float32Array(N0), bat = new Float32Array(N0); for(let k = 0; k * 0.5 < DUR - 1; k++) bate(bat, 0.25 + k * 0.5, k % 2 ? 'caixa' : 'bumbo');
  const baixo = tom(65.41), h = tom(329.63); for(let i = N0 / 2; i < N0; i++) baixo[i] *= 0.1; const V = await vasoFaixas({voz: tom(220), baixo, bateria: bat, harmonia: h}, SR), M = await vasoFaixas({voz: zero, baixo, bateria: zero, harmonia: h}, SR);
  assert.equal(V.esmalte.tonica, 0); assert.equal(V.esmalte.paleta[0], 4); assert.equal(M.fio.length, 0); assert.ok(M.marca.every(v => v === 0)); assert.ok(V.fio.length > 0); assert.ok(M.liso[Math.round(N * 0.3)] > M.liso[Math.round(N * 0.7)] * 1.05);
  for(let i = 0; i < V.raio.length; i++) assert.ok(V.raio[i] > 0.08 && V.raio[i] < 1); const bb = V.batidas.filter(b => b.tipo === 'bumbo'), passo = 2 * Math.PI / (V.volta / 1); for(const b of bb){ const k = (b.ang - bb[0].ang) / passo; assert.ok(Math.abs(k - Math.round(k)) < 0.12, 'coluna ' + k); } assert.ok(Math.max(...V.fio.flat().map(p => p.y / 2.1 * V.dur - p.t)) <= 0); assert.equal(COLS * N, V.raio.length);
});
