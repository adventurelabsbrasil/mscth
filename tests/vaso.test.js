const test = require('node:test'), assert = require('node:assert');
test('vaso: boca lisa, parede sem buraco e mais torção onde as notas não se encaixam', async () => {
  const {vaso, COLS, N} = await import('../tocando/vaso.js'), f = ms => vaso(ms.map(midi => ({midi, vel: 0.6, t0: 0, t1: 20})), 20), V = f([60, 64, 67]);
  const faixa = i => { let a = 9, b = 0; for(let j = 0; j < COLS; j++){ const r = V.raio[i * COLS + j]; assert.ok(Number.isFinite(r)); a = Math.min(a, r); b = Math.max(b, r); } assert.ok(a > 0.05); return b - a; };
  let corpo = 0; for(let i = 0; i < N; i++){ const d = faixa(i); if(i > N - 3) assert.ok(d < 0.01); else corpo = Math.max(corpo, d); } assert.ok(corpo > 0.05);
  assert.ok(f([60, 61.4, 63.3, 66.6]).torcao.at(-1) > V.torcao.at(-1));
});
test('gota: nasce da nota que surpreende, não do agudo que se repete no arpejo', async () => {
  const {vaso, saltos, COLS} = await import('../tocando/vaso.js'), n = (midi, t0) => ({midi, vel: 0.6, t0, t1: t0 + 0.25});
  const arpejo = Array.from({length: 80}, (_, i) => n([60, 64, 67, 76][i % 4], i * 0.25)); assert.equal(saltos(arpejo).length, 0);
  const base = Array.from({length: 80}, (_, i) => n(60 + i % 5, i * 0.25)), V = vaso([...base, n(88, 10)], 20.3), liso = vaso(base, 20.3); assert.equal(liso.gotas.length, 0); assert.equal(V.gotas.length, 1);
  const g = V.gotas[0]; assert.ok(V.pingo[g.i * COLS + g.j] > 0.9);
});
test('conta: refazer a parede só com os números das notas dá o vaso desenhado, e a onda fecha a volta', async () => {
  const {vaso, COLS, N} = await import('../tocando/vaso.js'), {conta, confere} = await import('../tocando/conta.js'), fs = require('node:fs'), {parseMidi} = require('../tunel/midi-parse.js');
  for(const arq of ['fur-elise', 'bach-preludio-do']){ const b = fs.readFileSync(`${__dirname}/../midis/${arq}.mid`), q = parseMidi(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), s = 60 / q.bpm, ns = q.notes.map(n => ({midi: n.m, vel: 0.55, t0: n.s * s, t1: (n.s + n.d * 0.96) * s})), V = vaso(ns, Math.max(...ns.map(n => n.t1)) + 0.3);
    let pior = 0, pontos = 0; for(let i = 0; i < N; i++){ const k = confere(V, i, j => V.raio[i * COLS + j]); pior = Math.max(pior, k.d); pontos += k.n; } assert.ok(pior < 0.001, arq + ' ' + pior); assert.ok(pontos > 0.97 * N * COLS);
    const C = conta(V, 300); for(const o of C.ondas){ assert.ok(Number.isInteger(o.k)); assert.ok(Math.abs(o.em(0) - o.em(Math.PI * 2)) < 1e-9); } }
});
test('espectro: a parede sai na frequência que soa; oitavas caem no mesmo lugar só no modo oitava', async () => {
  const {analisa, vasoEspectro, onde, freq} = await import('../tocando/espectro.js'), {COLS, N} = await import('../tocando/vaso.js'), sr = 22050, tom = fs => Float32Array.from({length: sr * 6}, (_, i) => fs.reduce((s, f) => s + 0.3 * Math.sin(2 * Math.PI * f * i / sr), 0));
  const A = await analisa(tom([440]), sr), AA = await analisa(tom([440, 880]), sr), pico = V => { let m = 0; for(let j = 0; j < COLS; j++) if(V.niv[300 * COLS + j] > V.niv[300 * COLS + m]) m = j; return m; }, picos = V => { const l = V.niv.subarray(300 * COLS, 301 * COLS); let n = 0; for(let j = 0; j < COLS; j++) if(l[j] > 0.35 && l[j] > l[(j + 1) % COLS] && l[j] >= l[(j + COLS - 1) % COLS]) n++; return n; };
  const o = vasoEspectro(A, 'oitava'); assert.ok(Math.abs(pico(o) - 9 / 12 * COLS) <= 2); assert.equal(picos(o), 1); assert.equal(picos(vasoEspectro(AA, 'oitava')), 1); assert.equal(picos(vasoEspectro(AA, 'inteiro')), 4);
  assert.ok(Math.abs(12 * Math.log2(freq(onde('inteiro', pico(vasoEspectro(A, 'inteiro')))[0]) / 440)) < 0.5); for(const r of o.raio) assert.ok(r > 0.05 && r < 1); assert.equal(o.raio.length, N * COLS);
});
