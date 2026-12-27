// trajeto ao vivo: sem lista de instrumentos (PARTS vazia) e com LOOP "infinito", o que se toca tem que virar caminho
const test = require('node:test');
const assert = require('node:assert');
const { trajVivo, TRJ_HOP } = require('../tunel/trajeto.js');

const pos = (T, f) => Array.from(T.parts[0].pos.slice(f * 3, f * 3 + 3));
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));

test('nada tocado: sem trajeto', () => { assert.strictEqual(trajVivo({}, [], [], 3), null); });

test('a primeira nota já aparece, acesa e num lugar finito, no quadro em que foi tocada', () => {
  const T = trajVivo({}, [[60, 2.07, 0.05, 'acorde', 0.75]], [], 2.08), i = T.F - 1;
  assert.strictEqual(i, Math.floor(2.08 / TRJ_HOP));
  assert.ok(T.parts[0].act[i] > 0.9);
  assert.ok(pos(T, i).every(Number.isFinite) && T.lim > 0);
  assert.deepStrictEqual(T.parts[0].on.map(o => [o.f, o.m]), [[i, 60]]);
  assert.deepStrictEqual(T.soa, [60]);
});

test('notas diferentes caem em lugares diferentes, desde o começo', () => {
  const a = trajVivo({}, [[48, 0, 1, 'acorde', 0.75]], [], 1), b = trajVivo({}, [[78, 0, 1, 'melodia', 0.75]], [], 1);
  assert.ok(dist(pos(a, a.F - 1), pos(b, b.F - 1)) > 0.3 * a.lim);
});

test('tocando 10 minutos: a janela limita os quadros e o caminho não pula', () => {
  const S = {}, notes = []; let prev = null, max = 0, F = 0;
  for(let t = 0; t < 1200; t += TRJ_HOP){
    if(t % 1 === 0) notes.push([48 + (t * 7) % 30, t, 0.05, 'acorde', 0.75]);
    const n = notes[notes.length - 1]; n[2] = Math.max(0.05, t - n[1]);
    if(t < 700 && t > 40) continue;   // só monta o começo e a parte longa
    const T = trajVivo(S, notes, [], t), i = T.F - 1, x = pos(T, Math.max(0, i - 8)); F = Math.max(F, T.F);
    assert.strictEqual(i, Math.max(1, Math.round((t - T.t0) / TRJ_HOP)));
    if(prev && t > 701) max = Math.max(max, dist(x, prev) / T.lim); prev = x;
  }
  assert.ok(F <= 320 / TRJ_HOP + 2, 'quadros ' + F);
  assert.ok(max < 0.8, 'passo máximo ' + max);
});

test('bateria ao vivo ganha caminho próprio, mesmo sem piano', () => {
  const T = trajVivo({}, [], [[36, 1, 0.8]], 1.1, {36: 'kick'});
  assert.strictEqual(T.parts.length, 1); assert.ok(T.parts[0].drums);
  assert.strictEqual(T.parts[0].on[0].pk, 'kick');
});
