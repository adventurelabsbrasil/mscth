// trajeto: a mesma nota em contextos diferentes cai em pontos diferentes; o caminho é contínuo
const test = require('node:test');
const assert = require('node:assert');
const { trajFrames, pcaN, TRJ_HOP } = require('../tunel/trajeto.js');

test('a mesma nota com acompanhamentos diferentes vira quadros diferentes', () => {
  // E4 sozinho no tempo 0; E4 com C e G no tempo 8 (acorde de C); E4 com A e C# no tempo 16 (acorde de A)
  const notes = [[64, 0, 2, 'melodia', 0.8, 0], [64, 8, 2, 'melodia', 0.8, 0], [48, 8, 2, 'acorde', 0.8, 0], [55, 8, 2, 'acorde', 0.8, 0],
                 [64, 16, 2, 'melodia', 0.8, 0], [45, 16, 2, 'acorde', 0.8, 0], [61, 16, 2, 'acorde', 0.8, 0]];
  const fr = trajFrames(notes, [], ['piano'], 20, null);
  const at = b => fr.X[Math.round((b + 0.5) / TRJ_HOP)];
  const dist = (a, b) => Math.hypot(...Array.from(a).map((x, i) => x - b[i]));
  assert.ok(dist(at(0), at(8)) > 0.1);
  assert.ok(dist(at(8), at(16)) > 0.1);
});

test('o caminho não pula: quadros vizinhos ficam perto', () => {
  const notes = []; for(let b = 0; b < 16; b++) notes.push([60 + (b % 5) * 2, b, 1, 'melodia', 0.8, 0]);
  const fr = trajFrames(notes, [], ['piano'], 16, null), D = fr.D;
  let maxStep = 0; for(let f = 1; f < fr.F; f++){ let s = 0; for(let i = 0; i < D; i++) s += (fr.X[f][i] - fr.X[f - 1][i]) ** 2; maxStep = Math.max(maxStep, Math.sqrt(s)); }
  assert.ok(maxStep < 0.5, 'passo máximo ' + maxStep);
  const p = pcaN(Array.from(fr.X), D); assert.strictEqual(p.vecs.length, 3);
});
