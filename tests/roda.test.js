// roda do acorde: a nota comum não sai do lugar, as outras deslizam pelo caminho curto e chegam
const test = require('node:test');
const assert = require('node:assert');
const { rodaPasso } = require('../tunel/roda.js');
const novo = () => ({pts: [], a: 0, key: '', ci: null});
const anda = (R, t, k, s) => { for(let i = 0; i < s * 60; i++) rodaPasso(R, t, k, 1 / 60, true); return R; };
const onde = R => R.pts.map(q => ((Math.round(q.p) % 12) + 12) % 12).sort((a, b) => a - b);

test('Em → C: E e G parados o tempo todo, B anda até C', () => {
  const R = anda(novo(), [4, 7, 11], 'Em', 1);
  for(let i = 0; i < 60; i++){ rodaPasso(R, [0, 4, 7], 'C', 1 / 60, true);
    assert.ok(R.pts.some(q => q.p === 4) && R.pts.some(q => q.p === 7));
    assert.ok(R.pts.every(q => q.p === 4 || q.p === 7 || (q.p >= 11 && q.p <= 12))); }   // passa pelo topo, não dá a volta
  assert.deepStrictEqual(onde(R), [0, 4, 7]);
});

test('troca no meio do deslize não quebra: chega no último acorde pedido', () => {
  const R = anda(novo(), [4, 7, 11], 'Em', 1); anda(R, [0, 4, 7], 'C', 0.05); anda(R, [7, 11, 2], 'G', 0.05); anda(R, [2, 6, 9, 0], 'D7', 1.5);
  assert.deepStrictEqual(onde(R), [0, 2, 6, 9]);
  anda(R, [7, 2], 'G5', 1.5); assert.deepStrictEqual(onde(R), [2, 7]);
});

test('sem acorde a forma apaga; movimento reduzido vai direto', () => {
  const R = anda(novo(), [0, 4, 7], 'C', 1); assert.ok(R.a > 0.95);
  rodaPasso(R, [5, 9, 0], 'F', 1 / 60, false); assert.deepStrictEqual(onde(R), [0, 5, 9]); assert.ok(R.pts.every(q => q.p === q.fim));
  anda(R, null, '', 2); assert.ok(R.a < 0.01);
});
