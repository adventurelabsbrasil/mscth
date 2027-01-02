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
  assert.equal(V.esmalte.tonica, 0); assert.ok(Math.min(...V.fio.flat().map(p => p.t)) < V.pe + 0.3, 'o canto do primeiro instante precisa aparecer'); assert.equal(Math.max(...V.fundo.slice(0, Math.floor(V.pe / V.tot * N) - 1)), 0); assert.equal(V.esmalte.paleta[0], 4); assert.equal(M.fio.length, 0); assert.ok(M.marca.every(v => v === 0)); assert.ok(V.fio.length > 0); assert.ok(M.liso[Math.round(N * 0.3)] > M.liso[Math.round(N * 0.7)] * 1.05);
  for(let i = 0; i < V.raio.length; i++) assert.ok(V.raio[i] + V.cava[i] > 0.08 && V.raio[i] < 1); const bb = V.batidas.filter(b => b.tipo === 'bumbo'), passo = 2 * Math.PI / (V.volta / 1); for(const b of bb){ const k = (b.ang - bb[0].ang) / passo; assert.ok(Math.abs(k - Math.round(k)) < 0.12, 'coluna ' + k); } assert.ok(Math.max(...V.fio.flat().map(p => p.y / 2.1 * V.tot - p.t)) <= 0); assert.equal(COLS * N, V.raio.length);
});
test('nada aparece antes de soar: mudar o futuro da música não muda a parede já feita', async () => {
  const {vasoFaixas} = await import('../tocando/faixas.js'), {COLS, N} = await import('../tocando/vaso.js'), meio = N0 / 2, corta = x => x.map((v, i) => i < meio ? v : 0), bat = new Float32Array(N0); for(let k = 0; k * 0.5 < DUR - 1; k++) bate(bat, 0.25 + k * 0.5, k % 2 ? 'caixa' : 'bumbo');
  const V = await vasoFaixas({voz: tom(220), baixo: tom(65.41), bateria: bat, harmonia: tom(329.63)}, SR); for(const b of V.batidas){ const i = Math.round(b.i), topo = Math.floor(b.t / V.tot * (N - 1)); assert.ok(i <= topo); }
  for(let i = 0; i < N; i++) for(let j = 0; j < COLS; j += 3){ const o = i * COLS + j; if(V.cava[o]) assert.ok(V.quando[o] >= i / (N - 1) * V.tot - 0.01 || i < 20, `camada ${i} furada em ${V.quando[o]} s`); }
  const {analisa, vasoEspectro} = await import('../tocando/espectro.js'), h = tom(329.63); const A = vasoEspectro(await analisa(h, SR), 'oitava'), B = vasoEspectro(await analisa(corta(h), SR), 'oitava'); let d = 0; for(let o = 0; o < (N / 2 - 1) * COLS; o++) d = Math.max(d, Math.abs(A.niv[o] - B.niv[o])); assert.ok(d < 0.02, 'dobras viram o futuro: ' + d);
});
test('resto do separador não vira marca, e a parede pendurada é medida', async () => {
  const {vasoFaixas} = await import('../tocando/faixas.js'), {medidas} = await import('../tocando/trilhas.js'), {COLS, N, ALTURA} = await import('../tocando/vaso.js'), fraco = tom(440).map(v => v * 0.01);
  const V = await vasoFaixas({voz: fraco, baixo: fraco, bateria: fraco, harmonia: tom(329.63)}, SR); assert.deepEqual(V.quem, {voz: false, baixo: false, bateria: false, harmonia: true}); assert.equal(V.batidas.length, 0); assert.equal(V.fio.length, 0);
  const cone = k => { const raio = new Float32Array(N * COLS); for(let i = 0; i < N; i++) raio.fill(0.3 + k * i / (N - 1) * ALTURA, i * COLS, (i + 1) * COLS); return medidas({raio, cava: new Float32Array(N * COLS), liso: new Float32Array(N).fill(0.3)}, COLS, ALTURA).pendurada; }; assert.equal(cone(0.8), 0); assert.ok(cone(1.3) > 0.99);
});
